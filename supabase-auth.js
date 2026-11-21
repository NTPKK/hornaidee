import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm'

const config = window.SUPABASE_CONFIG
if (!config?.url || !config?.publishableKey) throw new Error('ไม่พบการตั้งค่า Supabase ใน supabase-config.js')

export const supabase = createClient(config.url, config.publishableKey, {
  auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true }
})

const $ = (selector, parent = document) => parent.querySelector(selector)
const safeReturnPath = (value) => {
  if (!value) return 'index.html'
  try {
    const url = new URL(value, location.origin)
    if (url.origin !== location.origin) return 'index.html'
    return url.pathname.replace(/^\//, '') + url.search + url.hash
  } catch { return 'index.html' }
}
const getReturnTo = () => safeReturnPath(new URLSearchParams(location.search).get('returnTo'))
const showStatus = (form, message, state = 'notice') => {
  const el = $('.form-status', form)
  if (!el) return
  el.hidden = false
  el.dataset.state = state
  el.textContent = message
}
const setBusy = (form, busy, label) => {
  const button = $('button[type="submit"]', form)
  if (!button) return
  if (busy) {
    button.dataset.originalText = button.textContent
    button.disabled = true
    button.textContent = label || 'กำลังดำเนินการ…'
  } else {
    button.disabled = false
    if (button.dataset.originalText) button.textContent = button.dataset.originalText
  }
}
const thaiError = (error) => {
  const message = String(error?.message || 'เกิดข้อผิดพลาด')
  if (/invalid login credentials/i.test(message)) return 'อีเมลหรือรหัสผ่านไม่ถูกต้อง'
  if (/email not confirmed/i.test(message)) return 'กรุณายืนยันอีเมลก่อนเข้าสู่ระบบ'
  if (/user already registered/i.test(message)) return 'อีเมลนี้สมัครสมาชิกแล้ว กรุณาเข้าสู่ระบบ'
  if (/password should be at least/i.test(message)) return 'รหัสผ่านต้องมีอย่างน้อย 6 ตัวอักษร'
  if (/provider is not enabled|unsupported provider/i.test(message)) return 'ยังไม่ได้เปิดใช้การเข้าสู่ระบบด้วยบริการนี้ใน Supabase'
  if (/access_denied|user denied|cancel/i.test(message)) return 'ยกเลิกการเข้าสู่ระบบ'
  if (/error getting user email/i.test(message)) return 'บัญชีนี้ไม่ได้ให้สิทธิ์เข้าถึงอีเมล กรุณาอนุญาตอีเมลหรือใช้บริการอื่น'
  if (/database error saving new user/i.test(message)) return 'สร้างบัญชีไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'
  if (/duplicate key|unique constraint/i.test(message)) return 'ชื่อผู้ใช้นี้ถูกใช้แล้ว กรุณาเลือกชื่ออื่น'
  return message
}

export async function getCurrentUser() {
  const { data, error } = await supabase.auth.getUser()
  if (error?.name === 'AuthSessionMissingError') return null
  if (error) throw error
  return data.user
}

export async function requireAuth(options = {}) {
  const user = await getCurrentUser()
  if (!user) {
    const returnTo = safeReturnPath(options.returnTo || (location.pathname.replace(/^\//, '') + location.search + location.hash))
    location.replace(`login.html?returnTo=${encodeURIComponent(returnTo)}`)
    return null
  }
  return user
}

export async function signOut(options = {}) {
  const { error } = await supabase.auth.signOut()
  if (error) throw error
  location.href = options.redirectTo || 'index.html'
}

// เข้าสู่ระบบ/สมัครสมาชิกด้วย Google หรือ Facebook (บัญชีใหม่จะถูกสร้างอัตโนมัติ)
export async function signInWithProvider(provider) {
  if (!['google', 'facebook'].includes(provider)) throw new Error('ไม่รองรับบริการนี้')
  const redirectTo = new URL('login.html', location.href)
  redirectTo.searchParams.set('returnTo', getReturnTo())
  const { error } = await supabase.auth.signInWithOAuth({
    provider,
    options: {
      redirectTo: redirectTo.href,
      queryParams: provider === 'google' ? { prompt: 'select_account' } : undefined
    }
  })
  if (error) throw error
}

export async function getProfile(userId) {
  const id = userId || (await getCurrentUser())?.id
  if (!id) return null
  const { data, error } = await supabase.from('profiles').select('*').eq('id', id).maybeSingle()
  if (error) throw error
  return data
}

export async function updateProfile(values) {
  const user = await requireAuth()
  if (!user) return null
  const payload = {
    id: user.id,
    display_name: String(values.display_name || '').trim(),
    username: String(values.username || '').trim().toLowerCase(),
    university: values.university || null,
    status: values.status || 'student',
    updated_at: new Date().toISOString()
  }
  if (!payload.display_name || payload.display_name.length > 80) throw new Error('ชื่อที่แสดงต้องมี 1–80 ตัวอักษร')
  if (!/^[a-z0-9_]{3,30}$/.test(payload.username)) throw new Error('ชื่อผู้ใช้ต้องเป็น a-z, 0-9 หรือ _ จำนวน 3–30 ตัว')
  if (!['student', 'general'].includes(payload.status)) throw new Error('กรุณาเลือกสถานะที่ถูกต้อง')
  const { data, error } = await supabase.from('profiles').upsert(payload).select().single()
  if (error) throw error
  return data
}

export async function uploadAvatar(file) {
  const user = await requireAuth()
  if (!user) return null
  if (!file) return null
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('รองรับเฉพาะไฟล์ JPG, PNG หรือ WEBP')
  if (file.size > 5 * 1024 * 1024) throw new Error('รูปโปรไฟล์ต้องมีขนาดไม่เกิน 5 MB')
  const ext = ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' })[file.type]
  const path = `${user.id}/avatar-${Date.now()}.${ext}`
  const { error: uploadError } = await supabase.storage.from('avatars').upload(path, file, { upsert: true, contentType: file.type })
  if (uploadError) throw uploadError
  const { data } = supabase.storage.from('avatars').getPublicUrl(path)
  const { error: updateError } = await supabase.from('profiles').update({ avatar_url: data.publicUrl, updated_at: new Date().toISOString() }).eq('id', user.id)
  if (updateError) throw updateError
  return data.publicUrl
}

window.HornaideeAuth = Object.freeze({ supabase, getCurrentUser, requireAuth, signOut, signInWithProvider, getProfile, updateProfile, uploadAvatar })

async function renderHeaderAuth() {
  const actions = $('.header-actions')
  if (!actions) return
  const { data: { session } } = await supabase.auth.getSession()
  const old = $('.login', actions)
  if (session?.user) {
    let profile = null
    try { profile = await getProfile(session.user.id) } catch (error) { console.error(error) }
    const label = profile?.display_name || profile?.username || session.user.email
    const campus = $('#header-university', actions)
    if (campus) campus.textContent = label
    if (old) old.remove()
    const avatar = $('.header-avatar', actions)
    if (avatar) {
      avatar.setAttribute('aria-label', 'โปรไฟล์ของคุณ')
      avatar.title = 'ดูโปรไฟล์ของคุณ'
      avatar.innerHTML = profile?.avatar_url
        ? `<img src="${escapeHtml(profile.avatar_url)}" alt="" width="40" height="40" referrerpolicy="no-referrer">`
        : `<span aria-hidden="true">${escapeHtml(String(label).slice(0, 2))}</span>`
    }
    $('[data-register-link]', actions)?.remove()
    if (!$('[data-signout]', actions)) actions.insertAdjacentHTML('beforeend', '<button class="login" type="button" data-signout>ออกจากระบบ</button>')
  } else {
    $('[data-signout]', actions)?.remove()
    if (!old) actions.insertAdjacentHTML('afterbegin', '<a class="login" href="login.html">เข้าสู่ระบบ</a>')
    const login = $('.login', actions)
    login.href = `login.html?returnTo=${encodeURIComponent(location.pathname.replace(/^\//, '') + location.search + location.hash)}`
    login.textContent = 'เข้าสู่ระบบ'
    const avatar = $('.header-avatar', actions)
    if (avatar) {
      avatar.setAttribute('aria-label', 'โปรไฟล์ตัวอย่าง')
      avatar.title = 'ดูโปรไฟล์ตัวอย่าง'
      avatar.innerHTML = '<span aria-hidden="true">อพ</span>'
    }
  }
}
function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c])
}

async function handleLogin(form) {
  const values = Object.fromEntries(new FormData(form))
  const { error } = await supabase.auth.signInWithPassword({ email: values.email.trim(), password: values.password })
  if (error) throw error
  location.replace(getReturnTo())
}
async function handleRegister(form) {
  const values = Object.fromEntries(new FormData(form))
  if (!/^[a-z0-9_]{3,30}$/.test(values.username || '')) throw new Error('ชื่อผู้ใช้ต้องเป็น a-z, 0-9 หรือ _ จำนวน 3–30 ตัว')
  if ((values.password || '').length < 8) throw new Error('รหัสผ่านต้องมีอย่างน้อย 8 ตัวอักษร')
  if (values.password !== values.confirm) throw new Error('รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน')
  const { data, error } = await supabase.auth.signUp({
    email: values.email.trim(), password: values.password,
    options: { emailRedirectTo: `${location.origin}/login.html?returnTo=${encodeURIComponent(getReturnTo())}`, data: {
      username: values.username.trim().toLowerCase(), display_name: values.username.trim(),
      university: values.university || null, status: values.status || 'student'
    } }
  })
  if (error) throw error
  if (data.session) location.replace(getReturnTo())
  else showStatus(form, 'สมัครสมาชิกสำเร็จ! กรุณาตรวจสอบอีเมลเพื่อยืนยันบัญชี แล้วจึงเข้าสู่ระบบ', 'notice')
}
async function handleProfile(form) {
  const values = Object.fromEntries(new FormData(form))
  await updateProfile({ ...values, display_name: values.display })
  showStatus(form, 'บันทึกข้อมูลโปรไฟล์เรียบร้อยแล้ว', 'success')
}

function preserveReturnToLinks() {
  const returnTo = new URLSearchParams(location.search).get('returnTo')
  if (!returnTo) return
  const target = `returnTo=${encodeURIComponent(safeReturnPath(returnTo))}`
  const registerLink = $('a[href="register.html"]')
  const loginLink = $('a[href="login.html"]')
  if (registerLink) registerLink.href = `register.html?${target}`
  if (loginLink) loginLink.href = `login.html?${target}`
}

function bindAuthForms() {
  document.querySelectorAll('form[data-auth]').forEach(form => {
    form.addEventListener('submit', async event => {
      event.preventDefault()
      if (form.dataset.authBusy === 'true') return
      const mode = form.dataset.auth
      const errors = window.Hornaidee?.auth?.validateAuthValues(mode, Object.fromEntries(new FormData(form))) || {}
      for (const field of form.querySelectorAll('[aria-invalid="true"]')) field.removeAttribute('aria-invalid')
      const first = Object.keys(errors)[0]
      if (first) {
        const field = $(`[name="${first}"]`, form)
        field?.setAttribute('aria-invalid', 'true')
        field?.focus()
        showStatus(form, errors[first], 'error')
        return
      }
      form.dataset.authBusy = 'true'
      setBusy(form, true)
      try {
        if (mode === 'login') await handleLogin(form)
        else if (mode === 'register') await handleRegister(form)
        else if (mode === 'profile') await handleProfile(form)
      } catch (error) { showStatus(form, thaiError(error), 'error') }
      finally { form.dataset.authBusy = 'false'; setBusy(form, false) }
    })
  })
}

async function initProfilePage() {
  if (document.body.dataset.page !== 'edit-profile') return
  const user = await requireAuth()
  if (!user) return
  const form = $('form[data-auth="profile"]')
  try {
    const profile = await getProfile(user.id)
    if (profile) {
      for (const [name, value] of Object.entries({ display: profile.display_name, username: profile.username, university: profile.university || '', status: profile.status || 'student' })) {
        const field = $(`[name="${name}"]`, form)
        if (field && value != null) field.value = value
      }
    }
    const email = $('[name="email"]', form)
    if (email) email.value = user.email || ''
    const avatar = $('#profile-avatar')
    if (avatar && profile?.avatar_url) avatar.innerHTML = `<img src="${escapeHtml(profile.avatar_url)}" alt="รูปโปรไฟล์" class="profile-avatar-image" referrerpolicy="no-referrer">`
  } catch (error) { showStatus(form, thaiError(error), 'error') }
  const upload = $('#avatar-file')
  upload?.addEventListener('change', async () => {
    if (!upload.files?.[0]) return
    try {
      const url = await uploadAvatar(upload.files[0])
      $('#profile-avatar').innerHTML = `<img src="${escapeHtml(url)}" alt="รูปโปรไฟล์" class="profile-avatar-image">`
      showStatus(form, 'อัปโหลดรูปโปรไฟล์เรียบร้อยแล้ว', 'success')
    } catch (error) { showStatus(form, thaiError(error), 'error') }
  })
}

document.addEventListener('click', async event => {
  const button = event.target.closest('[data-signout]')
  if (!button) return
  button.disabled = true
  try { await signOut() } catch (error) { button.disabled = false; alert(thaiError(error)) }
})

// ปุ่ม Google / Facebook (ใส่ data-oauth="google" หรือ "facebook" ที่ปุ่มใน login.html / register.html)
document.addEventListener('click', async event => {
  const button = event.target.closest('[data-oauth]')
  if (!button) return
  const form = button.closest('form')
  button.disabled = true
  try { await signInWithProvider(button.dataset.oauth) }
  catch (error) { button.disabled = false; if (form) showStatus(form, thaiError(error), 'error') }
})

// Supabase ส่ง error กลับมาทาง URL เมื่อ login ด้วย provider ไม่สำเร็จ (อยู่ใน ? หรือ #)
function showOAuthErrorFromUrl() {
  const params = new URLSearchParams(String(location.search || '') + '&' + String(location.hash || '').replace(/^#/, ''))
  const message = params.get('error_description') || params.get('error')
  const form = $('form[data-auth]')
  if (message && form) showStatus(form, thaiError({ message: message.replace(/\+/g, ' ') }), 'error')
}

bindAuthForms()
preserveReturnToLinks()
showOAuthErrorFromUrl()
renderHeaderAuth().catch(console.error)
initProfilePage().catch(error => console.error(error))
supabase.auth.onAuthStateChange((event, session) => {
  // กลับมาจาก Google/Facebook (หรือลิงก์ยืนยันอีเมล) แล้วมี session → ไปหน้าที่ผู้ใช้ตั้งใจจะเข้า
  const page = document.body?.dataset?.page
  if (session?.user && (page === 'login' || page === 'register') && (event === 'SIGNED_IN' || event === 'INITIAL_SESSION')) {
    location.replace(getReturnTo())
    return
  }
  renderHeaderAuth().catch(console.error)
})
