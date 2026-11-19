// Read saved listing HTML, or collect bounded public pages with the publisher's permission.
const fs = require('node:fs/promises')
const path = require('node:path')
const { createHash } = require('node:crypto')
const folder = path.join(__dirname, '..', 'data/catalog-import/renthub-review')
const excluded = new Set(require('../data/photo-research/excluded-photo-fingerprints.json').images.map(photo => photo.url_sha256))
const hash = value => createHash('sha256').update(value).digest('hex')
const rentHubId = /^renthub-(\d+)-(?:kmutt|ku)$/
const zones = { kmutt:'ม-เทคโนโลยีพระจอมเกล้าธนบุรี', ku:'ม-เกษตรศาสตร์' }
function pageData(html) {
  const match = html.match(/<script id="__NEXT_DATA__"[^>]*>(.*?)<\/script>/s)
  if (!match) throw new Error('Public page data not found')
  return JSON.parse(match[1]).props.pageProps
}
async function readPage(url) {
  const response = await fetch(url, { signal:AbortSignal.timeout(30000), redirect:'error' })
  if (!response.ok) throw new Error('HTTP '+response.status+' '+url)
  return response.text()
}

function rentHubSource(property) {
  const identity = rentHubId.exec(property.id)
  const url = new URL(property.source_metadata.source_url)
  if (!identity || property.source_metadata.source_name !== 'RentHub' || url.origin !== 'https://www.renthub.in.th' ||
      url.username || url.password || url.search || url.hash) throw new Error('Not a reviewed RentHub listing: ' + property.id)
  return { id: identity[1], url: url.href }
}

function rentHubGallery(html, property, localPhotos = []) {
  const source = rentHubSource(property)
  const { listing } = pageData(html)
  if (String(listing?.id) !== source.id) throw new Error('RentHub listing ID mismatch: ' + property.id)
  const documented = [...(listing.pictures || [])].sort((a, b) => a.position - b.position)
  const cover = documented.find(photo => photo.pictureUrl === listing.coverPicture) || { pictureUrl: listing.coverPicture }
  const existing = [...(property.source_metadata.photos || []), ...localPhotos]
  const seen = new Set(existing.map(photo => photo.image_url))
  const photos = []
  let previouslyExcluded = 0
  for (const picture of [cover, ...documented]) {
    if (photos.length >= 15 - existing.length) break
    // Only use the publisher's documented, unchanged JPEG path.
    if (!/^\/listing_picture\/[a-zA-Z0-9/_-]+\.jpg$/.test(picture.pictureUrl || '')) continue
    const image_url = 'https://bcdn.renthub.in.th' + picture.pictureUrl
    if (seen.has(image_url)) continue
    seen.add(image_url)
    const fingerprint = hash(image_url)
    if (excluded.has(fingerprint)) { previouslyExcluded++; continue }
    photos.push({
      source_name: 'RentHub', source_url: source.url, image_url,
      local_preview_path: 'outputs/rental-photos/' + property.id + '-' + fingerprint.slice(0, 16) + '.jpg',
      publisher_watermark: typeof picture.watermark === 'boolean' ? picture.watermark : null,
      alt_text: property.name + ' · รูปจากประกาศ RentHub',
    })
  }
  return { listings: [{ id: property.id, name: property.name, photos }], previouslyExcluded }
}

async function collectZones(publisher) {
  await fs.mkdir(folder,{recursive:true})
  for (const [university,zone] of Object.entries(zones)) {
    if (publisher === 'RentHub') {
      const url='https://www.renthub.in.th/อพาร์ทเม้นท์-ห้องพัก-หอพัก/'+zone
      const d=pageData(await readPage(url))
      // Keep factual listing evidence and image references, no account/contact data or marketing copy.
      const pages=[{url,page:d.page,pagination:d.pagination,zone:{id:d.zone.id,name:d.zone.name,location:d.zone.location},
        listings:d.listings.map(x=>Object.fromEntries(['id','name','slug','propertyType','houseNumber','street','road','subdistrict','district','province','distance','price','coverPicture','modifiedAt','updatedAt'].map(k=>[k,x[k]]))),
        condos:(d.propertyhubListings||[]).map(x=>Object.fromEntries(['id','project','slug','postType','propertyType','price','roomInformation','coverPicture','modifiedAt','updatedAt'].map(k=>[k,x[k]])))}]
      await fs.writeFile(path.join(folder,university+'-pages.json'),JSON.stringify({collected_at:new Date().toISOString(),pages},null,2)+'\n')
      console.log(university, pages.map(p=>({page:p.page,listings:p.listings.length,condos:p.condos.length})))
      continue
    }
    const url='https://propertyhub.in.th/เช่าคอนโด/'+zone
    try {
      const d=pageData(await readPage(url))
      await fs.writeFile(path.join(folder,university+'-condo-structure.json'),JSON.stringify({url,keys:Object.keys(d)},null,2))
      // Inspect schema first before selecting public fields for import.
      console.log('condo page',university,Object.keys(d))
      const list=Array.isArray(d.listings) ? d.listings : d.listings?.listings
      if (Array.isArray(list)) {
        const publicRows=list.map(x=>Object.fromEntries(['id','project','slug','postType','propertyType','price','roomInformation','coverPicture','modifiedAt','updatedAt','distance'].map(k=>[k,x[k]])))
        await fs.writeFile(path.join(folder,university+'-condos.json'),JSON.stringify({url,collected_at:new Date().toISOString(),listings:publicRows},null,2)+'\n')
        console.log('condos',publicRows.length)
      }
    } catch(error) { console.log('condo page unavailable:',error.message) }
  }
}
async function main() {
  const [mode, target, file] = process.argv.slice(2)
  if (mode === '--authorized-zones' && ['RentHub', 'PropertyHub'].includes(target) && !file) return collectZones(target)
  if ((mode === '--saved-listing' && file) || (mode === '--authorized-listing' && !file)) {
    const data = JSON.parse(await fs.readFile(path.join(folder, 'reviewed-catalog.json'), 'utf8'))
    const property = data.listings.find(row => row.id === target)
    if (!property) throw new Error('Unknown reviewed listing: ' + target)
    const html = file ? await fs.readFile(file, 'utf8') : await readPage(rentHubSource(property).url)
    const previews = await fs.readFile(path.resolve(folder, '../../../outputs/rental-photos/reviewed-local-previews.js'), 'utf8').catch(error => {
      if (error.code !== 'ENOENT') throw error
      return '[]'
    })
    const local = JSON.parse(previews).find(row => row.id === property.id && row.name === property.name)
    console.log(JSON.stringify(rentHubGallery(html, property, local?.photos), null, 2))
    return
  }
  throw new Error('Use --saved-listing LISTING_ID FILE. With publisher permission use --authorized-listing LISTING_ID or --authorized-zones RentHub|PropertyHub.')
}
module.exports={pageData,rentHubGallery}
if(require.main===module)main().catch(e=>{console.error(e.message);process.exitCode=1})
