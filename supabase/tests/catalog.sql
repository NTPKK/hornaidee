-- Run after sample seed in Supabase SQL Editor. No persistent changes.
begin;

do $$
begin
  if (select count(*) from public.dorms where is_sample) <> 5 then
    raise exception 'Expected 5 sample dorms';
  end if;
  begin
    insert into public.dorms (id,name,type,address,price_min,price_max,primary_university_id)
    values ('test-negative','Test','dorm','Test',-1,10,'kmutt');
    raise exception 'Negative price accepted';
  exception when check_violation then null;
  end;
  begin
    insert into public.dorms (id,name,type,address,price_min,price_max,primary_university_id)
    values ('test-unlinked','Test','dorm','Test',1,10,'kmutt');
    set constraints public.dorms_required_university_link immediate;
    raise exception 'Dorm without university link accepted';
  exception when foreign_key_violation then null;
  end;
  begin
    delete from public.dorm_universities where dorm_id = 'baansuan';
    set constraints public.dorms_required_university_link immediate;
    raise exception 'Last university link deletion accepted';
  exception when foreign_key_violation then null;
  end;
end $$;

set local role anon;
do $$
begin
  if (select count(*) from public.dorms where is_sample) <> 5 then
    raise exception 'Anonymous read failed';
  end if;
  begin
    delete from public.dorms where id = 'baansuan';
    raise exception 'Anonymous delete accepted';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

set local role authenticated;
do $$
begin
  if (select count(*) from public.dorms where is_sample) <> 5 then
    raise exception 'Member read failed';
  end if;
  begin
    update public.dorms set name = 'Changed' where id = 'baansuan';
    raise exception 'Member update accepted';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;

rollback;
