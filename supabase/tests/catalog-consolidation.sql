-- Run inside a transaction after the consolidation migration. No member rows are created.
set local role anon;
do $read$ begin
 if not exists(select 1 from public.dorms where catalog_status='mapped') then raise exception 'Anonymous mapped read failed'; end if;
 if has_table_privilege(current_user,'public.dorms','INSERT') or has_table_privilege(current_user,'public.dorms','UPDATE') then raise exception 'Anonymous catalog writes allowed'; end if;
end $read$;
reset role;

select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $write$ declare mapped_id text; begin
 if auth.uid() is distinct from '00000000-0000-4000-8000-000000000001'::uuid then raise exception 'Test owner context was not established'; end if;
 select id into strict mapped_id from public.dorms where catalog_status='mapped' order by id limit 1;
 begin
  insert into public.favorites(user_id,dorm_id) values(auth.uid(),mapped_id);
  raise exception 'Mapped favorite was accepted';
 exception when insufficient_privilege then null; end;
 begin
  perform 1 from catalog_archive.housing_places_20261118 limit 1;
  raise exception 'Private backup is readable by app users';
 exception when insufficient_privilege then null; end;
end $write$;
reset role;
