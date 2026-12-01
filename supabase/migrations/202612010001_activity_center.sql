begin;
create table public.orbit_activity (
 id bigint generated always as identity primary key,
 user_id uuid not null references auth.users(id) on delete cascade,
 actor_id uuid references auth.users(id) on delete set null,
 kind text not null check(kind in('friend_request','friend_sent','friend_accepted','friend_declined','unfriend','message','reaction','alert','alert_sent')),
 body text not null check(char_length(body)<=300),
 target jsonb not null default '{}',
 created_at timestamptz not null default now(),read_at timestamptz,
 dedupe text not null,
 unique(user_id,dedupe)
);
create index orbit_activity_feed_idx on public.orbit_activity(user_id,id desc);
create index orbit_activity_unread_idx on public.orbit_activity(user_id,id) where read_at is null;
create index orbit_activity_rate_idx on public.orbit_activity(actor_id,created_at) where kind='alert';
alter table public.orbit_activity enable row level security;
grant execute on function public.orbit_pair_blocked(uuid,uuid) to service_role;
revoke all on public.orbit_activity from public,anon,authenticated;
grant select on public.orbit_activity to authenticated;
create policy orbit_activity_owner on public.orbit_activity for select to authenticated using(user_id=auth.uid());

alter table public.orbit_notification_outbox drop constraint if exists orbit_notification_outbox_kind_check;
alter table public.orbit_notification_outbox add constraint orbit_notification_outbox_kind_check check(kind in('call','call_stop','note','message','activity'));

create function public.orbit_emit_activity(recipient uuid,actor uuid,event_kind text,event_body text,event_target jsonb,event_key text)
returns void language plpgsql security definer set search_path='' as $$
declare activity_id bigint;dispatch_id uuid;
begin
 if recipient is null or (actor is not null and recipient<>actor and public.orbit_pair_blocked(recipient,actor)) then return; end if;
 insert into public.orbit_activity(user_id,actor_id,kind,body,target,dedupe,read_at)
 values(recipient,actor,event_kind,event_body,event_target,event_key,case when event_kind in('friend_sent','alert_sent') then now() end) on conflict(user_id,dedupe) do nothing returning id into activity_id;
 if activity_id is null or event_kind in ('message','friend_sent','alert_sent') then return;end if;
 insert into public.orbit_notification_outbox(kind,source_id,user_id,version,expires_at)
 values('activity',activity_id::text,recipient,now(),now()+interval '1 day') returning id into dispatch_id;
 perform public.orbit_dispatch_notification(dispatch_id);
end;$$;
revoke all on function public.orbit_emit_activity(uuid,uuid,text,text,jsonb,text) from public,anon,authenticated;

create function public.orbit_friend_activity() returns trigger
language plpgsql security definer set search_path='' as $$
declare row_in public.friends;actor uuid:=auth.uid();other_id uuid;key text;
begin
 if tg_op='DELETE' then row_in:=old;else row_in:=new;end if;
 key:='friend:'||row_in.id::text||':'||tg_op||':'||row_in.status;
 if tg_op='INSERT' and new.status='pending' then
  perform public.orbit_emit_activity(new.friend_id,new.user_id,'friend_request','sent you a friend request',jsonb_build_object('request',new.id,'person',new.user_id),key);
  perform public.orbit_emit_activity(new.user_id,new.user_id,'friend_sent','Friend request sent',jsonb_build_object('request',new.id,'person',new.friend_id),key);
 elsif tg_op='UPDATE' and old.status='pending' and new.status='accepted' then
  perform public.orbit_emit_activity(new.user_id,new.friend_id,'friend_accepted','accepted your friend request',jsonb_build_object('person',new.friend_id),key);
  perform public.orbit_emit_activity(new.friend_id,new.user_id,'friend_accepted','You are now friends',jsonb_build_object('person',new.user_id),key);
  update public.orbit_activity set target=target||'{"resolved":true}'::jsonb where user_id=new.friend_id and target->>'request'=new.id::text;
 elsif tg_op='DELETE' and old.status='accepted' and actor in(old.user_id,old.friend_id) then
  key:='unfriend:'||least(old.user_id,old.friend_id)::text||':'||greatest(old.user_id,old.friend_id)::text||':'||now()::text;
  other_id:=case when actor=old.user_id then old.friend_id else old.user_id end;
  perform public.orbit_emit_activity(other_id,actor,'unfriend','ended your Orbit friendship',jsonb_build_object('person',actor),key);
  perform public.orbit_emit_activity(actor,other_id,'unfriend','You ended this Orbit friendship',jsonb_build_object('person',other_id,'initiated',true),key);
 elsif tg_op='DELETE' and old.status='pending' then
  update public.orbit_activity set target=target||'{"resolved":true}'::jsonb where target->>'request'=old.id::text and user_id in(old.user_id,old.friend_id);
  if actor=old.friend_id then perform public.orbit_emit_activity(old.user_id,actor,'friend_declined','declined your friend request',jsonb_build_object('person',actor),key);end if;
 end if;
 if tg_op='DELETE' then return old;else return new;end if;
end;$$;
revoke all on function public.orbit_friend_activity() from public,anon,authenticated;
create trigger orbit_friend_activity after insert or update or delete on public.friends for each row execute function public.orbit_friend_activity();
-- Carry existing pending requests into the inbox without replaying old system sounds.
insert into public.orbit_activity(user_id,actor_id,kind,body,target,dedupe,created_at)
 select f.friend_id,f.user_id,'friend_request','sent you a friend request',jsonb_build_object('request',f.id,'person',f.user_id),
 'friend:'||f.id::text||':INSERT:pending',coalesce(f.created_at,now()) from public.friends f
 where f.status='pending' and not public.orbit_pair_blocked(f.user_id,f.friend_id) on conflict do nothing;
create policy orbit_friend_delete_party on public.friends as restrictive for delete to authenticated using(auth.uid() in(user_id,friend_id));
create function public.orbit_guard_friend_request() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is not null and auth.uid()<>new.user_id then raise insufficient_privilege;end if;
 perform pg_catalog.pg_advisory_xact_lock(732024,pg_catalog.hashtext(new.user_id::text));
 perform pg_catalog.pg_advisory_xact_lock(732022,pg_catalog.hashtext(least(new.user_id,new.friend_id)::text||greatest(new.user_id,new.friend_id)::text));
 if new.user_id=new.friend_id or public.orbit_pair_blocked(new.user_id,new.friend_id) then raise insufficient_privilege;end if;
 if exists(select 1 from public.friends where (user_id=new.user_id and friend_id=new.friend_id) or (user_id=new.friend_id and friend_id=new.user_id)) then
  raise exception 'A friendship or request already exists' using errcode='23505';end if;
 if (select count(*) from public.orbit_activity where user_id=new.user_id and kind='friend_sent' and created_at>now()-interval '1 hour')>=30 then
  raise exception 'Please wait before sending more requests' using errcode='P0001';end if;
 return new;
end;$$;
revoke all on function public.orbit_guard_friend_request() from public,anon,authenticated;
create trigger orbit_guard_friend_request before insert on public.friends for each row execute function public.orbit_guard_friend_request();

create function public.orbit_friend_action(action text,person uuid default null,request_id uuid default null)
returns jsonb language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();friend public.friends;other_id uuid;
begin
 if actor is null then raise insufficient_privilege;end if;
 if action in('accept','decline') then
  select * into friend from public.friends where id=request_id for update;
  if not found or friend.friend_id<>actor then raise insufficient_privilege;end if;
  if friend.status<>'pending' then
   if action='accept' and friend.status='accepted' then return jsonb_build_object('status','accepted');end if;
   raise exception 'This request has already been resolved' using errcode='22023';
  end if;
  if public.orbit_pair_blocked(friend.user_id,actor) then raise insufficient_privilege;end if;
  if action='accept' then update public.friends set status='accepted' where id=request_id;
  else delete from public.friends where id=request_id;end if;
  return jsonb_build_object('status',case when action='accept' then 'accepted' else 'declined' end);
 end if;
 if person is null or person=actor then raise exception 'Choose another Orbit user' using errcode='22023';end if;
 if action='send' then perform pg_catalog.pg_advisory_xact_lock(732024,pg_catalog.hashtext(actor::text));end if;
 perform pg_catalog.pg_advisory_xact_lock(732022,pg_catalog.hashtext(least(person,actor)::text||greatest(person,actor)::text));
 if action='send' then
  if public.orbit_pair_blocked(person,actor) then raise insufficient_privilege;end if;
  select * into friend from public.friends where (user_id=actor and friend_id=person) or (friend_id=actor and user_id=person)
  order by (status='accepted') desc limit 1 for update;
  if found then return jsonb_build_object('status',case when friend.status='accepted' then 'accepted' when friend.friend_id=actor then 'incoming' else 'pending' end);end if;
  if (select count(*) from public.orbit_activity where user_id=actor and kind='friend_sent' and created_at>now()-interval '1 hour')>=30 then raise exception 'Please wait before sending more requests' using errcode='P0001';end if;
  insert into public.friends(user_id,friend_id,status) values(actor,person,'pending') returning * into friend;
  return jsonb_build_object('status','pending','id',friend.id);
 elsif action='unfriend' then
  delete from public.friends where status='accepted' and ((user_id=actor and friend_id=person) or (friend_id=actor and user_id=person));
  return jsonb_build_object('status','removed','changed',found);
 end if;
 raise exception 'Unsupported friendship action' using errcode='22023';
end;$$;
revoke all on function public.orbit_friend_action(text,uuid,uuid) from public,anon;
grant execute on function public.orbit_friend_action(text,uuid,uuid) to authenticated;

create function public.orbit_message_activity() returns trigger
language plpgsql security definer set search_path='' as $$
declare recipient record;entry record;actor uuid:=auth.uid();emoji text;
begin
 if new.deleted_at is not null or new.type='call' then return new;end if;
 if tg_op='INSERT' then
  for recipient in select user_id from public.orbit_push_message_recipients(new.id) loop
   perform public.orbit_emit_activity(recipient.user_id,new.sender_id,'message',
    case new.type when 'image' then 'sent a photo' when 'video' then 'sent a video' when 'sticker' then 'sent a sticker' when 'gif' then 'sent a GIF' when 'audio' then 'sent audio' else 'sent a message' end,
    jsonb_build_object('room',new.room,'message',new.id),'message:'||new.id::text);
  end loop;
 elsif new.reactions is distinct from old.reactions and actor is not null and actor<>new.sender_id then
  if not public.orbit_is_room_member(new.room,actor) then return new;end if;
  for entry in select * from jsonb_each(case when jsonb_typeof(new.reactions)='object' then new.reactions else '{}'::jsonb end) loop
   if jsonb_typeof(entry.value)='array' and entry.value ? actor::text and not coalesce(old.reactions->entry.key ? actor::text,false) then emoji:=entry.key;exit;end if;
  end loop;
  if emoji is not null then
   perform public.orbit_emit_activity(new.sender_id,actor,'reaction','reacted '||left(emoji,32)||' to your message',jsonb_build_object('room',new.room,'message',new.id),
    'reaction:'||new.id::text||':'||actor::text||':'||left(emoji,32)||':'||to_char(now(),'YYYYMMDDHH24MI'));
  end if;
 end if;
 return new;
end;$$;
revoke all on function public.orbit_message_activity() from public,anon,authenticated;
create trigger orbit_message_activity after insert or update on public.messages for each row execute function public.orbit_message_activity();

create function public.orbit_activity_feed(before_id bigint default null,category text default 'all',person uuid default null)
returns jsonb language sql stable security definer set search_path='' as $$
 select jsonb_build_object('unread',(select count(*) from public.orbit_activity where user_id=auth.uid() and read_at is null),
 'events',coalesce((select jsonb_agg(e order by e.id::bigint desc) from (
  select a.id::text,a.actor_id,a.kind,a.body,a.target,a.created_at,a.read_at,
    coalesce(p.display_name,'Orbit user') as actor_name,p.dp_url,
    (select coalesce(x.display_name,'Orbit user') from public.user_presence x where x.user_id::text=a.target->>'person') as person_name
  from public.orbit_activity a left join public.user_presence p on p.user_id=a.actor_id
  where a.user_id=auth.uid() and (before_id is null or a.id<before_id)
  and (person is null or a.actor_id=person)
  and (category='all' or category='unread' and a.read_at is null or category='messages' and a.kind='message'
    or category='reactions' and a.kind='reaction' or category='friends' and a.kind in('friend_request','friend_sent','friend_accepted','friend_declined','unfriend')
    or category='alerts' and a.kind in('alert','alert_sent'))
  order by a.id desc limit 50
 ) e),'[]'::jsonb));
$$;
create function public.orbit_activity_read(through_id bigint) returns void
language sql security definer set search_path='' as $$
 update public.orbit_activity set read_at=now() where user_id=auth.uid() and id<=through_id and read_at is null;
$$;
create function public.orbit_activity_read_one(event_id bigint) returns void
language sql security definer set search_path='' as $$
 update public.orbit_activity set read_at=now() where user_id=auth.uid() and id=event_id and read_at is null;
$$;
create function public.orbit_activity_people(query text) returns table(user_id uuid,display_name text,username text,dp_url text)
language sql stable security definer set search_path='' as $$
 select p.user_id,coalesce(p.display_name,u.username,'Orbit user')::text,u.username::text,p.dp_url::text
 from public.user_presence p left join public.user_profiles u on u.user_id=p.user_id
 where auth.uid() is not null and p.user_id<>auth.uid() and char_length(trim(query)) between 2 and 60
 and not public.orbit_pair_blocked(auth.uid(),p.user_id)
 and (p.display_name ilike '%'||replace(replace(replace(trim(query),'%',''),'_',''),'\','')||'%'
 or u.username ilike '%'||replace(replace(replace(trim(query),'%',''),'_',''),'\','')||'%')
 order by p.display_name,p.user_id limit 20;
$$;
create function public.orbit_friend_lookup(query text) returns table(user_id uuid,display_name text)
language sql stable security definer set search_path='' as $$
 select p.user_id,coalesce(p.display_name,u.username,'Orbit user')::text from public.user_presence p
 left join public.user_profiles u on u.user_id=p.user_id
 where auth.uid() is not null and p.user_id<>auth.uid() and char_length(trim(query)) between 2 and 254
 and not public.orbit_pair_blocked(auth.uid(),p.user_id)
 and (lower(p.email)=lower(trim(query)) or lower(u.username)=lower(trim(leading '@' from trim(query)))) limit 2;
$$;
revoke all on function public.orbit_friend_lookup(text) from public,anon;
grant execute on function public.orbit_friend_lookup(text) to authenticated;
create function public.orbit_send_alert(person uuid,content text,mutation uuid) returns void
language plpgsql security definer set search_path='' as $$
declare actor uuid:=auth.uid();
begin
 if actor is null or person is null or person=actor or mutation is null or char_length(trim(content)) not between 1 and 240 then raise exception 'Choose a person and write 1–240 characters' using errcode='22023';end if;
 perform pg_catalog.pg_advisory_xact_lock(732023,pg_catalog.hashtext(actor::text));
 if public.orbit_pair_blocked(actor,person) or not exists(select 1 from public.user_presence where user_id=person) then raise insufficient_privilege;end if;
 if exists(select 1 from public.orbit_activity where user_id=person and actor_id=actor and dedupe='alert:'||mutation::text) then return;end if;
 if exists(select 1 from public.orbit_activity where actor_id=actor and user_id=person and kind='alert' and created_at>now()-interval '30 seconds')
 or (select count(*) from public.orbit_activity where actor_id=actor and kind='alert' and created_at>now()-interval '1 hour')>=10 then
  raise exception 'Alert limit reached. Please wait before sending again.' using errcode='P0001';end if;
 perform public.orbit_emit_activity(person,actor,'alert',trim(content),jsonb_build_object('person',actor),'alert:'||mutation::text);
 perform public.orbit_emit_activity(actor,actor,'alert_sent',trim(content),jsonb_build_object('person',person),'alert:'||mutation::text);
end;$$;
revoke all on function public.orbit_activity_feed(bigint,text,uuid),public.orbit_activity_read(bigint),public.orbit_activity_read_one(bigint),public.orbit_activity_people(text),public.orbit_send_alert(uuid,text,uuid) from public,anon;
grant execute on function public.orbit_activity_feed(bigint,text,uuid),public.orbit_activity_read(bigint),public.orbit_activity_read_one(bigint),public.orbit_activity_people(text),public.orbit_send_alert(uuid,text,uuid) to authenticated;
do $$ begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') then alter publication supabase_realtime add table public.orbit_activity;end if;
end;$$;
notify pgrst,'reload schema';
commit;
