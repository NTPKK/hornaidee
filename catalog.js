// ตั๋ม: การค้นหาและ UI ของ Home / Search / Dorm Details
// โหลด catalog-data.js และ script.js ก่อน ห้ามใส่โค้ดสมาชิก/หน้ารีวิวในไฟล์นี้
(function (root) {
  'use strict'
  const app = root.Hornaidee
  let { dorms, universities, amenityNames } = app
  const amenityIcons = {
    bathroom: 'shower', fan: 'fan', ac: 'snowflake', kitchen: 'cooking-pot', fridge: 'fridge',
    pool: 'swimming-pool', wifi: 'wifi-high', laundry: 'washing-machine', parking: 'car',
    gym: 'barbell', keycard: 'identification-card', cctv: 'security-camera', security: 'shield',
    elevator: 'elevator', waterheater: 'thermometer', furnished: 'bed', tv: 'television',
    'bicycle-parking': 'bicycle', 'ev-charger': 'charging-station', garden: 'tree',
    sauna: 'thermometer-hot', steam: 'wind', jacuzzi: 'bathtub', library: 'books',
    shuttle: 'bus', playground: 'baby', 'meeting-room': 'users-three', common: 'squares-four',
  }
  function amenityIcon(id) {
    const icon = Object.hasOwn(amenityIcons, id) ? amenityIcons[id] : 'squares-four'
    return '<span class="amenity-icon" aria-hidden="true"><svg focusable="false"><use href="assets/amenities/sprite.svg#' + icon + '"></use></svg></span>'
  }
  const roomAmenities = new Set(['bathroom', 'fan', 'ac', 'kitchen', 'fridge', 'waterheater', 'furnished', 'tv'])

  const hasPrice = value => typeof value === 'number' && Number.isFinite(value) && value >= 0
  // Legacy covers visually reviewed in data/photo-research/restored-legacy-photos.json.
  // Match the exact local path and original source URL; keep unreviewed images hidden.
  const reviewedLegacyPhotos = Object.freeze({
    "outputs/rental-photos/renthub-30303-kmutt.jpg": "https://bcdn.renthub.in.th/listing_picture/202212/20221206/LkWTDpREFvF2Kg5XtkkH.jpg",
    "outputs/rental-photos/renthub-68168-kmutt.jpg": "https://bcdn.renthub.in.th/listing_picture/202602/20260210/r1gLpbM3dhEmwemihNXM.jpg",
    "outputs/rental-photos/renthub-39292-kmutt.jpg": "https://bcdn.renthub.in.th/listing_picture/201708/20170802/Si1N7P6BxTLnaj6gcYgW.jpg",
    "outputs/rental-photos/renthub-69421-kmutt.jpg": "https://bcdn.renthub.in.th/listing_picture/202506/20250604/G5bTc1T7t8sbypbrEbHs.jpg",
    "outputs/rental-photos/renthub-7871-kmutt.jpg": "https://bcdn.renthub.in.th/listing_picture/202308/20230829/53yZZKWt9x6H3LG322kQ.jpg",
    "outputs/rental-photos/renthub-63756-kmutt.jpg": "https://bcdn.renthub.in.th/listing_picture/202207/20220717/SWiRqHz9RvmgR8GX1i3L.jpg",
    "outputs/rental-photos/renthub-63019-kmutt.jpg": "https://bcdn.renthub.in.th/listing_picture/202504/20250424/sb7nzViyG26xoLBx9vUn.jpg",
    "outputs/rental-photos/renthub-57717-kmutt.jpg": "https://bcdn.renthub.in.th/listing_picture/202103/20210302/9QaCPHTthHq2keFKZMVL.jpg",
    "outputs/rental-photos/renthub-33674-kmutt.jpg": "https://bcdn.renthub.in.th/listing_picture/201902/20190207/6PL2B4jJmKA1eyfN7mBx.jpg",
    "outputs/rental-photos/renthub-71369-kmutt.jpg": "https://bcdn.renthub.in.th/listing_picture/202608/20260823/L628XLkXe74kXr8omZXs.jpg",
    "outputs/rental-photos/renthub-1437-kmutt.jpg": "https://bcdn.renthub.in.th/listing_picture/201209/20120925/s7JvDMwpp5a7wyGLRUwZ.jpg",
    "outputs/rental-photos/renthub-66678-kmutt.jpg": "https://bcdn.renthub.in.th/listing_picture/202411/20241103/BbCnGAtcVPbQTFXKcPss.jpg",
    "outputs/rental-photos/renthub-8069-kmutt.jpg": "https://bcdn.renthub.in.th/listing_picture/201309/20130912/52qFJsXVqsewhXRwMBoB.jpg",
    "outputs/rental-photos/renthub-47746-kmutt.jpg": "https://bcdn.renthub.in.th/listing_picture/201902/20190201/n8sPbcwiLFMeizW5RypM.jpg",
    "outputs/rental-photos/renthub-12133-kmutt.jpg": "https://bcdn.renthub.in.th/listing_picture/201501/20150125/DE6iDH2f9KRCdViXCPDn.jpg",
    "outputs/rental-photos/renthub-49468-kmutt.jpg": "https://bcdn.renthub.in.th/listing_picture/201910/20191030/NyTZK6YS7CpvweUetDdh.jpg",
    "outputs/rental-photos/propertyhub-11200-kmutt.jpg": "https://bcdn.propertyhub.in.th/pictures/202605/20260521/XKfiVz8AUQ6FU8DMy43d/be7210af.jpg",
    "outputs/rental-photos/renthub-62930-ku.jpg": "https://bcdn.renthub.in.th/listing_picture/202204/20220415/YtVYjkPwTQn2BcUycNeb.jpg",
    "outputs/rental-photos/renthub-43296-ku.jpg": "https://bcdn.renthub.in.th/listing_picture/201804/20180415/T7c2SSFJodeFizcMAqYB.jpg",
    "outputs/rental-photos/renthub-15419-ku.jpg": "https://bcdn.renthub.in.th/listing_picture/202509/20250922/ztZkM1EY5auCXvkqvhdC.jpg",
    "outputs/rental-photos/renthub-1908-ku.jpg": "https://bcdn.renthub.in.th/listing_picture/202004/20200408/5ynrEarEQYirrKjFyxwM.jpg",
    "outputs/rental-photos/renthub-37036-ku.jpg": "https://bcdn.renthub.in.th/listing_picture/202504/20250421/TahmeuXwjb4r5NRHb219.jpg",
    "outputs/rental-photos/renthub-45791-ku.jpg": "https://bcdn.renthub.in.th/listing_picture/201809/20180918/AkDymLHSE1wati4DMCm2.jpg",
    "outputs/rental-photos/renthub-65462-ku.jpg": "https://bcdn.renthub.in.th/listing_picture/202304/20230411/6GNGoRYLXzFGm9jgTWX9.jpg"
  })
  const isLocalPreview = (hostname) => ['localhost', '127.0.0.1', '[::1]'].includes(hostname)
  function sourcePhotoPreview(dorm, index, hostname) {
    if (!isLocalPreview(hostname)) return null
    const p = dorm.sourceMetadata?.photos?.[index]
    if (!p || p.reuse_status !== 'not_verified' || !/^outputs\/rental-photos\/[a-z0-9-]+\.(?:jpg|png|webp)$/.test(p.local_preview_path || '')) return null
    const legacyReviewed = !p.watermark_review &&
      p.local_preview_path === 'outputs/rental-photos/' + dorm.id + '.jpg' &&
      reviewedLegacyPhotos[p.local_preview_path] === p.image_url
    const reviewedWithWatermark = p.watermark_review === 'visible' &&
      p.identity_review === 'matched_source_project' && /^[a-f0-9]{64}$/.test(p.sha256 || '')
    if (p.watermark_review !== 'not_visible' && !reviewedWithWatermark && !legacyReviewed) return null
    return p
  }
  function mergeLocalPhotoPreviews(dorms, listings, hostname) {
    if (!isLocalPreview(hostname) || !Array.isArray(listings)) return
    const reviewed = new Map(listings.filter(Boolean).map(row => [row.id, row]))
    for (const dorm of dorms) {
      const row = reviewed.get(dorm.id)
      if (row?.name !== dorm.name || !Array.isArray(row.photos)) continue
      const existing = dorm.sourceMetadata?.photos
      const photos = Array.isArray(existing) ? [...existing] : []
      const keys = (photo) => [photo?.local_preview_path, photo?.image_url, photo?.sha256].filter(Boolean)
      const stored = Object.values(dorm.sourceMetadata?.authorized_photos || {})
      const seen = new Set([...photos, ...stored].flatMap(keys))
      const capacity = 15 - (dorm.images?.length || 0)
      for (let index = 0; index < row.photos.length && photos.length < capacity; index++) {
        const candidate = sourcePhotoPreview({ id: dorm.id, sourceMetadata: row }, index, hostname)
        if (!candidate || candidate.identity_review !== 'matched_source_project' ||
            !/^[a-f0-9]{64}$/.test(candidate.sha256 || '') || keys(candidate).some(key => seen.has(key))) continue
        photos.push(candidate)
        for (const key of keys(candidate)) seen.add(key)
      }
      dorm.sourceMetadata = { ...dorm.sourceMetadata, photos }
    }
  }
  const moneyText = value => value.toLocaleString('th-TH')
  function cardPriceSummary(dorm) {
    const low = hasPrice(dorm.min), high = hasPrice(dorm.max)
    if (low && high) return { amount: '฿' + moneyText(dorm.min) + (dorm.min === dorm.max ? '' : '–฿' + moneyText(dorm.max)), note: '/ เดือน', range: dorm.min !== dorm.max }
    if (low) return { amount: '฿' + moneyText(dorm.min), note: 'เริ่มต้น / เดือน · ยังไม่มีข้อมูลราคาสูงสุด', range: false }
    if (high) return { amount: '฿' + moneyText(dorm.max), note: 'สูงสุด / เดือน · ยังไม่มีข้อมูลราคาเริ่มต้น', range: false }
    return { amount: null, note: 'ยังไม่มีข้อมูลราคา', range: false }
  }
  function distanceLabel(dorm, university) {
    const linked = Object.entries(dorm.distances || {}).filter(([id, value]) => universities.some(u => u.id === id) && typeof value === 'number' && Number.isFinite(value) && value >= 0)
    const campusId = university || linked.sort((a, b) => a[1] - b[1] || a[0].localeCompare(b[0]))[0]?.[0]
    const campus = universities.find(u => u.id === campusId)
    if (!campus) return 'ยังไม่มีข้อมูลมหาวิทยาลัยใกล้เคียง'
    const name = campus.shortName || campus.name
    const distance = linked.find(([id]) => id === campusId)?.[1]
    if (distance === undefined) return 'ยังไม่มีข้อมูลระยะทางจาก ' + name
    const basis = dorm.sourceMetadata?.distance_basis
    const note = ['straight_line_to_campus_reference', 'listing_straight_line'].includes(basis) ? ' (เส้นตรง)' : basis === 'university_published_reference' ? ' (อ้างอิงเอกสาร)' : ''
    return distance + ' กม. จาก ' + name + note
  }
  function priceRangeText(dorm) {
    const low = hasPrice(dorm.min), high = hasPrice(dorm.max)
    if (low && high) return 'ช่วงราคา ฿' + moneyText(dorm.min) + '–฿' + moneyText(dorm.max) + ' / เดือน'
    if (low) return 'เริ่มต้น ฿' + moneyText(dorm.min) + ' / เดือน · ยังไม่มีข้อมูลราคาสูงสุด'
    if (high) return 'ราคาสูงสุด ฿' + moneyText(dorm.max) + ' / เดือน · ยังไม่มีข้อมูลราคาเริ่มต้น'
    return 'ยังไม่มีข้อมูลราคา'
  }

  function ratingSummary(dorm) {
    if (dorm.reviewsAvailable === false) return { count: 0, average: null, unavailable: true }
    const count = dorm.reviews.length
    return {
      count,
      average: count ? dorm.reviews.reduce((total, review) => total + review.rating, 0) / count : null,
    }
  }

  function readFilters(params) {
    const university = universities.some((item) => item.id === params.get('university')) ? params.get('university') : ''
    const allowedSorts = ['recommended', 'price', 'price-desc', 'rating', 'distance']
    const requestedSort = params.get('sort') || 'recommended'
    return {
      q: (params.get('q') || '').trim().slice(0, 120),
      university,
      min: (params.get('min') || '').trim(),
      max: (params.get('max') || '').trim(),
      types: [...new Set(params.getAll('type').filter((type) => ['dorm', 'condo'].includes(type)))],
      amenities: [...new Set(params.getAll('amenity').filter((id) => Object.hasOwn(amenityNames, id)))],
      distanceMin: university ? (params.get('distanceMin') || '').trim() : '',
      distance: university ? (params.get('distance') || '').trim() : '',
      sort: allowedSorts.includes(requestedSort) && (requestedSort !== 'distance' || university) ? requestedSort : 'recommended',
      page: /^[1-9]\d*$/.test(params.get('page') || '') && Number.isSafeInteger(Number(params.get('page'))) ? Number(params.get('page')) : 1,
    }
  }

  function serializeFilters(filters) {
    const params = new URLSearchParams()
    for (const name of ['q', 'university', 'min', 'max', 'distanceMin', 'distance']) {
      if (filters[name]) params.set(name, filters[name])
    }
    if (filters.sort !== 'recommended') params.set('sort', filters.sort)
    if (filters.page > 1) params.set('page', String(filters.page))
    filters.types.forEach((type) => params.append('type', type))
    filters.amenities.forEach((id) => params.append('amenity', id))
    return params
  }

  function validateFilters(filters) {
    for (const value of [filters.min, filters.max]) {
      if (value && (!Number.isFinite(Number(value)) || Number(value) < 0)) {
        return 'กรุณาระบุราคาเป็นตัวเลขตั้งแต่ 0 ขึ้นไป'
      }
    }
    if (filters.min && filters.max && Number(filters.min) > Number(filters.max)) return 'ราคาต่ำสุดต้องไม่มากกว่าราคาสูงสุด'
    for (const value of [filters.distanceMin, filters.distance]) {
      if (value && (!Number.isFinite(Number(value)) || Number(value) < 0)) {
        return 'กรุณาระบุระยะทางเป็นตัวเลขตั้งแต่ 0 ขึ้นไป'
      }
    }
    return filters.distanceMin && filters.distance && Number(filters.distanceMin) > Number(filters.distance)
      ? 'ระยะทางต่ำสุดต้องไม่มากกว่าระยะทางสูงสุด' : ''
  }

  function filterDorms(items, filters) {
    if (validateFilters(filters)) return []
    const query = filters.q.toLocaleLowerCase('th')
    const results = items.filter((dorm) => {
      const distance = dorm.distances[filters.university]
      return (!query || dorm.name.toLocaleLowerCase('th').includes(query))
        && (!filters.university || distance !== undefined)
        && (!(filters.min || filters.max) || (hasPrice(dorm.min) && hasPrice(dorm.max)))
        && (!filters.min || dorm.max >= Number(filters.min))
        && (!filters.max || dorm.min <= Number(filters.max))
        && (!filters.types.length || filters.types.includes(dorm.type))
        && filters.amenities.every((id) => dorm.amenities.includes(id))
        && (!(filters.distanceMin || filters.distance) || hasPrice(distance))
        && (!filters.distanceMin || distance >= Number(filters.distanceMin))
        && (!filters.distance || distance <= Number(filters.distance))
    })
    return results.sort((a, b) => {
      let difference = 0
      if (['price','price-desc'].includes(filters.sort)) {
        if (hasPrice(a.min) !== hasPrice(b.min)) return hasPrice(a.min) ? -1 : 1
        difference = hasPrice(a.min) ? (filters.sort === 'price' ? a.min-b.min : b.min-a.min) : 0
      }
      else if (filters.sort === 'distance') difference = a.distances[filters.university] - b.distances[filters.university]
      else {
        const ar = ratingSummary(a), br = ratingSummary(b)
        difference = (br.average ?? -1) - (ar.average ?? -1)
        if (filters.sort === 'recommended') difference = difference || br.count - ar.count
      }
      return difference || a.id.localeCompare(b.id)
    })
  }

  function priceBounds(items) {
    let min = Infinity, max = -Infinity
    for (const dorm of items) {
      for (const price of [dorm.min, dorm.max]) {
        if (!hasPrice(price)) continue
        min = Math.min(min, price)
        max = Math.max(max, price)
      }
    }
    return min <= max ? [min, max] : null
  }

  function paginateDorms(items, requestedPage = 1) {
    const pages = Math.max(1, Math.ceil(items.length / 25))
    const page = Math.max(1, Math.min(pages, Number.isSafeInteger(requestedPage) ? requestedPage : 1))
    const offset = (page - 1) * 25
    return { items: items.slice(offset, offset + 25), page, pages, total: items.length, offset }
  }

  function dormContacts(dorm) {
    if (dorm.type !== 'dorm' || dorm.isMappedPlace) return []
    const channels = dorm.sourceMetadata?.contact?.channels
    if (!Array.isArray(channels)) return []
    return channels.flatMap(item => {
      if (item?.kind === 'phone' && /^0\d{8,9}$/.test(item.value)) return [{ label: 'โทร ' + item.value, href: 'tel:' + item.value }]
      if (item?.kind === 'line' && /^@[A-Za-z0-9_.-]+$/.test(item.value)) return [{ label: 'LINE ' + item.value, href: 'https://line.me/R/ti/p/' + encodeURIComponent(item.value) }]
      return []
    })
  }

  function alignRangeBounds([min, max], step) {
    // Work in whole steps. Divide for fractional steps to avoid values like 1.7500000000000002.
    const valueAt = step < 1 ? index => index / (1 / step) : index => index * step
    const first = Math.round(min / step)
    const last = Math.round(max / step)
    const lower = valueAt(first)
    const upper = valueAt(last)
    return [lower > min ? valueAt(first - 1) : lower, upper < max ? valueAt(last + 1) : upper]
  }

  function bindDualRange(fieldset, format) {
    const slider = fieldset.querySelector('.range-slider')
    const track = slider.querySelector('.range-track')
    const thumbs = Array.from(slider.querySelectorAll('input'))
    const step = Number(thumbs[0].step)
    const labels = Array.from(fieldset.querySelectorAll('.range-values strong'))
    const inputs = Array.from(fieldset.querySelectorAll('[data-range-value]'))
    let bounds = null
    let selection = ['', '']
    let pointerId = null
    let activeThumb = null
    const current = () => thumbs.map(thumb => thumb.valueAsNumber)

    function paint() {
      const [min, max] = bounds || [0, 1]
      current().forEach((value, i) => {
        const text = bounds ? format(value) : '—'
        labels[i].textContent = text
        if (inputs[i]) {
          inputs[i].value = text
          inputs[i].setAttribute('aria-invalid', 'false')
        }
        thumbs[i].setAttribute('aria-valuetext', text)
        track.style.setProperty(i === 0 ? '--range-start' : '--range-end', (max > min ? (value - min) / (max - min) * 100 : 0) + '%')
      })
    }

    function commitInput(index) {
      const input = inputs[index]
      if (!input || !bounds) return ''
      const raw = input.value.trim().replace(/[฿,\s]|กม\./g, '')
      if (raw && !/^\d+(?:\.\d+)?$/.test(raw)) {
        input.setAttribute('aria-invalid', 'true')
        return 'กรุณากรอกช่วงตัวเลขตั้งแต่ 0 ขึ้นไป'
      }
      const value = raw ? Number(raw) : bounds[index]
      if (!Number.isFinite(value) || value < 0) {
        input.setAttribute('aria-invalid', 'true')
        return 'กรุณากรอกช่วงตัวเลขตั้งแต่ 0 ขึ้นไป'
      }
      const otherRaw = inputs[1-index]?.value.trim().replace(/[฿,\s]|กม\./g, '')
      const other = otherRaw && /^\d+(?:\.\d+)?$/.test(otherRaw) ? Number(otherRaw) : current()[1-index]
      if (index === 0 ? value > other : value < other) {
        input.setAttribute('aria-invalid', 'true')
        return 'ค่าต่ำสุดต้องไม่มากกว่าค่าสูงสุด'
      }
      thumbs[index].value = Math.max(bounds[0], Math.min(bounds[1], Math.round(value / step) * step))
      selection[index] = thumbs[index].valueAsNumber === bounds[index] ? '' : thumbs[index].value
      input.value = format(thumbs[index].valueAsNumber)
      input.setAttribute('aria-invalid', 'false')
      return ''
    }
    function commitInputs() {
      for (let index = 0; index < inputs.length; index++) {
        const error = commitInput(index)
        if (error) return error
      }
      paint()
      return ''
    }
    inputs.forEach((input, index) => {
      input.addEventListener('focus', () => input.select())
      input.addEventListener('change', commitInputs)
    })

    function moveThumb(index, value) {
      const before = current()
      thumbs[index].value = index === 0 ? Math.min(value, before[1]) : Math.max(value, before[0])
      const after = current()
      if (after[index] !== before[index]) selection[index] = after[index] === bounds[index] ? '' : thumbs[index].value
      paint()
    }

    thumbs.forEach((thumb, index) => thumb.addEventListener('input', () => {
      const other = thumbs[1 - index].valueAsNumber
      thumb.value = index === 0 ? Math.min(thumb.valueAsNumber, other) : Math.max(thumb.valueAsNumber, other)
      selection[index] = thumb.valueAsNumber === bounds[index] ? '' : thumb.value
      paint()
    }))

    function pointerValue(event) {
      const box = track.getBoundingClientRect()
      const proportion = Math.max(0, Math.min(1, (event.clientX - box.left) / box.width))
      return bounds[0] + proportion * (bounds[1] - bounds[0])
    }

    slider.addEventListener('pointerdown', event => {
      if (fieldset.disabled || pointerId !== null || event.button !== 0) return
      pointerId = event.pointerId
      slider.setPointerCapture(pointerId)
      const value = pointerValue(event)
      const [low, high] = current()
      if (low === high && Math.abs(value - low) / (bounds[1] - bounds[0]) * track.clientWidth < 12) return
      activeThumb = low === high ? Number(value > high) : Number(Math.abs(value - high) < Math.abs(value - low))
      thumbs[activeThumb].focus({ preventScroll: true })
      moveThumb(activeThumb, value)
    })
    slider.addEventListener('pointermove', event => {
      if (event.pointerId !== pointerId) return
      const value = pointerValue(event)
      if (activeThumb === null) {
        activeThumb = Number(value > thumbs[0].valueAsNumber)
        thumbs[activeThumb].focus({ preventScroll: true })
      }
      moveThumb(activeThumb, value)
    })
    slider.addEventListener('lostpointercapture', () => {
      pointerId = null
      activeThumb = null
    })

    return {
      restore(nextBounds, values, valid = true) {
        bounds = nextBounds && alignRangeBounds(nextBounds, step)
        const limits = bounds || [0, 1]
        fieldset.disabled = !nextBounds || nextBounds[0] === nextBounds[1]
        thumbs.forEach((thumb, i) => {
          thumb.min = limits[0]
          thumb.max = limits[1]
          thumb.value = values[i] && Number.isFinite(Number(values[i])) ? Number(values[i]) : limits[i]
        })
        if (thumbs[0].valueAsNumber > thumbs[1].valueAsNumber) thumbs[0].value = thumbs[1].value
        selection = values.map((value, i) => valid && bounds && value ? thumbs[i].value : value)
        paint()
        return selection
      },
      values: () => selection,
      commit: commitInputs,
    }
  }

  Object.assign(app, { ratingSummary, readFilters, serializeFilters, validateFilters, filterDorms, hasPrice, priceBounds, alignRangeBounds, paginateDorms, dormContacts, priceRangeText, cardPriceSummary, distanceLabel, sourcePhotoPreview, mergeLocalPhotoPreviews, amenityIcon })
  if (typeof document === 'undefined' || !['home', 'search', 'dorm'].includes(document.body.dataset.page)) return
  async function start() {
    const { escape, placeholder } = app.ui
    const page = document.body.dataset.page
    const params = new URLSearchParams(location.search)
    let reader
    const live = app.catalogConfig?.mode === 'supabase'
    const main = document.getElementById('main-content')
    const loadingRegion = live ? document.querySelector('[data-catalog-loading]') : null
    const status = document.createElement('div')
    status.className = loadingRegion ? 'catalog-status' : 'container catalog-status'
    status.setAttribute('role', 'status')
    status.textContent = live ? 'กำลังโหลดข้อมูลหอพัก…' : 'ข้อมูลตัวอย่างสำหรับทดลองใช้งาน'
    main.setAttribute('aria-busy', 'true')
    if (loadingRegion) loadingRegion.append(status)
    else main.prepend(status)
    if (live) {
      reader = app.catalogApi.createReader(app.catalogConfig)
      // Parse the generated array as data so existing static preview servers can serve it as a JS asset.
      const localPreviews = isLocalPreview(location.hostname)
        ? fetch('outputs/rental-photos/reviewed-local-previews.js', { signal: AbortSignal.timeout?.(2000) })
          .then(response => response.ok ? response.json() : null).catch(() => null)
        : null
      const data = await reader.load({ includePlaces: true })
      ;({ dorms, universities, amenityNames } = data)
      if (localPreviews) mergeLocalPhotoPreviews(dorms, await localPreviews, location.hostname)
      Object.assign(app, data)
      let notice = dorms.some(d => d.isSample) ? 'มีข้อมูลตัวอย่างที่ยังไม่ยืนยัน' : ''
      if (data.placesAvailable === false) notice += (notice ? ' · ' : '') + 'โหลดรายการที่ยังไม่มีราคาไม่สำเร็จ'
      const banner = document.querySelector('.demo-banner')
      if (banner) banner.textContent = notice
      const footer = document.querySelector('.footer-inner span:last-child')
      if (footer) {
        footer.textContent = notice
        if (dorms.some(d => d.sourceMetadata?.location_license === 'ODbL-1.0')) {
          const attribution = document.createElement('a')
          attribution.href = 'https://www.openstreetmap.org/copyright'
          attribution.textContent = (footer.textContent ? ' · ' : '') + 'พิกัด © OpenStreetMap contributors · ODbL'
          footer.append(attribution)
        }
      }
      if (typeof app.integrations.loadReviews === 'function') {
        try {
          const byDorm = await app.integrations.loadReviews(dorms.map(d => d.id))
          for (const dorm of dorms) {
            const reviews = byDorm[dorm.id]
            if (!Array.isArray(reviews) || reviews.some(r => !Number.isInteger(r.rating) || r.rating < 1 || r.rating > 5 || typeof r.author !== 'string' || typeof r.text !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.date) || !Number.isFinite(Date.parse(r.date)))) throw new Error('Invalid reviews')
          }
          for (const dorm of dorms) { dorm.reviews = byDorm[dorm.id]; dorm.reviewsAvailable = true }
        } catch (_) { notice += (notice ? ' · ' : '') + 'โหลดรีวิวไม่สำเร็จ' }
      } else if (dorms.some(d => d.reviewsAvailable === false)) notice += (notice ? ' · ' : '') + 'โหลดรีวิวไม่สำเร็จ กรุณาลองใหม่'
      status.textContent = notice
    } else if (app.catalogConfig?.mode && app.catalogConfig.mode !== 'mock') {
      throw new Error('โหมดข้อมูลไม่ถูกต้อง')
    }
    status.hidden = !status.textContent
    if (loadingRegion && !status.hidden) {
      status.className = 'container catalog-status'
      main.prepend(status)
    }
    for (const select of document.querySelectorAll('select[name="university"]')) {
      const previous = select.value
      select.innerHTML = '<option value="">ทุกมหาวิทยาลัย</option>' + universities.map(u => '<option value="' + escape(u.id) + '">' + escape(u.shortName) + '</option>').join('')
      select.value = universities.some(u => u.id === previous) ? previous : ''
    }
    const amenityPanel = document.querySelector('.amenities-filter')
    if (amenityPanel) amenityPanel.innerHTML = '<legend>สิ่งอำนวยความสะดวก</legend><label class="sr-only" for="amenity-search">ค้นหาสิ่งอำนวยความสะดวก</label><input type="search" id="amenity-search" class="amenity-search" placeholder="ค้นหาสิ่งอำนวยความสะดวก" autocomplete="off"><div class="amenity-choices">' + Object.entries(amenityNames).map(([id, label]) => '<label class="choice"><input type="checkbox" name="amenity" value="' + escape(id) + '">' + amenityIcon(id) + '<span>' + escape(label) + '</span></label>').join('') + '</div><p id="amenity-search-empty" class="muted amenity-search-empty" role="status" hidden>ไม่พบสิ่งอำนวยความสะดวกนี้</p>'
    const filters = readFilters(params)
    const money = (value) => value.toLocaleString('th-TH')
    const getUniversity = (id) => universities.find((item) => item.id === id)
    const typeLabel = (dorm) => dorm.isMappedPlace ? 'อาคารพักอาศัยจากแผนที่' : dorm.type === 'dorm' ? 'หอพัก' : 'คอนโด'
    const searchPath = (values) => 'search.html' + (serializeFilters(values).size ? '?' + serializeFilters(values).toString() : '')

    function detailPath(dorm, values) {
      const query = new URLSearchParams({ id: dorm.id })
      if (values.university) query.set('university', values.university)
      const from = serializeFilters(values).toString()
      if (from) query.set('from', from)
      return 'dorm.html?' + query.toString()
    }

    function ratingMarkup(dorm) {
      const summary = ratingSummary(dorm)
      if (summary.unavailable) return '<span class="unrated">โหลดรีวิวไม่สำเร็จ</span>'
      return summary.count
        ? '<span class="rating"><span aria-hidden="true">★</span> ' + summary.average.toFixed(1) + ' <small>(' + summary.count + (live ? ' รีวิว)' : ' รีวิวสาธิต)') + '</small></span>'
        : '<span class="unrated">ยังไม่มีรีวิว</span>'
    }

    function authorizedPhoto(dorm, picture) {
      if (!picture) return null
      const photo = dorm.sourceMetadata?.authorized_photos?.[picture.storage_path]
      return photo?.reuse_status === 'verified' ? photo : null
    }
    function photoCredit(dorm, picture) {
      const photo = authorizedPhoto(dorm, picture)
      if (!photo?.license_url) return ''
      const link = (url, label, showSourceLogo = false) => {
        if (!label) return ''
        try {
          const source = new URL(url)
          if (source.protocol === 'https:' && !source.username && !source.password) {
            const logo = showSourceLogo && ['www.mapillary.com', 'mapillary.com'].includes(source.hostname)
              ? ' <img class="photo-credit-logo" src="assets/mapillary-attribution.png" alt="Mapillary" width="72" height="24">'
              : ''
            return '<a class="text-link" href="' + escape(source.href) + '" target="_blank" rel="noopener noreferrer">' + escape(label) + logo + '</a>'
          }
        } catch (_) {}
        return escape(label)
      }
      return link(photo.source_url, photo.credit, true) + (photo.rights_label ? ' · ' + link(photo.license_url, photo.rights_label) : '')
    }
    function photoMarkup(dorm, picture, preview) {
      if (picture) return '<img class="catalog-photo" data-image-path="' + escape(picture.storage_path) + '"' +
        (authorizedPhoto(dorm, picture)?.watermark === 'preserved' ? ' data-preserve-frame' : '') +
        ' alt="' + escape(picture.alt_text || dorm.name) + '" loading="lazy">'
      return preview ? '<img class="catalog-photo" data-source-preview' +
        (preview.watermark_review === 'visible' ? ' data-preserve-frame' : '') +
        ' src="' + escape(preview.local_preview_path) + '" alt="' + escape(preview.alt_text || dorm.name + ' · รูปจาก ' + preview.source_name) + '" loading="lazy">' : placeholder('ยังไม่มีรูปหอพัก')
    }
    function galleryPhotos(dorm) {
      const stored = new Map((dorm.images || []).filter(picture => picture.storage_path).map(picture => [picture.storage_path, { picture }]))
      const local = new Map()
      const previews = dorm.sourceMetadata?.photos
      for (let index = 0; index < (Array.isArray(previews) ? previews.length : 0); index++) {
        const preview = sourcePhotoPreview(dorm, index, root.location?.hostname)
        if (preview) local.set(preview.local_preview_path, { preview })
      }
      return [...stored.values(), ...local.values()].slice(0, 15)
    }
    function openGallery(dorm, photos, index) {
      const multiple = photos.length > 1
      const previous = '<button type="button" class="gallery-viewer-button gallery-viewer-arrow" data-gallery-step="-1" aria-label="ภาพก่อนหน้า"></button>'
      const next = '<button type="button" class="gallery-viewer-button gallery-viewer-arrow" data-gallery-step="1" aria-label="ภาพถัดไป"></button>'
      app.ui.showInfo('รูปหอพัก · ' + dorm.name, '',
        '<div class="gallery-viewer-toolbar">' +
        (multiple ? '<p role="status"></p>' : '') +
        '<div class="gallery-viewer-zoom" role="group" aria-label="ปุ่มซูมภาพ">' +
        '<button type="button" class="gallery-viewer-button" data-gallery-zoom="-1" aria-label="ซูมออก">−</button>' +
        '<button type="button" class="gallery-viewer-button" data-gallery-zoom="1" aria-label="ซูมเข้า">+</button>' +
        '<button type="button" class="gallery-viewer-button" data-gallery-close aria-label="ปิดรูปหอพัก">×</button></div></div>' +
        '<div class="gallery-viewer-stage">' + (multiple ? previous : '') +
        '<div class="gallery-viewer-photo" role="region" aria-label="พื้นที่ดูรูป"><div class="gallery-viewer-frame"></div></div>' +
        (multiple ? next : '') + '</div>')
      const dialog = document.getElementById('info-dialog')
      const photo = dialog.querySelector('.gallery-viewer-photo')
      const frame = photo.querySelector('.gallery-viewer-frame')
      const position = dialog.querySelector('.gallery-viewer-toolbar [role="status"]')
      const zoomOut = dialog.querySelector('[data-gallery-zoom="-1"]')
      const zoomIn = dialog.querySelector('[data-gallery-zoom="1"]')
      const description = document.getElementById('dialog-description')
      const maxZoom = 2.5
      let zoom = 1
      let pressedBackdrop = false
      let pan = null
      dialog.classList.add('catalog-gallery-dialog')
      const closeButton = dialog.querySelector('[data-gallery-close]')
      closeButton.addEventListener('click', () => dialog.close())
      closeButton.focus({ preventScroll: true })

      function setZoom(level) {
        stopPan()
        const centerX = (photo.scrollLeft + photo.clientWidth / 2) / frame.offsetWidth
        const centerY = (photo.scrollTop + photo.clientHeight / 2) / frame.offsetHeight
        zoom = level
        photo.style.setProperty('--gallery-zoom', zoom)
        photo.toggleAttribute('data-zoomed', zoom > 1)
        if (zoom > 1) photo.tabIndex = 0
        else photo.removeAttribute('tabindex')
        photo.scrollLeft = zoom > 1 ? centerX * frame.offsetWidth - photo.clientWidth / 2 : 0
        photo.scrollTop = zoom > 1 ? centerY * frame.offsetHeight - photo.clientHeight / 2 : 0
        zoomOut.setAttribute('aria-disabled', zoom === 1)
        zoomIn.setAttribute('aria-disabled', zoom === maxZoom)
      }

      function startPan(event) {
        if (zoom === 1 || event.pointerType !== 'mouse' || event.button !== 0 || !event.target.closest('img')) return
        event.preventDefault()
        pan = {
          pointerId: event.pointerId,
          x: event.clientX,
          y: event.clientY,
          left: photo.scrollLeft,
          top: photo.scrollTop,
        }
        frame.setPointerCapture(event.pointerId)
        photo.setAttribute('data-panning', '')
      }

      function movePan(event) {
        if (pan?.pointerId !== event.pointerId) return
        if (!(event.buttons & 1)) {
          stopPan()
          return
        }
        photo.scrollLeft = pan.left + pan.x - event.clientX
        photo.scrollTop = pan.top + pan.y - event.clientY
      }

      function stopPan() {
        if (!pan) return
        const { pointerId } = pan
        pan = null
        if (frame.hasPointerCapture(pointerId)) frame.releasePointerCapture(pointerId)
        photo.removeAttribute('data-panning')
      }

      function showPhoto() {
        const { picture, preview } = photos[index]
        description.hidden = !preview
        description.textContent = preview ? 'รูปจาก ' + preview.source_name + ' · ตัวอย่างสำหรับตรวจในเครื่อง' : ''
        frame.innerHTML = photoMarkup(dorm, picture, preview)
        setZoom(1)
        if (position) position.textContent = 'ภาพที่ ' + (index + 1) + ' จาก ' + photos.length
        hydrateImages(frame)
      }
      function step(direction) {
        index = (index + direction + photos.length) % photos.length
        showPhoto()
      }
      function onKey(event) {
        if (event.target === photo && zoom > 1) return
        if (event.key !== 'ArrowLeft' && event.key !== 'ArrowRight') return
        event.preventDefault()
        step(event.key === 'ArrowLeft' ? -1 : 1)
      }
      function isBackdrop(event) {
        if (event.target !== dialog) return false
        const { left, right, top, bottom } = dialog.getBoundingClientRect()
        return event.clientX < left || event.clientX >= right || event.clientY < top || event.clientY >= bottom
      }
      function onPointerDown(event) {
        pressedBackdrop = isBackdrop(event)
      }
      function onClick(event) {
        if (pressedBackdrop && isBackdrop(event)) dialog.close()
        pressedBackdrop = false
      }
      for (const button of dialog.querySelectorAll('[data-gallery-step]')) {
        button.addEventListener('click', () => step(Number(button.dataset.galleryStep)))
      }
      for (const button of [zoomOut, zoomIn]) {
        button.addEventListener('click', (event) => {
          // The shared click handler also matches aria-disabled controls.
          event.preventDefault()
          if (button.getAttribute('aria-disabled') === 'true' || !frame.querySelector('img')) return
          setZoom(zoom + Number(button.dataset.galleryZoom) * 0.5)
        })
      }
      frame.addEventListener('pointerdown', startPan)
      frame.addEventListener('pointermove', movePan)
      frame.addEventListener('lostpointercapture', stopPan)
      if (multiple) dialog.addEventListener('keydown', onKey)
      dialog.addEventListener('pointerdown', onPointerDown)
      dialog.addEventListener('click', onClick)
      dialog.addEventListener('close', () => {
        stopPan()
        description.hidden = false
        dialog.removeEventListener('keydown', onKey)
        dialog.removeEventListener('pointerdown', onPointerDown)
        dialog.removeEventListener('click', onClick)
        dialog.classList.remove('catalog-gallery-dialog')
      }, { once: true })
      showPhoto()
    }
    const imagePromises = new Map()
    function hydrateImages(scope = document) {
      for (const img of scope.querySelectorAll('img[data-source-preview]')) {
        img.onerror = () => img.replaceWith(Object.assign(document.createElement('span'), { textContent: 'โหลดรูปจากประกาศไม่สำเร็จ' }))
      }
      if (!reader) return
      for (const img of scope.querySelectorAll('img[data-image-path]:not([data-requested])')) {
        img.dataset.requested = 'true'
        const path = img.dataset.imagePath
        if (!imagePromises.has(path)) imagePromises.set(path, reader.imageUrl(path))
        img.onerror = () => img.replaceWith(Object.assign(document.createElement('span'), { textContent: 'โหลดรูปไม่สำเร็จ' }))
        imagePromises.get(path).then(url => { img.src = url }).catch(() => img.onerror())
      }
    }

    function card(dorm, values, row = false) {
      const path = escape(detailPath(dorm, values))
      const price = cardPriceSummary(dorm)
      const type = '<span class="tag">' + typeLabel(dorm) + '</span>'
      const title = '<h3><a href="' + path + '">' + escape(dorm.name) + '</a></h3>'
      const distance = '<p class="muted card-distance"><span aria-hidden="true">⌖</span> ' + escape(distanceLabel(dorm, values.university)) + '</p>'
      const pricing = '<div class="card-price">' + (price.amount ? '<strong' + (price.range ? ' class="card-price-range"' : '') + '>' + escape(price.amount) + '</strong><small>' + escape(price.note) + '</small>' : '<span class="muted">' + escape(price.note) + '</span>') + '</div>'
      const rating = '<div class="card-rating">' + ratingMarkup(dorm) + '</div>'
      const action = '<a class="button card-link' + (row ? ' primary' : '') + '" href="' + path + '">ดูรายละเอียด</a>'
      const { picture, preview } = galleryPhotos(dorm)[0] || {}
      const content = row
        ? '<div class="result-card-info">' + title + '<div class="result-card-meta">' + type + rating + '</div>' + distance +
          '<div class="card-amenities">' + dorm.amenities.slice(0, 3).map((id) => '<span class="tag">' + escape(amenityNames[id] || id) + '</span>').join('') + '</div></div>' +
          '<div class="result-card-footer">' + pricing + action + '</div>'
        : type + title + distance + pricing + rating + action
      return '<article class="card' + (row ? ' row' : '') + '">' +
        '<a class="card-image-link" aria-label="ดูรายละเอียด ' + escape(dorm.name) + '" href="' + path + '">' + photoMarkup(dorm, picture, preview) + '</a>' +
        '<div class="card-body">' + content + '</div></article>'
    }

    function renderHome() {
      const form = document.getElementById('home-search')
      if (params.has('university')) form.elements.university.value = filters.university
      form.elements.q.value = filters.q
      document.getElementById('stat-dorms').textContent = dorms.length
      document.getElementById('stat-reviews').textContent = dorms.some(d => d.reviewsAvailable === false) ? '–' : dorms.reduce((sum, dorm) => sum + dorm.reviews.length, 0)
      if (live) {
        document.querySelector('.stats').setAttribute('aria-label', 'จำนวนข้อมูลจากฐานข้อมูล')
        document.getElementById('stat-dorms').nextElementSibling.textContent = 'ที่พักในฐานข้อมูล'
        document.getElementById('stat-reviews').nextElementSibling.textContent = 'รีวิว'

      }
      document.getElementById('stat-universities').textContent = universities.length

      function updateRecommendations() {
        const values = readFilters(new URLSearchParams({ university: form.elements.university.value }))
        const university = getUniversity(values.university)
        const nearby = filterDorms(dorms, values)
        const allValues = { ...values, university: '' }
        const all = university ? filterDorms(dorms, allValues) : nearby
        const hasPhoto = dorm => galleryPhotos(dorm).length > 0
        const nearbyPhotos = nearby.filter(hasPhoto)
        const pictured = nearbyPhotos.length || !university ? nearbyPhotos : all.filter(hasPhoto)
        const recommendations = [...new Set([...pictured, ...nearby, ...all])].slice(0, 3)
        const includesOtherCampus = recommendations.some(dorm => !nearby.includes(dorm))
        const grid = document.getElementById('recommended')
        grid.innerHTML = recommendations.length
          ? recommendations.map(dorm => card(dorm, nearby.includes(dorm) ? values : allValues)).join('')
          : '<p>ยังไม่มีหอพักสำหรับมหาวิทยาลัยนี้</p>'
        const description = document.getElementById('recommended-description')
        if (university && nearby.length) description.textContent = (live ? 'หอพักใกล้ ' : 'ข้อมูลตัวอย่างใกล้ ') + university.name + (includesOtherCampus ? ' และมหาวิทยาลัยอื่น' : '')
        else if (includesOtherCampus) description.textContent = live ? 'หอพักจากมหาวิทยาลัยอื่น' : 'หอพักตัวอย่างจากมหาวิทยาลัยอื่น'
        else description.textContent = live ? 'หอพักจากทุกมหาวิทยาลัย' : 'ลองสำรวจหอพักตัวอย่างจากทุกมหาวิทยาลัย'
        hydrateImages(grid)
        document.getElementById('view-all').href = searchPath(includesOtherCampus ? allValues : values)
        app.catalogMap.renderUniversityMap(university)
        document.getElementById('header-university').textContent = university?.shortName || 'ค้นหาหอใกล้มหาวิทยาลัย'

      }
      updateRecommendations()
      form.elements.university.addEventListener('change', updateRecommendations)
      form.addEventListener('submit', (event) => {
        event.preventDefault()
        location.href = searchPath(readFilters(new URLSearchParams(new FormData(form))))
      })
    }

    function renderSearch() {
      const form = document.getElementById('filters')
      const panel = document.getElementById('filter-panel')
      const toggle = document.getElementById('filter-toggle')
      const error = document.getElementById('filter-error')
      const close = document.getElementById('filter-close')
      const backdrop = document.getElementById('filter-backdrop')
      const compact = root.matchMedia('(max-width: 760px)')
      const resultsSection = document.querySelector('.results-section')
      const outsidePanel = [document.getElementById('header'), document.getElementById('footer'), document.querySelector('.search-heading'), resultsSection, toggle].filter(Boolean)
      const wholeBaht = new Intl.NumberFormat('th-TH', { maximumFractionDigits: 0 })
      const kilometers = new Intl.NumberFormat('th-TH', { maximumFractionDigits: 2 })
      const priceRange = bindDualRange(document.getElementById('price-options'), value => '฿' + wholeBaht.format(value))
      const distanceRange = bindDualRange(document.getElementById('distance-options'), value => kilometers.format(value) + ' กม.')
      const budgetBounds = priceBounds(dorms)
      if (!budgetBounds) document.getElementById('price-hint').textContent = 'ยังไม่มีข้อมูลราคา'
      let modalOpen = false
      const previousInert = new Map()

      function syncFilterViewport() {
        const footer = document.getElementById('footer')
        if (compact.matches) {
          form.style.removeProperty('--filter-panel-height')
          if (footer.parentElement !== document.body) document.getElementById('main-content').after(footer)
        }
        else {
          if (footer.parentElement !== resultsSection) resultsSection.append(footer)
          // Both columns use the whole workspace below the navigation, with fixed height while scrolling.
          const top = Math.max(24, form.getBoundingClientRect().top + root.scrollY)
          form.style.setProperty('--filter-panel-height', Math.max(240, Math.floor(root.innerHeight - top - 24)) + 'px')
        }
      }
      let viewportFrame = 0
      function scheduleFilterViewport() {
        if (!viewportFrame) viewportFrame = root.requestAnimationFrame(() => {
          viewportFrame = 0
          syncFilterViewport()
        })
      }
      function syncFilterDialog() {
        const open = compact.matches && !form.classList.contains('filters-closed')
        backdrop.hidden = !open
        document.body.classList.toggle('filters-open', open)
        if (open) {
          panel.setAttribute('role', 'dialog')
          panel.setAttribute('aria-modal', 'true')
          panel.setAttribute('aria-labelledby', 'filter-title')
          if (!modalOpen) for (const node of outsidePanel) { previousInert.set(node, node.inert); node.inert = true }
        } else {
          panel.removeAttribute('role')
          panel.removeAttribute('aria-modal')
          panel.removeAttribute('aria-labelledby')
          for (const [node, inert] of previousInert) node.inert = inert
          previousInert.clear()
        }
        modalOpen = open
      }
      function expandFilters() {
        form.classList.remove('filters-closed')
        toggle.setAttribute('aria-expanded', 'true')
        syncFilterDialog()
      }
      toggle.addEventListener('click', () => {
        expandFilters()
        close.focus()
      })
      function closeFilters() {
        form.classList.add('filters-closed')
        toggle.setAttribute('aria-expanded', 'false')
        syncFilterDialog()
        toggle.focus()
      }
      close.addEventListener('click', closeFilters)
      backdrop.addEventListener('click', closeFilters)
      document.addEventListener('keydown', event => {
        if (!modalOpen) return
        if (event.key === 'Escape') { event.preventDefault(); closeFilters(); return }
        if (event.key !== 'Tab') return
        const focusable = [...panel.querySelectorAll('button, a[href], input, select, [tabindex="0"]')].filter(node => !node.disabled && node.getClientRects().length)
        const first = focusable[0], last = focusable[focusable.length - 1]
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus() }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus() }
      })
      root.addEventListener('resize', scheduleFilterViewport)
      compact.addEventListener('change', () => { syncFilterDialog(); scheduleFilterViewport() })
      syncFilterDialog()
      syncFilterViewport()
      const amenitySearch = document.getElementById('amenity-search')
      const amenityAliases = { ac: 'แอร์ air aircon', wifi: 'ไวไฟ อินเทอร์เน็ต internet', fridge: 'refrigerator', pool: 'swimming', gym: 'fitness' }
      amenitySearch.addEventListener('keydown', event => {
        if (event.key === 'Enter') event.preventDefault()
      })
      function filterAmenityChoices() {
        const term = amenitySearch.value.trim().toLocaleLowerCase('th')
        let matches = 0
        for (const label of panel.querySelectorAll('.amenities-filter .choice')) {
          const id = label.querySelector('input').value
          label.hidden = !(label.textContent + ' ' + (amenityAliases[id] || '')).toLocaleLowerCase('th').includes(term)
          if (!label.hidden) matches++
        }
        document.getElementById('amenity-search-empty').hidden = matches > 0
      }
      amenitySearch.addEventListener('input', filterAmenityChoices)
      function updateDistance(values = ['', ''], valid = true) {
        const university = form.elements.university.value
        let farthest = null
        if (university) for (const dorm of dorms) {
          const distance = dorm.distances[university]
          if (hasPrice(distance)) farthest = Math.max(farthest ?? 0, distance)
        }
        const selection = distanceRange.restore(farthest === null ? null : [0, farthest], values, valid)
        document.getElementById('distance-hint').textContent = !university
          ? 'เลือกมหาวิทยาลัยเพื่อใช้ตัวกรองนี้'
          : farthest === null ? 'ยังไม่มีข้อมูลระยะทาง' : ''
        form.elements.sort.querySelector('[value="distance"]').disabled = !university
        if (!university && form.elements.sort.value === 'distance') form.elements.sort.value = 'recommended'
        return selection
      }
      function showError(message, focus = false) {
        error.textContent = message
        error.hidden = !message
        if (message) {
          expandFilters()
          if (focus) error.focus()
        }
      }
      form.elements.university.addEventListener('change', () => updateDistance())
      form.elements.sort.addEventListener('change', () => form.requestSubmit())
      form.addEventListener('submit', (event) => {
        event.preventDefault()
        const rangeError = priceRange.commit() || distanceRange.commit()
        if (rangeError) { showError(rangeError, true); return }
        const params = new URLSearchParams(new FormData(form))
        const [min, max] = priceRange.values()
        const [distanceMin, distance] = distanceRange.values()
        for (const [key, value] of Object.entries({ min, max, distanceMin, distance })) {
          if (value) params.set(key, value)
        }
        const values = readFilters(params)
        const message = validateFilters(values)
        showError(message, true)
        if (!message) {
          root.history.pushState(null, '', searchPath(values))
          renderResults(values)
          if (compact.matches) closeFilters()
        }
      })
      function renderResults(values) {
        const results = filterDorms(dorms, values)
        const pagination = paginateDorms(results, values.page)
        values = { ...values, page: pagination.page }
        if (pagination.page !== readFilters(new URLSearchParams(root.location.search)).page) root.history.replaceState(null, '', searchPath(values))
        document.getElementById('result-count').textContent = 'พบ ' + results.length + ' รายการที่พัก'
        document.getElementById('result-context').textContent = (live ? 'ข้อมูลจากฐานข้อมูล · ' : 'ข้อมูลตัวอย่าง · ') + (getUniversity(values.university)?.shortName || 'ทุกมหาวิทยาลัย') + (results.length ? ' · แสดง ' + (pagination.offset + 1) + '–' + (pagination.offset + pagination.items.length) + ' จาก ' + results.length + ' รายการ' : '')
        document.getElementById('results').innerHTML = results.length
          ? pagination.items.map((dorm) => card(dorm, values, true)).join('')
          : '<div class="empty"><span class="empty-symbol" aria-hidden="true">⌕</span><h2>ไม่พบหอพักที่ตรงกับเงื่อนไข</h2><p class="muted">ลองเปลี่ยนคำค้น ลดตัวกรอง หรือเลือกทุกมหาวิทยาลัย</p><button type="button" class="button" data-reset-filters>ล้างตัวกรองทั้งหมด</button></div>'
        const nav = document.getElementById('result-pagination')
        nav.hidden = pagination.pages <= 1
        const pageLink = (number, label = number) => '<a class="button' + (number === pagination.page ? ' primary' : '') + '" href="' + escape(searchPath({ ...values, page: number })) + '" data-result-page="' + number + '"' + (number === pagination.page ? ' aria-current="page"' : '') + '>' + label + '</a>'
        const first = Math.max(1, Math.min(pagination.page - 2, pagination.pages - 4))
        nav.innerHTML = (pagination.page > 1 ? pageLink(pagination.page - 1, 'ก่อนหน้า') : '') + Array.from({length: Math.min(5, pagination.pages)}, (_, index) => pageLink(first + index)).join('') + (pagination.page < pagination.pages ? pageLink(pagination.page + 1, 'ถัดไป') : '')
        hydrateImages()
      }
      document.getElementById('result-pagination').addEventListener('click', event => {
        const link = event.target.closest('[data-result-page]')
        if (!link || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return
        event.preventDefault()
        const values = { ...readFilters(new URLSearchParams(root.location.search)), page: Number(link.dataset.resultPage) }
        root.history.pushState(null, '', searchPath(values))
        renderResults(values)
        document.querySelector('.results-section').scrollTop = 0
        document.getElementById('result-count').focus({ preventScroll: true })
      })
      function restoreControls(values) {
        for (const key of ['q', 'university', 'sort']) form.elements.namedItem(key).value = values[key]
        for (const input of form.querySelectorAll('[name="type"]')) input.checked = values.types.includes(input.value)
        for (const input of form.querySelectorAll('[name="amenity"]')) input.checked = values.amenities.includes(input.value)
        const message = validateFilters(values)
        const [min, max] = priceRange.restore(budgetBounds, [values.min, values.max], !message)
        amenitySearch.value = ''
        filterAmenityChoices()
        const [distanceMin, distance] = updateDistance([values.distanceMin, values.distance], !message)
        showError(message)
        return { ...values, min, max, distanceMin, distance }
      }
      form.addEventListener('click', event => {
        if (!event.target.closest('[data-reset-filters]')) return
        event.preventDefault()
        const values = restoreControls(readFilters(new URLSearchParams()))
        root.history.pushState(null, '', searchPath(values))
        renderResults(values)
      })
      root.addEventListener('popstate', () => {
        renderResults(restoreControls(readFilters(new URLSearchParams(root.location.search))))
      })
      renderResults(restoreControls(filters))
    }

    function renderDetails() {
      const dorm = dorms.find((item) => item.id === params.get('id'))
      const main = document.getElementById('dorm-details')
      // สร้าง URL กลับจากค่าตัวกรองที่อนุญาตเท่านั้น ไม่ใช้ from เป็นลิงก์โดยตรง
      const from = params.has('from') ? readFilters(new URLSearchParams(params.get('from'))) : filters
      const back = escape(searchPath(from))
      if (!dorm) {
        main.innerHTML = '<div class="empty not-found"><p class="eyebrow">ไม่พบข้อมูล</p><h1>ไม่พบหอพักนี้</h1><p class="muted">ลิงก์อาจไม่ถูกต้อง ลองกลับไปค้นหาหอพักอีกครั้ง</p><a class="button primary" href="' + back + '">กลับไปค้นหาหอพัก</a></div>'
        return
      }
      document.title = dorm.name + ' — หอไหนดี'
      const summary = ratingSummary(dorm)
      const university = getUniversity(filters.university)
      const map = app.catalogMap.propertyMapLinks(dorm)
      const reviewPreviews = [...dorm.reviews].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 2)
      const action = (name, label, classes = '') => '<button type="button" class="button ' + classes + '" data-action="' + name + '" data-dorm-id="' + escape(dorm.id) + '">' + label + '</button>'
      const photos = galleryPhotos(dorm)
      const visiblePhotos = photos.slice(0, 5)
      const credits = photos.map(({ picture }, index) => {
        const credit = photoCredit(dorm, picture)
        if (!credit) return ''
        const caption = authorizedPhoto(dorm, picture).caption
        return '<li>ภาพที่ ' + (index + 1) + (caption ? ' · ' + escape(caption) : '') + ' · ' + credit + '</li>'
      }).join('')
      const extra = photos.length - visiblePhotos.length
      const contacts = dormContacts(dorm)
      const gallery = visiblePhotos.length ? visiblePhotos.map(({ picture, preview }, index) => {
        const number = index + 1
        const more = extra > 0 && number === visiblePhotos.length
        const label = 'ดูภาพที่ ' + number + ' ของ ' + dorm.name + (more ? ' และอีก ' + extra + ' ภาพ' : '')
        return '<button type="button" class="gallery-image" data-gallery="' + number + '" aria-label="' + escape(label) + '">' +
          photoMarkup(dorm, picture, preview) + (more ? '<span class="gallery-more" aria-hidden="true">+' + extra + '</span>' : '') + '</button>'
      }).join('') : '<div class="gallery-image gallery-empty">' + placeholder('ยังไม่มีรูปหอพัก') + '</div>'

      main.innerHTML =
        '<nav class="breadcrumb" aria-label="เส้นทางหน้า"><a href="index.html">หน้าแรก</a><span aria-hidden="true">›</span><a href="' + back + '">ค้นหาหอพัก</a><span aria-hidden="true">›</span><span aria-current="page">' + escape(dorm.name) + '</span></nav>' +
        '<div class="detail-top"><div><h1 class="page-title">' + escape(dorm.name) + '</h1><p class="muted detail-meta">⌖ ' + escape(distanceLabel(dorm, filters.university)) + ' · ' + typeLabel(dorm) + '</p></div>' +
        '<div class="detail-actions">' + (dorm.isMappedPlace ? '' : action('favorite', '♡ บันทึก')) + action('write-review', 'เขียนรีวิว') + '</div></div>' +
        '<div class="gallery" data-count="' + visiblePhotos.length + '" role="group" aria-label="รูปประกอบหอพัก">' + gallery + '</div>' +
        (credits ? '<details class="photo-sources muted"><summary>แหล่งที่มาของรูป</summary><ul>' + credits + '</ul></details>' : '') +
        '<div class="detail-layout"><div class="detail-content">' +
        '<section class="detail-section"><h2>เกี่ยวกับหอพัก</h2><p class="muted body-copy">' + escape(dorm.description?.trim() || 'ยังไม่มีข้อมูลรายละเอียดหอพัก') + '</p><div class="detail-tags"><span class="tag">' + typeLabel(dorm) + '</span>' +
        (university ? '<span class="tag">ใกล้ ' + escape(university.shortName) + '</span>' : '') +
        '<span class="tag">' + priceRangeText(dorm) + '</span></div></section>' +
        '<section class="detail-section"><h2>สิ่งอำนวยความสะดวก</h2>' +
        (dorm.amenities.length ? [
          ['อุปกรณ์ห้องพักที่มีให้เลือก', dorm.amenities.filter(id => roomAmenities.has(id))],
          ['ภายในอาคาร / โครงการ', dorm.amenities.filter(id => !roomAmenities.has(id))],
        ].filter(([, ids]) => ids.length).map(([heading, ids]) => '<h3 class="amenities-heading">' + heading + '</h3><div class="amenities">' + ids.map(id => '<div class="amenity">' + amenityIcon(id) + '<span class="amenity-label">' + escape(amenityNames[id] || id) + '</span></div>').join('') + '</div>').join('') : '<p class="muted">ยังไม่มีข้อมูลที่ยืนยันแล้ว</p>') + '</section>' +
        '<section class="detail-section" data-dorm-review-previews><div class="section-heading"><h2>รีวิวจากผู้พัก</h2>' + action('reviews', 'ดูรีวิวทั้งหมด →', 'text-button') + '</div>' +
        '<p>' + ratingMarkup(dorm) + '</p>' +
        (!live ? '<p class="muted field-hint review-disclaimer">ข้อความสาธิต ไม่ใช่รีวิวจากผู้เข้าพักจริง</p>' : '') +
        (summary.count ? reviewPreviews.map((review) =>
          '<article class="review" data-dorm-review-id="' + escape(review.id ?? '') + '">' + app.ui.reviewAvatar(review.author, review.avatarUrl) + '<div class="detail-review-content"><div class="review-meta"><strong>' + escape(review.author) + '</strong><span>' + app.ui.memberStatus(review.authorStatus) + ' · ' +
          new Intl.DateTimeFormat('th-TH-u-ca-gregory', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(review.date + 'T12:00:00')) +
          ' · ★ ' + review.rating + '</span></div><p class="muted">' + escape(review.text) + '</p></div><div class="review-side-actions" data-review-content></div></article>').join('')
          : '') + '</section>' +
        (dorm.type === 'dorm' && !dorm.isMappedPlace ? '<section class="detail-section"><h2>ติดต่อหอพัก</h2>' + (contacts.length ? '<div class="detail-actions">' + contacts.map(contact => '<a class="button" href="' + escape(contact.href) + '"' + (contact.href.startsWith('https:') ? ' target="_blank" rel="noopener noreferrer"' : '') + '>' + escape(contact.label) + '</a>').join('') + '</div><p class="muted field-hint">ช่องทางที่หอพักเผยแพร่ในประกาศ กรุณาสอบถามราคาและห้องว่างกับหอพักโดยตรง</p>' : '<p class="muted">ยังไม่มีข้อมูลช่องทางติดต่อที่ตรวจสอบแล้ว</p>') + '</section>' : '') +
        '<section class="detail-section"><h2>ตำแหน่งโดยประมาณ</h2><p class="muted address">' + escape(dorm.address?.trim() || 'ยังไม่มีข้อมูลที่อยู่') + '</p>' +
        (map ? '<iframe class="detail-map" title="แผนที่ตำแหน่งของ ' + escape(dorm.name) + '" src="' + escape(map.embed) + '" loading="lazy" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>' +
          '<a class="text-link detail-map-link" href="' + escape(map.external) + '" target="_blank" rel="noopener noreferrer">เปิดใน Google Maps</a>' :
          '<div class="map-placeholder"><span aria-hidden="true">⌖</span><strong>' + (university ? 'บริเวณ ' + escape(university.shortName) : 'บริเวณมหาวิทยาลัย') +
          '</strong><small>ยังไม่มีข้อมูลตำแหน่งสำหรับแสดงแผนที่</small></div>') + '</section>' +
        '<a class="text-link back-link" href="' + back + '">← กลับผลการค้นหาเดิม</a></div>' +
        '<aside class="price-panel" aria-label="สรุปราคาและคะแนน"><p class="muted">ราคาเริ่มต้น</p><p class="detail-price">' + (hasPrice(dorm.min) ? '฿' + money(dorm.min) + ' <small>/ เดือน</small>' : '—') + '</p>' +
        (!hasPrice(dorm.min) ? '<p class="muted">ยังไม่มีข้อมูลราคาเริ่มต้น</p>' : '') +
        '<p class="muted">' + (hasPrice(dorm.max) ? 'ราคาสูงสุด ฿' + money(dorm.max) + ' / เดือน' : 'ยังไม่มีข้อมูลราคาสูงสุด') + '</p><hr>' +
        ratingMarkup(dorm) + '<p class="muted sidebar-distance">' +
        escape(distanceLabel(dorm, filters.university)) + '</p>' + action('reviews', 'อ่านรีวิวทั้งหมด', 'primary full') + action('write-review', 'เขียนรีวิวหอนี้', 'full') +
        '</aside></div>'
      if (live && summary.count) {
        void app.dormReviewDeletion?.attach(main.querySelector('[data-dorm-review-previews]'), dorm.id)
      }
      document.addEventListener('click', event => {
        const button = event.target.closest('.gallery-image[data-gallery]')
        if (!button) return
        event.preventDefault()
        openGallery(dorm, photos, Number(button.dataset.gallery) - 1)
      }, true)
    }

    if (page === 'home') renderHome()
    if (page === 'search') renderSearch()
    if (page === 'dorm') renderDetails()
    const favorite = document.querySelector('[data-action="favorite"]')
    if (favorite) void app.catalogActions?.syncFavorite(favorite)
    hydrateImages()
    main.removeAttribute('aria-busy')
  }
  app.catalogReady = start().catch(() => {
    const main = document.getElementById('main-content')
    main.removeAttribute('aria-busy')
    main.innerHTML = '<div class="empty" role="alert"><h1>โหลดข้อมูลหอพักไม่สำเร็จ</h1><p>ตรวจการเชื่อมต่อและการตั้งค่า Supabase แล้วลองอีกครั้ง</p><button class="button primary" id="catalog-retry">ลองใหม่</button></div>'
    document.getElementById('catalog-retry').addEventListener('click', () => location.reload())
  })
})(globalThis)
