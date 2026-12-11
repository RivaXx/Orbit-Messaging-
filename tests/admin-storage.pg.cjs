const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),{PGlite}=require('@electric-sql/pglite');
const read=file=>fs.readFileSync(file,'utf8');
test('reviewed cleanup removes only chat content, protects every Notes row and verifies actual Storage removal',async()=>{
 const db=new PGlite(),admin='dbf4c8c2-af2f-4aea-a317-a63773fb8e6b',id=()=>crypto.randomUUID();
 const one=async(sql,args=[]) =>(await db.query(sql,args)).rows[0];
 try{
 await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;create schema storage;
 create function auth.uid() returns uuid language sql stable as 'select null::uuid';
 create table auth.users(id uuid primary key,email text,email_confirmed_at timestamptz,raw_user_meta_data jsonb default '{}');
 create table public.user_profiles(dp_url text);create table public.user_presence(dp_url text);create table public.rooms(dp_url text);
 create table storage.objects(id uuid primary key default gen_random_uuid(),bucket_id text,name text,created_at timestamptz default now(),updated_at timestamptz default now(),metadata jsonb default '{}',unique(bucket_id,name));
 create table public.messages(id uuid primary key default gen_random_uuid(),sender_id uuid,created_at timestamptz default now(),attachments text[] default '{}');
 create table public.orbit_notification_outbox(kind text,source_id text);create table public.orbit_scheduled_messages(id uuid default gen_random_uuid(),created_at timestamptz default now());
 create table public."Messaging"(id uuid default gen_random_uuid(),created_at timestamptz default now(),text text,file_url integer);
 create table public.personal_chat_messages(id uuid default gen_random_uuid(),created_at timestamptz default now(),text text,attachments jsonb);
 create table public.pinned_messages(message_id uuid,pinned_at timestamptz);create table public.reactions(msg_id text,created_at timestamptz);
 create table public.secure_notes(id uuid primary key,content text,attachments jsonb,lockbox jsonb,deleted_at timestamptz);
 create table public.orbit_note_versions(note jsonb);create table public.orbit_note_changes(note jsonb);
 create table public.orbit_note_members(note_id uuid,role text);create table public.orbit_shared_note_receipts(note_id uuid);
 `);
 await db.exec(read('SETUP_ORBIT_ADMIN_CLEANUP.sql'));await db.exec(read('supabase/migrations/20261027_cleanup_jobs.sql'));await db.exec(read('supabase/migrations/202612070001_cleanup_storage_verification.sql'));
 await db.query('insert into auth.users(id,email,email_confirmed_at) values($1,$2,now())',[admin,'rivaldo.a.rodrigues@gmail.com']);
 const note=id(),message=id();await db.query("insert into secure_notes values($1,$2,'[]',null,null)",[note,'Code, debt and expenses remain. ![photo](https://dhtbiggamuwoqurguhib.supabase.co/storage/v1/object/sign/chat-assets/notes%20link.jpg?token=fixture)']);
 await db.query("insert into orbit_note_versions values($1)",[JSON.stringify({content:'History only',attachments:[{storage_bucket:'uploads',storage_path:'historical.jpg'}]})]);await db.query("insert into orbit_note_changes values($1)",[JSON.stringify({content:'Shared note change',url:'https://dhtbiggamuwoqurguhib.supabase.co/storage/v1/object/public/chat-assets/change.jpg'})]);
 await db.query("insert into orbit_note_members values($1,'editor')",[note]);await db.query('insert into orbit_shared_note_receipts values($1)',[note]);
 for(const [bucket,path,size,created] of [['chat-assets','video.mp4',123,'2020-01-01'],['chat-assets','notes link.jpg',20,'2020-01-01'],['uploads','historical.jpg',30,'2020-01-01'],['chat-assets','change.jpg',40,'2020-01-01'],['orbit-note-attachments','secret-note',50,'2020-01-01'],['chat-assets','notes/unlinked-but-protected',60,'2020-01-01'],['chat-assets','avatars/profile.jpg',70,'2020-01-01'],['chat-assets','future.jpg',80,'2099-01-01']])await db.query('insert into storage.objects(bucket_id,name,metadata,created_at,updated_at) values($1,$2,$3,$4,$4)',[bucket,path,JSON.stringify({size}),created]);
 await db.query("insert into messages(id,created_at) values($1,'2020-01-01')",[message]);await db.query("insert into orbit_notification_outbox values('message',$1),('note',$1)",[message]);
 await db.query("insert into pinned_messages values($1,'2020-01-01')",[message]);await db.query("insert into reactions values($1,'2020-01-01')",[message]);
 await db.exec("insert into public.\"Messaging\"(created_at,text) values('2020-01-01','Legacy');insert into personal_chat_messages(created_at,text) values('2020-01-01','Personal chat');insert into orbit_scheduled_messages(created_at) values('2020-01-01');");
 const notes=async()=>JSON.stringify(await one("select (select jsonb_agg(to_jsonb(n)) from secure_notes n) notes,(select jsonb_agg(to_jsonb(v)) from orbit_note_versions v) versions,(select jsonb_agg(to_jsonb(c)) from orbit_note_changes c) changes,(select jsonb_agg(to_jsonb(m)) from orbit_note_members m) members,(select jsonb_agg(to_jsonb(r)) from orbit_shared_note_receipts r) receipts"));const before=await notes();
 const preview=(await one('select orbit_prepare_cleanup($1) report',[admin])).report;assert.equal(preview.notes_protected,true);assert.equal(preview.buckets.reduce((n,b)=>n+Number(b.eligible_files),0),1);
 await assert.rejects(one('select orbit_prepare_cleanup($1)',[id()]),e=>e.code==='42501');
 const job=(await one('select (orbit_begin_reviewed_cleanup($1,$2)).*',[preview.preview_id,admin]));assert.equal(Number(job.messages),1);assert.equal(Number(job.legacy_messages),2);assert.equal(Number(job.metadata_rows),2);assert.equal(await notes(),before);assert.equal((await one("select count(*) n from orbit_notification_outbox where kind='note'")).n,1);
 const lease=id(),batch=(await db.query('select * from orbit_cleanup_batch($1,$2)',[job.id,lease])).rows;assert.equal(batch.length,1);assert.equal(batch[0].path,'video.mp4');
 await one('select orbit_finish_cleanup_batch($1,$2,$3)',[job.id,lease,[Number(batch[0].id)]]);let status=(await one('select orbit_cleanup_job_status($1) report',[job.id])).report;assert.equal(status.complete,false);assert.equal(Number(status.files),0);assert.equal(Number((await one('select orbit_cleanup_pending_keys($1,$2) n',[job.id,[Number(batch[0].id)]])).n),1);
 const retryLease=id();await db.query('select * from orbit_cleanup_batch($1,$2)',[job.id,retryLease]);
 // Disposable metadata fixture emulates Storage API success. Never run this DELETE against production Storage.
 await db.query('delete from storage.objects where bucket_id=$1 and name=$2',['chat-assets','video.mp4']);await one('select orbit_finish_cleanup_batch($1,$2,$3)',[job.id,retryLease,[Number(batch[0].id)]]);
 status=(await one('select orbit_cleanup_job_status($1) report',[job.id])).report;assert.equal(status.complete,true);assert.equal(Number(status.removed_bytes),123);assert.equal(Number(status.files),1);assert.equal(await notes(),before);assert.equal((await one('select count(*) n from storage.objects')).n,7);
 const again=await one('select (orbit_begin_reviewed_cleanup($1,$2)).*',[preview.preview_id,admin]);assert.equal(again.id,job.id);
 const protectedNames=(await db.query('select name from storage.objects')).rows.map(r=>r.name);assert.ok(protectedNames.includes('secret-note'));assert.ok(protectedNames.includes('historical.jpg'));assert.ok(protectedNames.includes('notes link.jpg'));
 assert.equal((await one("select has_function_privilege('authenticated','public.orbit_prepare_cleanup(uuid)','execute') allowed")).allowed,false);assert.equal((await one("select has_table_privilege('authenticated','public.orbit_cleanup_note_protection','select') allowed")).allowed,false);

 await db.exec(read('supabase/migrations/202612110002_orphan_uploads.sql'));
 const orphan='abandoned.bin',live='current-chat.bin',parent=id();
 await db.query("insert into storage.objects(bucket_id,name,metadata,created_at,updated_at) values('chat-assets',$1,'{\"size\":2048}','2020-01-01','2020-01-01'),('chat-assets',$2,'{\"size\":512}','2020-01-01','2020-01-01')",[orphan,live]);
 await db.query('insert into messages(id,attachments) values($1,$2)',[parent,[JSON.stringify({storage_bucket:'chat-assets',storage_path:live})]]);
 const review=(await one('select orbit_prepare_orphans($1) report',[admin])).report;assert.equal(Number(review.files),1);assert.equal(Number(review.bytes),2048);
 await assert.rejects(one('select orbit_prepare_orphans($1)',[id()]),e=>e.code==='42501');
 await assert.rejects(db.query('select * from orbit_orphan_batch($1,$2,$3)',[review.review_id,admin,'wrong confirmation']),/Confirmation required/);
 const reserved=(await db.query('select * from orbit_orphan_batch($1,$2,$3)',[review.review_id,admin,'DELETE ABANDONED UPLOADS'])).rows;assert.deepEqual(reserved,[{bucket:'chat-assets',path:orphan}]);
 let check=(await one('select orbit_finish_orphans($1,$2) report',[review.review_id,admin])).report;assert.equal(Number(check.deleted),0);assert.equal(check.complete,false);
 // A file newly attached to any Note after review must be excluded on recheck.
 await db.query('insert into orbit_note_versions values($1)',[JSON.stringify({attachments:[{storage_bucket:'chat-assets',storage_path:orphan}]})]);
 const recheck=(await db.query('select * from orbit_orphan_batch($1,$2,$3)',[review.review_id,admin,'DELETE ABANDONED UPLOADS'])).rows;assert.equal(recheck.length,0);
 check=(await one('select orbit_orphan_report($1,$2) report',[review.review_id,admin])).report;assert.equal(Number(check.protected_files),1);assert.equal(check.complete,true);assert.equal(await notes()!==before,true); // Only this fixture's explicit history insertion changed Notes.
 assert.ok((await one('select count(*) n from storage.objects where name=$1',[orphan])).n>0);assert.ok((await one('select count(*) n from storage.objects where name=$1',[live])).n>0);
 await db.exec('set role authenticated');await assert.rejects(db.query('select orbit_prepare_orphans($1)',[admin]),e=>e.code==='42501');await db.exec('reset role');
 }finally{await db.close()}
});
