begin;
-- All terminal paths (including native decline and expiry) own the same log.
create or replace function public.orbit_sync_call_history()
returns trigger language plpgsql security definer set search_path='' as $$
begin
 if new.state in ('ended','declined','missed','failed') then
  update public.messages set text='Voice call · '||case
   when new.connected_at is not null then greatest(0,floor(extract(epoch from(coalesce(new.ended_at,now())-new.connected_at))))::bigint||' seconds'
   else new.state end,updated_at=now()
  where id=new.id and type='call' and sender_id=new.caller_id and room=new.room;
 end if;
 return new;
end $$;
revoke all on function public.orbit_sync_call_history() from public,anon,authenticated;
drop trigger if exists orbit_sync_call_history on public.orbit_calls;
create trigger orbit_sync_call_history after update of state,ended_at,connected_at on public.orbit_calls
for each row execute function public.orbit_sync_call_history();
update public.orbit_calls set state='missed',ended_at=coalesce(ended_at,now())
where state='ringing' and created_at<now()-interval '45 seconds';
-- Repair only structured call records, preserving chats and encrypted content.
update public.messages m set text='Voice call · '||case
 when c.connected_at is not null and c.ended_at is not null then greatest(0,floor(extract(epoch from(c.ended_at-c.connected_at))))::bigint||' seconds'
 else c.state end,updated_at=now()
from public.orbit_calls c where m.id=c.id and m.type='call' and m.sender_id=c.caller_id and m.room=c.room
 and c.state in ('ended','declined','missed','failed') and (m.text='Voice call' or m.text like 'Voice call · Calling%');
commit;
