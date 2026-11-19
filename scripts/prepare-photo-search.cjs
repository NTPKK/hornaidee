// Prepare manual discovery links from the reviewed catalog. Search results require rights review.
const imported = require('../data/catalog-import/renthub-review/reviewed-catalog.json').listings
const standalone = require('../data/catalog-import/2026-11-18/reviewed-listings.json').listings
const mapped = require('../data/catalog-import/bulk-places/housing-places.json').listings
const projects = require('../data/catalog-import/renthub-review/projects.json').projects

function google(terms, images = false) {
  const params = new URLSearchParams({ q: terms })
  if (images) params.set('udm', '2')
  return 'https://www.google.com/search?' + params
}

function prepareSearch() {
  const english = new Map(projects.map(project => [project.id, project.nameEnglish]))
  return [...standalone, ...imported, ...mapped].map(row => {
    const id = row.id.startsWith('osm-') ? 'place-' + row.id : row.id
    const metadata = row.source_metadata
    const name = english.get(metadata?.project_id) || row.name
    const campus = row.university_id === 'ku' ? 'เกษตรศาสตร์ บางเขน' : 'บางมด'
    const location = row.address || campus
    const terms = '"' + name.replaceAll('"', '') + '" ' + location
    const portalSearch = domain => google('site:' + domain + ' ' + terms + ' รูปห้อง แกลเลอรี')
    return {
      id,
      name: row.name,
      existing_source: metadata?.source_url || row.source_url || null,
      discovery: {
        ddproperty: portalSearch('ddproperty.com'),
        scancondo: portalSearch('scancondo.com'),
        propertyhub: portalSearch('propertyhub.in.th'),
        official_property: google(terms + ' เว็บไซต์โครงการ ห้องพัก แกลเลอรี'),
        photo_search: google(terms + ' ภายนอก ห้องนอน ห้องน้ำ ส่วนกลาง', true),
        commons: 'https://commons.wikimedia.org/w/index.php?' + new URLSearchParams({
          title: 'Special:MediaSearch', type: 'image', search: terms,
        }),
      },
    }
  })
}

if (require.main === module) process.stdout.write(JSON.stringify(prepareSearch(), null, 2) + '\n')
module.exports = { prepareSearch }
