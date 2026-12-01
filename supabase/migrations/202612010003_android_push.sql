begin;
-- Tokens and installation proofs are server-private; clients can only call the
-- authenticated registration RPC. A device can change accounts only with its
-- persistent installation proof. Each account binding also has a fresh nonce.
create table if not exists public.orbit_android_push_devices (
 installation_id uuid primary key,
 proof_hash text not null,
 user_id uuid not null references auth.users(id) on delete cascade,
 binding uuid not null,
 revision bigint not null,
 token text not null unique check(length(token) between 20 and 4096),
 previews boolean not null default false,
 silent boolean not null default false,
 muted_rooms text[] not null default '{}',
 updated_at timestamptz not null default now()
);
alter table public.orbit_android_push_devices enable row level security;
revoke all on public.orbit_android_push_devices from public,anon,authenticated;
grant all on public.orbit_android_push_devices to service_role;
create index if not exists orbit_android_push_user on public.orbit_android_push_devices(user_id);

create or replace function public.orbit_register_android_push(
 p_installation uuid,p_proof uuid,p_binding uuid,p_token text,p_revision bigint,
 p_silent boolean default false,p_muted text[] default '{}'
) returns boolean language plpgsql security definer set search_path='' as $$
declare owner uuid:=auth.uid(); existing public.orbit_android_push_devices;
 fingerprint text:=encode(sha256(convert_to(p_proof::text,'UTF8')),'hex');
begin
 if owner is null then raise exception 'Sign in first' using errcode='42501';end if;
 if p_installation is null or p_proof is null or p_binding is null or p_token is null
 or length(p_token) not between 20 and 4096 or p_token !~ '^[!-~]+$' or p_revision is null or p_revision not between 1 and 9007199254740991
 or p_muted is null or cardinality(p_muted)>500
 or exists(select 1 from unnest(p_muted) r where r is null or length(r) not between 1 and 160)
 then raise exception 'Invalid device registration' using errcode='22023';end if;
 -- Serialize registration and revocation, including account switches.
 perform pg_advisory_xact_lock(hashtextextended(p_installation::text,83));
 select * into existing from public.orbit_android_push_devices where installation_id=p_installation for update;
 if found and existing.proof_hash<>fingerprint then raise exception 'Device proof mismatch' using errcode='42501';end if;
 if found and existing.revision>p_revision then return false;end if;
 if not found and (select count(*) from public.orbit_android_push_devices where user_id=owner)>=20 then
  raise exception 'Device limit reached. Remove an old installation first.' using errcode='22023';
 end if;
 insert into public.orbit_android_push_devices(installation_id,proof_hash,user_id,binding,revision,token,silent,muted_rooms)
 values(p_installation,fingerprint,owner,p_binding,p_revision,p_token,coalesce(p_silent,false),p_muted)
 on conflict(installation_id) do update set user_id=excluded.user_id,binding=excluded.binding,revision=excluded.revision,
 token=excluded.token,silent=excluded.silent,muted_rooms=excluded.muted_rooms,previews=false,updated_at=now();
 return true;
end;$$;

create or replace function public.orbit_unregister_android_push(p_installation uuid,p_proof uuid,p_revision bigint)
returns boolean language plpgsql security definer set search_path='' as $$
begin
 if auth.uid() is null then raise exception 'Sign in first' using errcode='42501';end if;
 perform pg_advisory_xact_lock(hashtextextended(p_installation::text,83));
 delete from public.orbit_android_push_devices where installation_id=p_installation and user_id=auth.uid() and revision<p_revision
 and proof_hash=encode(sha256(convert_to(p_proof::text,'UTF8')),'hex');
 return true;
end;$$;
revoke all on function public.orbit_register_android_push(uuid,uuid,uuid,text,bigint,boolean,text[]) from public,anon;
revoke all on function public.orbit_unregister_android_push(uuid,uuid,bigint) from public,anon;
grant execute on function public.orbit_register_android_push(uuid,uuid,uuid,text,bigint,boolean,text[]) to authenticated;
grant execute on function public.orbit_unregister_android_push(uuid,uuid,bigint) to authenticated;
commit;
