// Google Maps embed only. Data source can later be supplied by Supabase.
(function (root) {
  'use strict'
  const app = root.Hornaidee ||= {}
  // Keep verified JS campus metadata until the database has map columns.
  const locations = new Map((app.universities || []).map(university => [university.id, { ...university }]))

  function mapLinks(university) {
    if (!university) return null
    university = { ...locations.get(university.id), ...university }
    const { latitude, longitude } = university
    const hasCoordinates = typeof latitude === 'number' && typeof longitude === 'number'
      && Number.isFinite(latitude) && Number.isFinite(longitude)
      && latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180
    const campus = String(university.mapQuery || university.name || '').trim()
    const place = campus || (hasCoordinates ? latitude + ',' + longitude : '')
    if (!place) return null
    // Google supplies the nearby results. Never pass our mock listings as real pins.
    const query = String(university.mapSearchQuery || '').trim() || 'หอพักใกล้ ' + place
    // Same iframe format used by KMUTT's public contact page (no SDK/key).
    const embed = new URL('https://www.google.com/maps')
    embed.search = new URLSearchParams({ q: query, output: 'embed', hl: 'th', z: '15' }).toString()
    const external = new URL('https://www.google.com/maps/search/')
    external.search = new URLSearchParams({ api: '1', query }).toString()
    return { embed: embed.href, external: external.href }
  }

  function renderUniversityMap(university, doc = root.document) {
    const frame = doc.getElementById('university-map')
    const empty = doc.getElementById('map-empty')
    const name = doc.getElementById('map-university')
    const links = mapLinks(university)
    // With no key, keep the existing embed. Marker rendering handles its own errors.
    if (app.mapMarkers) void app.mapMarkers.render(university)
    name.textContent = university ? 'ค้นหาหอพักรอบ ' + (university.shortName || university.name) : 'เลือกมหาวิทยาลัยเพื่อสำรวจหอพักรอบ ๆ'
    frame.hidden = !links
    empty.hidden = Boolean(links)
    if (!links) {
      frame.removeAttribute('src')
      frame.title = 'แผนที่มหาวิทยาลัย'
      return
    }
    frame.title = 'แผนที่ค้นหาหอพักรอบ ' + (university.shortName || university.name)
    if (frame.getAttribute('src') !== links.embed) frame.src = links.embed
  }
  app.catalogMap = { mapLinks, renderUniversityMap }
})(globalThis)
