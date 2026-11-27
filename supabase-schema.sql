-- Unified team schema. Run this file as postgres in the Supabase SQL Editor.
-- Replaces only EMPTY legacy tables observed on 2026-11-17; never drops auth.users.
-- Any nonempty legacy table or unexpected dependency aborts the entire transaction.
begin;
set local lock_timeout = '5s';

do $$
declare legacy_name text; has_rows boolean;
begin
  foreach legacy_name in array array['review','bookmark','have_amenities','dorm','university','users'] loop
    if to_regclass('public.' || legacy_name) is not null then
      execute format('lock table public.%I in access exclusive mode', legacy_name);
      execute format('select exists(select 1 from public.%I)', legacy_name) into has_rows;
      if has_rows then raise exception 'Legacy table public.% is not empty. Migrate its data before continuing.', legacy_name; end if;
    end if;
  end loop;
  if exists(select 1 from information_schema.columns where table_schema='public' and table_name='amenities' and column_name='amen_id') then
    lock table public.amenities in access exclusive mode;
    if exists(select 1 from public.amenities) then raise exception 'Legacy amenities is not empty. Migrate its data first.'; end if;
  end if;
end $$;

drop table if exists public.review, public.bookmark, public.have_amenities;
drop table if exists public.dorm;
drop table if exists public.university, public.users;
do $$ begin
  if exists(select 1 from information_schema.columns where table_schema='public' and table_name='amenities' and column_name='amen_id') then
    drop table public.amenities;
  end if;
end $$;

-- Catalog IDs are readable text slugs; every referencing column has the same type.
create table if not exists public.universities (
  id text primary key check (btrim(id) <> ''),
  name text not null check (btrim(name) <> ''),
  short_name text not null check (btrim(short_name) <> ''),
  address text not null default '',
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  check ((latitude is null) = (longitude is null))
);
alter table public.universities add column if not exists address text not null default '';
alter table public.universities add column if not exists latitude double precision check (latitude between -90 and 90);
alter table public.universities add column if not exists longitude double precision check (longitude between -180 and 180);

create table if not exists public.amenities (
  id text primary key check (btrim(id) <> ''),
  label text not null check (btrim(label) <> ''),
  icon text
);
alter table public.amenities add column if not exists icon text;

create table if not exists public.dorms (
  id text primary key check (btrim(id) <> ''),
  name text not null check (btrim(name) <> ''),
  type text check (type in ('dorm', 'condo')),
  catalog_status text not null default 'rental_listing' check(catalog_status in ('rental_listing','mapped')),
  description text not null default '',
  address text check (btrim(address) <> ''),
  price_min integer check (price_min >= 0),
  price_max integer check (price_max >= price_min),
  primary_university_id text not null references public.universities(id),
  latitude double precision check (latitude between -90 and 90),
  longitude double precision check (longitude between -180 and 180),
  is_sample boolean not null default false,
  source_metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((latitude is null) = (longitude is null))
);
alter table public.dorms add column if not exists latitude double precision check (latitude between -90 and 90);
alter table public.dorms add column if not exists longitude double precision check (longitude between -180 and 180);
alter table public.dorms add column if not exists updated_at timestamptz not null default now();
alter table public.dorms add column if not exists source_metadata jsonb not null default '{}'::jsonb;
-- Fresh-install snapshot; use migration 202611180003 to move an existing housing_places table.
alter table public.dorms add column if not exists catalog_status text not null default 'rental_listing';
alter table public.dorms alter column type drop not null,alter column address drop not null,
 alter column price_min drop not null,alter column price_max drop not null;
do $checks$ begin
 if not exists(select 1 from pg_constraint where conrelid='public.dorms'::regclass and conname='dorms_catalog_status_check') then
  alter table public.dorms add constraint dorms_catalog_status_check check(catalog_status in ('rental_listing','mapped'));
 end if;
 if not exists(select 1 from pg_constraint where conrelid='public.dorms'::regclass and conname='dorms_rental_type_required') then
  alter table public.dorms add constraint dorms_rental_type_required check(catalog_status<>'rental_listing' or type is not null);
 end if;
 if not exists(select 1 from pg_constraint where conrelid='public.dorms'::regclass and conname='dorms_price_max_nonnegative') then
  alter table public.dorms add constraint dorms_price_max_nonnegative check(price_max is null or price_max>=0);
 end if;
 if not exists(select 1 from pg_constraint where conrelid='public.dorms'::regclass and conname='dorms_mapped_unknown_rent') then
  alter table public.dorms add constraint dorms_mapped_unknown_rent check(catalog_status<>'mapped' or
   (price_min is null and price_max is null and latitude is not null and longitude is not null and not is_sample and source_metadata @> '{"rental_confirmed":false}'::jsonb));
 end if;
end $checks$;
create unique index if not exists dorms_legacy_housing_place_id_unique on public.dorms((source_metadata->>'legacy_housing_place_id')) where source_metadata ? 'legacy_housing_place_id';

create table if not exists public.dorm_universities (
  dorm_id text not null references public.dorms(id) on delete cascade,
  university_id text not null references public.universities(id),
  distance_km numeric(8,3) not null check (distance_km >= 0 and distance_km <> 'NaN'::numeric),
  primary key (dorm_id, university_id)
);
do $$ begin
  if not exists(select 1 from pg_constraint where conrelid='public.dorms'::regclass and conname='dorms_required_university_link') then
    alter table public.dorms add constraint dorms_required_university_link
      foreign key (id, primary_university_id) references public.dorm_universities(dorm_id, university_id)
      deferrable initially deferred;
  end if;
end $$;

create table if not exists public.dorm_amenities (
  dorm_id text not null references public.dorms(id) on delete cascade,
  amenity_id text not null references public.amenities(id),
  primary key (dorm_id, amenity_id)
);
create table if not exists public.dorm_images (
  id bigint generated always as identity primary key,
  dorm_id text not null references public.dorms(id) on delete cascade,
  storage_path text not null check (btrim(storage_path) <> ''),
  alt_text text not null check (btrim(alt_text) <> ''),
  sort_order integer not null default 0 check (sort_order >= 0),
  created_at timestamptz not null default now(),
  unique (dorm_id, storage_path)
);
alter table public.dorm_images add column if not exists created_at timestamptz not null default now();

-- Fluke's profiles is the only application member table; auth.users keeps credentials.
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  display_name text not null,
  university_id text references public.universities(id),
  status text not null default 'general' check (status in ('student', 'general')),
  avatar_url text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
do $$ begin
  if exists(select 1 from information_schema.columns where table_schema='public' and table_name='profiles' and column_name='university') then
    alter table public.profiles rename column university to university_id;
  end if;
end $$;
alter table public.profiles alter column university_id drop default;
update public.profiles set university_id = null where university_id = '';
alter table public.profiles alter column username set not null;
alter table public.profiles alter column display_name set not null;
alter table public.profiles alter column status set not null;
alter table public.profiles alter column created_at set not null;
alter table public.profiles alter column updated_at set not null;
do $$ begin
  if not exists(select 1 from pg_constraint where conrelid='public.profiles'::regclass and contype='f' and confrelid='public.universities'::regclass) then
    alter table public.profiles add constraint profiles_university_id_fkey foreign key (university_id) references public.universities(id);
  end if;
  if not exists(select 1 from pg_constraint where conrelid='public.profiles'::regclass and conname='profiles_username_format') then
    alter table public.profiles add constraint profiles_username_format check (char_length(btrim(username)) > 0);
    alter table public.profiles add constraint profiles_display_name_length check (char_length(btrim(display_name)) between 1 and 80);
  end if;
end $$;

create table if not exists public.reviews (
  id bigint generated always as identity primary key,
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  dorm_id text not null references public.dorms(id) on delete cascade,
  rating smallint not null check (rating between 1 and 5),
  title text not null default '' check (char_length(title) <= 200),
  body text not null check (char_length(btrim(body)) between 1 and 10000),
  experience_confirmed boolean not null check (experience_confirmed),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (updated_at >= created_at)
);
-- Multiple reviews per member/dorm remain allowed: the ER did not confirm uniqueness.
create table if not exists public.favorites (
  user_id uuid not null default auth.uid() references public.profiles(id) on delete cascade,
  dorm_id text not null references public.dorms(id) on delete cascade,
  created_at timestamptz not null default now(),
  primary key (user_id, dorm_id)
);

create index if not exists dorm_universities_university_idx on public.dorm_universities(university_id);
create index if not exists dorm_amenities_amenity_idx on public.dorm_amenities(amenity_id);
create index if not exists dorm_images_order_idx on public.dorm_images(dorm_id, sort_order, id);
create index if not exists dorms_primary_university_idx on public.dorms(primary_university_id);
create index if not exists profiles_university_idx on public.profiles(university_id);
create index if not exists reviews_dorm_created_idx on public.reviews(dorm_id, created_at desc, id);
create index if not exists reviews_user_created_idx on public.reviews(user_id, created_at desc, id);
create index if not exists favorites_dorm_idx on public.favorites(dorm_id);

create or replace function public.touch_updated_at() returns trigger
language plpgsql set search_path = '' as $$ begin new.updated_at = now(); return new; end $$;
do $$ declare table_name text; begin
  foreach table_name in array array['profiles','reviews','dorms'] loop
    execute format('drop trigger if exists touch_updated_at on public.%I', table_name);
    execute format('create trigger touch_updated_at before update on public.%I for each row execute function public.touch_updated_at()', table_name);
  end loop;
end $$;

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
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.handle_new_user();
revoke all on function public.handle_new_user() from public, anon, authenticated;

-- Reset policies for these application tables only. Existing wider policies must not survive.
do $$ declare table_name text; old_policy record; begin
  foreach table_name in array array['universities','amenities','dorms','dorm_universities','dorm_amenities','dorm_images','profiles','reviews','favorites'] loop
    execute format('alter table public.%I enable row level security', table_name);
    execute format('revoke all on table public.%I from public, anon, authenticated', table_name);
    for old_policy in select policyname from pg_policies where schemaname='public' and tablename=table_name loop
      execute format('drop policy %I on public.%I', old_policy.policyname, table_name);
    end loop;
  end loop;
  foreach table_name in array array['universities','amenities','dorms','dorm_universities','dorm_amenities','dorm_images'] loop
    execute format('grant select on public.%I to anon, authenticated', table_name);
    execute format('create policy catalog_read on public.%I for select to anon, authenticated using (true)', table_name);
  end loop;
end $$;

grant select on public.profiles to authenticated;
grant update (username, display_name, university_id, status, avatar_url) on public.profiles to authenticated;
create policy profiles_read_own on public.profiles for select to authenticated using ((select auth.uid()) = id);
create policy profiles_update_own on public.profiles for update to authenticated using ((select auth.uid()) = id) with check ((select auth.uid()) = id);

grant select on public.reviews to anon, authenticated;
grant insert (user_id, dorm_id, rating, title, body, experience_confirmed) on public.reviews to authenticated;
grant update (rating, title, body, experience_confirmed) on public.reviews to authenticated;
grant delete on public.reviews to authenticated;
grant usage, select on sequence public.reviews_id_seq to authenticated;
create policy reviews_read on public.reviews for select to anon, authenticated using (true);
create policy reviews_insert_own on public.reviews for insert to authenticated with check ((select auth.uid()) = user_id);
create policy reviews_update_own on public.reviews for update to authenticated using ((select auth.uid()) = user_id) with check ((select auth.uid()) = user_id);
create policy reviews_delete_own on public.reviews for delete to authenticated using ((select auth.uid()) = user_id);

grant select, delete on public.favorites to authenticated;
grant insert (user_id, dorm_id) on public.favorites to authenticated;
create policy favorites_read_own on public.favorites for select to authenticated using ((select auth.uid()) = user_id);
create policy favorites_insert_own on public.favorites for insert to authenticated with check ((select auth.uid()) = user_id);
create policy favorites_delete_own on public.favorites for delete to authenticated using ((select auth.uid()) = user_id);
create policy favorites_rental_listing_insert on public.favorites as restrictive for insert to authenticated
 with check(exists(select 1 from public.dorms d where d.id=favorites.dorm_id and d.catalog_status='rental_listing'));

create unique index if not exists profiles_username_normalized_key on public.profiles (lower(btrim(username)));

create or replace function public.username_available(candidate text) returns boolean
language sql stable security definer set search_path = '' as $$
  select nullif(btrim(candidate), '') is not null and not exists (
    select 1 from public.profiles where lower(btrim(username)) = lower(btrim(candidate))
  );
$$;
revoke all on function public.username_available(text) from public;
grant execute on function public.username_available(text) to anon, authenticated;

-- Intentional owner-executed projection: only public review/author fields, no private profile columns.
create or replace view public.public_reviews with (security_barrier = true) as
select r.id, r.dorm_id, r.rating, r.title, r.body, r.created_at, r.updated_at,
  p.display_name as author_name, p.avatar_url as author_avatar_url, p.status as author_status
from public.reviews r join public.profiles p on p.id = r.user_id;
revoke all on public.public_reviews from public, anon, authenticated;
grant select on public.public_reviews to anon, authenticated;

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('avatars','avatars',true,5242880,array['image/jpeg','image/png','image/webp']),
  ('dorm-images','dorm-images',false,5242880,array['image/jpeg','image/png','image/webp'])
on conflict (id) do update set file_size_limit=excluded.file_size_limit, allowed_mime_types=excluded.allowed_mime_types;
-- Keep existing bucket visibility; a previously private bucket is never made public here.
drop policy if exists "Avatar images are public" on storage.objects;
drop policy if exists "Users upload their own avatar" on storage.objects;
drop policy if exists "Users update their own avatar" on storage.objects;
drop policy if exists "Avatar owner delete" on storage.objects;
drop policy if exists "Avatar owner update" on storage.objects;
drop policy if exists "Avatar owner upload" on storage.objects;
drop policy if exists "Avatar public read" on storage.objects;
drop policy if exists avatars_read on storage.objects;
drop policy if exists avatars_insert_own on storage.objects;
drop policy if exists avatars_update_own on storage.objects;
drop policy if exists avatars_delete_own on storage.objects;
drop policy if exists catalog_image_read on storage.objects;
create policy avatars_read on storage.objects for select to anon, authenticated using (bucket_id='avatars');
create policy avatars_insert_own on storage.objects for insert to authenticated with check (bucket_id='avatars' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy avatars_update_own on storage.objects for update to authenticated using (bucket_id='avatars' and (storage.foldername(name))[1]=(select auth.uid())::text) with check (bucket_id='avatars' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy avatars_delete_own on storage.objects for delete to authenticated using (bucket_id='avatars' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy catalog_image_read on storage.objects for select to anon, authenticated using (
  bucket_id='dorm-images' and exists(select 1 from public.dorm_images i where i.storage_path=storage.objects.name));

notify pgrst, 'reload schema';
commit;
