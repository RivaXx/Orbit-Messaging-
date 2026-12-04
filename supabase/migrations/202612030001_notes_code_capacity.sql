-- Expand Notes code capacity while retaining ownership, revision and lock checks.
do $$
declare f record; original text; updated text;
begin
 for f in select p.oid from pg_proc p join pg_namespace n on n.oid=p.pronamespace
 where n.nspname='public' and p.proname in ('orbit_apply_note','orbit_apply_note_v2','orbit_apply_note_v3','orbit_edit_shared_note','orbit_protect_note') loop
  original:=pg_get_functiondef(f.oid);
  updated:=regexp_replace(original,'\m50000\M','5000000','g');
  updated:=regexp_replace(updated,'\m1200000\M','32000000','g');
  if updated<>original then execute updated;end if;
 end loop;
end $$;
