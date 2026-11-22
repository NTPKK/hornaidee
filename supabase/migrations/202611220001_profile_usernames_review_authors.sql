-- Preserve existing accounts, ownership policies and review columns.
begin;
do $$ begin
  if exists (select 1 from information_schema.columns where table_schema='public' and table_name='profiles' and column_name='university')
     and not exists (select 1 from information_schema.columns where table_schema='public' and table_name='profiles' and column_name='university_id') then
    alter table public.profiles rename column university to university_id;
  end if;
end $$;
alter table public.profiles alter column university_id drop not null;
alter table public.profiles drop constraint if exists profiles_username_format;
alter table public.profiles add constraint profiles_username_format check (char_length(btrim(username)) > 0);
create unique index if not exists profiles_username_normalized_key on public.profiles (lower(btrim(username)));

create or replace function public.username_available(candidate text) returns boolean
language sql stable security definer set search_path = '' as $$
  select nullif(btrim(candidate), '') is not null and not exists (
    select 1 from public.profiles where lower(btrim(username)) = lower(btrim(candidate))
  );
$$;
revoke all on function public.username_available(text) from public;
grant execute on function public.username_available(text) to anon, authenticated;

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
    case when meta->>'status' = 'general' then 'general' else 'student' end,
    provider_avatar);
  return new;
end $$;
revoke all on function public.handle_new_user() from public, anon, authenticated;

-- Append fields to the existing public projection; private profile data stays private.
create or replace view public.public_reviews with (security_barrier = true) as
select r.id, r.dorm_id, r.rating, r.title, r.body, r.created_at, r.updated_at,
       p.display_name as author_name, p.avatar_url as author_avatar_url, p.status as author_status
from public.reviews r join public.profiles p on p.id = r.user_id;
notify pgrst, 'reload schema';
commit;
