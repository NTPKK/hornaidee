-- Integration tests on the real PostgreSQL roles/policies. Every fixture is rolled back.
begin;
insert into public.universities(id,name,short_name) values ('__schema_test_u__','Schema test university','Test');
insert into public.dorms(id,name,type,address,price_min,price_max,primary_university_id,is_sample)
values ('__schema_test_d__','Schema test dorm','dorm','Test address',100,200,'__schema_test_u__',true);
insert into public.dorm_universities(dorm_id,university_id,distance_km) values ('__schema_test_d__','__schema_test_u__',0.125);
set constraints all immediate;

-- Trigger creates the same UUID profile; these are transaction-only Auth fixtures.
insert into auth.users(id,raw_user_meta_data) values
('10000000-0000-4000-8000-000000000001','{"username":"schema_test_one","display_name":"Schema test one","university_id":"__schema_test_u__","status":"student"}'),
('10000000-0000-4000-8000-000000000002','{"username":"schema_test_two","display_name":"Schema test two","status":"general"}');
do $$ begin
  if (select count(*) from public.profiles where id in ('10000000-0000-4000-8000-000000000001','10000000-0000-4000-8000-000000000002')) <> 2 then
    raise exception 'Auth trigger failed';
  end if;
  begin
    update public.dorms set price_min=201 where id='__schema_test_d__';
    raise exception 'Inverted price range was accepted';
  exception when check_violation then null; end;
  begin
    update public.dorms set type='student' where id='__schema_test_d__';
    raise exception 'Invalid accommodation type was accepted';
  exception when check_violation then null; end;
end $$;

set local role authenticated;
select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000001',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000001","role":"authenticated"}',true);
do $$ declare affected integer; begin
  if (select count(*) from public.profiles) <> 1 then raise exception 'Profiles leaked across members'; end if;
  update public.profiles set display_name='Updated test one' where id=auth.uid();
  get diagnostics affected=row_count;
  if affected <> 1 then raise exception 'Owner profile update failed'; end if;
  update public.profiles set display_name='Forged' where id='10000000-0000-4000-8000-000000000002';
  get diagnostics affected=row_count;
  if affected <> 0 then raise exception 'Another profile was changed'; end if;
  begin
    update public.profiles set id='10000000-0000-4000-8000-000000000002' where id=auth.uid();
    raise exception 'Profile primary key was mutable';
  exception when insufficient_privilege then null; end;
  begin
    update public.profiles set status='admin' where id=auth.uid();
    raise exception 'Invalid member status was accepted';
  exception when check_violation then null; end;
  insert into public.reviews(dorm_id,rating,title,body,experience_confirmed)
    values ('__schema_test_d__',5,'Test','Transaction-only test',true);
  insert into public.favorites(dorm_id) values ('__schema_test_d__');
  insert into public.favorites(dorm_id) values ('__schema_test_d__') on conflict (user_id,dorm_id) do nothing;
  if (select count(*) from public.favorites) <> 1 then raise exception 'Favorite pair key failed'; end if;
  begin
    insert into public.reviews(user_id,dorm_id,rating,body,experience_confirmed)
      values ('10000000-0000-4000-8000-000000000002','__schema_test_d__',5,'Forged',true);
    raise exception 'Forged review owner was accepted';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.favorites(user_id,dorm_id) values ('10000000-0000-4000-8000-000000000002','__schema_test_d__');
    raise exception 'Forged favorite owner was accepted';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.reviews(dorm_id,rating,body,experience_confirmed) values ('__schema_test_d__',6,'Invalid',true);
    raise exception 'Invalid rating was accepted';
  exception when check_violation then null; end;
  begin
    insert into public.reviews(dorm_id,rating,body,experience_confirmed) values ('__schema_test_d__',5,'   ',true);
    raise exception 'Blank review was accepted';
  exception when check_violation then null; end;
  begin
    insert into public.reviews(dorm_id,rating,body,experience_confirmed) values ('__missing_dorm__',5,'Invalid foreign key',true);
    raise exception 'Invalid dorm foreign key was accepted';
  exception when foreign_key_violation then null; end;
  begin
    update public.reviews set user_id='10000000-0000-4000-8000-000000000002' where user_id=auth.uid();
    raise exception 'Review ownership was mutable';
  exception when insufficient_privilege then null; end;
  insert into storage.objects(bucket_id,name) values ('avatars','10000000-0000-4000-8000-000000000001/schema-test.png');
  begin
    insert into storage.objects(bucket_id,name) values ('avatars','10000000-0000-4000-8000-000000000002/forged.png');
    raise exception 'Avatar path ownership failed';
  exception when insufficient_privilege then null; end;
end $$;

select set_config('request.jwt.claim.sub','10000000-0000-4000-8000-000000000002',true);
select set_config('request.jwt.claims','{"sub":"10000000-0000-4000-8000-000000000002","role":"authenticated"}',true);
do $$ declare affected integer; begin
  if (select count(*) from public.favorites) <> 0 then raise exception 'Favorites leaked across members'; end if;
  update public.reviews set body='Forged' where user_id='10000000-0000-4000-8000-000000000001';
  get diagnostics affected=row_count;
  if affected <> 0 then raise exception 'Another review was changed'; end if;
  delete from public.reviews where user_id='10000000-0000-4000-8000-000000000001';
  get diagnostics affected=row_count;
  if affected <> 0 then raise exception 'Another review was deleted'; end if;
  delete from public.favorites where user_id='10000000-0000-4000-8000-000000000001';
  get diagnostics affected=row_count;
  if affected <> 0 then raise exception 'Another favorite was deleted'; end if;
  insert into public.reviews(dorm_id,rating,body,experience_confirmed) values ('__schema_test_d__',4,'Second member test',true);
end $$;

reset role;
set local role anon;
select set_config('request.jwt.claim.sub','',true);
select set_config('request.jwt.claims','{}',true);
do $$ begin
  if (select count(*) from public.public_reviews where dorm_id='__schema_test_d__') <> 2 then raise exception 'Public reviews missing'; end if;
  if not exists(select 1 from public.public_reviews where author_name='Updated test one') then raise exception 'Public author projection missing'; end if;
  begin perform * from public.profiles; raise exception 'Anonymous profile access allowed'; exception when insufficient_privilege then null; end;
  begin perform * from public.favorites; raise exception 'Anonymous favorites access allowed'; exception when insufficient_privilege then null; end;
  begin insert into public.reviews(dorm_id,rating,body,experience_confirmed) values ('__schema_test_d__',5,'Anonymous',true);
    raise exception 'Anonymous review write allowed'; exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
select 'Auth trigger, member UUIDs, FK/PK, prices, types, RLS, public projection and avatar ownership passed; fixtures rolled back' as result;
