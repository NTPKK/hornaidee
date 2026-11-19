// Google Maps embeds for university searches and property locations.
(function (root) {
  'use strict'
  const app = root.Hornaidee ||= {}
  // Keep verified JS campus metadata until the database has map columns.
  const locations = new Map((app.universities || []).map(university => [university.id, { ...university }]))

  function googleMapLinks(query, zoom) {
    // Same iframe format used by KMUTT's public contact page (no SDK/key).
    const embed = new URL('https://www.google.com/maps')
    embed.search = new URLSearchParams({ q: query, output: 'embed', hl: 'th', z: zoom }).toString()
    const external = new URL('https://www.google.com/maps/search/')
    external.search = new URLSearchParams({ api: '1', query }).toString()
    return { embed: embed.href, external: external.href }
  }

  function hasCoordinates(latitude, longitude) {
    return Number.isFinite(latitude) && Number.isFinite(longitude)
      && Math.abs(latitude) <= 90 && Math.abs(longitude) <= 180
  }

  function mapLinks(university) {
    if (!university) return null
    university = { ...locations.get(university.id), ...university }
    const { latitude, longitude } = university
    const campus = String(university.mapQuery || university.name || '').trim()
    const place = campus || (hasCoordinates(latitude, longitude) ? latitude + ',' + longitude : '')
    if (!place) return null
    // Google supplies the nearby results. Never pass our mock listings as real pins.
    const query = String(university.mapSearchQuery || '').trim() || 'หอพักใกล้ ' + place
    return googleMapLinks(query, '15')
  }

  function propertyMapLinks(dorm) {
    if (!dorm || dorm.isSample === true) return null
    const { latitude, longitude } = dorm
    if (hasCoordinates(latitude, longitude) && (latitude !== 0 || longitude !== 0)) {
      return googleMapLinks(latitude + ',' + longitude, '17')
    }
    const address = typeof dorm.address === 'string' ? dorm.address.trim().replace(/\s+/g, ' ') : ''
    if (!/\p{L}/u.test(address) || /ที่ตั้งตัวอย่าง|^(?:ไม่ระบุ|(?:ยัง)?ไม่มีข้อมูล(?:ที่อยู่)?|n\/?a|unknown|null|undefined)$|^https?:\/\//i.test(address)) return null
    // Imported addresses can contain a redundant road/alley prefix and joined numbers.
    const mapAddress = address.replace(/ซอย\s*(?:ซ\.|ซอย)\s*/g, 'ซอย')
      .replace(/ถนน\s*(?:ถ\.|ถนน)\s*/g, 'ถนน').replace(/([\u0e01-\u0e4e])(?=\d)/g, '$1 ')
    const query = [dorm.name?.trim(), mapAddress].filter(Boolean).join(', ')
    return googleMapLinks(query, '17')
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
  app.catalogMap = { mapLinks, propertyMapLinks, renderUniversityMap }
})(globalThis)
