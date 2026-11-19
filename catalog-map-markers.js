// Optional Maps JavaScript API: real coordinates + site prices/reviews, no fabricated pins.
(function (root) {
  'use strict'
  const app = root.Hornaidee ||= {}
  let sdkPromise, sequence = 0, markers = []
  const campusLocations = new Map((app.universities || []).map(u => [u.id, { ...u }]))

  function position(item) {
    return item && typeof item.latitude === 'number' && typeof item.longitude === 'number'
      && Number.isFinite(item.latitude) && Number.isFinite(item.longitude)
      && Math.abs(item.latitude) <= 90 && Math.abs(item.longitude) <= 180
      ? { lat: item.latitude, lng: item.longitude } : null
  }

  function markerData(dorm, universityId) {
    const point = position(dorm)
    if (!point || !Object.hasOwn(dorm.distances || {}, universityId)) return null
    const distance = dorm.distances[universityId]
    const reviews = dorm.reviewsAvailable === false ? null : dorm.reviews
    const validReviews = Array.isArray(reviews) && reviews.every(r => Number.isInteger(r.rating) && r.rating >= 1 && r.rating <= 5)
    const count = validReviews ? reviews.length : null
    const average = count ? reviews.reduce((sum, r) => sum + r.rating, 0) / count : null
    return {
      id: dorm.id, name: dorm.name, position: point,
      price: typeof dorm.min === 'number' && Number.isFinite(dorm.min) && dorm.min >= 0 ? dorm.min : null,
      distance: typeof distance === 'number' && Number.isFinite(distance) && distance >= 0 ? distance : null,
      average, count,
      sample: dorm.isSample === true || (dorm.isSample === undefined && app.catalogConfig?.mode === 'mock'),
      sourceYear: Number.isInteger(dorm.sourceMetadata?.price_source_year) ? dorm.sourceMetadata.price_source_year : null,
      osm: dorm.sourceMetadata?.location_license === 'ODbL-1.0',
    }
  }

  function buildCard(data, doc = root.document) {
    const card = doc.createElement('div')
    card.className = 'dorm-map-card'
    const title = doc.createElement('strong')
    title.textContent = (data.average === null ? '' : '★ ' + data.average.toFixed(1) + ' ') + data.name
    const detail = doc.createElement('span')
    const distance = data.distance === null ? '' : (data.distance < 1 ? Math.round(data.distance * 1000) + ' ม.' : data.distance + ' กม.')
    detail.textContent = [distance, data.price === null ? 'ยังไม่มีข้อมูลราคา' : 'เริ่ม ฿' + data.price.toLocaleString('th-TH') + '/เดือน'].filter(Boolean).join(' · ')
    const rating = doc.createElement('small')
    rating.textContent = data.count === null ? 'ยังไม่เชื่อมรีวิว' : data.count ? data.count + ' รีวิว' : 'ยังไม่มีรีวิว'
    if (data.sample) rating.textContent += ' · ข้อมูลตัวอย่าง'
    card.append(title, detail, rating)
    if (data.sourceYear) {
      const source = doc.createElement('small')
      source.textContent = 'ราคาอ้างอิงปี ' + (data.sourceYear + 543) + ' · ยืนยันกับผู้ให้เช่าอีกครั้ง'
      card.append(source)
    }
    if (data.osm) {
      const source = doc.createElement('small')
      source.textContent = 'พิกัด © OpenStreetMap contributors · ODbL'
      card.append(source)
    }
    return card
  }

  function loadSdk(key) {
    if (root.google?.maps?.marker?.AdvancedMarkerElement) return Promise.resolve(root.google.maps)
    if (sdkPromise) return sdkPromise
    sdkPromise = new Promise((resolve, reject) => {
      const script = root.document.createElement('script')
      const cleanup = () => { root.clearTimeout(timer); delete root.hornaideeMapsReady }
      const fail = () => { cleanup(); script.remove(); reject(new Error('โหลดแผนที่ไม่สำเร็จ')) }
      const timer = root.setTimeout(fail, 20000)
      root.hornaideeMapsReady = () => { cleanup(); resolve(root.google.maps) }
      const url = new URL('https://maps.googleapis.com/maps/api/js')
      url.search = new URLSearchParams({ key, loading: 'async', libraries: 'marker', callback: 'hornaideeMapsReady', language: 'th', v: 'weekly' }).toString()
      script.src = url.href
      script.async = true
      script.onerror = fail
      root.document.head.append(script)
    }).catch(error => { sdkPromise = undefined; throw error })
    return sdkPromise
  }

  async function render(university) {
    const current = ++sequence
    const doc = root.document
    const target = doc.getElementById('dorm-map')
    const status = doc.getElementById('map-marker-status')
    if (!target || !status) return
    markers.forEach(marker => { marker.map = null })
    markers = []
    target.hidden = true
    const config = app.catalogConfig || {}
    if (!university || !config.googleMapsApiKey) {
      status.textContent = university ? 'ใช้แผนที่ฝังระหว่างรอตั้งค่า API key สำหรับกล่องราคาและคะแนน' : ''
      return
    }
    const campus = position({ ...campusLocations.get(university.id), ...university })
    const pins = (app.dorms || []).map(d => markerData(d, university.id)).filter(Boolean)
    const center = campus || pins[0]?.position
    if (!center) { status.textContent = 'ยังไม่มีพิกัดที่ยืนยันได้สำหรับพื้นที่นี้'; return }
    try {
      const maps = await loadSdk(config.googleMapsApiKey)
      if (current !== sequence) return
      target.hidden = false
      const map = new maps.Map(target, {
        center, zoom: 15, mapId: config.googleMapsMapId || 'DEMO_MAP_ID',
        streetViewControl: false, mapTypeControl: false, gestureHandling: 'cooperative',
      })
      const bounds = new maps.LatLngBounds()
      if (campus) bounds.extend(campus)
      for (const pin of pins) {
        const marker = new maps.marker.AdvancedMarkerElement({
          map, position: pin.position, content: buildCard(pin),
          title: 'ดูรายละเอียด ' + pin.name, gmpClickable: true,
        })
        marker.addEventListener('gmp-click', () => {
          root.location.href = 'dorm.html?' + new URLSearchParams({ id: pin.id, university: university.id })
        })
        markers.push(marker)
        bounds.extend(pin.position)
      }
      doc.getElementById('university-map').hidden = true
      if (pins.length > 1 || (campus && pins.length)) {
        map.fitBounds(bounds, 64)
        maps.event.addListenerOnce(map, 'idle', () => { if (map.getZoom() > 16) map.setZoom(16) })
      }
      status.textContent = pins.length ? 'แสดงหอพักที่มีพิกัด ' + pins.length + ' แห่ง' : 'ยังไม่มีพิกัดหอพักที่ยืนยันได้ในพื้นที่นี้'
    } catch (_) {
      if (current !== sequence) return
      target.hidden = true
      doc.getElementById('university-map').hidden = false
      status.textContent = 'เปิดแผนที่พร้อมกล่องข้อมูลไม่สำเร็จ จึงแสดงแผนที่ฝังแทน'
    }
  }
  app.mapMarkers = { position, markerData, buildCard, render }
})(globalThis)
