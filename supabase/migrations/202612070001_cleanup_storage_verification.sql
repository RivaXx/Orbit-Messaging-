-- Installs cleanup controls only. Does not run a cleanup or modify any Notes row.
begin;
alter table public.orbit_cleanup_jobs add column if not exists legacy_messages bigint not null default 0;
alter table public.orbit_cleanup_jobs add column if not exists metadata_rows bigint not null default 0;
alter table public.orbit_cleanup_objects add column if not exists bytes bigint not null default 0;
create table if not exists public.orbit_cleanup_previews(
 id uuid primary key default gen_random_uuid(),actor uuid not null,
 cutoff timestamptz not null default now(),expires_at timestamptz not null default now()+interval '10 minutes',
 job_id uuid references public.orbit_cleanup_jobs(id)
);
create table if not exists public.orbit_cleanup_note_protection(bucket text not null,path text not null,primary key(bucket,path));
create table if not exists public.orbit_cleanup_profile_protection(bucket text not null,path text not null,primary key(bucket,path));
alter table public.orbit_cleanup_previews enable row level security;
alter table public.orbit_cleanup_note_protection enable row level security;
alter table public.orbit_cleanup_profile_protection enable row level security;
revoke all on public.orbit_cleanup_previews,public.orbit_cleanup_note_protection,public.orbit_cleanup_profile_protection from public,anon,authenticated;
grant all on public.orbit_cleanup_previews,public.orbit_cleanup_note_protection,public.orbit_cleanup_profile_protection to service_role;

create or replace function public.orbit_cleanup_size(metadata jsonb) returns bigint
language sql immutable set search_path='' as $$
 select case when metadata->>'size' ~ '^[0-9]+$' then least((metadata->>'size')::numeric,9223372036854775807)::bigint else 0 end;
$$;
-- Read-only extraction; covers current, archived, trashed and historical Notes.
-- Own Notes attachment bucket is NEVER eligible, regardless of references.
create or replace function public.orbit_cleanup_note_refs(doc jsonb)
returns table(bucket text,path text) language plpgsql immutable set search_path='' as $$
declare item jsonb; match text[]; raw text; decoded text;
begin
 for item in select jsonb_path_query(doc,'$.**') loop
  if jsonb_typeof(item)='object' and jsonb_typeof(item->'storage_path')='string' then
   bucket:=coalesce(item->>'storage_bucket','chat-assets');path:=item->>'storage_path';
   if bucket in('chat-assets','voice-notes','files','uploads','orbit-view-once') and path<>'' then return next;end if;
  end if;
 end loop;
 raw:=replace(replace(doc::text,chr(92)||'/','/'),chr(92)||'/','/');
 for match in select regexp_matches(raw,'/storage/v1/object/(?:public|sign|authenticated)/(chat-assets|voice-notes|files|uploads|orbit-view-once)/([^[:space:]"<>\\]+)','g') loop
  bucket:=match[1];decoded:=public.orbit_cleanup_url_path('https://dhtbiggamuwoqurguhib.supabase.co/storage/v1/object/public/'||bucket||'/'||match[2],bucket);
  if decoded is not null and decoded<>'' then path:=decoded;return next;path:=rtrim(decoded,').,;]');if path<>decoded and path<>'' then return next;end if;end if;
 end loop;
end $$;
create or replace function public.orbit_cleanup_refresh_note_protection() returns void
language plpgsql security definer set search_path='' as $$
begin
 -- Keep already observed references conservatively, including history that may
 -- subsequently rotate out. This table stores paths, never private note text.
 insert into public.orbit_cleanup_note_protection(bucket,path)
 select r.bucket,r.path from (
  select to_jsonb(n) doc from public.secure_notes n
  union all select v.note from public.orbit_note_versions v
  union all select c.note from public.orbit_note_changes c where c.note is not null
 ) documents cross join lateral public.orbit_cleanup_note_refs(documents.doc) r on conflict do nothing;
 insert into public.orbit_cleanup_profile_protection(bucket,path)
 select b.bucket,public.orbit_cleanup_url_path(p.url,b.bucket)
 from public.orbit_cleanup_protected_urls() p cross join unnest(array['chat-assets','voice-notes','files','uploads','orbit-view-once']) b(bucket)
 where public.orbit_cleanup_url_path(p.url,b.bucket) is not null on conflict do nothing;
end $$;
create or replace function public.orbit_cleanup_object_protected(bucket text,path text,cutoff timestamptz)
returns boolean language plpgsql stable security definer set search_path='' as $$
begin
 if bucket not in('chat-assets','voice-notes','files','uploads','orbit-view-once')
  or path ~* '(^|/)(avatars?|profiles?|profile-pictures|group-avatars|notes|note-media|note-attachments|secure-notes)(/|$)' then return true;end if;
 if exists(select 1 from public.orbit_cleanup_note_protection p where p.bucket=orbit_cleanup_object_protected.bucket and p.path=orbit_cleanup_object_protected.path) then return true;end if;
 if exists(select 1 from public.orbit_cleanup_profile_protection p where p.bucket=orbit_cleanup_object_protected.bucket and p.path=orbit_cleanup_object_protected.path) then return true;end if;
 if exists(select 1 from public.orbit_chat_object_refs r join public.messages m on m.id=r.message_id where m.created_at>=cutoff and r.bucket=orbit_cleanup_object_protected.bucket and r.path=orbit_cleanup_object_protected.path) then return true;end if;
 if exists(select 1 from public."Messaging" m where m.created_at>=cutoff and public.orbit_cleanup_url_path(m.file_url::text,bucket)=path) then return true;end if;
 if exists(select 1 from public.personal_chat_messages m cross join lateral public.orbit_cleanup_note_refs(to_jsonb(m)) r where m.created_at>=cutoff and r.bucket=orbit_cleanup_object_protected.bucket and r.path=orbit_cleanup_object_protected.path) then return true;end if;
 return false;
end $$;

create or replace function public.orbit_cleanup_inventory(reference_time timestamptz default now()) returns jsonb
language plpgsql security definer set search_path='' as $$
declare report jsonb; current_job jsonb;
begin
 perform public.orbit_cleanup_refresh_note_protection();
 select coalesce(jsonb_agg(x order by x.bucket),'[]'::jsonb) into report from (
  select o.bucket_id bucket,count(*) files,coalesce(sum(public.orbit_cleanup_size(o.metadata)),0) bytes,
   count(*) filter(where o.created_at<reference_time and coalesce(o.updated_at,o.created_at)<reference_time and not public.orbit_cleanup_object_protected(o.bucket_id,o.name,reference_time)) eligible_files,
   coalesce(sum(public.orbit_cleanup_size(o.metadata)) filter(where o.created_at<reference_time and coalesce(o.updated_at,o.created_at)<reference_time and not public.orbit_cleanup_object_protected(o.bucket_id,o.name,reference_time)),0) eligible_bytes
  from storage.objects o group by o.bucket_id
 ) x;
 select to_jsonb(j) into current_job from public.orbit_cleanup_jobs j where j.finished_at is null order by j.created_at desc limit 1;
 return jsonb_build_object('cutoff',reference_time,'buckets',report,
  'messages',(select count(*) from public.messages where created_at<reference_time),
  'legacy_messages',(select count(*) from public."Messaging" where created_at<reference_time)+(select count(*) from public.personal_chat_messages where created_at<reference_time),
  'schedules',(select count(*) from public.orbit_scheduled_messages where created_at<reference_time),
  'notes_protected',true,'database_bytes',pg_database_size(current_database()),'active_job',current_job);
end $$;
create or replace function public.orbit_prepare_cleanup(actor_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare preview public.orbit_cleanup_previews; report jsonb;
begin
 if actor_id is null or not exists(select 1 from auth.users where id=actor_id and lower(email)='rivaldo.a.rodrigues@gmail.com' and email_confirmed_at is not null) then raise exception 'Verified primary administrator required' using errcode='42501';end if;
 delete from public.orbit_cleanup_previews where expires_at<now();
 insert into public.orbit_cleanup_previews(actor) values(actor_id) returning * into preview;
 report:=public.orbit_cleanup_inventory(preview.cutoff);
 return report||jsonb_build_object('preview_id',preview.id,'expires_at',preview.expires_at);
end $$;
-- Same historical cutoff semantics as the existing cleanup. Notes tables,
-- reminders, shares, versions, memberships and attachment buckets are excluded.
create or replace function public.orbit_begin_cleanup(job_mode text default 'all',requested_cutoff timestamptz default now())
returns public.orbit_cleanup_jobs language plpgsql security definer set search_path='' as $$
declare job public.orbit_cleanup_jobs; n bigint; legacy_count bigint:=0; metadata_count bigint:=0;
begin
 perform pg_advisory_xact_lock(716042014);
 select * into job from public.orbit_cleanup_jobs where finished_at is null;
 if found then return job;end if;
 if job_mode not in('all','older') or requested_cutoff is null then raise exception 'Invalid cleanup scope';end if;
 perform public.orbit_cleanup_refresh_note_protection();
 insert into public.orbit_cleanup_jobs(cutoff,mode) values(least(requested_cutoff,now()),job_mode) returning * into job;
 insert into public.orbit_cleanup_objects(job_id,object_id,bucket,path,bytes)
 select job.id,o.id,o.bucket_id,o.name,public.orbit_cleanup_size(o.metadata) from storage.objects o
 where o.created_at<job.cutoff and coalesce(o.updated_at,o.created_at)<job.cutoff and not public.orbit_cleanup_object_protected(o.bucket_id,o.name,job.cutoff);
 get diagnostics n=row_count;update public.orbit_cleanup_jobs set files=n where id=job.id;
 delete from public.orbit_notification_outbox where kind='message' and source_id in(select id::text from public.messages where created_at<job.cutoff);
 delete from public.orbit_scheduled_messages where created_at<job.cutoff;
 get diagnostics n=row_count;update public.orbit_cleanup_jobs set schedules=n where id=job.id;
 delete from public.pinned_messages p where exists(select 1 from public.messages m where m.id::text=p.message_id::text and m.created_at<job.cutoff)
 or (p.pinned_at<job.cutoff and not exists(select 1 from public.messages m where m.id::text=p.message_id::text and m.created_at>=job.cutoff));get diagnostics metadata_count=row_count;
 delete from public.reactions r where exists(select 1 from public.messages m where m.id::text=r.msg_id::text and m.created_at<job.cutoff)
 or (r.created_at<job.cutoff and not exists(select 1 from public.messages m where m.id::text=r.msg_id::text and m.created_at>=job.cutoff));get diagnostics n=row_count;metadata_count:=metadata_count+n;
 delete from public.personal_chat_messages where created_at<job.cutoff;get diagnostics legacy_count=row_count;
 delete from public."Messaging" where created_at<job.cutoff;get diagnostics n=row_count;legacy_count:=legacy_count+n;
 delete from public.messages where created_at<job.cutoff;get diagnostics n=row_count;
 update public.orbit_cleanup_jobs set messages=n,legacy_messages=legacy_count,metadata_rows=metadata_count where id=job.id returning * into job;
 update public.orbit_cleanup_settings set cleared_before=greatest(cleared_before,job.cutoff) where id;
 return job;
end $$;
create or replace function public.orbit_begin_reviewed_cleanup(preview_key uuid,actor_id uuid) returns public.orbit_cleanup_jobs
language plpgsql security definer set search_path='' as $$
declare preview public.orbit_cleanup_previews; job public.orbit_cleanup_jobs;
begin
 select * into preview from public.orbit_cleanup_previews where id=preview_key and actor=actor_id and expires_at>now() for update;
 if not found then raise exception 'Review expired. Refresh the storage preview and confirm again.';end if;
 if not exists(select 1 from auth.users where id=actor_id and lower(email)='rivaldo.a.rodrigues@gmail.com' and email_confirmed_at is not null) then raise exception 'Verified primary administrator required' using errcode='42501';end if;
 if preview.job_id is not null then select * into job from public.orbit_cleanup_jobs where id=preview.job_id;return job;end if;
 job:=public.orbit_begin_cleanup('all',preview.cutoff);
 update public.orbit_cleanup_previews set job_id=job.id where id=preview.id;
 return job;
end $$;
create or replace function public.orbit_cleanup_batch(job_key uuid,lease_key uuid) returns setof public.orbit_cleanup_objects
language plpgsql security definer set search_path='' as $$
declare cutoff_time timestamptz;
begin
 select cutoff into cutoff_time from public.orbit_cleanup_jobs where id=job_key and finished_at is null for update;
 if not found then return;end if;
 perform public.orbit_cleanup_refresh_note_protection();
 update public.orbit_cleanup_objects q set state='protected',lease=null,lease_until=null where q.job_id=job_key and q.state='pending' and (q.lease_until is null or q.lease_until<now())
 and (public.orbit_cleanup_object_protected(q.bucket,q.path,cutoff_time) or exists(select 1 from storage.objects o where o.bucket_id=q.bucket and o.name=q.path and (o.id<>q.object_id or coalesce(o.updated_at,o.created_at)>=cutoff_time)));
 return query update public.orbit_cleanup_objects q set lease=lease_key,lease_until=now()+interval '60 seconds'
 where q.id in(select x.id from public.orbit_cleanup_objects x where x.job_id=job_key and x.state='pending' and (x.lease_until is null or x.lease_until<now()) order by x.id limit 100 for update skip locked) returning q.*;
end $$;
create or replace function public.orbit_finish_cleanup_batch(job_key uuid,lease_key uuid,removed_keys bigint[]) returns void
language sql security definer set search_path='' as $$
 -- Successful HTTP alone is insufficient: metadata must actually be absent.
 update public.orbit_cleanup_objects q set state='removed',lease=null,lease_until=null
 where q.job_id=job_key and q.lease=lease_key and q.id=any(removed_keys)
 and not exists(select 1 from storage.objects o where o.bucket_id=q.bucket and o.name=q.path);
 update public.orbit_cleanup_objects set lease=null,lease_until=null where job_id=job_key and lease=lease_key;
$$;
create or replace function public.orbit_cleanup_pending_keys(job_key uuid,object_keys bigint[]) returns bigint
language sql stable security definer set search_path='' as $$
 select count(*) from public.orbit_cleanup_objects where job_id=job_key and id=any(object_keys) and state='pending';
$$;
create or replace function public.orbit_cleanup_job_status(job_key uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare job public.orbit_cleanup_jobs; pending bigint; removed bigint; protected_count bigint; removed_bytes numeric;
begin
 select * into job from public.orbit_cleanup_jobs where id=job_key for update;if not found then raise exception 'Cleanup job not found';end if;
 select count(*) filter(where state='pending'),count(*) filter(where state='removed'),count(*) filter(where state='protected'),coalesce(sum(bytes) filter(where state='removed'),0)
 into pending,removed,protected_count,removed_bytes from public.orbit_cleanup_objects where job_id=job_key;
 if pending=0 then update public.orbit_cleanup_jobs set finished_at=coalesce(finished_at,now()) where id=job_key;end if;
 return jsonb_build_object('job_id',job.id,'cutoff',job.cutoff,'messages',job.messages,'legacy_messages',job.legacy_messages,'metadata_rows',job.metadata_rows,'schedules',job.schedules,'total_files',job.files,'files',removed,'removed_bytes',removed_bytes,'protected_files',protected_count,'pending',pending,'complete',pending=0,'notes_protected',true);
end $$;
revoke all on function public.orbit_cleanup_size(jsonb),public.orbit_cleanup_note_refs(jsonb),public.orbit_cleanup_refresh_note_protection(),public.orbit_cleanup_inventory(timestamptz),public.orbit_prepare_cleanup(uuid),public.orbit_begin_reviewed_cleanup(uuid,uuid),public.orbit_cleanup_pending_keys(uuid,bigint[]) from public,anon,authenticated;
grant execute on function public.orbit_cleanup_size(jsonb),public.orbit_cleanup_note_refs(jsonb),public.orbit_cleanup_refresh_note_protection(),public.orbit_cleanup_inventory(timestamptz),public.orbit_prepare_cleanup(uuid),public.orbit_begin_reviewed_cleanup(uuid,uuid),public.orbit_cleanup_pending_keys(uuid,bigint[]) to service_role;
notify pgrst,'reload schema';
commit;
