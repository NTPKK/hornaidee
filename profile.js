// Paan's existing profile layout, reading Fluke's account and shared member records.
(async function () {
  'use strict'
  const app = globalThis.Hornaidee
  const $ = selector => document.querySelector(selector)
  const notice = $('.profile-notice')
  const escape = app.ui.escape

  const tabs = Array.from(document.querySelectorAll('.profile-tabs [role="tab"]'))
  const panels = tabs.map(tab => document.getElementById(tab.getAttribute('aria-controls')))
  function syncTabs() {
    const active = tabs.find(tab => tab.hash === location.hash) || tabs[0]
    tabs.forEach((tab, index) => {
      const selected = tab === active
      tab.setAttribute('aria-selected', String(selected))
      tab.tabIndex = selected ? 0 : -1
      panels[index].hidden = !selected
    })
  }
  function selectTab(tab) {
    if (location.hash !== tab.hash) history.pushState(history.state, '', tab.hash)
    syncTabs()
  }
  tabs.forEach((tab, index) => {
    tab.addEventListener('click', event => {
      if (event.button !== 0 || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey) return
      event.preventDefault()
      selectTab(tab)
    })
    tab.addEventListener('keydown', event => {
      let next = index
      switch (event.key) {
        case 'ArrowLeft': next = (index + tabs.length - 1) % tabs.length; break
        case 'ArrowRight': next = (index + 1) % tabs.length; break
        case 'Home': next = 0; break
        case 'End': next = tabs.length - 1; break
        case ' ': break
        default: return
      }
      event.preventDefault()
      selectTab(tabs[next])
      tabs[next].focus()
    })
  })
  globalThis.addEventListener('popstate', syncTabs)
  globalThis.addEventListener('hashchange', syncTabs)
  syncTabs()

  try {
    const auth = await app.waitForAuth()
    const user = await auth.requireAuth()
    if (!user) return
    const [profile, activity] = await Promise.all([auth.getProfile(user.id), app.integrations.getMyActivity()])
    if (!profile) throw new Error('ไม่พบข้อมูลสมาชิก กรุณาลองเข้าสู่ระบบอีกครั้ง')
    const username = '@' + profile.username
    const memberStatus = profile.status === 'student' ? 'นักศึกษา' : 'บุคคลทั่วไป'
    $('.user-text h1').textContent = profile.display_name
    $('.user-meta').textContent = username + ' · ' + memberStatus
    $('#profile-detail-name').textContent = profile.display_name
    $('#profile-detail-username').textContent = username
    $('#profile-detail-status').textContent = memberStatus
    const avatar = $('.user-avatar-large')
    avatar.textContent = profile.display_name.slice(0, 2)
    if (profile.avatar_url) {
      const img = document.createElement('img')
      img.referrerPolicy = 'no-referrer'
      img.src = profile.avatar_url
      img.alt = 'รูปโปรไฟล์ของคุณ'
      avatar.replaceChildren(img)
    }
    const stats = document.querySelectorAll('.stat-number')
    stats[1].textContent = activity.favorites.length.toLocaleString('th-TH')
    stats[2].textContent = new Date(profile.created_at).toLocaleDateString('th-TH', { month: 'short', year: 'numeric' })
    const reviews = $('.review-cards-container')
    function renderReviews() {
      stats[0].textContent = activity.reviews.length.toLocaleString('th-TH')
      reviews.innerHTML = activity.reviews.map(r => `<article class="review-card">
        <div class="profile-review-header">
          <div class="rating-stars" role="img" aria-label="${r.rating} จาก 5 ดาว">${'★'.repeat(r.rating)}${'☆'.repeat(5 - r.rating)}</div>
          <div class="review-side-actions"><time class="review-date" datetime="${escape(r.created_at)}">${new Date(r.created_at).toLocaleDateString('th-TH', { day: 'numeric', month: 'short', year: 'numeric' })}</time>
          <button class="button review-delete-trigger" type="button" data-delete-review="${escape(r.id)}">ลบรีวิว</button></div>
        </div>
        <h3><a href="dormReview.html?id=${encodeURIComponent(r.dorm_id)}">${escape(r.dorm?.name || 'ดูหอพัก')}</a></h3>
        ${r.title ? `<h4>${escape(r.title)}</h4>` : ''}<p class="review-text">${escape(r.body)}</p>
      </article>`).join('') || `
        <div class="profile-empty profile-empty-review">
          <span class="profile-empty-icon" aria-hidden="true">
            <svg viewBox="0 0 24 24"><path d="M20 16a2 2 0 0 1-2 2H9l-5 3V6a2 2 0 0 1 2-2h12a2 2 0 0 1 2 2zM8 9h8m-8 4h5"/></svg>
          </span>
          <div>
            <p>คุณยังไม่ได้เขียนรีวิว เริ่มจากหอพักที่คุณเคยพัก</p>
            <a href="search.html" class="button">ค้นหาหอพักเพื่อเขียนรีวิว</a>
          </div>
        </div>`
    }
    renderReviews()

    const dialog = document.getElementById('review-delete-dialog')
    const confirm = $('#confirm-review-delete')
    const cancel = $('#review-delete-dialog [value="cancel"]')
    const deleteError = $('#review-delete-error')
    const deleteStatus = $('#review-delete-status')
    let reviewId
    reviews.addEventListener('click', event => {
      const button = event.target.closest('[data-delete-review]')
      if (!button) return
      reviewId = button.dataset.deleteReview
      deleteError.hidden = true
      deleteStatus.hidden = true
      dialog.showModal()
    })
    dialog.addEventListener('cancel', event => {
      if (confirm.disabled) event.preventDefault()
    })
    confirm.addEventListener('click', async () => {
      confirm.disabled = cancel.disabled = true
      deleteError.hidden = true
      confirm.textContent = 'กำลังลบ…'
      try {
        await app.integrations.deleteReview(reviewId)
        const index = activity.reviews.findIndex(review => String(review.id) === reviewId)
        if (index !== -1) activity.reviews.splice(index, 1)
        dialog.close()
        renderReviews()
        deleteStatus.textContent = 'ลบรีวิวแล้ว'
        deleteStatus.dataset.state = 'success'
        deleteStatus.hidden = false
        document.getElementById('my-reviews').focus()
      } catch {
        deleteError.textContent = 'ลบรีวิวไม่สำเร็จ กรุณาลองใหม่'
        deleteError.dataset.state = 'error'
        deleteError.hidden = false
      } finally {
        confirm.disabled = cancel.disabled = false
        confirm.textContent = 'ยืนยันลบรีวิว'
        if (dialog.open) confirm.focus()
      }
    })
    $('.saved-dorms-list').innerHTML = activity.favorites.map(f => `<div class="saved-dorm-item"><div class="dorm-thumb">ภาพ</div><div class="dorm-meta">
      <h3><a href="dorm.html?id=${encodeURIComponent(f.dorm_id)}">${escape(f.dorm?.name || 'ดูหอพัก')}</a></h3>
      <p>${f.dorm && ['number','string'].includes(typeof f.dorm.price_min) && String(f.dorm.price_min).trim() && Number.isFinite(Number(f.dorm.price_min)) && Number(f.dorm.price_min) >= 0 ? 'เริ่ม ฿' + Number(f.dorm.price_min).toLocaleString('th-TH') + ' / เดือน' : 'ยังไม่มีข้อมูลราคา'}</p></div></div>`).join('') || `
      <div class="profile-empty">
        <span class="profile-empty-icon" aria-hidden="true">
          <svg viewBox="0 0 24 24"><path d="M6 20V5a1 1 0 0 1 1-1h10a1 1 0 0 1 1 1v15l-6-4z"/></svg>
        </span>
        <p>คุณยังไม่ได้บันทึกหอพัก</p>
      </div>`
    $('.university-name').textContent = 'ไม่ระบุมหาวิทยาลัย'
    if (profile.university_id) {
      const { data, error } = await auth.supabase.from('universities').select('name').eq('id', profile.university_id).single()
      if (error) throw error
      $('.university-name').textContent = data.name
    }
    notice.textContent = 'ข้อมูลจากบัญชีของคุณ'
  } catch (error) {
    notice.className = 'profile-notice profile-notice-error'
    notice.textContent = error.message || 'โหลดข้อมูลโปรไฟล์ไม่สำเร็จ กรุณาโหลดหน้าอีกครั้ง'
  }
})()
