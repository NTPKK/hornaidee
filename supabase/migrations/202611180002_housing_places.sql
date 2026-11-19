-- Public mapped residential places are separate from verified rental listings.
create table if not exists public.housing_places (
  id text primary key check (id ~ '^osm-(node|way|relation)-[0-9]+$'),
  name text not null check (btrim(name) <> ''),
  university_id text not null references public.universities(id),
  latitude double precision not null check (latitude between -90 and 90),
  longitude double precision not null check (longitude between -180 and 180),
  distance_km numeric(8,3) not null check (distance_km >= 0 and distance_km <> 'NaN'::numeric),
  address text,
  source_url text not null unique check (source_url ~ '^https://www[.]openstreetmap[.]org/(node|way|relation)/[0-9]+$'),
  observed_at timestamptz not null,
  source_metadata jsonb not null,
  rental_confirmed boolean not null default false check (rental_confirmed = false)
);
alter table public.housing_places enable row level security;
revoke all on public.housing_places from public, anon, authenticated;
grant select on public.housing_places to anon, authenticated;
do $$ begin
  if not exists(select 1 from pg_policies where schemaname='public' and tablename='housing_places' and policyname='housing_places_read') then
    create policy housing_places_read on public.housing_places for select to anon, authenticated using (true);
  end if;
end $$;
notify pgrst, 'reload schema';
