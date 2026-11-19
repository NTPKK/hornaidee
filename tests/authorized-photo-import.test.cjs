const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs/promises')
const os = require('node:os')
const path = require('node:path')
const { createHash } = require('node:crypto')
const { buildPlan, importSql } = require('../scripts/build-authorized-photo-import.cjs')

async function localPhoto(t) {
  const directory = await fs.mkdtemp(path.join(os.tmpdir(), 'hornaidee-photo-test-'))
  const bytes = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X2Z0AAAAASUVORK5CYII=', 'base64')
  const file = 'fixture.png'
  t.after(async () => {
    await fs.unlink(path.join(directory, file))
    await fs.rmdir(directory)
  })
  await fs.writeFile(path.join(directory, file), bytes)
  const entry = {
    file, reviewed_sha256: createHash('sha256').update(bytes).digest('hex'),
    source_url: 'https://example.org/property', image_url: 'https://example.org/fixture.png',
    caption: 'ภาพห้องนอน', view: 'bedroom', watermark: 'preserved', identity_evidence: 'Fixture property match',
    rights: { type: 'license', label: 'CC BY 4.0', url: 'https://creativecommons.org/licenses/by/4.0/', credit: 'Fixture author' },
  }
  return { directory, entry, listing: photos => ({ id: 'fixture-property', name: 'ที่พักทดสอบ', photos }) }
}

test('authorized photos retain reviewed bytes and provenance without requiring five images', async t => {
  const { directory, entry, listing } = await localPhoto(t)
  const plan = await buildPlan({ listings: [listing([entry])] }, directory)
  const [photo] = plan.listings[0].photos
  assert.equal(plan.bucket, 'dorm-images')
  assert.equal(photo.watermark, 'preserved')
  assert.equal(photo.reuse_status, 'verified')
  assert.equal(photo.sha256, entry.reviewed_sha256)
  assert.equal(photo.license_url, entry.rights.url)
  assert.equal(photo.alt_text, 'ที่พักทดสอบ · ภาพห้องนอน')
  assert.equal(plan.uploads[0].storage_path, 'fixture-property/' + photo.sha256 + '.png')
  assert.match(importSql(plan), /rollback;\n$/)
  assert.match(importSql(plan, false), /commit;\n$/)
  assert.match(importSql(plan), /stored_count \+ jsonb_array_length\(previews\) >= 15/)
})

test('authorized intake rejects missing rights, changed originals, duplicates and overfull batches', async t => {
  const { directory, entry, listing } = await localPhoto(t)
  const plan = photos => buildPlan({ listings: [listing(photos)] }, directory)
  await assert.rejects(plan([{ ...entry, rights: undefined }]), /Verified reuse rights required/)
  await assert.rejects(plan([{ ...entry, reviewed_sha256: '0'.repeat(64) }]), /bytes changed/)
  await assert.rejects(plan([entry, { ...entry, image_url: 'https://example.org/reposted.png' }]), /Duplicate/)
  await assert.rejects(plan(Array(16).fill(entry)), /up to 15/)
  const owned = await plan([{ ...entry, image_url: null, rights: {
    type: 'written_permission', label: 'ได้รับอนุญาต', reference: 'Approved media packet', credit: 'Property owner',
  } }])
  assert.equal(owned.listings[0].photos[0].permission_reference, 'Approved media packet')
  assert.equal(owned.listings[0].photos[0].image_url, null)
})
