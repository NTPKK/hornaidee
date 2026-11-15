-- Catalog only. Apply once to the team's Supabase development project.
begin;

create table public.universities (
  id text primary key check (btrim(id) <> ''),
  name text not null check (btrim(name) <> ''),
  short_name text not null check (btrim(short_name) <> '')
);

create table public.amenities (
  id text primary key check (btrim(id) <> ''),
  label text not null check (btrim(label) <> '')
);

create table public.dorms (
  id text primary key check (btrim(id) <> ''),
  name text not null check (btrim(name) <> ''),
  type text not null check (type in ('dorm', 'condo')),
  description text not null default '',
  address text not null check (btrim(address) <> ''),
  price_min integer not null check (price_min >= 0),
  price_max integer not null check (price_max >= price_min),
  primary_university_id text not null references public.universities(id),
  is_sample boolean not null default false,
  created_at timestamptz not null default now()
);

create table public.dorm_universities (
  dorm_id text not null references public.dorms(id) on delete cascade,
  university_id text not null references public.universities(id),
  -- Imported reference distance, not a calculated travel route.
  distance_km numeric(8,3) not null check (distance_km >= 0 and distance_km <> 'NaN'::numeric),
  primary key (dorm_id, university_id)
);

-- Every dorm must have at least one university link, even for direct SQL writes.
-- Deferred so dorm and links can be inserted together in one transaction.
alter table public.dorms add constraint dorms_required_university_link
  foreign key (id, primary_university_id)
  references public.dorm_universities(dorm_id, university_id)
  deferrable initially deferred;

create table public.dorm_amenities (
  dorm_id text not null references public.dorms(id) on delete cascade,
  amenity_id text not null references public.amenities(id),
  primary key (dorm_id, amenity_id)
);

create table public.dorm_images (
  id bigint generated always as identity primary key,
  dorm_id text not null references public.dorms(id) on delete cascade,
  storage_path text not null check (btrim(storage_path) <> ''),
  alt_text text not null check (btrim(alt_text) <> ''),
  sort_order integer not null default 0 check (sort_order >= 0),
  unique (dorm_id, storage_path)
);

create index dorm_universities_university_idx on public.dorm_universities(university_id);
create index dorm_amenities_amenity_idx on public.dorm_amenities(amenity_id);
create index dorm_images_order_idx on public.dorm_images(dorm_id, sort_order, id);
create index dorms_primary_university_idx on public.dorms(primary_university_id);

alter table public.universities enable row level security;
alter table public.amenities enable row level security;
alter table public.dorms enable row level security;
alter table public.dorm_universities enable row level security;
alter table public.dorm_amenities enable row level security;
alter table public.dorm_images enable row level security;

revoke all on public.universities, public.amenities, public.dorms,
  public.dorm_universities, public.dorm_amenities, public.dorm_images
  from public, anon, authenticated;
grant select on public.universities, public.amenities, public.dorms,
  public.dorm_universities, public.dorm_amenities, public.dorm_images
  to anon, authenticated;

create policy catalog_read on public.universities for select to anon, authenticated using (true);
create policy catalog_read on public.amenities for select to anon, authenticated using (true);
create policy catalog_read on public.dorms for select to anon, authenticated using (true);
create policy catalog_read on public.dorm_universities for select to anon, authenticated using (true);
create policy catalog_read on public.dorm_amenities for select to anon, authenticated using (true);
create policy catalog_read on public.dorm_images for select to anon, authenticated using (true);

-- Private bucket: only explicitly registered catalog images may be read.
-- Upload/update/delete remain restricted to trusted dashboard/server operations.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('dorm-images', 'dorm-images', false, 5242880,
  array['image/jpeg', 'image/png', 'image/webp']);

create policy catalog_image_read on storage.objects for select to anon, authenticated
using (bucket_id = 'dorm-images' and exists (
  select 1 from public.dorm_images i where i.storage_path = storage.objects.name
));

commit;
