-- Run against a populated catalog after the review migration. All fixtures roll back.
begin;
select set_config('hornaidee.review_test_owner', gen_random_uuid()::text, true),
       set_config('hornaidee.review_test_other', gen_random_uuid()::text, true);

insert into auth.users (id, email)
select id::uuid, 'review-qa-' || id || '@example.invalid'
from (values (current_setting('hornaidee.review_test_owner')),
             (current_setting('hornaidee.review_test_other'))) as members(id);

select set_config('request.jwt.claim.sub', current_setting('hornaidee.review_test_owner'), true);
set local role authenticated;
do $review_owner$
declare
  mapped_id text;
  written integer;
  test_title text := current_setting('hornaidee.review_test_owner');
begin
  if auth.uid() is distinct from test_title::uuid then raise exception 'Owner role setup failed'; end if;
  select id into strict mapped_id from public.dorms where catalog_status = 'mapped' order by id limit 1;
  if not exists (select 1 from public.dorms where catalog_status = 'rental_listing') then
    raise exception 'The test requires both catalog statuses';
  end if;

  insert into public.reviews (user_id, dorm_id, rating, title, body, experience_confirmed)
  select auth.uid(), id, 5, test_title, 'Rolled-back review eligibility test', true from public.dorms;
  get diagnostics written = row_count;
  if written <> (select count(*) from public.dorms) then raise exception 'A listing did not accept reviews'; end if;

  update public.reviews set rating = 4 where user_id = auth.uid() and dorm_id = mapped_id;
  get diagnostics written = row_count;
  if written <> 1 then raise exception 'Owner could not edit the mapped review'; end if;

  if has_column_privilege(current_user, 'public.reviews', 'user_id', 'UPDATE') or
     has_column_privilege(current_user, 'public.reviews', 'dorm_id', 'UPDATE') then
    raise exception 'Review ownership or property can be reassigned';
  end if;
  begin
    insert into public.reviews (user_id, dorm_id, rating, body, experience_confirmed)
    values (current_setting('hornaidee.review_test_other')::uuid, mapped_id, 5, 'Test', true);
    raise exception 'Impersonated review was accepted';
  exception when insufficient_privilege then null; end;
  begin
    insert into public.reviews (user_id, dorm_id, rating, body, experience_confirmed)
    values (auth.uid(), mapped_id, 6, 'Test', true);
    raise exception 'Out-of-range rating was accepted';
  exception when check_violation then null; end;
  begin
    insert into public.reviews (user_id, dorm_id, rating, body, experience_confirmed)
    values (auth.uid(), mapped_id, 5, '  ', true);
    raise exception 'Blank review was accepted';
  exception when check_violation then null; end;
  begin
    insert into public.reviews (user_id, dorm_id, rating, body, experience_confirmed)
    values (auth.uid(), mapped_id, 5, 'Test', false);
    raise exception 'Unconfirmed review was accepted';
  exception when check_violation then null; end;
  begin
    insert into public.reviews (user_id, dorm_id, rating, body, experience_confirmed)
    values (auth.uid(), test_title, 5, 'Test', true);
    raise exception 'Review for an unknown listing was accepted';
  exception when foreign_key_violation then null; end;
  begin
    insert into public.favorites (user_id, dorm_id) values (auth.uid(), mapped_id);
    raise exception 'Mapped favorite was accepted';
  exception when insufficient_privilege then null; end;
end $review_owner$;
reset role;

select set_config('request.jwt.claim.sub', current_setting('hornaidee.review_test_other'), true);
set local role authenticated;
do $review_nonowner$
begin
  update public.reviews set rating = 3 where title = current_setting('hornaidee.review_test_owner');
  if found then raise exception 'A different member edited a review'; end if;
  delete from public.reviews where title = current_setting('hornaidee.review_test_owner');
  if found then raise exception 'A different member deleted a review'; end if;
end $review_nonowner$;
reset role;

select set_config('request.jwt.claim.sub', '', true);
set local role anon;
do $review_public$
declare
  test_title text := current_setting('hornaidee.review_test_owner');
begin
  if (select count(distinct dorm_id) from public.public_reviews where title = test_title)
     <> (select count(*) from public.dorms) then
    raise exception 'Public review list did not include every listing';
  end if;
  if not exists (select 1 from public.public_reviews where title = test_title and rating = 4) then
    raise exception 'Public review ratings did not reflect the owner edit';
  end if;
  begin
    insert into public.reviews (user_id, dorm_id, rating, body, experience_confirmed)
    select test_title::uuid, id, 5, 'Test', true from public.dorms limit 1;
    raise exception 'An anonymous review was accepted';
  exception when insufficient_privilege then null; end;
end $review_public$;
reset role;
rollback;

select 'Review eligibility, validation, and RLS verified; all test records rolled back' as result,
       count(*) as tested_listings,
       count(*) filter (where catalog_status = 'mapped') as mapped_listings
from public.dorms;
