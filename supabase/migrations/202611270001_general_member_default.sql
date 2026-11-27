begin;

alter table public.profiles alter column status set default 'general';

create or replace function public.handle_new_user() returns trigger
language plpgsql security definer set search_path = '' as $$
declare
  meta jsonb := coalesce(new.raw_user_meta_data, '{}'::jsonb);
  provider text := new.raw_app_meta_data->>'provider';
  provider_name text;
  provider_avatar text;
begin
  if provider in ('google', 'facebook') then
    provider_name := coalesce(nullif(btrim(meta->>'full_name'), ''), nullif(btrim(meta->>'name'), ''));
    select url into provider_avatar
    from (values (meta->>'avatar_url', 1), (meta->>'picture', 2)) as candidates(url, preference)
    where (provider = 'google' and url ~ '^https://([a-z0-9-]+\.)*googleusercontent\.com/')
       or (provider = 'facebook' and url ~ '^https://(graph\.facebook\.com|platform-lookaside\.fbsbx\.com|([a-z0-9-]+\.)*fbcdn\.net)/')
    order by preference
    limit 1;
  end if;

  insert into public.profiles (id, username, display_name, university_id, status, avatar_url)
  values (new.id,
    coalesce(nullif(btrim(meta->>'username'), ''), 'user_' || replace(new.id::text, '-', '')),
    left(coalesce(nullif(btrim(meta->>'display_name'), ''), provider_name, 'สมาชิกใหม่'), 80),
    coalesce(nullif(meta->>'university_id', ''), nullif(meta->>'university', '')),
    case when meta->>'status' = 'student' then 'student' else 'general' end,
    provider_avatar);
  return new;
end $$;
revoke all on function public.handle_new_user() from public, anon, authenticated;

commit;
