const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {PGlite}=require('@electric-sql/pglite');
test('Android installations protect tokens, require device proof, rebind accounts and revoke safely',async()=>{
 const db=new PGlite(),a=crypto.randomUUID(),b=crypto.randomUUID(),installation=crypto.randomUUID(),proof=crypto.randomUUID(),binding=crypto.randomUUID();
 const login=id=>db.query("select set_config('orbit.test_user',$1,false)",[id]);
 const register=(who=installation,key=proof,bind=binding,token='test-token-12345678901234567890',muted=[],revision=1)=>db.query('select orbit_register_android_push($1,$2,$3,$4,$5,false,$6)',[who,key,bind,token,revision,muted]);
 try{
  await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('orbit.test_user',true),'')::uuid$$;
   create table auth.users(id uuid primary key);grant usage on schema auth to authenticated;
  `);
  await db.query('insert into auth.users values($1),($2)',[a,b]);
  await db.exec(fs.readFileSync('supabase/migrations/202612010003_android_push.sql','utf8'));
  await db.exec(`create table public.messages(id uuid primary key, text text);
   create function public.orbit_encryption_members_for(room text, viewer uuid) returns uuid[] language plpgsql as $$begin
    if viewer is null or room<>'allowed' then raise exception 'Conversation unavailable' using errcode='42501';end if;
    return array[viewer];end $$;`);
  await db.exec(fs.readFileSync('supabase/migrations/202612040001_notification_previews.sql','utf8'));
  await db.exec('set role anon');await assert.rejects(register(),e=>e.code==='42501');
  await db.exec('set role authenticated');await login(a);await register();
  const publicKey='A'.repeat(392);
  await assert.rejects(db.query('select orbit_configure_android_preview($1,$2,$3,1,$4,true,$4)',[installation,proof,binding,'invalid']),e=>e.code==='22023');
  assert.equal((await db.query('select orbit_configure_android_preview($1,$2,$3,1,$4,true,$4)',[installation,proof,binding,publicKey])).rows[0].orbit_configure_android_preview,true);
  assert.equal((await db.query("select * from orbit_notification_preview_keys('allowed')")).rows.length,1);
  await assert.rejects(db.query("select * from orbit_notification_preview_keys('unrelated')"),e=>e.code==='42501');
  assert.equal((await db.query('select orbit_configure_android_preview($1,$2,$3,1,$4,true,$4)',[installation,crypto.randomUUID(),binding,publicKey])).rows[0].orbit_configure_android_preview,false);
  await db.exec('reset role');
  await assert.rejects(db.query("insert into messages values($1,'x',$2)",[crypto.randomUUID(),JSON.stringify([{v:1,u:a,i:installation,b:binding,k:null,n:'a'.repeat(16),c:'a'.repeat(24)}])]),e=>/Invalid encrypted/.test(e.message));
  const box={v:1,u:a,i:installation,b:binding,k:'a'.repeat(344),n:'a'.repeat(16),c:'a'.repeat(24)};
  const mid=crypto.randomUUID();await db.query('insert into messages values($1,$2,$3)',[mid,'ciphertext',JSON.stringify([box])]);
  await assert.rejects(db.query("update messages set notification_previews='[]' where id=$1",[mid]),e=>/immutable/.test(e.message));
  await db.exec('set role authenticated');
  await assert.rejects(db.query('select token from orbit_android_push_devices'),e=>e.code==='42501');
  await assert.rejects(register(installation,crypto.randomUUID()),e=>e.code==='42501');
  await assert.rejects(register(crypto.randomUUID(),proof,binding,'bad'),e=>e.code==='22023');
  await assert.rejects(register(crypto.randomUUID(),proof,binding,'test-token-12345678901234567891',[null]),e=>e.code==='22023');
  await login(b);await assert.rejects(register(installation,crypto.randomUUID()),e=>e.code==='42501');
  await db.query('select orbit_unregister_android_push($1,$2,3)',[installation,proof]);
  await db.exec('reset role');let row=(await db.query('select * from orbit_android_push_devices')).rows[0];assert.equal(row.user_id,a);assert.notEqual(row.proof_hash,proof);
  await db.exec('set role authenticated');await login(b);const next=crypto.randomUUID();await register(installation,proof,next,'test-token-12345678901234567890',[],2);
  assert.equal((await register()).rows[0].orbit_register_android_push,false);
  await login(a);await db.query('select orbit_unregister_android_push($1,$2,3)',[installation,proof]);
  await db.exec('reset role');row=(await db.query('select * from orbit_android_push_devices')).rows[0];assert.equal(row.user_id,b);assert.equal(row.binding,next);
  await db.exec('set role authenticated');await login(b);await db.query('select orbit_unregister_android_push($1,$2,3)',[installation,proof]);
  await db.exec('reset role');assert.equal((await db.query('select * from orbit_android_push_devices')).rows.length,0);
 }finally{await db.close();}
});
