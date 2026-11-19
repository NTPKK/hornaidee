// Build only this manually reviewed batch. No network access or database writes.
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const { quote } = require('../../../scripts/build-catalog-import.cjs')
const { km } = require('../../../scripts/build-rental-page-import.cjs')
const reviewed = require('./reviewed-catalog.json')
const { universities } = require('../2026-11-18/public-catalog.json')
const batch = '2026-11-19-campus-expansion'
const point = ({ latitude, longitude }) => ({ lat: latitude, lng: longitude })
const identity = name => name.normalize('NFKC').toLowerCase().replace(/[^\p{L}\p{N}]/gu, '')
const priceBasis = 'THB/month/room'
const seenIds = new Set()
const seenNames = new Set()
const seenSources = new Set()

function reviewedURL(value) {
  const url = new URL(value)
  assert(url.protocol === 'https:' && !url.username && !url.password, value)
  return url.href
}

const rows = reviewed.listings.map(listing => {
  const { id, name, type, address, description, university_id, location, price } = listing
  const campus = universities.find(item => item.id === university_id)
  const names = [...new Set([name, ...listing.aliases].map(identity))]
  const sourceURL = reviewedURL(listing.source_url)
  const identityURL = listing.identity_url ? reviewedURL(listing.identity_url) : null
  const locationURL = location ? reviewedURL(location.source_url) : sourceURL
  assert(/^[a-z0-9-]+$/.test(id) && !seenIds.has(id), id)
  assert(name.trim() && names.every(alias => alias && !seenNames.has(alias)), name)
  assert(!seenSources.has(sourceURL), sourceURL)
  assert(['dorm', 'condo'].includes(type) && address.trim() && description.trim() && campus, id)
  if (location) {
    const { lat, lng } = point(location)
    assert(Number.isFinite(lat) && Math.abs(lat) <= 90 && Number.isFinite(lng) && Math.abs(lng) <= 180, id)
  }
  const distance = location ? km(point(campus), point(location)) : listing.campus_distance?.km
  assert(Number.isFinite(distance) && distance >= 0 && distance <= 3, id)
  assert(price === null || (Number.isSafeInteger(price.min) && Number.isSafeInteger(price.max) &&
    price.min > 0 && price.max >= price.min && price.max <= 2147483647), id)
  seenIds.add(id)
  names.forEach(value => seenNames.add(value))
  seenSources.add(sourceURL)

  const source = { source_url: sourceURL, source_id: listing.source_id, price_min: price?.min ?? null, price_max: price?.max ?? null }
  if (price) {
    Object.assign(source, { price_basis: priceBasis, source_observed_dates: price.observed_dates, price_evidence_note: price.note })
    if (price.corroboration_url) source.corroboration_url = reviewedURL(price.corroboration_url)
  }
  const distanceBasis = location ? 'straight_line_to_campus_reference' : listing.campus_distance.basis
  return {
    id, name, type, university_id, address,
    description: description + (price ? ' กรุณายืนยันราคาและห้องว่างกับผู้ให้เช่า' : ''),
    identity_names: names,
    latitude: location?.latitude ?? null, longitude: location?.longitude ?? null,
    distance_km: Number(distance.toFixed(3)), price_min: price?.min ?? null, price_max: price?.max ?? null,
    source_metadata: {
      catalog_import_batch: batch, checked_at: reviewed.checked_at, source_url: sourceURL,
      source_id: listing.source_id, source_name: listing.source_name, source_type: price ? 'rental_listing' : 'university_housing',
      identity_source_url: identityURL, location_source_url: locationURL,
      location_kind: location?.kind ?? 'published_address', location_license: location?.license,
      distance_basis: distanceBasis,
      distance_note: listing.campus_distance?.note || (location
        ? 'ระยะเส้นตรงจากตำแหน่งโครงการถึงจุดอ้างอิงของมหาวิทยาลัย'
        : 'ระยะทางตามแหล่งข้อมูลที่เผยแพร่'),
      price_basis: price ? priceBasis : null, price_scope: price ? 'observed_listing_range' : 'unavailable',
      current_rate_confirmed: false, availability_confirmed: false, price_note: listing.price_note,
      sources: [source], photos: [],
    },
  }
})

const fingerprint = (table, key, order) => `(select md5(coalesce(jsonb_agg(to_jsonb(t) order by ${order})::text, '[]'))
      from public.${table} t where not (t.${key} = any(batch_ids)))`
const dormsFingerprint = fingerprint('dorms', 'id', 't.id')
const linksFingerprint = fingerprint('dorm_universities', 'dorm_id', 't.dorm_id, t.university_id')
const total = rows.length
const sql = `-- Reviewed campus expansion. Public listing facts, with photos withheld pending rights review.
begin;
set local lock_timeout = '5s';
set local statement_timeout = '30s';
lock table public.dorms, public.dorm_universities in share row exclusive mode;

do $campus_import$
declare
  listings jsonb := ${quote('[\n' + rows.map(row => JSON.stringify(row)).join(',\n') + '\n]')}::jsonb;
  batch_ids text[] := array(select item->>'id' from jsonb_array_elements(listings) as candidates(item));
  duplicate_name text;
  original_dorms text;
  original_links text;
begin
  if cardinality(batch_ids) <> ${total} or
    (select count(distinct id) from unnest(batch_ids) as ids(id)) <> ${total} or
    exists (select 1 from jsonb_array_elements(listings) as candidates(item)
      where (item->>'distance_km')::numeric not between 0 and 3)
  then raise exception 'Invalid candidate batch'; end if;

  select format('%s conflicts with %s', item->>'id', d.id) into duplicate_name
  from jsonb_array_elements(listings) as candidates(item) cross join public.dorms d
  where d.id = item->>'id'
    or (item->'identity_names') ? regexp_replace(lower(d.name), '[^[:alnum:]]+', '', 'g')
    or d.source_metadata->>'source_url' = item->'source_metadata'->>'source_url'
    or d.source_metadata->>'identity_source_url' = item->'source_metadata'->>'identity_source_url'
    or d.source_metadata->>'location_source_url' = item->'source_metadata'->>'location_source_url'
    or d.source_metadata->>'source_id' = item->'source_metadata'->>'source_id'
    or exists (
      select 1 from jsonb_array_elements(case when jsonb_typeof(d.source_metadata->'sources') = 'array'
        then d.source_metadata->'sources' else '[]'::jsonb end) as src
      where src->>'source_url' = item->'source_metadata'->>'source_url'
         or src->>'source_id' = item->'source_metadata'->>'source_id'
    )
    or (abs(d.latitude - (item->>'latitude')::double precision) < 0.0002
      and abs(d.longitude - (item->>'longitude')::double precision) < 0.0002)
  limit 1;
  if duplicate_name is not null then raise exception 'Catalog identity collision: %', duplicate_name; end if;

  original_dorms := ${dormsFingerprint};
  original_links := ${linksFingerprint};

  insert into public.dorms (id, name, type, catalog_status, address, description,
    price_min, price_max, primary_university_id, latitude, longitude, is_sample, source_metadata)
  select id, name, type, 'rental_listing', address, description,
    price_min, price_max, university_id, latitude, longitude, false, source_metadata
  from jsonb_to_recordset(listings) as item(id text, name text, type text,
    university_id text, address text, description text, price_min integer, price_max integer,
    latitude double precision, longitude double precision, source_metadata jsonb);

  insert into public.dorm_universities (dorm_id, university_id, distance_km)
  select id, university_id, distance_km
  from jsonb_to_recordset(listings) as item(id text, university_id text, distance_km numeric(8,3));

  if (select count(*) from public.dorms d where d.id = any(batch_ids)) <> ${total}
    or (select count(*) from public.dorm_universities l where l.dorm_id = any(batch_ids)) <> ${total}
    or original_dorms is distinct from ${dormsFingerprint}
    or original_links is distinct from ${linksFingerprint}
  then raise exception 'New rows incomplete or existing catalog changed'; end if;
end $campus_import$;
set constraints all immediate;

set local role anon;
do $public_read$
begin
  if (select count(*) from public.dorms
      where source_metadata->>'catalog_import_batch' = '${batch}') <> ${total}
  then raise exception 'New catalog rows are unavailable to public readers'; end if;
end $public_read$;
reset role;
`

const outcome = `select count(*)::int as catalog_total,
       count(*) filter (where source_metadata->>'catalog_import_batch' = '${batch}')::int as batch_rows,
       (select count(*) from public.dorm_universities)::int as campus_links,
       (select count(*) from public.dorm_images)::int as gallery_images
from public.dorms;`

fs.writeFileSync(path.join(__dirname, 'import-reviewed.sql'), sql + 'commit;\n\n' + outcome + '\n')
fs.writeFileSync(path.join(__dirname, 'dry-run.sql'), sql + 'rollback;\n\n' + outcome.replace('select count(*)', "select 'dry_run_rolled_back' as result, count(*)") + '\n')
console.table(rows.map(({ id, distance_km, price_min, price_max }) => ({ id, distance_km, price_min, price_max })))
