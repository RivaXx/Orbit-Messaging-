begin;
-- Encrypted reactions never update the legacy plaintext reactions column.
-- Record only actor/parent metadata; the signed reaction contents remain encrypted.
create function public.orbit_encrypted_reaction_activity() returns trigger
language plpgsql security definer set search_path='' as $$
declare parent public.messages;
begin
 if new.kind<>'reaction' or auth.uid() is distinct from new.actor then return new;end if;
 if tg_op='UPDATE' then
  if new.revision=old.revision and new.ciphertext=old.ciphertext then return new;end if;
 end if;
 select * into parent from public.messages where id=new.message_key;
 if not found or parent.deleted_at is not null or parent.sender_id=new.actor
   or not(parent.sender_id=any(new.recipients))
   or not public.orbit_is_room_member(parent.room,new.actor)
   or not public.orbit_is_room_member(parent.room,parent.sender_id) then return new;end if;
 perform public.orbit_emit_activity(parent.sender_id,new.actor,'reaction','updated a reaction to your message',
  jsonb_build_object('room',parent.room,'message',parent.id),
  'encrypted-reaction:'||parent.id::text||':'||new.actor::text||':'||to_char(now(),'YYYYMMDDHH24MI'));
 return new;
end;$$;
revoke all on function public.orbit_encrypted_reaction_activity() from public,anon,authenticated;
create trigger orbit_encrypted_reaction_activity after insert or update on public.orbit_encrypted_events
for each row execute function public.orbit_encrypted_reaction_activity();
commit;
