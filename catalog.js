// ตั๋ม: การค้นหาและ UI ของ Home / Search / Dorm Details
// โหลด catalog-data.js และ script.js ก่อน ห้ามใส่โค้ดสมาชิก/หน้ารีวิวในไฟล์นี้
(function (root) {
  'use strict'
  const app = root.Hornaidee
  let { dorms, universities, amenityNames } = app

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
      distance: university && ['1', '2'].includes(params.get('distance')) ? params.get('distance') : '',
      sort: allowedSorts.includes(requestedSort) && (requestedSort !== 'distance' || university) ? requestedSort : 'recommended',
    }
  }

  function serializeFilters(filters) {
    const params = new URLSearchParams()
    for (const name of ['q', 'university', 'min', 'max', 'distance']) {
      if (filters[name]) params.set(name, filters[name])
    }
    if (filters.sort !== 'recommended') params.set('sort', filters.sort)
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
    return filters.min && filters.max && Number(filters.min) > Number(filters.max)
      ? 'ราคาต่ำสุดต้องไม่มากกว่าราคาสูงสุด' : ''
  }

  function filterDorms(items, filters) {
    if (validateFilters(filters)) return []
    const query = filters.q.toLocaleLowerCase('th')
    const results = items.filter((dorm) => {
      const distance = dorm.distances[filters.university]
      return (!query || dorm.name.toLocaleLowerCase('th').includes(query))
        && (!filters.university || distance !== undefined)
        && (!filters.min || dorm.max >= Number(filters.min))
        && (!filters.max || dorm.min <= Number(filters.max))
        && (!filters.types.length || filters.types.includes(dorm.type))
        && filters.amenities.every((id) => dorm.amenities.includes(id))
        && (!filters.distance || (distance !== undefined && distance <= Number(filters.distance)))
    })
    return results.sort((a, b) => {
      let difference = 0
      if (filters.sort === 'price') difference = a.min - b.min
      else if (filters.sort === 'price-desc') difference = b.min - a.min
      else if (filters.sort === 'distance') difference = a.distances[filters.university] - b.distances[filters.university]
      else {
        const ar = ratingSummary(a), br = ratingSummary(b)
        difference = (br.average ?? -1) - (ar.average ?? -1)
        if (filters.sort === 'recommended') difference = difference || br.count - ar.count
      }
      return difference || a.id.localeCompare(b.id)
    })
  }

  Object.assign(app, { ratingSummary, readFilters, serializeFilters, validateFilters, filterDorms })
  if (typeof document === 'undefined' || !['home', 'search', 'dorm'].includes(document.body.dataset.page)) return
  async function start() {
    const { escape, placeholder } = app.ui
    const page = document.body.dataset.page
    const params = new URLSearchParams(location.search)
    let reader
    const live = app.catalogConfig?.mode === 'supabase'
    const status = document.createElement('div')
    status.className = 'container catalog-status'
    status.setAttribute('role', 'status')
    document.getElementById('main-content').prepend(status)
    status.textContent = live ? 'กำลังโหลดข้อมูลหอพัก…' : 'ข้อมูลตัวอย่างสำหรับทดลองใช้งาน'
    document.getElementById('main-content').setAttribute('aria-busy', 'true')
    if (live) {
      reader = app.catalogApi.createReader(app.catalogConfig)
      const data = await reader.load()
      ;({ dorms, universities, amenityNames } = data)
      Object.assign(app, data)
      status.textContent = dorms.some(d => d.isSample) ? 'เชื่อม Supabase · มีข้อมูลตัวอย่างที่ยังไม่ยืนยัน' : 'ข้อมูลหอพักจากฐานข้อมูล'
      const banner = document.querySelector('.demo-banner')
      if (banner) banner.textContent = status.textContent + ' · ระบบสมาชิกและรีวิวขึ้นอยู่กับการเชื่อมต่อของทีม'
      const footer = document.querySelector('.footer-inner span:last-child')
      if (footer) footer.textContent = status.textContent
      if (typeof app.integrations.loadReviews === 'function') {
        try {
          const byDorm = await app.integrations.loadReviews(dorms.map(d => d.id))
          for (const dorm of dorms) {
            const reviews = byDorm[dorm.id]
            if (!Array.isArray(reviews) || reviews.some(r => !Number.isInteger(r.rating) || r.rating < 1 || r.rating > 5 || typeof r.author !== 'string' || typeof r.text !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(r.date) || !Number.isFinite(Date.parse(r.date)))) throw new Error('Invalid reviews')
          }
          for (const dorm of dorms) { dorm.reviews = byDorm[dorm.id]; dorm.reviewsAvailable = true }
        } catch (_) { status.textContent += ' · โหลดรีวิวไม่สำเร็จ' }
      } else status.textContent += ' · ยังไม่เชื่อมข้อมูลรีวิว'
    } else if (app.catalogConfig?.mode && app.catalogConfig.mode !== 'mock') {
      throw new Error('โหมดข้อมูลไม่ถูกต้อง')
    }
    for (const select of document.querySelectorAll('select[name="university"]')) {
      const previous = select.value
      select.innerHTML = '<option value="">ทุกมหาวิทยาลัย</option>' + universities.map(u => '<option value="' + escape(u.id) + '">' + escape(u.shortName) + '</option>').join('')
      select.value = universities.some(u => u.id === previous) ? previous : ''
    }
    const amenityPanel = document.querySelector('.amenities-filter')
    if (amenityPanel) amenityPanel.innerHTML = '<legend>สิ่งอำนวยความสะดวก</legend>' + Object.entries(amenityNames).map(([id, label]) => '<label class="choice"><input type="checkbox" name="amenity" value="' + escape(id) + '">' + escape(label) + '</label>').join('')
    const filters = readFilters(params)
    const money = (value) => value.toLocaleString('th-TH')
    const getUniversity = (id) => universities.find((item) => item.id === id)
    const typeLabel = (dorm) => dorm.type === 'dorm' ? 'หอพัก' : 'คอนโด'
    const searchPath = (values) => 'search.html' + (serializeFilters(values).size ? '?' + serializeFilters(values).toString() : '')

    function distanceLabel(dorm, university) {
      if (!university) return 'เลือกมหาวิทยาลัยเพื่อดูระยะทาง'
      const distance = dorm.distances[university]
      return distance === undefined ? 'ไม่มีข้อมูลระยะทาง' : distance + ' กม. จากมหาวิทยาลัย'
    }

    function detailPath(dorm, values) {
      const query = new URLSearchParams({ id: dorm.id })
      if (values.university) query.set('university', values.university)
      const from = serializeFilters(values).toString()
      if (from) query.set('from', from)
      return 'dorm.html?' + query.toString()
    }

    function ratingMarkup(dorm) {
      const summary = ratingSummary(dorm)
      if (summary.unavailable) return '<span class="unrated">ยังไม่เชื่อมข้อมูลรีวิว</span>'
      return summary.count
        ? '<span class="rating"><span aria-hidden="true">★</span> ' + summary.average.toFixed(1) + ' <small>(' + summary.count + (live ? ' รีวิว)' : ' รีวิวสาธิต)') + '</small></span>'
        : '<span class="unrated">ยังไม่มีรีวิว</span>'
    }

    function imageMarkup(dorm, index) {
      const picture = dorm.images?.[index]
      return picture ? '<img class="catalog-photo" data-image-path="' + escape(picture.storage_path) + '" alt="' + escape(picture.alt_text) + '" loading="lazy">' : placeholder(index ? 'ยังไม่มีรูปเพิ่มเติม' : 'ยังไม่มีรูปหอพัก')
    }
    const imagePromises = new Map()
    function hydrateImages() {
      if (!reader) return
      for (const img of document.querySelectorAll('img[data-image-path]:not([data-requested])')) {
        img.dataset.requested = 'true'
        const path = img.dataset.imagePath
        if (!imagePromises.has(path)) imagePromises.set(path, reader.imageUrl(path))
        img.onerror = () => img.replaceWith(Object.assign(document.createElement('span'), { textContent: 'โหลดรูปไม่สำเร็จ' }))
        imagePromises.get(path).then(url => { img.src = url }).catch(() => img.onerror())
      }
    }

    function card(dorm, values, row = false) {
      const path = escape(detailPath(dorm, values))
      return '<article class="card' + (row ? ' row' : '') + '">' +
        '<a class="card-image-link" aria-label="ดูรายละเอียด ' + escape(dorm.name) + '" href="' + path + '">' + imageMarkup(dorm, 0) + '</a>' +
        '<div class="card-body"><span class="tag">' + typeLabel(dorm) + '</span>' +
        '<h3><a href="' + path + '">' + escape(dorm.name) + '</a></h3>' +
        '<p class="muted card-distance"><span aria-hidden="true">⌖</span> ' + distanceLabel(dorm, values.university) + '</p>' +
        '<p class="card-range muted">ช่วงราคา ฿' + money(dorm.min) + '–' + money(dorm.max) + ' / เดือน</p>' +
        (row ? '<div class="card-amenities">' + dorm.amenities.slice(0, 3).map((id) => '<span class="tag">' + escape(amenityNames[id] || id) + '</span>').join('') + '</div>' : '') +
        '<div class="card-price"><strong>฿' + money(dorm.min) + '</strong><small>' + (row ? 'เริ่มต้น / เดือน' : '/ เดือน') + '</small></div>' +
        '<div class="card-rating">' + ratingMarkup(dorm) + '</div>' +
        '<a class="button card-link' + (row ? ' primary' : '') + '" href="' + path + '">ดูรายละเอียด</a></div></article>'
    }

    function renderHome() {
      const form = document.getElementById('home-search')
      if (params.has('university')) form.elements.university.value = filters.university
      form.elements.q.value = filters.q
      document.getElementById('stat-dorms').textContent = dorms.length
      document.getElementById('stat-reviews').textContent = dorms.some(d => d.reviewsAvailable === false) ? '–' : dorms.reduce((sum, dorm) => sum + dorm.reviews.length, 0)
      if (live) {
        document.querySelector('.stats').setAttribute('aria-label', 'จำนวนข้อมูลจากฐานข้อมูล')
        document.getElementById('stat-dorms').nextElementSibling.textContent = 'หอพักในฐานข้อมูล'
        document.getElementById('stat-reviews').nextElementSibling.textContent = 'รีวิว'
        document.querySelector('.map-caption').textContent = 'ภาพประกอบ · ไม่ใช่แผนที่จริง'
      }
      document.getElementById('stat-universities').textContent = universities.length

      function updateRecommendations() {
        const values = readFilters(new URLSearchParams({ university: form.elements.university.value }))
        const university = getUniversity(values.university)
        const recommendations = filterDorms(dorms, values).slice(0, 3)
        document.getElementById('recommended').innerHTML = recommendations.length ? recommendations.map((dorm) => card(dorm, values)).join('') : '<p>ยังไม่มีหอพักสำหรับมหาวิทยาลัยนี้</p>'
        document.getElementById('recommended-description').textContent = university ? (live ? 'หอพักใกล้ ' : 'ข้อมูลตัวอย่างใกล้ ') + university.name : (live ? 'หอพักจากทุกมหาวิทยาลัย' : 'ลองสำรวจหอพักตัวอย่างจากทุกมหาวิทยาลัย')
        hydrateImages()
        document.getElementById('view-all').href = searchPath(values)
        document.getElementById('map-university').textContent = university?.shortName || 'มหาวิทยาลัย'
        document.getElementById('header-university').textContent = university?.shortName || 'ค้นหาหอใกล้มหาวิทยาลัย'
        document.getElementById('map-dorms').innerHTML = recommendations.map((dorm, index) =>
          '<a class="map-label map-label-' + index + '" href="' + escape(detailPath(dorm, values)) + '">' +
          '<strong>★ ' + (ratingSummary(dorm).average?.toFixed(1) || '–') + ' ' + escape(dorm.name) + '</strong>' +
          '<small>' + (values.university ? dorm.distances[values.university] + ' กม. · ' : '') + 'เริ่ม ฿' + money(dorm.min) + '</small></a>').join('')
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
      for (const key of ['q', 'university', 'min', 'max', 'sort']) form.elements.namedItem(key).value = filters[key]
      for (const input of form.querySelectorAll('[name="type"]')) input.checked = filters.types.includes(input.value)
      for (const input of form.querySelectorAll('[name="amenity"]')) input.checked = filters.amenities.includes(input.value)
      form.elements.distance.value = filters.distance

      function expandFilters() {
        form.classList.remove('filters-closed')
        toggle.setAttribute('aria-expanded', 'true')
      }
      toggle.addEventListener('click', () => {
        const expanded = form.classList.toggle('filters-closed')
        toggle.setAttribute('aria-expanded', String(!expanded))
      })
      function updateDistance() {
        const available = Boolean(form.elements.university.value)
        document.getElementById('distance-options').disabled = !available
        document.getElementById('distance-hint').textContent = available ? '' : 'เลือกมหาวิทยาลัยเพื่อใช้ตัวกรองนี้'
        form.elements.sort.querySelector('[value="distance"]').disabled = !available
        if (!available) {
          form.elements.distance.value = ''
          if (form.elements.sort.value === 'distance') form.elements.sort.value = 'recommended'
        }
      }
      function showError(message, focus = false) {
        error.textContent = message
        error.hidden = !message
        for (const key of ['min', 'max']) form.elements.namedItem(key).setAttribute('aria-invalid', String(Boolean(message)))
        if (message) {
          expandFilters()
          if (focus) {
            panel.scrollIntoView({ block: 'start' })
            form.elements.min.focus()
          }
        }
      }
      updateDistance()
      form.elements.university.addEventListener('change', updateDistance)
      form.elements.sort.addEventListener('change', () => form.requestSubmit())
      form.addEventListener('submit', (event) => {
        event.preventDefault()
        // number input ที่พิมพ์ไม่ครบ เช่น "-" ต้องไม่ถูกอ่านเป็นช่องว่างแล้วค้นหาต่อ
        const badNumber = ['min', 'max'].some((key) => form.elements.namedItem(key).validity.badInput)
        const values = readFilters(new URLSearchParams(new FormData(form)))
        const message = badNumber ? 'กรุณาระบุราคาเป็นตัวเลขตั้งแต่ 0 ขึ้นไป' : validateFilters(values)
        showError(message, true)
        if (!message) location.href = searchPath(values)
      })
      showError(validateFilters(filters))
      const results = filterDorms(dorms, filters)
      document.getElementById('result-count').textContent = 'พบ ' + results.length + ' หอพัก'
      document.getElementById('result-context').textContent = (live ? 'ข้อมูลจากฐานข้อมูล · ' : 'ข้อมูลตัวอย่าง · ') + (getUniversity(filters.university)?.shortName || 'ทุกมหาวิทยาลัย')
      document.getElementById('results').innerHTML = results.length
        ? results.map((dorm) => card(dorm, filters, true)).join('')
        : '<div class="empty"><span class="empty-symbol" aria-hidden="true">⌕</span><h2>ไม่พบหอพักที่ตรงกับเงื่อนไข</h2><p class="muted">ลองเปลี่ยนคำค้น ลดตัวกรอง หรือเลือกทุกมหาวิทยาลัย</p><a class="button" href="search.html">ล้างตัวกรองทั้งหมด</a></div>'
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
      const reviewPreviews = [...dorm.reviews].sort((a, b) => b.date.localeCompare(a.date)).slice(0, 2)
      const action = (name, label, classes = '') => '<button type="button" class="button ' + classes + '" data-action="' + name + '" data-dorm-id="' + escape(dorm.id) + '">' + label + '</button>'

      main.innerHTML =
        '<nav class="breadcrumb" aria-label="เส้นทางหน้า"><a href="index.html">หน้าแรก</a><span aria-hidden="true">›</span><a href="' + back + '">ค้นหาหอพัก</a><span aria-hidden="true">›</span><span aria-current="page">' + escape(dorm.name) + '</span></nav>' +
        '<div class="detail-top"><div><h1 class="page-title">' + escape(dorm.name) + '</h1><p class="muted detail-meta">⌖ ' + distanceLabel(dorm, filters.university) + ' · ' + typeLabel(dorm) + '</p></div>' +
        '<div class="detail-actions">' + action('favorite', '♡ บันทึก') + action('write-review', 'เขียนรีวิว') + '</div></div>' +
        '<div class="gallery" aria-label="รูปประกอบหอพัก">' + [1, 2, 3, 4, 5].map((number) =>
          '<button type="button" class="gallery-image" data-gallery="' + number + '" aria-label="ดูภาพที่ ' + number + ' ของ ' + escape(dorm.name) + '">' + imageMarkup(dorm, number - 1) + '</button>').join('') + '</div>' +
        '<div class="detail-layout"><div class="detail-content">' +
        '<section class="detail-section"><h2>เกี่ยวกับหอพัก</h2><p class="muted body-copy">' + escape(dorm.description) + '</p><div class="detail-tags"><span class="tag">' + typeLabel(dorm) + '</span>' +
        (university ? '<span class="tag">ใกล้ ' + escape(university.shortName) + '</span>' : '') +
        '<span class="tag">ช่วงราคา ฿' + money(dorm.min) + '–฿' + money(dorm.max) + '</span></div></section>' +
        '<section class="detail-section"><h2>สิ่งอำนวยความสะดวก</h2><div class="amenities">' +
        dorm.amenities.map((id) => '<div class="amenity"><span aria-hidden="true">✓</span>' + escape(amenityNames[id] || id) + '</div>').join('') + '</div></section>' +
        '<section class="detail-section"><div class="section-heading"><h2>รีวิวจากผู้พัก</h2>' + action('reviews', 'ดูรีวิวทั้งหมด →', 'text-button') + '</div>' +
        '<p>' + ratingMarkup(dorm) + '</p><p class="muted field-hint review-disclaimer">' + (live ? (summary.unavailable ? 'ยังไม่สามารถแสดงคะแนนและรีวิวจริงได้' : 'รีวิวจากฐานข้อมูล') : 'ข้อความสาธิต ไม่ใช่รีวิวจากผู้เข้าพักจริง') + '</p>' +
        (summary.count ? reviewPreviews.map((review) =>
          '<article class="review"><span class="avatar" aria-hidden="true">ตย</span><div><div class="review-meta"><strong>' + escape(review.author) + '</strong><span>· ' +
          new Intl.DateTimeFormat('th-TH-u-ca-gregory', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(review.date + 'T12:00:00')) +
          ' · ★ ' + review.rating + '</span></div><p class="muted">' + escape(review.text) + '</p></div></article>').join('')
          : '<p class="muted no-reviews">' + (summary.unavailable ? 'รอเชื่อมระบบรีวิวจากป่าน' : 'ยังไม่มีรีวิวสำหรับหอพักนี้') + '</p>') + '</section>' +
        '<section class="detail-section"><h2>ตำแหน่งโดยประมาณ</h2><p class="muted address">' + escape(dorm.address) + '</p><div class="map-placeholder"><span aria-hidden="true">⌖</span><strong>' +
        (university ? 'บริเวณ ' + escape(university.shortName) : 'บริเวณมหาวิทยาลัย') + '</strong><small>ภาพประกอบ · ยังไม่ได้เชื่อมต่อแผนที่จริง</small></div></section>' +
        '<a class="text-link back-link" href="' + back + '">← กลับผลการค้นหาเดิม</a></div>' +
        '<aside class="price-panel" aria-label="สรุปราคาและคะแนน"><p class="muted">ราคาเริ่มต้น</p><p class="detail-price">฿' + money(dorm.min) + ' <small>/ เดือน</small></p>' +
        '<p class="muted">ราคาสูงสุด ฿' + money(dorm.max) + ' / เดือน</p><hr>' + ratingMarkup(dorm) + '<p class="muted sidebar-distance">' +
        distanceLabel(dorm, filters.university) + '</p>' + action('reviews', 'อ่านรีวิวทั้งหมด', 'primary full') + action('write-review', 'เขียนรีวิวหอนี้', 'full') +
        '<p class="muted field-hint price-note">ตรวจสอบราคาและห้องว่างกับหอพักอีกครั้ง</p></aside></div>'
    }

    if (page === 'home') renderHome()
    if (page === 'search') renderSearch()
    if (page === 'dorm') renderDetails()
    const favorite = document.querySelector('[data-action="favorite"]')
    if (favorite) void app.catalogActions?.syncFavorite(favorite)
    hydrateImages()
    document.getElementById('main-content').removeAttribute('aria-busy')
    document.addEventListener('click', event => {
      const button = event.target.closest('[data-gallery]')
      const img = button?.querySelector('img[src]')
      if (!img) return
      event.preventDefault()
      app.ui.showInfo(img.alt, 'รูปหอพักจากฐานข้อมูล', '<img class="catalog-preview" src="' + escape(img.src) + '" alt="' + escape(img.alt) + '">')
    }, true)
  }
  start().catch(() => {
    const main = document.getElementById('main-content')
    main.removeAttribute('aria-busy')
    main.innerHTML = '<div class="empty" role="alert"><h1>โหลดข้อมูลหอพักไม่สำเร็จ</h1><p>ตรวจการเชื่อมต่อและการตั้งค่า Supabase แล้วลองอีกครั้ง</p><button class="button primary" id="catalog-retry">ลองใหม่</button></div>'
    document.getElementById('catalog-retry').addEventListener('click', () => location.reload())
  })
})(globalThis)
