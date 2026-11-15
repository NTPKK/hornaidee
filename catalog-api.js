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
    async function load() {
      const [universities, amenities, dorms, links, facilities, images] = await Promise.all([
        rows('universities', 'id,name,short_name', 'id'),
        rows('amenities', 'id,label', 'id'),
        rows('dorms', 'id,name,type,description,address,price_min,price_max,is_sample', 'id'),
        rows('dorm_universities', 'dorm_id,university_id,distance_km', 'dorm_id,university_id'),
        rows('dorm_amenities', 'dorm_id,amenity_id', 'dorm_id,amenity_id'),
        rows('dorm_images', 'id,dorm_id,storage_path,alt_text,sort_order', 'dorm_id,sort_order,id'),
      ])
      const validNumber = value => ['number', 'string'].includes(typeof value) && String(value).trim() !== '' && Number.isFinite(Number(value)) && Number(value) >= 0
      for (const dorm of dorms) {
        if (typeof dorm.id !== 'string' || !dorm.id.trim() || typeof dorm.name !== 'string' || !dorm.name.trim() ||
            !['dorm', 'condo'].includes(dorm.type) || !validNumber(dorm.price_min) || !validNumber(dorm.price_max) ||
            Number(dorm.price_max) < Number(dorm.price_min)) throw new Error('ข้อมูลหอพักหรือราคาไม่ถูกต้อง')
      }
      for (const link of links) {
        if (!validNumber(link.distance_km)) throw new Error('ข้อมูลระยะทางไม่ถูกต้อง')
      }
      return {
        universities: universities.map(u => ({ id: u.id, name: u.name, shortName: u.short_name })),
        amenityNames: Object.fromEntries(amenities.map(a => [a.id, a.label])),
        dorms: dorms.map(d => ({
          id: d.id, name: d.name, type: d.type, description: d.description, address: d.address,
          min: Number(d.price_min), max: Number(d.price_max), isSample: d.is_sample,
          distances: Object.fromEntries(links.filter(l => l.dorm_id === d.id).map(l => [l.university_id, Number(l.distance_km)])),
          amenities: facilities.filter(a => a.dorm_id === d.id).map(a => a.amenity_id),
          images: images.filter(i => i.dorm_id === d.id), reviews: [], reviewsAvailable: false,
        })),
      }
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
    return { load, imageUrl }
  }
  app.catalogApi = { createReader }
})(globalThis)
