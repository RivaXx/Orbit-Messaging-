begin;

create table public.orbit_note_members (
    note_id uuid not null references public.secure_notes(id) on delete cascade,
    recipient uuid not null references auth.users(id) on delete cascade,
    role text not null check (role in ('viewer','editor')),
    created_at timestamptz not null default now(),
    primary key(note_id,recipient)
);
create index orbit_note_members_recipient on public.orbit_note_members(recipient,note_id);
alter table public.orbit_note_members enable row level security;
revoke all on public.orbit_note_members from public,anon,authenticated;

create table public.orbit_shared_note_receipts (
    actor uuid not null references auth.users(id) on delete cascade,
    mutation uuid not null,
    note_id uuid not null references public.secure_notes(id) on delete cascade,
    revision bigint not null,
    primary key(actor,mutation)
);
alter table public.orbit_shared_note_receipts enable row level security;
revoke all on public.orbit_shared_note_receipts from public,anon,authenticated;

-- Only content is shared. Personal reminders, lock envelopes and trash metadata stay private.
create function public.orbit_shared_note_json(n public.secure_notes) returns jsonb
language sql stable set search_path='' as $$
 select jsonb_build_object('id',n.id,'user_id',n.user_id,'title',n.title,'content',n.content,
 'tags',n.tags,'color',n.color,'document',n.document,'attachments',n.attachments,
 'revision',n.revision::text,'updated_at',n.updated_at);
$$;
revoke all on function public.orbit_shared_note_json(public.secure_notes) from public,anon,authenticated;

create function public.orbit_note_access(target_id uuid,member_id uuid,access_role text)
returns void language plpgsql security definer set search_path='' as $$
declare n public.secure_notes;
begin
 select * into n from public.secure_notes where id=target_id for update;
 if auth.uid() is null or n.user_id is distinct from auth.uid() then raise insufficient_privilege; end if;
 if access_role is null then
   delete from public.orbit_note_members where note_id=target_id and recipient=member_id;
   return;
 end if;
 if access_role not in ('viewer','editor') or member_id=auth.uid() or n.lockbox is not null or n.deleted_at is not null then
   raise exception 'Only unlocked active notes can be shared with another account' using errcode='22023';
 end if;
 if not exists(select 1 from public.friends f where f.status='accepted' and
   ((f.user_id=auth.uid() and f.friend_id=member_id) or (f.friend_id=auth.uid() and f.user_id=member_id))) then
   raise exception 'Choose an accepted Orbit friend' using errcode='42501';
 end if;
 insert into public.orbit_note_members(note_id,recipient,role) values(target_id,member_id,access_role)
 on conflict(note_id,recipient) do update set role=excluded.role;
end;
$$;

create function public.orbit_note_collaborators(target_id uuid)
returns table(recipient uuid,role text,display_name text)
language sql stable security definer set search_path='' as $$
 select m.recipient,m.role,coalesce(p.display_name,'Orbit friend')::text
 from public.orbit_note_members m join public.secure_notes n on n.id=m.note_id
 left join public.user_presence p on p.user_id=m.recipient
 where n.id=target_id and n.user_id=auth.uid();
$$;

create function public.orbit_shared_notes()
returns table(note jsonb,role text,owner_name text)
language sql stable security definer set search_path='' as $$
 select public.orbit_shared_note_json(n),m.role,coalesce(p.display_name,'Orbit friend')::text
 from public.orbit_note_members m join public.secure_notes n on n.id=m.note_id
 left join public.user_presence p on p.user_id=n.user_id
 where m.recipient=auth.uid() and n.lockbox is null and n.deleted_at is null
 order by n.updated_at desc;
$$;

create function public.orbit_edit_shared_note(target_id uuid,mutation_id uuid,base_revision bigint,patch jsonb)
returns jsonb language plpgsql security definer set search_path='' as $$
declare n public.secure_notes; prior public.orbit_shared_note_receipts; access_role text;
begin
 if auth.uid() is null or mutation_id is null then raise insufficient_privilege; end if;
 perform pg_catalog.pg_advisory_xact_lock(732021,pg_catalog.hashtext(auth.uid()::text || mutation_id::text));
 select * into n from public.secure_notes where id=target_id for update;
 select role into access_role from public.orbit_note_members where note_id=target_id and recipient=auth.uid();
 if access_role is distinct from 'editor' or n.lockbox is not null or n.deleted_at is not null then raise insufficient_privilege; end if;
 select * into prior from public.orbit_shared_note_receipts where actor=auth.uid() and mutation=mutation_id;
 if found then
   if prior.note_id<>target_id then raise exception 'Mutation belongs to another note' using errcode='22023'; end if;
   return jsonb_build_object('applied',true,'receipt_revision',prior.revision::text,'note',public.orbit_shared_note_json(n));
 end if;
 if jsonb_typeof(patch) is distinct from 'object' or patch-array['title','content']<>'{}'::jsonb
    or jsonb_typeof(patch->'title') is distinct from 'string' or char_length(patch->>'title')>180
    or jsonb_typeof(patch->'content') is distinct from 'string' or char_length(patch->>'content')>50000 then
   raise exception 'Invalid shared note content' using errcode='22023';
 end if;
 if n.revision is distinct from base_revision then
   return jsonb_build_object('applied',false,'note',public.orbit_shared_note_json(n));
 end if;
 update public.secure_notes set title=patch->>'title',content=patch->>'content',document=null,updated_at=now()
 where id=target_id returning * into n;
 insert into public.orbit_shared_note_receipts values(auth.uid(),mutation_id,target_id,n.revision);
 return jsonb_build_object('applied',true,'receipt_revision',n.revision::text,'note',public.orbit_shared_note_json(n));
end;
$$;

create function public.orbit_guard_shared_lock() returns trigger
language plpgsql security definer set search_path='' as $$
begin
 if new.lockbox is not null and exists(select 1 from public.orbit_note_members where note_id=new.id) then
   raise exception 'Remove collaborators before locking this note' using errcode='22023';
 end if;
 return new;
end;
$$;
create trigger orbit_notes_shared_lock before update on public.secure_notes
for each row execute function public.orbit_guard_shared_lock();
revoke all on function public.orbit_guard_shared_lock() from public,anon,authenticated;

-- The bucket remains private. Only assets referenced by an accessible, unlocked note are readable.
create function public.orbit_can_read_shared_note_asset(object_name text) returns boolean
language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.secure_notes n join public.orbit_note_members m on m.note_id=n.id
 where m.recipient=auth.uid() and n.deleted_at is null and n.lockbox is null
 and exists(select 1 from jsonb_array_elements(n.attachments) a where object_name=n.user_id::text || '/' || (a->>'id')));
$$;
revoke all on function public.orbit_can_read_shared_note_asset(text) from public,anon;
grant execute on function public.orbit_can_read_shared_note_asset(text) to authenticated;
drop policy orbit_note_attachments_owner on storage.objects;
create policy orbit_note_attachments_owner on storage.objects as restrictive for select to authenticated
using(bucket_id<>'orbit-note-attachments' or coalesce(name ~ ('^' || auth.uid()::text || '/[a-f0-9-]{36}$'),false)
 or public.orbit_can_read_shared_note_asset(name));
create policy orbit_note_attachments_shared on storage.objects for select to authenticated
using(bucket_id='orbit-note-attachments' and public.orbit_can_read_shared_note_asset(name));

revoke all on function public.orbit_note_access(uuid,uuid,text),public.orbit_note_collaborators(uuid),
 public.orbit_shared_notes(),public.orbit_edit_shared_note(uuid,uuid,bigint,jsonb) from public,anon;
grant execute on function public.orbit_note_access(uuid,uuid,text),public.orbit_note_collaborators(uuid),
 public.orbit_shared_notes(),public.orbit_edit_shared_note(uuid,uuid,bigint,jsonb) to authenticated;
notify pgrst,'reload schema';
commit;
