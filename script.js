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
      '</nav>' +
      '<div class="header-actions"><span class="campus-pill" id="header-university">' + escape(currentUniversity?.shortName || 'ค้นหาหอใกล้มหาวิทยาลัย') + '</span>' +
      '<a class="login" href="login.html">เข้าสู่ระบบ</a>' +
      '<a class="header-avatar" href="profile.html" aria-label="โปรไฟล์ตัวอย่าง" title="ดูโปรไฟล์ตัวอย่าง" ' + (page === 'profile' ? 'aria-current="page"' : '') + '><span aria-hidden="true">อพ</span></a></div></div></div>'
    if (footer) footer.innerHTML =
      '<div class="site-footer"><div class="container footer-inner"><span>© ' + new Date().getFullYear() + ' หอไหนดี · ค้นหาและแบ่งปันประสบการณ์หอพัก</span><span>ข้อมูลตัวอย่างสำหรับทดลองใช้งาน</span></div></div>'
  }

  function reviewAvatar(name, url) {
    let safe = ''
    try {
      const parsed = new URL(url)
      if (parsed.protocol === 'https:' && !parsed.username && !parsed.password) safe = parsed.href
    } catch {}
    return '<span class="avatar review-avatar" aria-hidden="true"><span>' + escape(Array.from(String(name || 'สมาชิก')).slice(0, 2).join('')) + '</span>' +
      (safe ? '<img src="' + escape(safe) + '" alt="" loading="lazy" referrerpolicy="no-referrer">' : '') + '</span>'
  }
  const memberStatus = status => status === 'student' ? 'นักศึกษา' : status === 'general' ? 'บุคคลทั่วไป' : 'สมาชิก'
  app.ui = Object.freeze({ escape, placeholder, showInfo, renderLayout, reviewAvatar, memberStatus })
  if (typeof document === 'undefined') return

  document.addEventListener('error', event => {
    if (event.target.matches?.('.review-avatar img')) event.target.remove()
  }, true)

  renderLayout()
  const reducedMotion = root.matchMedia?.('(prefers-reduced-motion: reduce)')
  let introActive = false

  function startBrandIntro() {
    if (reducedMotion?.matches || typeof document.createElement !== 'function') return
    try { if (root.sessionStorage.getItem('hornaidee-brand-intro-seen') === '1') return } catch {}

    const intro = document.createElement('div')
    if (typeof intro.animate !== 'function') return
    intro.className = 'brand-intro'
    intro.setAttribute('aria-hidden', 'true')
    intro.innerHTML = '<img src="assets/hornaidee-logo.svg" width="80" height="96" alt="">'
    const blocked = Array.from(document.body.children).filter(node => !node.inert)
    let animation
    const finish = () => {
      if (!introActive) return
      introActive = false
      clearTimeout(watchdog)
      root.removeEventListener('pagehide', finish)
      reducedMotion?.removeEventListener?.('change', onMotionChange)
      animation?.cancel()
      intro.remove()
      blocked.forEach(node => { node.inert = false })
      try { root.sessionStorage.setItem('hornaidee-brand-intro-seen', '1') } catch {}
      document.dispatchEvent(new Event('hornaidee:intro-done'))
    }
    const onMotionChange = () => { if (reducedMotion.matches) finish() }
    introActive = true
    blocked.forEach(node => { node.inert = true })
    document.body.appendChild(intro)
    const watchdog = setTimeout(finish, 500)
    root.addEventListener('pagehide', finish, { once: true })
    reducedMotion?.addEventListener?.('change', onMotionChange)
    try {
      animation = intro.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 240, easing: 'cubic-bezier(.22,1,.36,1)', fill: 'both' })
      animation.finished.then(finish, finish)
    } catch {
      finish()
    }
  }
  startBrandIntro()
  if (document.documentElement) document.documentElement.dataset.motion = reducedMotion?.matches ? 'reduced' : 'full'
  reducedMotion?.addEventListener?.('change', () => {
    document.documentElement.dataset.motion = reducedMotion.matches ? 'reduced' : 'full'
  })

  if (!reducedMotion?.matches && typeof root.matchMedia === 'function' && typeof root.IntersectionObserver === 'function' && typeof root.MutationObserver === 'function') {
    const observed = new WeakSet()
    const activeAnimations = new Set()
    const observer = new root.IntersectionObserver(entries => {
      if (reducedMotion?.matches) return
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
        activeAnimations.add(animation)
        const release = () => {
          activeAnimations.delete(animation)
          node.dataset.revealState = 'done'
        }
        animation.onfinish = release
        animation.oncancel = release
      }
    }, { threshold: .08, rootMargin: '0px 0px -16px 0px' })
    function scan() {
      if (introActive || reducedMotion?.matches) return
      for (const node of document.querySelectorAll('[data-reveal]')) {
        if (observed.has(node)) continue
        observed.add(node)
        node.dataset.revealState = 'pending'
        observer.observe(node)
      }
    }
    const mutations = new root.MutationObserver(scan)
    mutations.observe(document.body, { childList: true, subtree: true })
    reducedMotion?.addEventListener?.('change', () => {
      if (!reducedMotion.matches) return
      observer.disconnect()
      mutations.disconnect()
      for (const animation of activeAnimations) animation.cancel()
      for (const node of document.querySelectorAll('[data-reveal-state="pending"]')) node.dataset.revealState = 'done'
    })
    document.addEventListener('hornaidee:intro-done', scan, { once: true })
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
