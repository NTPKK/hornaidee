// Review publisher photos locally. CDN collection requires permission from that publisher.
const fs = require('node:fs/promises')
const path = require('node:path')
const { createHash } = require('node:crypto')

const root = path.join(__dirname, '..')
const folder = path.join(root, 'data/catalog-import/renthub-review')
const previews = 'outputs/rental-photos'
const cdnHosts = { PropertyHub: 'bcdn.propertyhub.in.th', RentHub: 'bcdn.renthub.in.th' }
const hash = bytes => createHash('sha256').update(bytes).digest('hex')
const localPath = /^outputs\/rental-photos\/[a-z0-9-]+\.(?:jpg|png|webp)$/
const sha256 = /^[a-f0-9]{64}$/
const maxBytes = 5 * 1024 * 1024

function validImage(bytes, file) {
  if (bytes.length < 12 || bytes.length > maxBytes) return false
  switch (path.extname(file)) {
    case '.jpg': return bytes[0] === 255 && bytes[1] === 216
    case '.png': return bytes.subarray(0, 8).equals(Buffer.from('89504e470d0a1a0a', 'hex'))
    case '.webp': return bytes.toString('ascii', 0, 4) === 'RIFF' && bytes.toString('ascii', 8, 12) === 'WEBP'
    default: return false
  }
}

async function savePreview(file, bytes) {
  const target = path.join(root, file)
  try {
    await fs.writeFile(target, bytes, { flag: 'wx' })
  } catch (error) {
    if (error.code !== 'EEXIST') throw error
    if (!(await fs.readFile(target)).equals(bytes)) throw new Error('Existing preview differs: ' + file)
  }
}

async function restore(manifest) {
  const { listings } = JSON.parse(await fs.readFile(manifest, 'utf8'))
  const restored = []
  const ids = new Set(), images = new Set()
  for (const { id, name, photos } of listings) {
    if (!/^[a-z0-9-]+$/.test(id) || !name || ids.has(id) || !Array.isArray(photos) || photos.length > 15) {
      throw new Error('Invalid reviewed property: ' + id)
    }
    ids.add(id)
    const entries = []
    for (const { file, ...photo } of photos) {
      const target = photo.local_preview_path
      if (!localPath.test(target) || (!path.basename(target).startsWith(id + '-') && path.parse(target).name !== id) ||
          !/^outputs\/[a-z0-9/-]+\.(?:jpg|png|webp)$/.test(file) ||
          !photo.source_name || !photo.alt_text || !sha256.test(photo.sha256) || !/^https:\/\//.test(photo.source_url) ||
          photo.identity_review !== 'matched_source_project' || !['visible', 'not_visible'].includes(photo.watermark_review)) {
        throw new Error('Unreviewed or invalid preview: ' + id)
      }
      const keys = [target, photo.sha256, photo.image_url].filter(Boolean)
      if (keys.some(key => images.has(key))) throw new Error('Duplicate preview: ' + target)
      for (const key of keys) images.add(key)
      const bytes = await fs.readFile(path.join(root, file))
      if (!validImage(bytes, target) || hash(bytes) !== photo.sha256) throw new Error('Reviewed bytes do not match: ' + file)
      await savePreview(target, bytes)
      entries.push({ ...photo, bytes: bytes.length, reuse_status: 'not_verified' })
    }
    if (entries.length) restored.push({ id, name, photos: entries })
  }
  await writeManifest('reviewed-local-previews.js', restored)
  console.log(JSON.stringify({ photos: imagesIn(restored), properties: restored.length }))
}

const imagesIn = listings => listings.reduce((count, row) => count + row.photos.length, 0)

async function writeManifest(name, content) {
  const target = path.join(root, previews, name)
  const temporary = target + '.' + process.pid + '.tmp'
  await fs.writeFile(temporary, JSON.stringify(content, null, 2) + '\n')
  await fs.rename(temporary, target)
}

async function verifyRetained(publisher, manifest) {
  const { images } = JSON.parse(await fs.readFile(manifest || path.join(folder, 'photo-preview-manifest.json'), 'utf8'))
  const rows = images.filter(photo => photo.source_name === publisher)
  const missing = [], changed = []
  for (const photo of rows) {
    const file = photo.local_preview_path
    if (!localPath.test(file) || !sha256.test(photo.sha256)) throw new Error('Invalid historical preview: ' + photo.id)
    const bytes = await fs.readFile(path.join(root, file)).catch(error => {
      if (error.code !== 'ENOENT') throw error
      return null
    })
    if (!bytes) missing.push(photo.id)
    else if (!validImage(bytes, file) || hash(bytes) !== photo.sha256) changed.push(photo.id)
  }
  console.log(JSON.stringify({ publisher, checked: rows.length, verified: rows.length - missing.length - changed.length, missing, changed }))
  if (missing.length || changed.length) process.exitCode = 1
}

async function collect(publisher, manifest) {
  const input = manifest || path.join(folder, 'reviewed-catalog.json')
  const { listings } = JSON.parse(await fs.readFile(input, 'utf8'))
  const results = []
  for (const row of listings) {
    const photos = row.source_metadata?.photos || row.photos
    for (const photo of (photos || []).slice(0, 15)) {
      if (photo.source_name !== publisher) continue
      const file = photo.local_preview_path
      const url = new URL(photo.image_url)
      if (!localPath.test(file) || url.protocol !== 'https:' || url.host !== cdnHosts[publisher] ||
          url.username || url.password || url.search || url.hash) throw new Error('Unexpected image source')
      const existing = await fs.readFile(path.join(root, file)).catch(error => {
        if (error.code !== 'ENOENT') throw error
      })
      if (existing && (!photo.sha256 || hash(existing) !== photo.sha256)) throw new Error('Existing preview differs: ' + file)
      let bytes = existing
      if (!bytes) {
        const response = await fetch(url, { signal: AbortSignal.timeout(20000), redirect: 'error' })
        if (!response.ok || !response.headers.get('content-type')?.startsWith('image/jpeg')) {
          throw new Error('CDN image unavailable: HTTP ' + response.status)
        }
        bytes = Buffer.from(await response.arrayBuffer())
      }
      if (!validImage(bytes, file) || (photo.sha256 && hash(bytes) !== photo.sha256)) throw new Error('Image bytes failed review: ' + file)
      await savePreview(file, bytes)
      results.push({ id: row.id, ...photo, bytes: bytes.length, sha256: hash(bytes), downloaded: !existing })
    }
  }
  // Collection alone does not publish the file in the local gallery.
  await writeManifest('cdn-retrieval-manifest.json', { publisher, images: results })
  console.log(JSON.stringify({ downloaded: results.filter(photo => photo.downloaded).length, retained: results.filter(photo => !photo.downloaded).length }))
}

async function main() {
  const [mode, source, manifest] = process.argv.slice(2)
  if (mode === '--restore' && source && !manifest) {
    await fs.mkdir(path.join(root, previews), { recursive: true })
    return restore(source)
  }
  if (mode === '--authorized-cdn' && Object.hasOwn(cdnHosts, source)) {
    await fs.mkdir(path.join(root, previews), { recursive: true })
    return collect(source, manifest)
  }
  if (mode === '--verify-retained' && Object.hasOwn(cdnHosts, source)) return verifyRetained(source, manifest)
  throw new Error('Use --restore REVIEWED.json, --verify-retained PropertyHub|RentHub, or --authorized-cdn PropertyHub|RentHub [CANDIDATES.json] with the publisher’s collection permission.')
}

if (require.main === module) main().catch(error => { console.error(error.message); process.exitCode = 1 })
