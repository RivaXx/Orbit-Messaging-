-- Install a reviewed orphan-only cleanup. Never delete chat/Notes rows or
-- storage metadata directly. Actual file removal belongs to the Storage API.
begin;
create table if not exists public.orbit_orphan_reviews(id uuid primary key default gen_random_uuid(),actor uuid not null,cutoff timestamptz not null,expires_at timestamptz not null default now()+interval '10 minutes',confirmed boolean not null default false,lease_until timestamptz);
create table if not exists public.orbit_orphan_objects(review_id uuid references public.orbit_orphan_reviews(id) on delete cascade,bucket text,path text,object_id uuid,updated_at timestamptz,bytes bigint,status text not null default 'pending',primary key(review_id,bucket,path));
alter table public.orbit_orphan_reviews enable row level security;
alter table public.orbit_orphan_objects enable row level security;
revoke all on public.orbit_orphan_reviews,public.orbit_orphan_objects from public,anon,authenticated;
grant all on public.orbit_orphan_reviews,public.orbit_orphan_objects to service_role;
create or replace function public.orbit_orphan_protected_paths() returns table(bucket text,path text)
language sql stable security definer set search_path='' as $$
 select bucket,path from public.orbit_cleanup_note_protection
 union select bucket,path from public.orbit_cleanup_profile_protection
 union select bucket,path from public.orbit_chat_object_refs
 union select b.bucket,public.orbit_cleanup_url_path(m.file_url::text,b.bucket) from public."Messaging" m cross join unnest(array['chat-assets','voice-notes','files','uploads','orbit-view-once']) b(bucket)
 union select r.bucket,r.path from public.personal_chat_messages m cross join lateral public.orbit_cleanup_note_refs(to_jsonb(m)) r;
$$;
revoke all on function public.orbit_orphan_protected_paths() from public,anon,authenticated;
create or replace function public.orbit_orphan_admin(actor_id uuid) returns void
language plpgsql security definer set search_path='' as $$
begin
 if actor_id is distinct from 'dbf4c8c2-af2f-4aea-a317-a63773fb8e6b'::uuid or not exists(select 1 from auth.users where id=actor_id and lower(email)='rivaldo.a.rodrigues@gmail.com' and email_confirmed_at is not null) then raise exception 'Verified primary administrator required' using errcode='42501';end if;
end $$;
create or replace function public.orbit_orphan_report(review_key uuid,actor_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.orbit_orphan_reviews;report jsonb;
begin
 perform public.orbit_orphan_admin(actor_id);
 select * into r from public.orbit_orphan_reviews where id=review_key and actor=actor_id;if not found then raise exception 'Review unavailable';end if;
 select jsonb_build_object('review_id',review_key,'expires_at',r.expires_at,'files',count(*),'bytes',coalesce(sum(bytes),0),'deleted',count(*) filter(where status='deleted'),'removed_bytes',coalesce(sum(bytes) filter(where status='deleted'),0),'protected_files',count(*) filter(where status='protected'),'pending',count(*) filter(where status='pending'),'complete',count(*) filter(where status='pending')=0,'notes_protected',true,'profiles_protected',true) into report from public.orbit_orphan_objects where review_id=review_key;
 return report;
end $$;
create or replace function public.orbit_prepare_orphans(actor_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
declare r public.orbit_orphan_reviews;
begin
 perform public.orbit_orphan_admin(actor_id);
 perform public.orbit_cleanup_refresh_note_protection();
 -- Reconcile the reference index before even offering a deletion review.
 insert into public.orbit_chat_object_refs(message_id,bucket,path)
 select m.id,refs.bucket,refs.path from public.messages m cross join lateral public.orbit_cleanup_attachment_refs(m.attachments) refs on conflict do nothing;
 delete from public.orbit_orphan_reviews where expires_at<now()-interval '7 days';
 insert into public.orbit_orphan_reviews(actor,cutoff) values(actor_id,now()-interval '7 days') returning * into r;
 with protected as materialized(select * from public.orbit_orphan_protected_paths())
 insert into public.orbit_orphan_objects(review_id,bucket,path,object_id,updated_at,bytes)
 select r.id,o.bucket_id,o.name,o.id,coalesce(o.updated_at,o.created_at),public.orbit_cleanup_size(o.metadata) from storage.objects o
 where o.created_at<r.cutoff and coalesce(o.updated_at,o.created_at)<r.cutoff
 and o.bucket_id in('chat-assets','voice-notes','files','uploads','orbit-view-once')
 and o.name !~* '(^|/)(avatars?|profiles?|profile-pictures|group-avatars|notes|note-media|note-attachments|secure-notes)(/|$)'
 and not exists(select 1 from protected p where p.bucket=o.bucket_id and p.path=o.name);
 return public.orbit_orphan_report(r.id,actor_id);
end $$;
create or replace function public.orbit_orphan_batch(review_key uuid,actor_id uuid,confirmation text)
returns table(bucket text,path text) language plpgsql security definer set search_path='' as $$
declare r public.orbit_orphan_reviews;
begin
 perform public.orbit_orphan_admin(actor_id);
 select * into r from public.orbit_orphan_reviews where id=review_key and actor=actor_id for update;
 if not found or r.expires_at<now() then raise exception 'Review expired. Prepare a fresh orphan review.';end if;
 if confirmation is distinct from 'DELETE ABANDONED UPLOADS' then raise exception 'Confirmation required';end if;
 if r.lease_until>now() then return;end if;
 perform public.orbit_cleanup_refresh_note_protection();
 with protected as materialized(select * from public.orbit_orphan_protected_paths())
 update public.orbit_orphan_objects q set status='protected' where q.review_id=review_key and q.status='pending' and
 (q.bucket not in('chat-assets','voice-notes','files','uploads','orbit-view-once') or q.path ~* '(^|/)(avatars?|profiles?|profile-pictures|group-avatars|notes|note-media|note-attachments|secure-notes)(/|$)' or exists(select 1 from protected p where p.bucket=q.bucket and p.path=q.path) or exists(select 1 from storage.objects o where o.bucket_id=q.bucket and o.name=q.path and (o.id<>q.object_id or coalesce(o.updated_at,o.created_at) is distinct from q.updated_at)));
 update public.orbit_orphan_reviews set confirmed=true,lease_until=now()+interval '45 seconds' where id=review_key;
 return query select q.bucket,q.path from public.orbit_orphan_objects q where q.review_id=review_key and q.status='pending' order by q.bucket,q.path limit 50;
end $$;
create or replace function public.orbit_finish_orphans(review_key uuid,actor_id uuid) returns jsonb
language plpgsql security definer set search_path='' as $$
begin
 perform public.orbit_orphan_admin(actor_id);
 if not exists(select 1 from public.orbit_orphan_reviews where id=review_key and actor=actor_id and confirmed) then raise exception 'Review unavailable';end if;
 -- Count bytes as removed only when Storage confirms the object is absent.
 update public.orbit_orphan_objects q set status='deleted' where q.review_id=review_key and q.status='pending' and not exists(select 1 from storage.objects o where o.bucket_id=q.bucket and o.name=q.path);
 update public.orbit_orphan_reviews set lease_until=null where id=review_key;
 return public.orbit_orphan_report(review_key,actor_id);
end $$;
revoke all on function public.orbit_orphan_admin(uuid),public.orbit_orphan_report(uuid,uuid),public.orbit_prepare_orphans(uuid),public.orbit_orphan_batch(uuid,uuid,text),public.orbit_finish_orphans(uuid,uuid) from public,anon,authenticated;
grant execute on function public.orbit_orphan_report(uuid,uuid),public.orbit_prepare_orphans(uuid),public.orbit_orphan_batch(uuid,uuid,text),public.orbit_finish_orphans(uuid,uuid) to service_role;
notify pgrst,'reload schema';
commit;
