-- Consolidate Accommodation records without inferring rent, type, or availability.
-- Retire the original table by moving it to a private archive; no DROP/CASCADE.
begin;
set local lock_timeout='5s';
lock table public.dorms, public.dorm_universities, public.housing_places in share row exclusive mode;

do $guard$ begin
 if to_regclass('catalog_archive.housing_places_20261118') is not null then
  raise exception 'Housing-place archive already exists; inspect the previous merge before continuing';
 end if;
 if exists(select 1 from public.housing_places p join public.dorms d on d.id='place-'||p.id) then
  raise exception 'Existing accommodation ID overlaps a legacy place URL';
 end if;
 if exists(select 1 from public.housing_places p join public.dorms d
   on d.source_metadata->>'location_source_url'=p.source_url
   or exists(select 1 from jsonb_array_elements(coalesce(p.source_metadata->'objects','[]'::jsonb)) o where o->>'url'=d.source_metadata->>'location_source_url')) then
  raise exception 'A mapped source already belongs to a rental listing; review duplicate mapping first';
 end if;
 if exists(select 1 from public.housing_places where rental_confirmed is distinct from false) then
  raise exception 'Unexpected rental confirmation in source table';
 end if;
end $guard$;

alter table public.dorms add column catalog_status text not null default 'rental_listing';
alter table public.dorms alter column type drop not null;
alter table public.dorms alter column address drop not null;
alter table public.dorms alter column price_min drop not null;
alter table public.dorms alter column price_max drop not null;
alter table public.dorms add constraint dorms_catalog_status_check check(catalog_status in ('rental_listing','mapped'));
alter table public.dorms add constraint dorms_rental_type_required check(catalog_status<>'rental_listing' or type is not null);
alter table public.dorms add constraint dorms_price_max_nonnegative check(price_max is null or price_max>=0);
alter table public.dorms add constraint dorms_mapped_unknown_rent check(catalog_status<>'mapped' or
 (price_min is null and price_max is null and latitude is not null and longitude is not null
  and not is_sample and source_metadata @> '{"rental_confirmed":false}'::jsonb));
create unique index dorms_legacy_housing_place_id_unique on public.dorms((source_metadata->>'legacy_housing_place_id'))
 where source_metadata ? 'legacy_housing_place_id';

insert into public.dorms(id,name,type,description,address,price_min,price_max,primary_university_id,latitude,longitude,is_sample,catalog_status,source_metadata)
select 'place-'||p.id,p.name,null,
 'ข้อมูลอาคารพักอาศัยจากแผนที่ ยังไม่ยืนยันการให้เช่า ค่าเช่า หรือห้องว่าง',
 p.address,null,null,p.university_id,p.latitude,p.longitude,false,'mapped',
 p.source_metadata || jsonb_build_object(
  'source_type','mapped_place','source_url',p.source_url,'location_source_url',p.source_url,
  'location_license','ODbL-1.0','distance_basis','straight_line_to_campus_reference',
  'rental_confirmed',false,'observed_at',p.observed_at,'legacy_housing_place_id',p.id,
  'housing_place_original',to_jsonb(p))
from public.housing_places p;

insert into public.dorm_universities(dorm_id,university_id,distance_km)
select 'place-'||id,university_id,distance_km from public.housing_places;

do $verify$ begin
 if exists(select 1 from public.housing_places p left join public.dorms d on d.id='place-'||p.id
  left join public.dorm_universities u on u.dorm_id=d.id and u.university_id=p.university_id
  where d.id is null or d.catalog_status<>'mapped' or d.type is not null
   or d.price_min is not null or d.price_max is not null or d.name<>p.name
   or d.latitude is distinct from p.latitude or d.longitude is distinct from p.longitude
   or d.address is distinct from p.address or u.distance_km is distinct from p.distance_km
   or d.source_metadata->'housing_place_original' is distinct from to_jsonb(p)) then
  raise exception 'Mapped data did not transfer completely';
 end if;
end $verify$;
set constraints all immediate;

-- Existing owner policies remain. Extra restrictive checks prevent newly addressable
-- unconfirmed map records from accepting reviews/favorites through the public API.
create policy reviews_rental_listing_insert on public.reviews as restrictive for insert to authenticated
 with check(exists(select 1 from public.dorms d where d.id=reviews.dorm_id and d.catalog_status='rental_listing'));
create policy reviews_rental_listing_update on public.reviews as restrictive for update to authenticated
 using(exists(select 1 from public.dorms d where d.id=reviews.dorm_id and d.catalog_status='rental_listing'))
 with check(exists(select 1 from public.dorms d where d.id=reviews.dorm_id and d.catalog_status='rental_listing'));
create policy favorites_rental_listing_insert on public.favorites as restrictive for insert to authenticated
 with check(exists(select 1 from public.dorms d where d.id=favorites.dorm_id and d.catalog_status='rental_listing'));

create schema if not exists catalog_archive;
revoke all on schema catalog_archive from public,anon,authenticated;
alter table public.housing_places set schema catalog_archive;
alter table catalog_archive.housing_places rename to housing_places_20261118;
revoke all on catalog_archive.housing_places_20261118 from public,anon,authenticated;
notify pgrst,'reload schema';
commit;
