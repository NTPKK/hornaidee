-- Keep provenance with each listing; no membership or access-policy changes.
begin;
alter table public.dorms add column if not exists source_metadata jsonb not null default '{}'::jsonb;
notify pgrst, 'reload schema';
commit;
