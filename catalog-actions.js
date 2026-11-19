// Integration contract: teammates register implementations on Hornaidee.integrations.
(function (root) {
  'use strict'
  const app = root.Hornaidee ||= {}
  app.integrations ||= {}
  // Navigation bridge only. Keep teammates' existing rendering function names.
  app.integrations.openReviews ||= async ({ dormId }) => {
    const query = dormId ? '?' + new URLSearchParams({ id: dormId }) : ''
    root.location.href = 'dormReview.html' + query
  }
  app.integrations.writeReview ||= async ({ dormId }) => {
    if (!dormId) throw new Error('ไม่พบรหัสหอพัก')
    root.location.href = 'writereview.html?' + new URLSearchParams({ id: dormId })
  }
  const hooks = { reviews: 'openReviews', 'write-review': 'writeReview', favorite: 'setFavorite' }
  async function run(button) {
    if (button.disabled) return
    const name = button.dataset.action
    const api = app.integrations
    const dormId = button.dataset.dormId || null
    const context = { dormId, returnTo: root.location.pathname + root.location.search }
    const title = name === 'favorite' ? 'บันทึกหอพัก' : 'รีวิว'
    button.disabled = true
    button.setAttribute('aria-busy', 'true')
    try {
      if (name === 'favorite' && typeof app.waitForAuth === 'function') await app.waitForAuth()
      if (typeof api[hooks[name]] !== 'function' || (name === 'favorite' &&
          (typeof api.checkLogin !== 'function' || typeof api.getFavorite !== 'function'))) {
        app.ui.showInfo(title, 'ส่วนของเพื่อนยังไม่เชื่อมต่อ จึงยังทำรายการนี้ไม่ได้')
        return
      }
      if (name === 'favorite' && await api.checkLogin() !== true) {
        app.ui.showInfo('กรุณาเข้าสู่ระบบ', 'เข้าสู่ระบบก่อนทำรายการ แล้วกลับมาที่หอพักนี้')
        return
      }
      if (name === 'favorite') {
        if (!dormId) throw new Error('ไม่พบรหัสหอพัก')
        const current = await api.getFavorite(dormId)
        if (typeof current !== 'boolean') throw new Error('สถานะบันทึกหอพักไม่ถูกต้อง')
        const saved = await api.setFavorite(dormId, !current)
        if (typeof saved !== 'boolean') throw new Error('ยังยืนยันผลการบันทึกไม่ได้')
        button.textContent = saved ? '♥ บันทึกแล้ว' : '♡ บันทึก'
        button.setAttribute('aria-pressed', String(saved))
      } else await api[hooks[name]](context)
    } catch (_) {
      app.ui.showInfo(title, 'ทำรายการไม่สำเร็จ กรุณาลองอีกครั้ง')
    } finally {
      button.disabled = false
      button.removeAttribute('aria-busy')
    }
  }
  async function syncFavorite(button) {
    const api = app.integrations
    button.disabled = true
    try {
      if (typeof app.waitForAuth === 'function') await app.waitForAuth()
      if (typeof api.checkLogin !== 'function' || typeof api.getFavorite !== 'function') return
      if (await api.checkLogin() !== true) return
      const saved = await api.getFavorite(button.dataset.dormId)
      if (typeof saved !== 'boolean') throw new Error('Invalid favorite state')
      button.textContent = saved ? '♥ บันทึกแล้ว' : '♡ บันทึก'
      button.setAttribute('aria-pressed', String(saved))
    } catch (_) {
      button.textContent = 'ตรวจสถานะบันทึกอีกครั้ง'
    } finally { button.disabled = false }
  }
  app.catalogActions = { handles: name => Object.hasOwn(hooks, name), run, syncFavorite }
})(globalThis)
