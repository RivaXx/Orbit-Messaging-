const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {PGlite}=require('@electric-sql/pglite');
test('Activity permissions, friendship lifecycle, message/reaction history, blocking, rate limits and retry identity',async()=>{
 const db=new PGlite(),a=crypto.randomUUID(),b=crypto.randomUUID(),c=crypto.randomUUID();
 const one=async(sql,args=[]) => (await db.query(sql,args)).rows[0];
 const login=id=>db.query("select set_config('orbit.test_user',$1,false)",[id]);
 const call=(name,args=[])=>one('select public.'+name+'('+args.map((_,i)=>'$'+(i+1)).join(',')+') as value',args).then(row=>row.value);
 try{
  await db.exec(`create role anon;create role authenticated;create role service_role;create schema auth;
   create function auth.uid() returns uuid language sql stable as $$select nullif(current_setting('orbit.test_user',true),'')::uuid$$;
   create table auth.users(id uuid primary key);
   create table public.user_presence(user_id uuid primary key references auth.users,display_name text,email text,dp_url text);
   create table public.user_profiles(user_id uuid primary key references auth.users,username text);
   create table public.friends(id uuid primary key default gen_random_uuid(),user_id uuid references auth.users,friend_id uuid references auth.users,status text,created_at timestamptz default now());
   alter table public.friends enable row level security;create policy friends_party on public.friends for all to authenticated using(auth.uid() in(user_id,friend_id)) with check(user_id=auth.uid() or friend_id=auth.uid());grant select,insert,update,delete on public.friends to authenticated;
   create table public.orbit_user_blocks(blocker uuid,blocked uuid);
   create function public.orbit_pair_blocked(a uuid,b uuid) returns boolean language sql stable security definer as $$select exists(select 1 from public.orbit_user_blocks where (blocker=a and blocked=b) or (blocker=b and blocked=a))$$;
   create table public.test_members(room text,user_id uuid);
   create function public.orbit_is_room_member(chat_room text,viewer uuid) returns boolean language sql stable as $$select exists(select 1 from public.test_members where room=chat_room and user_id=viewer)$$;
   create table public.messages(id uuid primary key default gen_random_uuid(),room text,sender_id uuid,type text default 'text',created_at timestamptz default now(),deleted_at timestamptz,reactions jsonb default '{}');
   create function public.orbit_push_message_recipients(message_id uuid) returns table(user_id uuid) language sql stable as $$select tm.user_id from public.test_members tm join public.messages m on m.id=message_id and tm.room=m.room where tm.user_id<>m.sender_id$$;
   create table public.orbit_notification_outbox(id uuid primary key default gen_random_uuid(),kind text check(kind in('call','message')),source_id text,user_id uuid,version timestamptz,expires_at timestamptz);
   create function public.orbit_dispatch_notification(event_id uuid) returns void language sql as $$select$$;
  `);
  for(const [id,name] of [[a,'Alpha'],[b,'Bravo'],[c,'Charlie']]){
   await db.query('insert into auth.users values($1)',[id]);await db.query('insert into user_presence(user_id,display_name,email) values($1,$2,$3)',[id,name,name.toLowerCase()+'@example.test']);await db.query('insert into user_profiles values($1,$2)',[id,name.toLowerCase()]);
  }
  await db.query("insert into test_members values('test-room',$1),('test-room',$2)",[a,b]);
  await db.exec(fs.readFileSync('supabase/migrations/202612010001_activity_center.sql','utf8'));
  await db.exec('set role authenticated');await login(a);
  assert.equal((await db.query('select * from public.orbit_friend_lookup($1)',['@bravo'])).rows[0].user_id,b);
  const sent=await call('orbit_friend_action',['send',b,null]);assert.equal(sent.status,'pending');
  assert.equal((await call('orbit_friend_action',['send',b,null])).status,'pending');
  let feed=await call('orbit_activity_feed');assert.equal(feed.events[0].kind,'friend_sent');assert.equal(feed.events.length,1);
  await login(b);feed=await call('orbit_activity_feed');assert.equal(feed.events[0].kind,'friend_request');assert.equal(feed.events[0].actor_id,a);assert.equal((await call('orbit_friend_action',['send',a,null])).status,'incoming');
  await login(c);await assert.rejects(call('orbit_friend_action',['accept',null,sent.id]),error=>error.code==='42501');assert.equal((await call('orbit_activity_feed')).events.length,0);assert.equal((await db.query('select * from orbit_activity')).rows.length,0);
  await login(b);assert.equal((await call('orbit_friend_action',['accept',null,sent.id])).status,'accepted');feed=await call('orbit_activity_feed');assert.equal(feed.events.find(row=>row.kind==='friend_request').target.resolved,true);
  await login(a);assert.equal((await call('orbit_activity_feed')).events[0].kind,'friend_accepted');
  await call('orbit_friend_action',['unfriend',b,null]);assert.equal((await call('orbit_activity_feed')).events[0].kind,'unfriend');
  const length=(await call('orbit_activity_feed')).events.length;await call('orbit_friend_action',['unfriend',b,null]);assert.equal((await call('orbit_activity_feed')).events.length,length);
  await login(b);feed=await call('orbit_activity_feed');assert.equal(feed.events[0].actor_id,a);assert.equal(feed.events[0].kind,'unfriend');
  await login(a);const again=await call('orbit_friend_action',['send',b,null]);await login(b);await call('orbit_friend_action',['decline',null,again.id]);await login(a);assert.equal((await call('orbit_activity_feed')).events[0].kind,'friend_declined');
  await login(c);const mutation=crypto.randomUUID();await call('orbit_send_alert',[a,'Meet at 5',mutation]);await call('orbit_send_alert',[a,'Meet at 5',mutation]);
  await assert.rejects(call('orbit_send_alert',[a,'Again',crypto.randomUUID()]),error=>/limit/.test(error.message));
  await login(a);feed=await call('orbit_activity_feed');assert.equal(feed.events.filter(row=>row.kind==='alert').length,1);const top=feed.events[0].id;await call('orbit_activity_read',[top]);assert.equal((await call('orbit_activity_feed')).unread,0);
  await db.exec('reset role');await db.query('insert into orbit_user_blocks values($1,$2)',[a,c]);await db.exec('set role authenticated');await login(c);await assert.rejects(call('orbit_send_alert',[a,'Blocked',crypto.randomUUID()]),error=>error.code==='42501');
  await assert.rejects(db.query("insert into orbit_activity(user_id,kind,body,dedupe) values($1,'alert','spoof','fake')",[a]),error=>error.code==='42501');
  await db.exec('reset role');await login(a);const message=crypto.randomUUID();await db.query("insert into messages(id,room,sender_id,type) values($1,'test-room',$2,'image')",[message,a]);
  await login(b);await db.query('update messages set reactions=$2 where id=$1',[message,JSON.stringify({'❤️':[b]})]);
  await db.exec('set role authenticated');await login(a);assert.equal((await call('orbit_activity_feed')).events[0].kind,'reaction');
  await login(b);feed=await call('orbit_activity_feed',[null,'messages',a]);assert.equal(feed.events[0].body,'sent a photo');assert.equal(feed.events[0].target.message,message);
  await login(c);assert.equal((await call('orbit_activity_feed',[null,'messages',null])).events.length,0);
  await db.exec('set role anon');await assert.rejects(call('orbit_activity_feed'),error=>error.code==='42501');
 }finally{await db.close();}
});
