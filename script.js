// ส่วนกลาง: navbar/footer, กล่องข้อความ และ helper ที่ใช้ข้ามหน้าของทีม
// ข้อมูลหออยู่ catalog-data.js; งานตั๋มอยู่ catalog.js; งานฟลุ๊คอยู่ auth.js
(function (root) {
  'use strict'
  const app = root.Hornaidee ||= {}
  const escape = (value) => String(value).replace(/[&<>"']/g, (char) => ({
    '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
  }[char]))

  function placeholder(label = 'ภาพหอพัก') {
    return '<div class="placeholder" role="img" aria-label="' + escape(label) + ' — ภาพประกอบ">' +
      '<span>' + escape(label) + '</span><div class="building" aria-hidden="true"><i></i></div></div>'
  }

  function showInfo(title, description, content = '') {
    const dialog = document.getElementById('info-dialog')
    document.getElementById('dialog-title').textContent = title
    document.getElementById('dialog-description').textContent = description
    document.getElementById('dialog-content').innerHTML = content
    if (!dialog.open) dialog.showModal()
  }

  function renderLayout() {
    const page = document.body.dataset.page
    const universityId = new URLSearchParams(location.search).get('university')
    const currentUniversity = (app.universities || []).find((item) => item.id === universityId)
    const header = document.getElementById('header')
    const footer = document.getElementById('footer')
    if (header) header.innerHTML =
      '<div class="site-header"><div class="container navbar">' +
      '<a class="brand" href="index.html"><span class="brand-mark">ห</span>หอไหนดี</a>' +
      '<nav class="main-nav" aria-label="เมนูหลัก"><a ' + (page === 'home' ? 'aria-current="page" class="active"' : '') + ' href="index.html">หน้าแรก</a>' +
      '<a ' + (page === 'search' ? 'aria-current="page" class="active"' : '') + ' href="search.html">ค้นหาหอพัก</a>' +
      '<button type="button" data-action="reviews">รีวิว</button></nav>' +
      '<div class="header-actions"><span class="campus-pill" id="header-university">' + escape(currentUniversity?.shortName || 'ค้นหาหอใกล้มหาวิทยาลัย') + '</span>' +
      '<a class="login" href="login.html">เข้าสู่ระบบ</a></div></div></div>' +
      '<div class="demo-banner">โหมดตัวอย่าง · ยังไม่เชื่อมระบบสมาชิกหรือฐานข้อมูล ข้อมูลหอพักและรีวิวใช้สาธิต</div>'
    if (footer) footer.innerHTML =
      '<div class="site-footer"><div class="container footer-inner"><span>© ' + new Date().getFullYear() + ' หอไหนดี · ค้นหาและแบ่งปันประสบการณ์หอพัก</span><span>ข้อมูลตัวอย่างสำหรับทดลองใช้งาน</span></div></div>'
  }

  app.ui = Object.freeze({ escape, placeholder, showInfo, renderLayout })
  if (typeof document === 'undefined') return

  renderLayout()
  if (!document.getElementById('info-dialog')) document.body.insertAdjacentHTML('beforeend',
    '<dialog id="info-dialog" aria-labelledby="dialog-title" aria-describedby="dialog-description">' +
    '<h2 id="dialog-title"></h2><p id="dialog-description" class="muted"></p><div id="dialog-content"></div>' +
    '<form method="dialog"><button type="submit" class="button primary" autofocus>ปิด</button></form></dialog>')

  document.addEventListener('click', (event) => {
    const button = event.target.closest('[data-action], [data-gallery], [aria-disabled="true"]')
    if (!button || button.disabled || event.defaultPrevented) return
    event.preventDefault()
    if (app.catalogActions?.handles(button.dataset.action)) {
      void app.catalogActions.run(button)
      return
    }
    if (button.dataset.action === 'login') {
      location.href = 'login.html'
      return
    }
    const gallery = button.dataset.gallery
    const titles = { favorite: 'บันทึกหอพัก', reviews: 'รีวิวทั้งหมด', 'write-review': 'เขียนรีวิว', profile: 'โปรไฟล์' }
    showInfo(gallery ? 'ภาพที่ ' + gallery : (titles[button.dataset.action] || 'ยังไม่เปิดใช้งาน'),
      gallery ? 'ภาพประกอบสำหรับทดลองหน้าจอ ยังไม่มีภาพหอพักจริง'
        : 'ส่วนนี้ยังไม่เปิดใช้งานในต้นแบบ ยังไม่มีการบันทึกข้อมูลหรือเข้าสู่ระบบจริง',
      gallery ? placeholder('ภาพตัวอย่าง ' + gallery) : '')
  })
})(globalThis)
