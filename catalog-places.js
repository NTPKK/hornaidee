// ตั๋ม: mapped residential places have no invented rents, reviews or rental promises.
(function (root) {
  'use strict'
  const app = root.Hornaidee ||= {}
  function sourceUrl(value) {
    return typeof value === 'string' && /^https:\/\/www\.openstreetmap\.org\/(node|way|relation)\/\d+$/.test(value) ? value : null
  }
  function filterPlaces(rows, university, query, dorms = []) {
    const needle = String(query || '').trim().toLocaleLowerCase('th')
    const catalogSources = new Set(dorms.map(d=>d.sourceMetadata?.location_source_url).filter(Boolean))
    return rows.filter(p=> typeof p.name === 'string' && p.name.trim() && sourceUrl(p.source_url) && p.rental_confirmed === false &&
      !catalogSources.has(p.source_url) && !(Array.isArray(p.source_metadata?.objects) ? p.source_metadata.objects : []).some(o=>catalogSources.has(o.url)) &&
      (!university || p.university_id === university) && (!needle || p.name.toLocaleLowerCase('th').includes(needle)))
      .sort((a,b)=>Number(a.distance_km)-Number(b.distance_km) || a.id.localeCompare(b.id))
  }
  function markup(p, escape, universityName = '') {
    const source = sourceUrl(p.source_url)
    if (!source) return ''
    const distance = Number(p.distance_km)
    const label = p.distance_km !== null && Number.isFinite(distance) && distance >= 0 ? distance.toLocaleString('th-TH',{maximumFractionDigits:2}) + ' กม. (เส้นตรง)' : 'ยังไม่มีระยะทาง'
    return '<article class="housing-place"><span class="tag">สถานที่จากแผนที่</span><h3>' + escape(p.name) + '</h3>' +
      '<p class="muted">' + (universityName ? escape(universityName) + ' · ' : '') + label + '</p><p>ยังไม่มีข้อมูลค่าเช่า · ยังไม่ยืนยันการให้เช่า</p>' +
      (p.address ? '<p class="muted">' + escape(p.address) + '</p>' : '') +
      '<a class="text-link" href="' + escape(source) + '" target="_blank" rel="noopener noreferrer">ดูตำแหน่งและข้อมูลต้นทาง ↗</a></article>'
  }
  app.housingPlaces = { filterPlaces, markup }
  if (!root.document?.getElementById('housing-places')) return
  async function start() {
    await app.catalogReady
    const doc = root.document, status = doc.getElementById('housing-places-status')
    if (!status) return
    if (app.catalogConfig?.mode !== 'supabase') { status.textContent = 'ส่วนสำรวจใช้ข้อมูลจากฐานข้อมูลจริง'; return }
    const rows = await app.catalogApi.createReader(app.catalogConfig).loadPlaces()
    const params = new URLSearchParams(root.location.search)
    const university = (app.universities || []).some(u=>u.id === params.get('university')) ? params.get('university') : ''
    const input = doc.getElementById('housing-places-query'), more = doc.getElementById('housing-places-more')
    const results = doc.getElementById('housing-places-results')
    const jump = doc.createElement('a')
    jump.href = '#housing-places'; jump.className = 'text-link'
    doc.getElementById('result-context')?.after(jump)
    let limit = 18
    function render() {
      const selected = filterPlaces(rows,university,input.value,app.dorms)
      results.innerHTML = selected.slice(0,limit).map(p=>markup(p,app.ui.escape,(app.universities || []).find(u=>u.id === p.university_id)?.shortName)).join('')
      status.textContent = 'แสดง ' + Math.min(limit,selected.length) + ' จาก ' + selected.length + ' สถานที่ · ยังไม่ยืนยันข้อมูลการเช่า'
      jump.textContent = 'สำรวจจากแผนที่เพิ่มเติม ' + filterPlaces(rows,university,'',app.dorms).length + ' สถานที่ ↓'
      more.hidden = selected.length <= limit
    }
    doc.getElementById('housing-places-search').addEventListener('submit',event=>{event.preventDefault();limit=18;render()})
    more.addEventListener('click',()=>{limit+=18;render()})
    render()
  }
  start().catch(()=>{
    const status = root.document.getElementById('housing-places-status')
    if (status) status.textContent = 'โหลดสถานที่จากฐานข้อมูลไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'
  })
})(globalThis)
