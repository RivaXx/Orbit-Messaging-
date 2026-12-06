const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {PGlite}=require('@electric-sql/pglite');
test('terminal call changes repair history for native decline, expiry, duration and old stuck logs',async()=>{
 const db=new PGlite(),a=crypto.randomUUID(),id=crypto.randomUUID(),old=crypto.randomUUID();
 try{
  await db.exec(`create role anon;create role authenticated;
   create table messages(id uuid primary key,room text,sender_id uuid,type text,text text,updated_at timestamptz);
   create table orbit_calls(id uuid primary key,room text,caller_id uuid,state text,created_at timestamptz,connected_at timestamptz,ended_at timestamptz);
   grant select on messages,orbit_calls to authenticated;`);
  await db.query("insert into messages values($1,'room',$2,'call','Voice call',now())",[old,a]);
  await db.query("insert into orbit_calls values($1,'room',$2,'declined',now(),null,now())",[old,a]);
  await db.exec(fs.readFileSync('supabase/migrations/202612060001_call_history.sql','utf8'));
  assert.equal((await db.query('select text from messages where id=$1',[old])).rows[0].text,'Voice call · declined');
  await db.query("insert into messages values($1,'room',$2,'call','Voice call',now())",[id,a]);
  await db.query("insert into orbit_calls values($1,'room',$2,'ringing',now(),null,null)",[id,a]);
  await db.query("update orbit_calls set state='declined',ended_at=now() where id=$1",[id]);
  assert.equal((await db.query('select text from messages where id=$1',[id])).rows[0].text,'Voice call · declined');
  await db.query("update orbit_calls set state='ended',connected_at=now()-interval '83 seconds',ended_at=now() where id=$1",[id]);
  assert.equal((await db.query('select text from messages where id=$1',[id])).rows[0].text,'Voice call · 83 seconds');
  await db.query("update orbit_calls set state='missed',connected_at=null,ended_at=now() where id=$1",[id]);
  assert.equal((await db.query('select text from messages where id=$1',[id])).rows[0].text,'Voice call · missed');
  await db.query("update messages set type='text',text='Unrelated content' where id=$1",[id]);
  await db.query("update orbit_calls set state='failed' where id=$1",[id]);
  assert.equal((await db.query('select text from messages where id=$1',[id])).rows[0].text,'Unrelated content');
  await db.exec('set role authenticated');await assert.rejects(db.query("update orbit_calls set state='ended'"),e=>e.code==='42501');
  await assert.rejects(db.query('select orbit_sync_call_history()'),e=>e.code==='42501');
 }finally{await db.close();}
});
