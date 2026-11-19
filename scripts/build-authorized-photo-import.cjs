// Build an offline upload plan for explicitly approved originals. No network or database writes.
const fs = require('node:fs/promises')
const path = require('node:path')
const { createHash } = require('node:crypto')
const excluded = require('../data/photo-research/excluded-photo-fingerprints.json').images

const maxPhotos = 15
const maxBytes = 5 * 1024 * 1024
const views = new Set(['exterior', 'interior', 'bedroom', 'bathroom', 'common_area', 'facility'])
const hash = value => createHash('sha256').update(value).digest('hex')
const excludedUrls = new Set(excluded.map(image => image.url_sha256))
const excludedBytes = new Set(excluded.map(image => image.sha256))

function requiredText(value, name) {
  if (typeof value !== 'string' || !value.trim() || /[\u0000-\u001f\u007f]/.test(value)) {
    throw new Error('Missing or invalid ' + name)
  }
  return value.trim()
}

function httpsUrl(value, name) {
  const url = new URL(requiredText(value, name))
  if (url.protocol !== 'https:' || url.username || url.password) throw new Error('Invalid ' + name)
  return url.href
}

function formatOf(bytes) {
  if (bytes.length < 16) throw new Error('Unsupported image file')
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff && bytes.readUInt16BE(bytes.length - 2) === 0xffd9) {
    return ['jpg', 'image/jpeg']
  }
  if (bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex')) && bytes.toString('ascii', 12, 16) === 'IHDR') {
    return ['png', 'image/png']
  }
  if (bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP' && bytes.readUInt32LE(4) + 8 === bytes.length) {
    return ['webp', 'image/webp']
  }
  throw new Error('Unsupported image file')
}

async function buildPlan(manifest, baseDirectory) {
  if (!Array.isArray(manifest?.listings)) throw new Error('Expected approved listings')
  const propertyIds = new Set()
  const sourceUrls = new Set()
  const fileHashes = new Set()
  const uploads = []
  const listings = []
  for (const listing of manifest.listings) {
    const id = requiredText(listing.id, 'property ID')
    const name = requiredText(listing.name, 'property name')
    if (!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id) || propertyIds.has(id)) throw new Error('Invalid or duplicate property ID: ' + id)
    propertyIds.add(id)
    if (!Array.isArray(listing.photos) || listing.photos.length > maxPhotos) throw new Error('Expected up to 15 reviewed photos: ' + id)
    const photos = []
    for (const entry of listing.photos) {
      const sourceUrl = httpsUrl(entry.source_url, 'source page URL')
      const rights = entry.rights
      if (!['license', 'written_permission'].includes(rights?.type)) throw new Error('Verified reuse rights required: ' + id)
      const needsImageUrl = rights.type === 'license' || entry.image_url != null
      const imageUrl = needsImageUrl ? httpsUrl(entry.image_url, 'image URL') : null
      if (!views.has(entry.view)) throw new Error('Unknown photo view: ' + id)
      if (!['absent', 'preserved'].includes(entry.watermark)) throw new Error('Watermark review required: ' + id)
      const rightsLabel = requiredText(rights.label, 'license or permission label')
      const evidence = rights.type === 'license'
        ? httpsUrl(rights.url, 'license URL')
        : requiredText(rights.reference, 'non-sensitive written permission reference')
      const file = path.resolve(baseDirectory, requiredText(entry.file, 'reviewed file'))
      if ((await fs.stat(file)).size > maxBytes) throw new Error('Image exceeds the 5 MiB bucket limit: ' + file)
      const bytes = await fs.readFile(file)
      if (bytes.length > maxBytes) throw new Error('Image exceeds the 5 MiB bucket limit: ' + file)
      const [extension, mime] = formatOf(bytes)
      const sha256 = hash(bytes)
      if (sha256 !== entry.reviewed_sha256) throw new Error('Image bytes changed since review: ' + file)
      if (excludedBytes.has(sha256) || (imageUrl && [entry.image_url, imageUrl].some(url => excludedUrls.has(hash(url))))) {
        throw new Error('Previously excluded image: ' + id)
      }
      if (sourceUrls.has(imageUrl) || fileHashes.has(sha256)) throw new Error('Duplicate approved image: ' + id)
      if (imageUrl) sourceUrls.add(imageUrl)
      fileHashes.add(sha256)
      const caption = requiredText(entry.caption, 'Thai photo caption')
      const storagePath = id + '/' + sha256 + '.' + extension
      photos.push({
        storage_path: storagePath,
        alt_text: name + ' · ' + caption,
        caption,
        view: entry.view,
        identity_evidence: requiredText(entry.identity_evidence, 'property match evidence'),
        source_url: sourceUrl,
        image_url: imageUrl,
        credit: requiredText(rights.credit, 'photo attribution'),
        rights_label: rightsLabel,
        ...(rights.type === 'license' ? { license_url: evidence } : { permission_reference: evidence }),
        watermark: entry.watermark,
        reuse_status: 'verified',
        original_unchanged: true,
        sha256,
        bytes: bytes.length,
        mime,
      })
      uploads.push({ file, storage_path: storagePath, mime, sha256 })
    }
    if (photos.length) listings.push({ id, name, photos })
  }
  return { bucket: 'dorm-images', uploads, listings }
}

function importSql({ listings }, dryRun = true) {
  // Encoding keeps untrusted manifest text out of the SQL and dollar-quote syntax.
  const payload = Buffer.from(JSON.stringify(listings)).toString('base64')
  return `begin;
set local lock_timeout = '5s';
do $photo_import$
declare
  listing jsonb;
  photo jsonb;
  metadata jsonb;
  previews jsonb;
  credits jsonb;
  object_path text;
  new_order integer;
  stored_count integer;
begin
  for listing in select value from jsonb_array_elements(
    convert_from(decode('${payload}', 'base64'), 'UTF8')::jsonb
  ) order by value->>'id' loop
    select source_metadata into strict metadata from public.dorms
    where id = listing->>'id' and name = listing->>'name' for update;
    previews := coalesce(metadata->'photos', '[]'::jsonb);
    credits := coalesce(metadata->'authorized_photos', '{}'::jsonb);
    for photo in select value from jsonb_array_elements(listing->'photos') loop
      object_path := photo->>'storage_path';
      if not exists (
        select 1 from storage.objects o where o.bucket_id = 'dorm-images' and o.name = object_path
        and o.metadata->>'size' = photo->>'bytes' and o.metadata->>'mimetype' = photo->>'mime'
      ) then
        raise exception 'Missing storage object or unexpected file metadata for %', object_path;
      end if;
      if exists (select 1 from public.dorm_images where dorm_id = listing->>'id' and storage_path = object_path) then
        if credits->object_path is distinct from photo then
          raise exception 'Existing photo provenance differs for %', object_path;
        end if;
        continue;
      end if;
      if exists (
        select 1 from jsonb_array_elements(previews) p
        where p.value->>'sha256' = photo->>'sha256' or p.value->>'image_url' = photo->>'image_url'
      ) or exists (
        select 1 from jsonb_each(credits) c
        where c.value->>'sha256' = photo->>'sha256' or c.value->>'image_url' = photo->>'image_url'
      ) then
        raise exception 'Photo already in catalog for %', listing->>'id';
      end if;
      select count(*), coalesce(max(sort_order), -1) + 1 into stored_count, new_order
        from public.dorm_images where dorm_id = listing->>'id';
      if stored_count + jsonb_array_length(previews) >= ${maxPhotos} then
        raise exception 'Gallery limit reached for %', listing->>'id';
      end if;
      insert into public.dorm_images (dorm_id, storage_path, alt_text, sort_order)
      values (listing->>'id', object_path, photo->>'alt_text', new_order);
      credits := credits || jsonb_build_object(object_path, photo);
    end loop;
    update public.dorms set source_metadata = jsonb_set(metadata, '{authorized_photos}', credits)
    where id = listing->>'id' and metadata->'authorized_photos' is distinct from credits;
  end loop;
end;
$photo_import$;
set constraints all immediate;
${dryRun ? 'rollback' : 'commit'};
`
}

async function main() {
  const [manifestPath, outputPath] = process.argv.slice(2)
  if (!manifestPath || !outputPath) throw new Error('Usage: node scripts/build-authorized-photo-import.cjs APPROVED.json OUTPUT_DIR')
  const manifest = JSON.parse((await fs.readFile(manifestPath, 'utf8')).replace(/^\uFEFF/, ''))
  const plan = await buildPlan(manifest, path.dirname(path.resolve(manifestPath)))
  if (!plan.uploads.length) {
    console.log('No approved photos. No import generated.')
    return
  }
  await fs.mkdir(outputPath, { recursive: true })
  await Promise.all([
    fs.writeFile(path.join(outputPath, 'upload-plan.json'), JSON.stringify(plan, null, 2) + '\n'),
    fs.writeFile(path.join(outputPath, 'dry-run.sql'), importSql(plan)),
    fs.writeFile(path.join(outputPath, 'import.sql'), importSql(plan, false)),
  ])
  console.log(`Prepared ${plan.uploads.length} photos for ${plan.listings.length} properties.`)
}

module.exports = { buildPlan, importSql }
if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1 })
