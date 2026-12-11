begin;
alter table public.messages add column if not exists expires_in integer;
alter table public.messages drop constraint if exists orbit_countdown_duration;
alter table public.messages add constraint orbit_countdown_duration check(expires_in is null or expires_in between 10 and 2592000);
alter table public.orbit_scheduled_messages add column if not exists timer_started_at timestamptz not null default now();
alter table public.orbit_scheduled_messages add column if not exists timer_revision integer not null default 1;
create or replace function public.orbit_schedule_countdown_guard() returns trigger
language plpgsql set search_path='' as $$
declare ttl integer;
begin
 if new.e2ee_envelope is not null then
  ttl:=(new.e2ee_envelope->>'expires_in')::integer;
  if ttl is not null and (ttl<10 or ttl>2592000 or new.e2ee_envelope->>'e2ee_expires' is distinct from 'true') then raise exception 'Invalid message timer';end if;
 end if;
 return new;
end $$;
revoke all on function public.orbit_schedule_countdown_guard() from public,anon,authenticated;
drop trigger if exists orbit_schedule_timer_guard on public.orbit_scheduled_messages;
create trigger orbit_schedule_timer_guard before insert or update on public.orbit_scheduled_messages for each row execute function public.orbit_schedule_countdown_guard();

-- Runs after the encrypted-content guard. Only a duration is public; titles and
-- message content remain inside the signed encrypted envelope.
create or replace function public.orbit_countdown_guard() returns trigger
language plpgsql set search_path='' as $$
begin
 if tg_op='INSERT' and new.expires_in is not null then
  if new.e2ee_version is distinct from 1 or not coalesce(new.e2ee_expires,false) then raise exception 'Countdown requires encryption';end if;
  new.created_at:=now();new.expires_at:=now()+make_interval(secs=>new.expires_in);
 elsif tg_op='UPDATE' and (new.expires_in is distinct from old.expires_in or new.expires_at is distinct from old.expires_at) then
  raise exception 'Message countdown cannot be changed';
 end if;
 return new;
end $$;
revoke all on function public.orbit_countdown_guard() from public,anon,authenticated;
drop trigger if exists orbit_zz_countdown on public.messages;
create trigger orbit_zz_countdown before insert or update on public.messages for each row execute function public.orbit_countdown_guard();

create or replace function public.orbit_deliver_countdown(schedule_id uuid) returns boolean
language plpgsql security definer set search_path='' as $$
declare job public.orbit_scheduled_messages;peer uuid;envelope jsonb;
begin
 select * into job from public.orbit_scheduled_messages where id=schedule_id for update;
 if not found or job.status<>'pending' or job.scheduled_at>now() then return false;end if;
 envelope:=job.e2ee_envelope;
 if envelope is null then raise exception 'Reschedule this legacy message with encryption';end if;
 peer:=public.orbit_direct_peer(job.room,job.sender_id);
 if not (job.room='self_'||job.sender_id::text or public.orbit_is_room_member(job.room,job.sender_id))
  or (peer is not null and public.orbit_pair_blocked(job.sender_id,peer)) then raise exception 'Conversation unavailable';end if;
 perform public.orbit_validate_encrypted_envelope(job.text,job.sender_id,envelope->>'e2ee_sender_fingerprint',array(select jsonb_array_elements_text(envelope->'e2ee_recipients'))::uuid[],job.room);
 insert into public.messages(id,room,sender_id,username,text,type,e2ee_version,e2ee_revision,e2ee_sender_fingerprint,e2ee_recipients,e2ee_expires,expires_in,notification_previews)
 values(job.id,job.room,job.sender_id,coalesce((select first_name from public.user_profiles where user_id=job.sender_id limit 1),'Orbit user'),job.text,'encrypted',1,1,envelope->>'e2ee_sender_fingerprint',array(select jsonb_array_elements_text(envelope->'e2ee_recipients'))::uuid[],coalesce((envelope->>'e2ee_expires')::boolean,false),(envelope->>'expires_in')::integer,coalesce(envelope->'notification_previews','[]'::jsonb))
 on conflict(id) do nothing;
 -- A retry of the same request cannot create a duplicate delivery.
 if not exists(select 1 from public.messages where id=job.id and sender_id=job.sender_id and room=job.room and text=job.text) then raise exception 'Delivery identity conflict';end if;
 update public.orbit_scheduled_messages set status='sent',sent_at=now(),error=null where id=job.id;
 return true;
end $$;
revoke all on function public.orbit_deliver_countdown(uuid) from public,anon,authenticated;

create or replace function public.orbit_dispatch_schedules() returns integer
language plpgsql security definer set search_path='' as $$
declare job record;sent integer:=0;
begin
 for job in select id from public.orbit_scheduled_messages where status='pending' and scheduled_at<=now() order by scheduled_at limit 100 for update skip locked loop
  begin
   if public.orbit_deliver_countdown(job.id) then sent:=sent+1;end if;
  exception when others then
   update public.orbit_scheduled_messages set status='failed',error='Delivery failed. Check the conversation, then edit the time to retry.' where id=job.id;
  end;
 end loop;
 return sent;
end $$;
revoke all on function public.orbit_dispatch_schedules() from public,anon,authenticated;

create or replace function public.orbit_update_countdown(schedule_id uuid,expected_version integer,send_at timestamptz,envelope jsonb default null,send_now boolean default false)
returns uuid language plpgsql security definer set search_path='' as $$
declare job public.orbit_scheduled_messages;peer uuid;
begin
 select * into job from public.orbit_scheduled_messages where id=schedule_id for update;
 if auth.uid() is null or not found or job.sender_id<>auth.uid() or job.status not in('pending','failed') then raise exception 'Schedule is unavailable' using errcode='42501';end if;
 if job.timer_revision<>expected_version then raise exception 'Schedule changed. Refresh and retry.' using errcode='40001';end if;
 if not send_now and (send_at is null or send_at<=now() or send_at>now()+interval '1 year') then raise exception 'Choose a future time within one year';end if;
 if envelope is not null then
  if envelope->>'id' is distinct from job.id::text or envelope->>'room' is distinct from job.room or envelope->>'sender_id' is distinct from auth.uid()::text
   or envelope->>'type' is distinct from 'encrypted' or envelope->>'e2ee_version' is distinct from '1' or envelope->>'e2ee_revision' is distinct from '1'
   or jsonb_array_length(coalesce(envelope->'attachments','[]'))<>0 then raise exception 'Invalid encrypted schedule';end if;
  perform public.orbit_validate_encrypted_envelope(envelope->>'text',auth.uid(),envelope->>'e2ee_sender_fingerprint',array(select jsonb_array_elements_text(envelope->'e2ee_recipients'))::uuid[],job.room);
 end if;
 peer:=public.orbit_direct_peer(job.room,job.sender_id);
 if not (job.room='self_'||job.sender_id::text or public.orbit_is_room_member(job.room,job.sender_id)) or (peer is not null and public.orbit_pair_blocked(job.sender_id,peer)) then raise exception 'Conversation unavailable';end if;
 update public.orbit_scheduled_messages set e2ee_envelope=coalesce(envelope,e2ee_envelope),text=coalesce(envelope->>'text',text),scheduled_at=case when send_now then now() else send_at end,timer_started_at=now(),timer_revision=timer_revision+1,status='pending',error=null where id=job.id;
 if send_now then perform public.orbit_deliver_countdown(job.id);end if;
 return job.id;
end $$;
revoke all on function public.orbit_update_countdown(uuid,integer,timestamptz,jsonb,boolean) from public,anon;
grant execute on function public.orbit_update_countdown(uuid,integer,timestamptz,jsonb,boolean) to authenticated;
create or replace function public.orbit_cancel_schedule(schedule_id uuid) returns boolean
language plpgsql security definer set search_path='' as $$
begin
 update public.orbit_scheduled_messages set status='cancelled',timer_revision=timer_revision+1 where id=schedule_id and sender_id=auth.uid() and status in('pending','failed');
 return found;
end $$;

-- The existing encrypted tombstone transaction reaches every device through
-- realtime. Clients also hide content immediately at its absolute deadline.
-- Keep location compatibility and the existing encrypted edit/deletion guards.
create or replace function public.orbit_expire_locations() returns void
language plpgsql security definer set search_path='' as $$
begin
 update public.messages set deleted_at=now(),text='🚫 This message was deleted',attachments=ARRAY[]::text[],reply_to=null
 where (type='location' or e2ee_expires) and expires_at<=now() and deleted_at is null;
end $$;
revoke all on function public.orbit_expire_locations() from public,anon,authenticated;
select cron.schedule('orbit-chat-dispatch','5 seconds','select public.orbit_dispatch_schedules(); select public.orbit_expire_calls();');
select cron.schedule('orbit-expire-locations','5 seconds','select public.orbit_expire_locations();');
do $$begin
 if exists(select 1 from pg_publication where pubname='supabase_realtime') and not exists(select 1 from pg_publication_tables where pubname='supabase_realtime' and schemaname='public' and tablename='orbit_scheduled_messages') then
  alter publication supabase_realtime add table public.orbit_scheduled_messages;
 end if;
end $$;
notify pgrst,'reload schema';
commit;
