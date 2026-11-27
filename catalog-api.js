// ตั๋ม: Supabase REST reader, no SDK/dependencies or account mutations.
(function (root) {
  'use strict'
  const app = root.Hornaidee ||= {}

  function createReader(config, request = root.fetch.bind(root)) {
    if (!/^sb_publishable_[A-Za-z0-9_-]+$/.test(config.publishableKey || '')) {
      throw new Error('กรุณาตั้งค่า publishable key สำหรับหน้าเว็บ')
    }
    const base = new URL(config.url)
    if (base.protocol !== 'https:' || base.username || base.password || base.pathname !== '/' || base.search || base.hash) {
      throw new Error('กรุณาตั้งค่า Supabase URL แบบ https://ชื่อโปรเจกต์.supabase.co')
    }
    const headers = { apikey: config.publishableKey }
    async function json(path, options = {}) {
      const controller = new AbortController()
      const timer = setTimeout(() => controller.abort(), 15000)
      try {
        const response = await request(base.origin + path, { ...options, headers: { ...headers, ...options.headers }, signal: controller.signal })
        if (!response.ok) throw new Error('อ่านข้อมูลไม่สำเร็จ (HTTP ' + response.status + ')')
        return await response.json()
      } finally { clearTimeout(timer) }
    }
    async function rows(table, columns, order) {
      const all = []
      const seen = new Set()
      // Explicit pages: never silently calculate statistics from the first API page.
      let offset = 0
      for (;;) {
        const query = new URLSearchParams({ select: columns, order, offset: String(offset), limit: '500' })
        const page = await json('/rest/v1/' + table + '?' + query)
        if (!Array.isArray(page)) throw new Error('รูปแบบข้อมูลจากฐานข้อมูลไม่ถูกต้อง')
        for (const row of page) {
          if (!row || typeof row !== 'object' || Array.isArray(row)) throw new Error('แถวข้อมูลไม่ถูกต้อง')
          const identity = JSON.stringify(order.split(',').map(key => row[key]))
          if (seen.has(identity)) throw new Error('ข้อมูลซ้ำระหว่างโหลด กรุณาลองใหม่')
          seen.add(identity)
        }
        all.push(...page)
        if (!page.length) return all
        // Continue even for short pages: project max-rows may be below 500.
        offset += page.length
      }
    }
    async function load({ includePlaces = false } = {}) {
      const [universities, amenities, dorms, links, facilities, images] = await Promise.all([
        rows('universities', 'id,name,short_name,latitude,longitude', 'id'),
        rows('amenities', 'id,label', 'id'),
        rows('dorms', 'id,name,type,catalog_status,description,address,price_min,price_max,is_sample,latitude,longitude,source_metadata', 'id'),
        rows('dorm_universities', 'dorm_id,university_id,distance_km', 'dorm_id,university_id'),
        rows('dorm_amenities', 'dorm_id,amenity_id', 'dorm_id,amenity_id'),
        rows('dorm_images', 'id,dorm_id,storage_path,alt_text,sort_order', 'dorm_id,sort_order,id'),
      ])
      let reviews = [], reviewsAvailable = true
      try { reviews = await rows('public_reviews', 'id,dorm_id,rating,title,body,created_at,author_name,author_avatar_url,author_status', 'id') }
      catch (_) { reviewsAvailable = false }
      const validNumber = value => ['number', 'string'].includes(typeof value) && String(value).trim() !== '' && Number.isFinite(Number(value)) && Number(value) >= 0
      for (const dorm of dorms) {
        const status = dorm.catalog_status ?? 'rental_listing'
        const mapped = status === 'mapped'
        if (typeof dorm.id !== 'string' || !dorm.id.trim() || typeof dorm.name !== 'string' || !dorm.name.trim() ||
            !['rental_listing', 'mapped'].includes(status) ||
            (!['dorm', 'condo'].includes(dorm.type) && !(mapped && dorm.type === null)) ||
            (dorm.price_min !== null && !validNumber(dorm.price_min)) || (dorm.price_max !== null && !validNumber(dorm.price_max)) ||
            (dorm.price_min !== null && dorm.price_max !== null && Number(dorm.price_max) < Number(dorm.price_min))) throw new Error('ข้อมูลหอพักหรือราคาไม่ถูกต้อง')
        if (mapped && (dorm.price_min !== null || dorm.price_max !== null || dorm.source_metadata?.rental_confirmed !== false ||
            !/^https:\/\/www\.openstreetmap\.org\/(node|way|relation)\/\d+$/.test(dorm.source_metadata?.source_url || '') ||
            ![dorm.latitude, dorm.longitude].every(value => typeof value === 'number' && Number.isFinite(value)) ||
            Math.abs(dorm.latitude) > 90 || Math.abs(dorm.longitude) > 180)) throw new Error('ข้อมูลสถานที่จากแผนที่ไม่ถูกต้อง')
      }
      for (const link of links) {
        if (!validNumber(link.distance_km)) throw new Error('ข้อมูลระยะทางไม่ถูกต้อง')
      }
      const catalog = dorms.filter(d => includePlaces || d.catalog_status !== 'mapped').map(d => ({
          id: d.id, name: d.name, type: d.type, catalogStatus: d.catalog_status ?? 'rental_listing', isMappedPlace: d.catalog_status === 'mapped', description: d.description, address: d.address,
          min: d.price_min === null ? null : Number(d.price_min), max: d.price_max === null ? null : Number(d.price_max), isSample: d.is_sample,
          distances: Object.fromEntries(links.filter(l => l.dorm_id === d.id).map(l => [l.university_id, Number(l.distance_km)])),
          amenities: facilities.filter(a => a.dorm_id === d.id).map(a => a.amenity_id),
          latitude: d.latitude, longitude: d.longitude, sourceMetadata: d.source_metadata || {},
          images: images.filter(i => i.dorm_id === d.id), reviewsAvailable,
          reviews: reviews.filter(r => r.dorm_id === d.id).map(r => ({
            id: r.id, rating: r.rating, title: r.title, text: r.body,
            author: r.author_name, avatarUrl: r.author_avatar_url || '', authorStatus: r.author_status || '', date: r.created_at.slice(0, 10), createdAt: r.created_at,
          })),
        }))
      return {
        universities: universities.map(u => ({ id: u.id, name: u.name, shortName: u.short_name, latitude: u.latitude, longitude: u.longitude })),
        amenityNames: Object.fromEntries(amenities.map(a => [a.id, a.label])),
        dorms: catalog, placesAvailable: true,
      }
    }
    async function getReviewDorm(id, { includeSummary = false } = {}) {
      if (typeof id !== 'string' || !id.trim()) return null
      const columns = includeSummary
        ? 'id,name,type,catalog_status,price_min,price_max'
        : 'id,name'
      const query = new URLSearchParams({ select: columns, id: 'eq.' + id, limit: '2' })
      const matches = await json('/rest/v1/dorms?' + query)
      if (!Array.isArray(matches) || matches.length > 1) throw new Error('ข้อมูลหอพักไม่ถูกต้อง')
      if (!matches.length) return null
      const dorm = matches[0]
      if (dorm?.id !== id || typeof dorm.name !== 'string' || !dorm.name.trim()) throw new Error('ข้อมูลหอพักไม่ถูกต้อง')
      if (!includeSummary) return { id: dorm.id, name: dorm.name }

      // Distances are optional. An unavailable relation must not block writing a review.
      let dormUniversities = []
      try {
        const links = new URLSearchParams({
          select: 'distance_km,university:universities(short_name)',
          dorm_id: 'eq.' + id,
        })
        const data = await json('/rest/v1/dorm_universities?' + links)
        if (Array.isArray(data)) dormUniversities = data
      } catch (_) { /* The form can still show the dorm name and available price. */ }
      return { ...dorm, dorm_universities: dormUniversities }
    }
    async function imageUrl(path) {
      if (typeof path !== 'string' || path.split('/').some(part => !part || part === '.' || part === '..') || path.includes('\\')) {
        throw new Error('ตำแหน่งไฟล์รูปไม่ถูกต้อง')
      }
      const encoded = path.split('/').map(encodeURIComponent).join('/')
      const data = await json('/storage/v1/object/sign/dorm-images/' + encoded, {
        method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ expiresIn: 3600 }),
      })
      const signed = data.signedURL || data.signedUrl
      if (typeof signed !== 'string') throw new Error('ไม่พบ URL รูปหอพัก')
      const url = new URL(signed.startsWith('/object/') ? '/storage/v1' + signed : signed, base.origin)
      if (url.origin !== base.origin || url.protocol !== 'https:') throw new Error('URL รูปไม่ถูกต้อง')
      return url.href
    }
    async function loadPlaces() {
      // Compatibility for the retired map section; all records now come from dorms.
      const data = await load({ includePlaces: true })
      return data.dorms.filter(d => d.isMappedPlace).map(d => ({
        ...d.sourceMetadata.housing_place_original,
        id: d.sourceMetadata.legacy_housing_place_id,
        name: d.name, latitude: d.latitude, longitude: d.longitude, address: d.address,
        source_url: d.sourceMetadata.source_url, observed_at: d.sourceMetadata.observed_at,
        university_id: Object.keys(d.distances)[0], distance_km: Object.values(d.distances)[0],
        source_metadata: d.sourceMetadata, rental_confirmed: false,
      }))
    }
    return { load, getReviewDorm, imageUrl, loadPlaces }
  }
  app.catalogApi = { createReader }
})(globalThis)
