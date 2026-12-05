begin;
alter table public.orbit_android_push_devices add column if not exists preview_public_key text;
alter table public.orbit_android_push_devices add column if not exists preview_signature text;
alter table public.messages add column if not exists notification_previews jsonb not null default '[]';

create or replace function public.orbit_configure_android_preview(p_installation uuid,p_proof uuid,p_binding uuid,p_revision bigint,p_public_key text,p_previews boolean,p_signature text default null)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Sign in first' using errcode='42501';end if;
 if p_previews is null or p_public_key is null or length(p_public_key) not between 360 and 800 or p_public_key !~ '^[A-Za-z0-9+/=]+$' then raise exception 'Invalid preview key' using errcode='22023';end if;
 if p_previews and (p_signature is null or length(p_signature) not between 100 and 4000) then raise exception 'Sign the notification key first' using errcode='22023';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_installation::text,83));
 update public.orbit_android_push_devices set previews=p_previews,preview_public_key=case when p_previews then p_public_key else null end,preview_signature=case when p_previews then p_signature else null end
 where installation_id=p_installation and user_id=auth.uid() and binding=p_binding and revision=p_revision
 and proof_hash=encode(sha256(convert_to(p_proof::text,'UTF8')),'hex');
 return found;
end $$;
create or replace function public.orbit_notification_preview_keys(chat_room text)
returns table(user_id uuid,installation_id uuid,binding uuid,public_key text,signature text)
language plpgsql stable security definer set search_path='' as $$
declare members uuid[];
begin
 members:=public.orbit_encryption_members_for(chat_room,auth.uid());
 return query select d.user_id,d.installation_id,d.binding,d.preview_public_key,d.preview_signature from public.orbit_android_push_devices d
 where d.user_id=any(members) and d.previews and d.preview_public_key is not null
 and d.updated_at>now()-interval '45 days' and not chat_room=any(d.muted_rooms)
 order by d.updated_at desc limit 80;
end $$;
revoke all on function public.orbit_configure_android_preview(uuid,uuid,uuid,bigint,text,boolean,text) from public,anon;
revoke all on function public.orbit_notification_preview_keys(text) from public,anon;
grant execute on function public.orbit_configure_android_preview(uuid,uuid,uuid,bigint,text,boolean,text) to authenticated;
grant execute on function public.orbit_notification_preview_keys(text) to authenticated;

create or replace function public.orbit_validate_notification_previews()
returns trigger language plpgsql set search_path='' as $$
declare box jsonb;
begin
 if jsonb_typeof(new.notification_previews)<>'array' or jsonb_array_length(new.notification_previews)>80 or octet_length(new.notification_previews::text)>150000 then raise exception 'Invalid notification envelopes';end if;
 if tg_op='UPDATE' and new.notification_previews is distinct from old.notification_previews then raise exception 'Notification envelopes are immutable';end if;
 for box in select value from jsonb_array_elements(new.notification_previews) loop
  if jsonb_typeof(box)<>'object' or box->>'v' is distinct from '1' or not box ?& array['u','i','b','k','n','c']
   or (box-array['v','u','i','b','k','n','c'])<>'{}'::jsonb
   or coalesce(box->>'u','') !~ '^[0-9a-f-]{36}$' or coalesce(box->>'i','') !~ '^[0-9a-f-]{36}$' or coalesce(box->>'b','') !~ '^[0-9a-f-]{36}$'
   or length(coalesce(box->>'k',''))<>344 or length(coalesce(box->>'n',''))<>16 or length(coalesce(box->>'c','')) not between 24 and 3000
   or (box->>'k') !~ '^[A-Za-z0-9+/=]+$' or (box->>'n') !~ '^[A-Za-z0-9+/=]+$' or (box->>'c') !~ '^[A-Za-z0-9+/=]+$'
  then raise exception 'Invalid encrypted notification envelope';end if;
 end loop;
 return new;
end $$;
drop trigger if exists orbit_validate_notification_previews on public.messages;
create trigger orbit_validate_notification_previews before insert or update on public.messages for each row execute function public.orbit_validate_notification_previews();
commit;
