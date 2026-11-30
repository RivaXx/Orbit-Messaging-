const {test}=require('node:test');const assert=require('node:assert/strict');const fs=require('fs');const {PGlite}=require('@electric-sql/pglite');
const read=file=>fs.readFileSync(file,'utf8');const id=()=>crypto.randomUUID();
test('Shared Notes PostgreSQL permissions, stale edits, replay, private media and revocation',async()=>{
 const db=new PGlite();const owner=id(),viewer=id(),editor=id(),stranger=id(),note=id(),asset=id();
 const one=async(sql,args=[]) => (await db.query(sql,args)).rows[0];
 const login=account=>db.query("select set_config('orbit.test_user',$1,false)",[account]);
 try {
  await db.exec([
   'create role anon; create role authenticated; create role service_role; create schema auth; create schema cron; create schema storage;',
   "create function auth.uid() returns uuid language sql stable as 'select nullif(current_setting(''orbit.test_user'',true),'''')::uuid';",
   "create function cron.schedule(text,text,text) returns bigint language sql as 'select 1::bigint';",
   'create table auth.users(id uuid primary key);',
   "create table public.secure_notes(id uuid primary key,user_id uuid references auth.users(id),title text not null,content text not null,updated_at timestamptz default now(),tags text[] not null default array[]::text[],color text not null default 'default',pinned boolean not null default false,archived boolean not null default false,deleted_at timestamptz,reminder_at timestamptz,reminder_sent_at timestamptz);",
   'create table public.orbit_notification_outbox(id uuid default gen_random_uuid(),kind text,source_id text,user_id uuid,version timestamptz,expires_at timestamptz,sent_at timestamptz,next_attempt_at timestamptz default now(),attempts integer default 0,created_at timestamptz default now(),unique(kind,source_id,version));',
   'create function public.orbit_dispatch_notification(uuid) returns void language sql as $$ select $$;',
   'create table storage.buckets(id text primary key,name text,public boolean,file_size_limit bigint,allowed_mime_types text[]);',
   'create table storage.objects(bucket_id text,name text); alter table storage.objects enable row level security;',
   'grant usage on schema auth,storage to authenticated; grant select,insert,delete,update on storage.objects to authenticated;',
   'create policy broad on storage.objects for all to authenticated using(true) with check(true);'
  ].join('\n'));

 await db.exec('alter table public.secure_notes enable row level security;create policy owner_notes on public.secure_notes for all to authenticated using(user_id=auth.uid()) with check(user_id=auth.uid());grant select,update on public.secure_notes to authenticated;create table public.friends(user_id uuid,friend_id uuid,status text);create table public.user_presence(user_id uuid primary key,display_name text);');
 for(const account of [owner,viewer,editor,stranger]) await db.query('insert into auth.users values($1)',[account]);
 for(const friend of [viewer,editor]) await db.query("insert into public.friends values($1,$2,'accepted')",[owner,friend]);
 for(const file of ['202611080002_note_trash_retention.sql','202611260001_notes_offline.sql','202611270001_notes_media_reminders.sql','202611270002_notes_privacy.sql','202611300001_notes_collaboration.sql']) await db.exec(read('supabase/migrations/'+file));
 await db.query("insert into public.secure_notes(id,user_id,title,content,attachments) values($1,$2,'Shared trip','Original',$3)",[note,owner,JSON.stringify([{id:asset,kind:'photo',mime:'image/png'}])]);
 await db.query("insert into storage.objects values('orbit-note-attachments',$1),('orbit-note-attachments',$2)",[owner+'/'+asset,owner+'/'+id()]);
 await db.exec('set role authenticated');await login(owner);
 const access=(member,role)=>db.query('select public.orbit_note_access($1,$2,$3)',[note,member,role]);
 await access(viewer,'viewer');await access(editor,'editor');
 const envelope={v:1,id:id(),salt:'A'.repeat(22)+'==',iv:'B'.repeat(16),data:'C'.repeat(64),wrap:{iv:'D'.repeat(16),data:'E'.repeat(64)}};
 await assert.rejects(db.query("update public.secure_notes set title='Locked note',content='',tags='{}',folder='',document=null,attachments='[]',lockbox=$2 where id=$1",[note,JSON.stringify(envelope)]),error=>error.code==='22023'&&/Remove collaborators/.test(error.message));
 await assert.rejects(db.query('select * from public.orbit_note_members'),error=>error.code==='42501');
 await assert.rejects(access(stranger,'editor'),e=>e.code==='42501');
 await login(stranger);assert.equal((await db.query('select * from public.orbit_shared_notes()')).rows.length,0);assert.equal((await db.query('select * from storage.objects')).rows.length,0);
 await login(viewer);let shared=(await db.query('select * from public.orbit_shared_notes()')).rows[0];assert.equal(shared.role,'viewer');assert.equal(shared.note.title,'Shared trip');assert.equal(shared.note.lockbox,undefined);assert.equal(shared.note.reminder_at,undefined);
 assert.equal((await db.query('select * from public.secure_notes')).rows.length,0);assert.equal((await db.query('select * from storage.objects')).rows.length,1);
 const edit=(op,rev,patch={title:'Trip',content:'Edited'})=>one('select public.orbit_edit_shared_note($1,$2,$3,$4) as result',[note,op,rev,JSON.stringify(patch)]).then(row=>row.result);
 await assert.rejects(edit(id(),shared.note.revision),e=>e.code==='42501');await assert.rejects(access(viewer,'editor'),e=>e.code==='42501');
 await login(editor);const op=id(),first=await edit(op,shared.note.revision);assert.equal(first.applied,true);assert.equal(first.note.content,'Edited');
 const replay=await edit(op,shared.note.revision);assert.equal(replay.receipt_revision,first.receipt_revision);
 assert.equal((await edit(id(),shared.note.revision)).applied,false);
 await assert.rejects(edit(id(),first.note.revision,{title:'x',content:'x',user_id:editor}),e=>e.code==='22023');
 await login(owner);const pulled=(await db.query('select * from public.orbit_pull_notes($1,0)',[owner])).rows;assert.equal(pulled.at(-1).note.content,'Edited');
 await access(editor,'viewer');await login(editor);await assert.rejects(edit(id(),first.note.revision),e=>e.code==='42501');
 await login(owner);await access(editor,null);await login(editor);assert.equal((await db.query('select * from public.orbit_shared_notes()')).rows.length,0);assert.equal((await db.query('select * from storage.objects')).rows.length,0);await assert.rejects(edit(op,shared.note.revision),e=>e.code==='42501');
 await login(owner);await db.query('update public.secure_notes set deleted_at=now() where id=$1',[note]);await login(viewer);assert.equal((await db.query('select * from public.orbit_shared_notes()')).rows.length,0);assert.equal((await db.query('select * from storage.objects')).rows.length,0);
 await db.exec('set role anon');await assert.rejects(db.query('select * from public.orbit_shared_notes()'),error=>error.code==='42501');
 }finally{await db.close();}
});
