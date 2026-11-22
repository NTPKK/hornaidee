// ฟลุ๊ค: ฟอร์ม Login / Register / Edit Profile
// Shared validation; supabase-auth.js owns connected account/session operations.
(function (root) {
  'use strict'
  const app = root.Hornaidee ||= {}

  function validateAuthValues(mode, values) {
    const errors = {}
    const username = String(values.username || '').trim()
    const email = String(values.email || '').trim()
    const password = String(values.password || '')
    if (mode === 'register' || mode === 'profile') {
      if (!username) errors.username = 'กรุณากรอกชื่อผู้ใช้'
      if (!['student', 'general'].includes(values.status)) errors.status = 'กรุณาเลือกสถานะที่ถูกต้อง'
      if (values.university && !(app.universities || []).some((item) => item.id === values.university)) {
        errors.university = 'กรุณาเลือกมหาวิทยาลัยจากรายการ หรือเลือกไม่ระบุ'
      }
    }
    if (mode === 'login' || mode === 'register' || mode === 'forgot') {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) errors.email = 'กรุณากรอกอีเมลให้ถูกต้อง'
    }
    if (mode === 'login' && !password) errors.password = 'กรุณากรอกรหัสผ่าน'
    if (mode === 'register' || mode === 'reset') {
      if ((password.match(/\p{L}/gu) || []).length < 6 || (password.match(/[0-9]/g) || []).length < 2) errors.password = 'รหัสผ่านต้องมีตัวอักษรอย่างน้อย 6 ตัว และตัวเลขอย่างน้อย 2 ตัว'
      if (password !== String(values.confirm || '')) errors.confirm = 'รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน'
    }
    if (mode === 'profile') {
      const display = String(values.display || '').trim()
      if (!display || display.length > 80) errors.display = 'ชื่อที่แสดงต้องมี 1–80 ตัวอักษร'
    }
    return errors
  }

  app.auth = Object.freeze({ validateAuthValues })
  if (typeof document === 'undefined') return

  for (const form of document.querySelectorAll('form[data-auth]')) {
    const feedback = form.querySelector('.form-status')
    const submit = form.querySelector('[type="submit"]')

    for (const toggle of form.querySelectorAll('[data-password-toggle]')) {
      const password = document.getElementById(toggle.getAttribute('aria-controls'))
      toggle.addEventListener('click', () => {
        const reveal = password.type === 'password'
        password.type = reveal ? 'text' : 'password'
        toggle.textContent = reveal ? 'ซ่อน' : 'แสดง'
        toggle.setAttribute('aria-label', toggle.textContent + toggle.dataset.passwordToggle)
      })
      toggle.hidden = false
    }

    function clearErrors() {
      for (const field of form.querySelectorAll('[aria-invalid="true"]')) field.removeAttribute('aria-invalid')
      feedback.hidden = true
    }
    form.addEventListener('input', clearErrors)
    form.addEventListener('change', clearErrors)
    form.addEventListener('submit', (event) => {
      event.preventDefault()
      // The connected module owns submission once it has loaded successfully.
      if (root.HornaideeAuth) return
      clearErrors()
      const errors = validateAuthValues(form.dataset.auth, Object.fromEntries(new FormData(form)))
      for (const name of Object.keys(errors)) {
        for (const field of form.querySelectorAll('[name="' + name + '"]')) field.setAttribute('aria-invalid', 'true')
      }
      const first = Object.keys(errors)[0]
      feedback.hidden = false
      feedback.dataset.state = first ? 'error' : 'notice'
      feedback.textContent = first ? errors[first]
        : form.dataset.auth === 'forgot' ? 'ยังส่งลิงก์ไม่ได้ กรุณาโหลดหน้าอีกครั้งแล้วลองใหม่'
        : 'ตรวจรูปแบบข้อมูลผ่านแล้ว แต่หน้านี้ยังไม่เชื่อมระบบสมาชิก จึงยังไม่ได้เข้าสู่ระบบ สมัครสมาชิก หรือบันทึกข้อมูล'
      if (first) form.querySelector('[name="' + first + '"]')?.focus()
    })
    // Enable only after the submit handler is attached; no accidental native credential submission.
    if (form.dataset.auth !== 'reset') submit.disabled = false
  }
})(globalThis)
