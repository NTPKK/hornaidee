// หอไหนดี — ข้อมูลตัวอย่างสำหรับงานตั๋มรอบ 7 ธ.ค.
// เปิด HTML ได้โดยตรง ไม่ต้องมี framework หรือฐานข้อมูล
(function (root) {
  'use strict'

  const universities = [
    { id: 'kmutt', name: 'มหาวิทยาลัยเทคโนโลยีพระจอมเกล้าธนบุรี', shortName: 'มจธ. (บางมด)' },
    { id: 'ku', name: 'มหาวิทยาลัยเกษตรศาสตร์', shortName: 'ม.เกษตรศาสตร์ (บางเขน)' },
  ]
  const amenityNames = {
    bathroom: 'ห้องน้ำในตัว', fan: 'พัดลม', ac: 'เครื่องปรับอากาศ',
    wifi: 'Wi-Fi', laundry: 'เครื่องซักผ้า', parking: 'ที่จอดรถ',
    gym: 'ฟิตเนส', keycard: 'คีย์การ์ด', cctv: 'กล้องวงจรปิด', common: 'พื้นที่ส่วนกลาง',
  }
  const dorms = [
    {
      id: 'baansuan', name: 'บ้านสวนเรสซิเดนซ์', type: 'dorm', min: 4200, max: 5900,
      distances: { kmutt: 0.5 }, address: 'ย่านบางมด กรุงเทพมหานคร · ที่ตั้งตัวอย่าง',
      amenities: ['bathroom', 'ac', 'wifi', 'laundry', 'parking', 'cctv', 'keycard', 'common'],
      description: 'หอพักใกล้มหาวิทยาลัยในระยะเดินถึง เหมาะกับนักศึกษาที่ต้องการความสะดวกในการเดินทาง มีห้องพักหลายระดับราคาและสิ่งอำนวยความสะดวกพื้นฐาน พร้อมพื้นที่ส่วนกลางสำหรับพักผ่อน',
      reviews: [
        { author: 'ผู้ใช้ตัวอย่าง 1', rating: 5, date: '2026-09-12', text: 'เดินทางไปมหาวิทยาลัยสะดวก ห้องสะอาด มีเครื่องซักผ้าและที่จอดรถ' },
        { author: 'ผู้ใช้ตัวอย่าง 2', rating: 4, date: '2026-09-04', text: 'ทำเลดี ใกล้ร้านอาหาร ช่วงเย็นอาจมีเสียงจากถนนบ้าง แต่โดยรวมพักสบาย' },
        { author: 'ผู้ใช้ตัวอย่าง 3', rating: 5, date: '2026-08-21', text: 'พื้นที่ส่วนกลางสะอาด และมีสิ่งอำนวยความสะดวกที่ใช้ได้ระหว่างเรียน' },
      ],
    },
    {
      id: 'the-corner', name: 'เดอะคอร์เนอร์ เพลส', type: 'condo', min: 6500, max: 8500,
      distances: { kmutt: 1.2 }, address: 'ย่านบางมด กรุงเทพมหานคร · ที่ตั้งตัวอย่าง',
      amenities: ['bathroom', 'ac', 'wifi', 'parking', 'gym', 'keycard', 'cctv'],
      description: 'คอนโดสำหรับคนที่มองหาความเป็นส่วนตัว ห้องเป็นสัดส่วน พร้อมฟิตเนสและพื้นที่ส่วนกลาง อยู่ใกล้ร้านอาหารและเส้นทางเดินทางไปมหาวิทยาลัย',
      reviews: [
        { author: 'ผู้ใช้ตัวอย่าง 4', rating: 5, date: '2026-09-10', text: 'ห้องกว้าง แบ่งพื้นที่ใช้สอยดี และมีฟิตเนสให้ใช้งาน' },
        { author: 'ผู้ใช้ตัวอย่าง 5', rating: 4, date: '2026-08-19', text: 'พื้นที่ส่วนกลางสะอาด เดินทางสะดวก แต่ราคาสูงกว่าหอทั่วไป' },
      ],
    },
    {
      id: 'greenhouse', name: 'กรีนเฮาส์ 24', type: 'dorm', min: 3800, max: 4800,
      distances: { kmutt: 0.8 }, address: 'ย่านบางมด กรุงเทพมหานคร · ที่ตั้งตัวอย่าง',
      amenities: ['bathroom', 'fan', 'wifi', 'laundry', 'keycard'],
      description: 'หอพักราคาสบายกระเป๋า ใกล้ร้านอาหารและร้านสะดวกซื้อ มีตัวเลือกห้องพัดลม เหมาะกับผู้ที่อยากประหยัดค่าใช้จ่ายระหว่างเรียน',
      reviews: [
        { author: 'ผู้ใช้ตัวอย่าง 6', rating: 4, date: '2026-09-01', text: 'ค่าเช่าเหมาะสม มีร้านอาหารใกล้หอและมีเครื่องซักผ้า' },
        { author: 'ผู้ใช้ตัวอย่าง 7', rating: 4, date: '2026-08-15', text: 'ห้องพัดลมประหยัดดี บรรยากาศเรียบง่ายและเดินทางไม่ไกล' },
        { author: 'ผู้ใช้ตัวอย่าง 8', rating: 5, date: '2026-08-09', text: 'ช่วยประหยัดค่าใช้จ่ายระหว่างเรียนได้ดี มีร้านสะดวกซื้อใกล้ ๆ' },
      ],
    },
    {
      id: 'baan-rianroo', name: 'บ้านเรียนรู้', type: 'dorm', min: 4500, max: 6200,
      distances: { ku: 0.7 }, address: 'ย่านบางเขน กรุงเทพมหานคร · ที่ตั้งตัวอย่าง',
      amenities: ['bathroom', 'ac', 'wifi', 'laundry', 'keycard'],
      description: 'หอพักตัวอย่างใกล้มหาวิทยาลัยเกษตรศาสตร์ เดินทางสะดวก มีอินเทอร์เน็ตและเครื่องซักผ้า เหมาะกับชีวิตนักศึกษา',
      reviews: [{ author: 'ผู้ใช้ตัวอย่าง 9', rating: 4, date: '2026-09-03', text: 'เดินทางไปเรียนสะดวก มีร้านอาหารอยู่ใกล้หอ' }],
    },
    {
      id: 'campus-place', name: 'แคมปัส เพลส', type: 'condo', min: 7000, max: 9500,
      distances: { ku: 1.5 }, address: 'ย่านบางเขน กรุงเทพมหานคร · ที่ตั้งตัวอย่าง',
      amenities: ['bathroom', 'ac', 'wifi', 'parking', 'gym', 'cctv', 'keycard', 'common'],
      description: 'คอนโดตัวอย่างสำหรับผู้ที่อยากได้พื้นที่ใช้สอยและสิ่งอำนวยความสะดวกเพิ่มเติม มีที่จอดรถ ฟิตเนส และพื้นที่ส่วนกลาง',
      reviews: [],
    },
  ]

  function ratingSummary(dorm) {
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

  // ฟังก์ชันอ่านข้อมูลร่วมสำหรับเพื่อนต่อยอด โดยไม่ผูกกับหน้าจอหรือบริการภายนอก
  root.Hornaidee = { dorms, universities, amenityNames, ratingSummary, readFilters, serializeFilters, validateFilters, filterDorms }
  if (typeof document === 'undefined') return

  const page = document.body.dataset.page
  const params = new URLSearchParams(location.search)
  const filters = readFilters(params)
  const money = (value) => value.toLocaleString('th-TH')
  const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char]))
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

  function placeholder(label = 'ภาพหอพัก') {
    return '<div class="placeholder" role="img" aria-label="' + escape(label) + ' — ภาพประกอบ">' +
      '<span>' + escape(label) + '</span><div class="building" aria-hidden="true"><i></i></div></div>'
  }

  function ratingMarkup(dorm) {
    const summary = ratingSummary(dorm)
    return summary.count
      ? '<span class="rating"><span aria-hidden="true">★</span> ' + summary.average.toFixed(1) + ' <small>(' + summary.count + ' รีวิวสาธิต)</small></span>'
      : '<span class="unrated">ยังไม่มีรีวิว</span>'
  }

  function card(dorm, values, row = false) {
    const path = escape(detailPath(dorm, values))
    return '<article class="card' + (row ? ' row' : '') + '">' +
      '<a class="card-image-link" aria-label="ดูรายละเอียด ' + escape(dorm.name) + '" href="' + path + '">' + placeholder() + '</a>' +
      '<div class="card-body"><span class="tag">' + typeLabel(dorm) + '</span>' +
      '<h3><a href="' + path + '">' + escape(dorm.name) + '</a></h3>' +
      '<p class="muted card-distance"><span aria-hidden="true">⌖</span> ' + distanceLabel(dorm, values.university) + '</p>' +
      '<p class="card-range muted">ช่วงราคา ฿' + money(dorm.min) + '–' + money(dorm.max) + ' / เดือน</p>' +
      (row ? '<div class="card-amenities">' + dorm.amenities.slice(0, 3).map((id) => '<span class="tag">' + amenityNames[id] + '</span>').join('') + '</div>' : '') +
      '<div class="card-price"><strong>฿' + money(dorm.min) + '</strong><small>' + (row ? 'เริ่มต้น / เดือน' : '/ เดือน') + '</small></div>' +
      '<div class="card-rating">' + ratingMarkup(dorm) + '</div>' +
      '<a class="button card-link' + (row ? ' primary' : '') + '" href="' + path + '">ดูรายละเอียด</a></div></article>'
  }

  function renderLayout() {
    const currentUniversity = getUniversity(filters.university)
    document.getElementById('header').innerHTML =
      '<div class="site-header"><div class="container navbar">' +
      '<a class="brand" href="index.html"><span class="brand-mark">ห</span>หอไหนดี</a>' +
      '<nav class="main-nav" aria-label="เมนูหลัก"><a ' + (page === 'home' ? 'aria-current="page" class="active"' : '') + ' href="index.html">หน้าแรก</a>' +
      '<a ' + (page === 'search' ? 'aria-current="page" class="active"' : '') + ' href="search.html">ค้นหาหอพัก</a>' +
      '<button type="button" data-action="reviews">รีวิว</button></nav>' +
      '<div class="header-actions"><span class="campus-pill" id="header-university">' + escape(currentUniversity?.shortName || 'ค้นหาหอใกล้มหาวิทยาลัย') + '</span>' +
      '<button class="login" type="button" data-action="login">เข้าสู่ระบบ</button></div></div></div>' +
      '<div class="demo-banner">โหมดตัวอย่าง · หอพัก ราคา และรีวิวทั้งหมดใช้สาธิตการใช้งาน</div>'
    document.getElementById('footer').innerHTML =
      '<div class="site-footer"><div class="container footer-inner"><span>© ' + new Date().getFullYear() + ' หอไหนดี · ค้นหาและแบ่งปันประสบการณ์หอพัก</span><span>ข้อมูลตัวอย่างสำหรับทดลองใช้งาน</span></div></div>'
    document.body.insertAdjacentHTML('beforeend',
      '<dialog id="info-dialog" aria-labelledby="dialog-title" aria-describedby="dialog-description">' +
      '<h2 id="dialog-title"></h2><p id="dialog-description" class="muted"></p><div id="dialog-content"></div>' +
      '<form method="dialog"><button type="submit" class="button primary" autofocus>ปิด</button></form></dialog>')
    document.addEventListener('click', (event) => {
      const button = event.target.closest('[data-action], [data-gallery]')
      if (!button) return
      const dialog = document.getElementById('info-dialog')
      const gallery = button.dataset.gallery
      const titles = { login: 'ระบบสมาชิก', favorite: 'บันทึกหอพัก', reviews: 'รีวิวทั้งหมด', 'write-review': 'เขียนรีวิว' }
      document.getElementById('dialog-title').textContent = gallery ? 'ภาพที่ ' + gallery : titles[button.dataset.action]
      document.getElementById('dialog-description').textContent = gallery
        ? 'ภาพประกอบสำหรับทดลองหน้าจอ ยังไม่มีภาพหอพักจริง'
        : 'ฟีเจอร์นี้ยังไม่เปิดใช้งานในต้นแบบ คุณสามารถทดลองค้นหาและดูรายละเอียดหอพักได้ก่อน'
      document.getElementById('dialog-content').innerHTML = gallery ? placeholder('ภาพตัวอย่าง ' + gallery) : ''
      dialog.showModal()
    })
  }

  function renderHome() {
    const form = document.getElementById('home-search')
    if (params.has('university')) form.elements.university.value = filters.university
    form.elements.q.value = filters.q
    document.getElementById('stat-dorms').textContent = dorms.length
    document.getElementById('stat-reviews').textContent = dorms.reduce((sum, dorm) => sum + dorm.reviews.length, 0)
    document.getElementById('stat-universities').textContent = universities.length

    function updateRecommendations() {
      const values = readFilters(new URLSearchParams({ university: form.elements.university.value }))
      const university = getUniversity(values.university)
      const recommendations = filterDorms(dorms, values).slice(0, 3)
      document.getElementById('recommended').innerHTML = recommendations.map((dorm) => card(dorm, values)).join('')
      document.getElementById('recommended-description').textContent = university ? 'ข้อมูลตัวอย่างใกล้ ' + university.name : 'ลองสำรวจหอพักตัวอย่างจากทุกมหาวิทยาลัย'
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
    document.getElementById('result-context').textContent = 'ข้อมูลตัวอย่าง · ' + (getUniversity(filters.university)?.shortName || 'ทุกมหาวิทยาลัย')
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
    const action = (name, label, classes = '') => '<button type="button" class="button ' + classes + '" data-action="' + name + '" data-dorm-id="' + dorm.id + '">' + label + '</button>'

    main.innerHTML =
      '<nav class="breadcrumb" aria-label="เส้นทางหน้า"><a href="index.html">หน้าแรก</a><span aria-hidden="true">›</span><a href="' + back + '">ค้นหาหอพัก</a><span aria-hidden="true">›</span><span aria-current="page">' + escape(dorm.name) + '</span></nav>' +
      '<div class="detail-top"><div><h1 class="page-title">' + escape(dorm.name) + '</h1><p class="muted detail-meta">⌖ ' + distanceLabel(dorm, filters.university) + ' · ' + typeLabel(dorm) + '</p></div>' +
      '<div class="detail-actions">' + action('favorite', '♡ บันทึก') + action('write-review', 'เขียนรีวิว') + '</div></div>' +
      '<div class="gallery" aria-label="รูปประกอบหอพัก">' + [1, 2, 3, 4, 5].map((number) =>
        '<button type="button" class="gallery-image" data-gallery="' + number + '" aria-label="ดูภาพที่ ' + number + ' ของ ' + escape(dorm.name) + '">' + placeholder(number === 1 ? 'ภาพหลักหอพัก' : 'ภาพ ' + number) + '</button>').join('') + '</div>' +
      '<div class="detail-layout"><div class="detail-content">' +
      '<section class="detail-section"><h2>เกี่ยวกับหอพัก</h2><p class="muted body-copy">' + escape(dorm.description) + '</p><div class="detail-tags"><span class="tag">' + typeLabel(dorm) + '</span>' +
      (university ? '<span class="tag">ใกล้ ' + escape(university.shortName) + '</span>' : '') +
      '<span class="tag">ช่วงราคา ฿' + money(dorm.min) + '–฿' + money(dorm.max) + '</span></div></section>' +
      '<section class="detail-section"><h2>สิ่งอำนวยความสะดวก</h2><div class="amenities">' +
      dorm.amenities.map((id) => '<div class="amenity"><span aria-hidden="true">✓</span>' + amenityNames[id] + '</div>').join('') + '</div></section>' +
      '<section class="detail-section"><div class="section-heading"><h2>รีวิวจากผู้พัก</h2>' + action('reviews', 'ดูรีวิวทั้งหมด →', 'text-button') + '</div>' +
      '<p>' + ratingMarkup(dorm) + '</p><p class="muted field-hint review-disclaimer">ข้อความสาธิต ไม่ใช่รีวิวจากผู้เข้าพักจริง</p>' +
      (summary.count ? reviewPreviews.map((review) =>
        '<article class="review"><span class="avatar" aria-hidden="true">ตย</span><div><div class="review-meta"><strong>' + escape(review.author) + '</strong><span>· ' +
        new Intl.DateTimeFormat('th-TH-u-ca-gregory', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(review.date + 'T12:00:00')) +
        ' · ★ ' + review.rating + '</span></div><p class="muted">' + escape(review.text) + '</p></div></article>').join('')
        : '<p class="muted no-reviews">ยังไม่มีรีวิวสำหรับหอพักนี้</p>') + '</section>' +
      '<section class="detail-section"><h2>ตำแหน่งโดยประมาณ</h2><p class="muted address">' + escape(dorm.address) + '</p><div class="map-placeholder"><span aria-hidden="true">⌖</span><strong>' +
      (university ? 'บริเวณ ' + escape(university.shortName) : 'บริเวณมหาวิทยาลัย') + '</strong><small>ภาพประกอบ · ยังไม่ได้เชื่อมต่อแผนที่จริง</small></div></section>' +
      '<a class="text-link back-link" href="' + back + '">← กลับผลการค้นหาเดิม</a></div>' +
      '<aside class="price-panel" aria-label="สรุปราคาและคะแนน"><p class="muted">ราคาเริ่มต้น</p><p class="detail-price">฿' + money(dorm.min) + ' <small>/ เดือน</small></p>' +
      '<p class="muted">ราคาสูงสุด ฿' + money(dorm.max) + ' / เดือน</p><hr>' + ratingMarkup(dorm) + '<p class="muted sidebar-distance">' +
      distanceLabel(dorm, filters.university) + '</p>' + action('reviews', 'อ่านรีวิวทั้งหมด', 'primary full') + action('write-review', 'เขียนรีวิวหอนี้', 'full') +
      '<p class="muted field-hint price-note">ตรวจสอบราคาและห้องว่างกับหอพักอีกครั้ง</p></aside></div>'
  }

  renderLayout()
  if (page === 'home') renderHome()
  if (page === 'search') renderSearch()
  if (page === 'dorm') renderDetails()
})(globalThis)
