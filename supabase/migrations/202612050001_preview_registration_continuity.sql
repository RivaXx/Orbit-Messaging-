begin;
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
 token=excluded.token,silent=excluded.silent,muted_rooms=excluded.muted_rooms,previews=case when existing.user_id=excluded.user_id and existing.binding=excluded.binding then existing.previews else false end,
 preview_public_key=case when existing.user_id=excluded.user_id and existing.binding=excluded.binding then existing.preview_public_key else null end,
 preview_signature=case when existing.user_id=excluded.user_id and existing.binding=excluded.binding then existing.preview_signature else null end,updated_at=now();
 return true;
end;$$;
notify pgrst, 'reload schema';
commit;
