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
      '<a class="brand" href="index.html"><img class="brand-mark" src="assets/hornaidee-logo.svg" width="40" height="40" alt="">หอไหนดี</a>' +
      '<nav class="main-nav" aria-label="เมนูหลัก"><a ' + (page === 'home' ? 'aria-current="page" class="active"' : '') + ' href="index.html">หน้าแรก</a>' +
      '<a ' + (page === 'search' ? 'aria-current="page" class="active"' : '') + ' href="search.html">ค้นหาหอพัก</a>' +
      '<a ' + (['reviews', 'write-review'].includes(page) ? 'aria-current="page" class="active"' : '') + ' href="dormReview.html">รีวิว</a></nav>' +
      '<div class="header-actions"><span class="campus-pill" id="header-university">' + escape(currentUniversity?.shortName || 'ค้นหาหอใกล้มหาวิทยาลัย') + '</span>' +
      '<a class="login" href="login.html">เข้าสู่ระบบ</a>' +
      '<a class="header-avatar" href="profile.html" aria-label="โปรไฟล์ตัวอย่าง" title="ดูโปรไฟล์ตัวอย่าง" ' + (page === 'profile' ? 'aria-current="page"' : '') + '><span aria-hidden="true">อพ</span></a></div></div></div>'
    if (footer) footer.innerHTML =
      '<div class="site-footer"><div class="container footer-inner"><span>© ' + new Date().getFullYear() + ' หอไหนดี · ค้นหาและแบ่งปันประสบการณ์หอพัก</span><span>ข้อมูลตัวอย่างสำหรับทดลองใช้งาน</span></div></div>'
  }

  app.ui = Object.freeze({ escape, placeholder, showInfo, renderLayout })
  if (typeof document === 'undefined') return

  renderLayout()
  // First entry from any page: assemble the mark, then hand it to that page's brand.
  function createBrandIntro() {
    if (typeof document.createElement !== 'function') return null
    const template = document.createElement('template')
    template.innerHTML = `<div id="brand-intro" class="brand-intro" hidden aria-hidden="true">
    <div class="brand-intro-backdrop"></div>
    <div class="brand-intro-logo">
      <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 80 96" fill="none">
        <path class="intro-pin" fill="#2449d8" d="M40 2C18.5 2 2 18.8 2 40c0 22.5 23 43.5 38 54 15-10.5 38-31.5 38-54C78 18.8 61.5 2 40 2Z"/>
        <path class="intro-building" fill="#fff" d="m14 34 35-14 18 13v6l-4-2v30l-6 7V33l-8-6v48L34 86 19 72V39l-5 2v-7Z"/>
        <g fill="#ffcf52">
          <rect class="intro-window" x="25" y="38" width="8" height="10" rx="1.5"/>
          <rect class="intro-window" x="38" y="38" width="8" height="10" rx="1.5"/>
          <rect class="intro-window" x="25" y="55" width="8" height="10" rx="1.5"/>
        </g>
      </svg>
    </div>
  </div>`
    const node = template.content.firstElementChild
    document.body.appendChild(node)
    return node
  }
  const intro = document.getElementById('brand-intro') || createBrandIntro()
  let introActive = false
  function startBrandIntro() {
    if (!intro || typeof intro.animate !== 'function') return
    try { if (root.sessionStorage.getItem('hornaidee-brand-intro-seen') === '1') return } catch {}
    const target = document.querySelector('.brand .brand-mark')
    const logo = intro.querySelector('.brand-intro-logo')
    if (!target || !logo) return
    const animations = []
    const blocked = Array.from(document.body.children).filter(node => node !== intro && !node.inert)
    let finished = false
    const finish = () => {
      if (finished) return
      finished = true
      clearTimeout(watchdog)
      animations.forEach(animation => animation.cancel())
      intro.remove()
      blocked.forEach(node => { node.inert = false })
      delete document.documentElement.dataset.brandIntro
      introActive = false
      try { root.sessionStorage.setItem('hornaidee-brand-intro-seen', '1') } catch {}
      document.dispatchEvent(new Event('hornaidee:intro-done'))
    }
    const watchdog = setTimeout(finish, 5000)
    const play = (node, frames, options) => {
      const animation = node.animate(frames, { fill: 'both', easing: 'cubic-bezier(.22,1,.36,1)', ...options })
      animations.push(animation)
      return animation.finished
    }
    introActive = true
    document.documentElement.dataset.brandIntro = 'assembling'
    intro.hidden = false
    blocked.forEach(node => { node.inert = true })
    const ready = document.fonts?.ready || Promise.resolve()
    void (async () => {
      await Promise.all([
        play(intro.querySelector('.intro-pin'), [{ opacity: 0, transform: 'translateY(12px) scale(.6)' }, { opacity: 1, transform: 'none' }], { duration: 650 }),
        play(intro.querySelector('.intro-building'), [{ opacity: 0, transform: 'translateY(18px)' }, { opacity: 1, transform: 'none' }], { duration: 550, delay: 280 }),
        ...Array.from(intro.querySelectorAll('.intro-window'), (node, i) => play(node, [{ opacity: 0, transform: 'translateY(6px)' }, { opacity: 1, transform: 'none' }], { duration: 300, delay: 650 + i * 120 })),
      ])
      await Promise.race([ready, new Promise(resolve => setTimeout(resolve, 500))])
      if (typeof target.decode === 'function') await Promise.race([target.decode().catch(() => {}), new Promise(resolve => setTimeout(resolve, 500))])
      if (finished) return
      const from = logo.getBoundingClientRect()
      const to = target.getBoundingClientRect()
      if (!to.width || !to.height) return finish()
      document.documentElement.dataset.brandIntro = 'moving'
      document.dispatchEvent(new Event('hornaidee:intro-releasing'))
      await Promise.all([
        play(logo, [{ transform: 'translate(0, 0) scale(1)' }, { transform: `translate(${to.x + to.width / 2 - from.x - from.width / 2}px, ${to.y + to.height / 2 - from.y - from.height / 2}px) scale(${to.width / from.width}, ${to.height / from.height})` }], { duration: 850 }),
        play(intro.querySelector('.brand-intro-backdrop'), [{ opacity: 1 }, { opacity: 0 }], { duration: 650 }),
      ])
      finish()
    })().catch(finish)
    root.addEventListener('pagehide', finish, { once: true })
  }
  startBrandIntro()
  // Motion is always enabled for this site, as requested. Content stays visible without browser animation support.
  if (document.documentElement) document.documentElement.dataset.motion = 'full'
  if (typeof root.matchMedia === 'function' && document.documentElement && typeof root.IntersectionObserver === 'function') {
    const observed = new WeakSet()
    const observer = new root.IntersectionObserver(entries => {
      for (const entry of entries) {
        if (!entry.isIntersecting) continue
        const node = entry.target
        observer.unobserve(node)
        if (typeof node.animate !== 'function') {
          node.dataset.revealState = 'idle'
          continue
        }
        const direction = node.dataset.reveal
        const horizontal = !root.matchMedia('(max-width: 760px)').matches
        const from = horizontal && direction === 'left' ? 'translateX(-32px)' : horizontal && direction === 'right' ? 'translateX(32px)' : 'translateY(28px)'
        const siblings = Array.from(node.parentElement?.children || []).filter(item => item.hasAttribute('data-reveal'))
        const autoDelay = Math.max(0, siblings.indexOf(node)) * 90
        const delay = Math.min(360, Math.max(0, node.hasAttribute('data-reveal-delay') ? Number(node.dataset.revealDelay) || 0 : autoDelay))
        node.dataset.revealState = 'running'
        const animation = node.animate([
          { opacity: 0, transform: from },
          { opacity: 1, transform: 'none' },
        ], { duration: 800, delay, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'backwards' })
        animation.onfinish = () => { node.dataset.revealState = 'done' }
        animation.oncancel = () => { node.dataset.revealState = 'idle' }
      }
    }, { threshold: .08, rootMargin: '0px 0px -16px 0px' })
    function scan() {
      if (introActive && document.documentElement.dataset.brandIntro !== 'moving') return
      for (const node of document.querySelectorAll('[data-reveal]')) {
        if (observed.has(node)) continue
        observed.add(node)
        node.dataset.revealState = 'pending'
        observer.observe(node)
      }
    }
    new root.MutationObserver(() => scan()).observe(document.body, { childList: true, subtree: true })
    document.addEventListener('hornaidee:intro-done', scan, { once: true })
    document.addEventListener('hornaidee:intro-releasing', scan, { once: true })
    scan()
  }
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
