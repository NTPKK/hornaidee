(function (app) {
  'use strict'

  async function attach(scope, dormId, onDeleted = () => location.reload()) {
    let ids
    try {
      await app.waitForAuth()
      ids = new Set(await app.integrations.getOwnReviewIds(dormId))
    } catch {
      return
    }
    if (!ids.size) return

    const dialog = document.createElement('dialog')
    dialog.className = 'delete-confirmation'
    dialog.setAttribute('aria-labelledby', 'dorm-review-delete-title')
    dialog.setAttribute('aria-describedby', 'dorm-review-delete-description')
    dialog.innerHTML = `
      <h2 id="dorm-review-delete-title">ลบรีวิวนี้หรือไม่?</h2>
      <p id="dorm-review-delete-description">เมื่อลบแล้ว รีวิวนี้จะหายจากหน้าหอพักและโปรไฟล์ของคุณ</p>
      <p class="form-status" role="status" hidden></p>
      <form method="dialog" class="delete-confirmation-actions">
        <button class="button" type="submit" autofocus>ยกเลิก</button>
        <button class="button delete-confirmation-submit" type="button">ยืนยันลบรีวิว</button>
      </form>`
    document.body.append(dialog)

    const confirm = dialog.querySelector('button[type="button"]')
    const cancel = dialog.querySelector('button[type="submit"]')
    const error = dialog.querySelector('.form-status')
    let selectedId

    function addButtons() {
      for (const card of scope.querySelectorAll('[data-dorm-review-id]')) {
        const id = card.dataset.dormReviewId
        if (!ids.has(id) || card.querySelector('[data-dorm-delete-review]')) continue
        const button = document.createElement('button')
        button.type = 'button'
        button.className = 'button review-delete-trigger'
        button.dataset.dormDeleteReview = id
        button.textContent = 'ลบรีวิว'
        const content = card.querySelector('[data-review-content]') || card
        content.append(button)
      }
    }

    scope.addEventListener('click', event => {
      const button = event.target.closest('[data-dorm-delete-review]')
      if (!button || !ids.has(button.dataset.dormDeleteReview)) return
      selectedId = button.dataset.dormDeleteReview
      error.hidden = true
      dialog.showModal()
    })
    dialog.addEventListener('cancel', event => {
      if (confirm.disabled) event.preventDefault()
    })
    confirm.addEventListener('click', async () => {
      confirm.disabled = cancel.disabled = true
      confirm.textContent = 'กำลังลบ…'
      error.hidden = true
      try {
        await app.integrations.deleteReview(selectedId)
      } catch {
        error.dataset.state = 'error'
        error.textContent = 'ลบรีวิวไม่สำเร็จ กรุณาลองใหม่'
        error.hidden = false
        return
      } finally {
        confirm.disabled = cancel.disabled = false
        confirm.textContent = 'ยืนยันลบรีวิว'
        if (!error.hidden) confirm.focus()
      }
      ids.delete(selectedId)
      dialog.close()
      onDeleted(selectedId)
    })
    addButtons()
    return addButtons
  }

  app.dormReviewDeletion = { attach }
})(globalThis.Hornaidee)
