import { createClient } from 'https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2/+esm'
import './member-data.js?v=20261127-dorm-review-delete'

const config = window.SUPABASE_CONFIG
if (!config?.url || !config?.publishableKey) throw new Error('ไม่พบการตั้งค่า Supabase ใน supabase-config.js')

// Keep the callback URL before the SDK consumes the OAuth response.
const oauthCallback = new URLSearchParams(location.search).get('oauth') === '1' ? new URL(location.href) : null
const isResetPage = document.body.dataset.page === 'reset-password'
const recoveryParams = isResetPage ? new URLSearchParams(location.hash.slice(1)) : null
const fromRecoveryLink = recoveryParams?.get('type') === 'recovery' &&
  recoveryParams.has('access_token') && recoveryParams.has('refresh_token')

export const supabase = createClient(config.url, config.publishableKey, {
  auth: {
    // Keep the recovery session separate from accounts signed in on other pages.
    persistSession: !isResetPage,
    autoRefreshToken: !isResetPage,
    detectSessionInUrl: !isResetPage || fromRecoveryLink
  }
})

const $ = (selector, parent = document) => parent.querySelector(selector)
const safeReturnPath = (value) => {
  if (!value) return 'index.html'
  try {
    const url = new URL(value, location.href || location.origin + location.pathname)
    if (url.origin !== location.origin) return 'index.html'
    const page = url.pathname.split('/').pop()
    if (!['index.html', 'search.html', 'dorm.html', 'dormReview.html', 'writereview.html', 'profile.html', 'edit-profile.html'].includes(page)) return 'index.html'
    return page + url.search + url.hash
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
  if (/password should be at least/i.test(message)) return 'รหัสผ่านต้องมีตัวอักษรอย่างน้อย 6 ตัว และตัวเลขอย่างน้อย 2 ตัว'
  if (/duplicate key|unique constraint/i.test(message)) return 'ชื่อผู้ใช้นี้มีคนใช้แล้ว กรุณาเลือกชื่ออื่น'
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
    display_name: String(values.display_name || '').trim(),
    username: String(values.username || '').trim(),
    university_id: values.university || null,
    status: values.status || 'general'
  }
  if (!payload.display_name || payload.display_name.length > 80) throw new Error('ชื่อที่แสดงต้องมี 1–80 ตัวอักษร')
  if (!payload.username) throw new Error('กรุณากรอกชื่อผู้ใช้')
  if (!['student', 'general'].includes(payload.status)) throw new Error('กรุณาเลือกสถานะที่ถูกต้อง')
  const { data, error } = await supabase.from('profiles').update(payload).eq('id', user.id).select().single()
  if (error) throw error
  return data
}

function validateAvatarFile(file) {
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type)) throw new Error('รองรับเฉพาะไฟล์ JPG, PNG หรือ WEBP')
  if (file.size > 5 * 1024 * 1024) throw new Error('รูปโปรไฟล์ต้องมีขนาดไม่เกิน 5 MB')
}

export async function uploadAvatar(file) {
  const user = await requireAuth()
  if (!user || !file) return null
  validateAvatarFile(file)
  const ext = ({ 'image/jpeg': 'jpg', 'image/png': 'png', 'image/webp': 'webp' })[file.type]
  const path = `${user.id}/avatar-${Date.now()}.${ext}`
  const { error: uploadError } = await supabase.storage.from('avatars').upload(path, file, { upsert: true, contentType: file.type })
  if (uploadError) throw uploadError
  const { data } = supabase.storage.from('avatars').getPublicUrl(path)
  const { error: updateError } = await supabase.from('profiles').update({ avatar_url: data.publicUrl }).eq('id', user.id)
  if (updateError) throw updateError
  return data.publicUrl
}

window.HornaideeAuth = Object.freeze({ supabase, getCurrentUser, requireAuth, signOut, getProfile, updateProfile, uploadAvatar })
const app = window.Hornaidee ||= {}
Object.assign(app.integrations ||= {}, app.createMemberData(supabase, getCurrentUser))
app.resolveAuthReady?.(window.HornaideeAuth)
document.dispatchEvent(new Event('hornaidee:auth-ready'))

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
      avatar.setAttribute('aria-label', 'เข้าสู่ระบบเพื่อดูโปรไฟล์')
      avatar.title = 'เข้าสู่ระบบเพื่อดูโปรไฟล์'
      avatar.innerHTML = '<span aria-hidden="true">คุณ</span>'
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
  if (!String(values.username || '').trim()) throw new Error('กรุณากรอกชื่อผู้ใช้')
  if ((String(values.password || '').match(/\p{L}/gu) || []).length < 6 || (String(values.password || '').match(/[0-9]/g) || []).length < 2) throw new Error('รหัสผ่านต้องมีตัวอักษรอย่างน้อย 6 ตัว และตัวเลขอย่างน้อย 2 ตัว')
  if (values.password !== values.confirm) throw new Error('รหัสผ่านและยืนยันรหัสผ่านไม่ตรงกัน')
  const { data: available, error: availabilityError } = await supabase.rpc('username_available', { candidate: values.username.trim() })
  if (availabilityError) throw availabilityError
  if (!available) throw new Error('ชื่อผู้ใช้นี้มีคนใช้แล้ว กรุณาเลือกชื่ออื่น')
  const { data, error } = await supabase.auth.signUp({
    email: values.email.trim(), password: values.password,
    options: { emailRedirectTo: `${location.origin}/login.html?returnTo=${encodeURIComponent(getReturnTo())}`, data: {
      username: values.username.trim(), display_name: values.username.trim().slice(0, 80),
      university_id: values.university || null, status: values.status || 'general'
    } }
  })
  if (error) {
    if (/database error|duplicate|unique/i.test(String(error.message))) {
      const latest = await supabase.rpc('username_available', { candidate: values.username.trim() })
      if (!latest.error && latest.data === false) throw new Error('ชื่อผู้ใช้นี้มีคนใช้แล้ว กรุณาเลือกชื่ออื่น')
    }
    throw error
  }
  if (data.session) location.replace(getReturnTo())
  else showStatus(form, 'สมัครสมาชิกสำเร็จ! กรุณาตรวจสอบอีเมลเพื่อยืนยันบัญชี แล้วจึงเข้าสู่ระบบ', 'notice')
}
async function handleProfile(form) {
  const values = Object.fromEntries(new FormData(form))
  if (!await updateProfile({ ...values, display_name: values.display })) return
  showStatus(form, 'บันทึกข้อมูลโปรไฟล์เรียบร้อยแล้ว', 'success')
}

async function handleForgotPassword(form) {
  const { email } = Object.fromEntries(new FormData(form))
  const redirectTo = new URL('reset-password.html', location.href).href
  const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo })
  if (error?.status === 429) {
    showStatus(form, 'มีคำขอหลายครั้งเกินไป กรุณารอสักครู่แล้วลองใหม่', 'error')
    return
  }
  if (error && !['user_not_found', 'email_address_not_authorized'].includes(error.code)) throw error
  showStatus(form, 'กรุณาตรวจสอบกล่องข้อความ', 'success')
}

const invalidRecoveryLink = 'ลิงก์ตั้งรหัสผ่านใช้ไม่ได้หรือหมดอายุ กรุณาขอลิงก์ใหม่'

function finishPasswordReset(form, message, state) {
  form.dataset.recoveryState = 'finished'
  $('[data-reset-fields]', form).hidden = true
  $('[data-reset-retry]', form).hidden = state === 'success'
  showStatus(form, message, state)
}

async function initPasswordReset(form) {
  if (fromRecoveryLink) showStatus(form, 'กำลังตรวจสอบลิงก์ตั้งรหัสผ่าน…')
  try {
    if (fromRecoveryLink) {
      const { data, error } = await supabase.auth.getSession()
      if (!error && data.session?.user) {
        form.dataset.recoveryState = 'ready'
        $('[data-reset-fields]', form).hidden = false
        $('.form-status', form).hidden = true
        setBusy(form, false)
        return
      }
    }
  } catch {
    // The same retry link covers failed and expired callbacks.
  } finally {
    if (location.hash || location.search) history.replaceState(history.state, '', location.pathname)
  }
  finishPasswordReset(form, invalidRecoveryLink, 'error')
}

async function handlePasswordReset(form) {
  const { password } = Object.fromEntries(new FormData(form))
  const { error } = await supabase.auth.updateUser({ password })
  if (error) {
    if (error.name === 'AuthSessionMissingError' || ['bad_jwt', 'session_expired', 'session_not_found', 'refresh_token_not_found', 'refresh_token_already_used'].includes(error.code)) {
      finishPasswordReset(form, invalidRecoveryLink, 'error')
    } else if (error.code === 'same_password') {
      showStatus(form, 'กรุณาเลือกรหัสผ่านที่ต่างจากรหัสผ่านเดิม', 'error')
    } else if (error.code === 'weak_password') {
      showStatus(form, 'กรุณาตั้งรหัสผ่านที่คาดเดาได้ยากขึ้น', 'error')
    } else {
      throw error
    }
    return
  }
  form.reset()
  finishPasswordReset(form, 'ตั้งรหัสผ่านใหม่เรียบร้อยแล้ว กลับไปเข้าสู่ระบบด้วยรหัสผ่านใหม่ได้เลย', 'success')
}

function preserveReturnToLinks() {
  const returnTo = new URLSearchParams(location.search).get('returnTo')
  if (!returnTo) return
  const target = `returnTo=${encodeURIComponent(safeReturnPath(returnTo))}`
  for (const page of ['register.html', 'login.html', 'forgot-password.html']) {
    const link = $(`a[href="${page}"]`)
    if (link) link.href = `${page}?${target}`
  }
}

async function completeOAuthLogin(group) {
  const returnTo = getReturnTo()
  const query = oauthCallback.searchParams
  const fragment = new URLSearchParams(oauthCallback.hash.slice(1))
  const failed = [query, fragment].find(params => params.has('error') || params.has('error_code') || params.has('error_description'))
  if (!failed && (fragment.has('access_token') || query.has('code'))) {
    try {
      const { data, error } = await supabase.auth.getSession()
      if (data.session && !error) {
        location.replace(returnTo)
        return
      }
    } catch {
      // Show the same retry message when the SDK cannot restore the session.
    }
  }
  const loginUrl = new URL('login.html', location.href)
  loginUrl.searchParams.set('returnTo', returnTo)
  history.replaceState(history.state, '', loginUrl)
  const reason = failed?.get('error_description') || ''
  let message = 'เข้าสู่ระบบผ่านบัญชีอื่นไม่สำเร็จหรือถูกยกเลิก กรุณาลองอีกครั้งหรือใช้อีเมล'
  if (/error getting user email/i.test(reason)) {
    message = 'บัญชีนี้ไม่ได้ให้สิทธิ์เข้าถึงอีเมล กรุณาอนุญาตอีเมลหรือเลือกวิธีอื่น'
  } else if (/database error saving new user/i.test(reason)) {
    message = 'สร้างบัญชีไม่สำเร็จ กรุณาลองใหม่อีกครั้ง'
  }
  showStatus(group, message, 'error')
}

function initOAuthButtons() {
  const group = $('[data-auth-social]')
  if (!group) return
  const form = group.closest('form')
  const buttons = [...group.querySelectorAll('[data-oauth-provider]')]
  for (const button of buttons) {
    button.addEventListener('click', async () => {
      if (form.dataset.authBusy === 'true') return
      const provider = button.dataset.oauthProvider
      const name = button.textContent
      $('.form-status', group).hidden = true
      for (const option of buttons) option.disabled = true
      button.textContent = 'กำลังเชื่อมต่อ…'
      try {
        const response = await fetch(new URL('/auth/v1/settings', config.url), {
          headers: { apikey: config.publishableKey },
          signal: AbortSignal.timeout(8000)
        })
        if (!response.ok) throw new Error('โหลดการตั้งค่าการเข้าสู่ระบบไม่สำเร็จ')
        const { external } = await response.json()
        if (external?.[provider] !== true) {
          showStatus(group, `ยังไม่เปิดใช้งานการเข้าสู่ระบบด้วย ${name} กรุณาใช้อีเมล`)
          return
        }
        if (form.dataset.authBusy === 'true') return
        const redirectTo = new URL('login.html', location.href)
        redirectTo.searchParams.set('oauth', '1')
        redirectTo.searchParams.set('returnTo', getReturnTo())
        const options = { redirectTo: redirectTo.href }
        if (provider === 'google') options.queryParams = { prompt: 'select_account' }
        const { error } = await supabase.auth.signInWithOAuth({ provider, options })
        if (error) throw error
      } catch {
        showStatus(group, `เริ่มเข้าสู่ระบบด้วย ${name} ไม่สำเร็จ กรุณาลองอีกครั้งหรือใช้อีเมล`, 'error')
      } finally {
        button.textContent = name
        for (const option of buttons) option.disabled = false
      }
    })
    button.disabled = false
  }
  if (oauthCallback && form.dataset.auth === 'login') void completeOAuthLogin(group)
}

function bindAuthForms() {
  document.querySelectorAll('form[data-auth]').forEach(form => {
    form.addEventListener('submit', async event => {
      event.preventDefault()
      if (form.dataset.authBusy === 'true') return
      const mode = form.dataset.auth
      if (mode === 'reset' && form.dataset.recoveryState !== 'ready') return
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
        else if (mode === 'forgot') await handleForgotPassword(form)
        else if (mode === 'reset') await handlePasswordReset(form)
      } catch (error) {
        const message = mode === 'forgot' ? 'ส่งลิงก์ตั้งรหัสผ่านไม่สำเร็จ กรุณาลองใหม่'
          : mode === 'reset' ? 'บันทึกรหัสผ่านใหม่ไม่สำเร็จ กรุณาลองใหม่' : thaiError(error)
        showStatus(form, message, 'error')
      } finally {
        form.dataset.authBusy = 'false'
        if (mode !== 'reset' || form.dataset.recoveryState === 'ready') setBusy(form, false)
      }
    })
  })
}

function bindAccountDeletion(form) {
  const trigger = $('[data-delete-account]', form)
  const dialog = $('#delete-account-dialog')
  if (!trigger || !dialog) return
  const confirm = $('[data-confirm-delete]', dialog)
  const cancel = $('button[value="cancel"]', dialog)
  const status = $('.form-status', dialog)

  trigger.disabled = false
  trigger.addEventListener('click', () => {
    status.hidden = true
    dialog.showModal()
  })
  dialog.addEventListener('cancel', event => {
    if (confirm.disabled) event.preventDefault()
  })
  confirm.addEventListener('click', async () => {
    confirm.disabled = true
    cancel.disabled = true
    showStatus(dialog, 'กำลังลบบัญชี…')
    try {
      const { data, error } = await supabase.functions.invoke('delete-account')
      if (error || data?.deleted !== true) throw error || new Error('Account deletion was not confirmed')
    } catch {
      showStatus(dialog, 'ลบบัญชีไม่สำเร็จ กรุณาลองใหม่', 'error')
      confirm.disabled = false
      cancel.disabled = false
      confirm.focus()
      return
    }
    try {
      await supabase.auth.signOut({ scope: 'local' })
    } finally {
      location.replace('index.html')
    }
  })
}

async function initProfilePage() {
  if (document.body.dataset.page !== 'edit-profile') return
  const user = await requireAuth()
  if (!user) return
  const form = $('form[data-auth="profile"]')
  bindAccountDeletion(form)
  const avatar = $('#profile-avatar')
  try {
    const profile = await getProfile(user.id)
    if (!profile) throw new Error('ไม่พบข้อมูลสมาชิก กรุณาลองเข้าสู่ระบบอีกครั้ง')
    if (profile) {
      for (const [name, value] of Object.entries({ display: profile.display_name, username: profile.username, university: profile.university_id || '', status: profile.status || 'general' })) {
        const field = $(`[name="${name}"]`, form)
        if (field && value != null) field.value = value
      }
    }
    const email = $('[name="email"]', form)
    if (email) email.value = user.email || ''
    if (avatar) {
      avatar.textContent = profile.display_name?.slice(0, 2) || '—'
      if (profile.avatar_url) avatar.innerHTML = `<img src="${escapeHtml(profile.avatar_url)}" alt="รูปโปรไฟล์" class="profile-avatar-image" referrerpolicy="no-referrer">`
    }
  } catch (error) { showStatus(form, thaiError(error), 'error'); throw error }
  const upload = $('#avatar-file')
  const uploadButton = $('[data-upload-avatar]')
  const photo = $('#edit-profile-photo')
  if (!uploadButton || !upload || !photo || !avatar || !app.cropAvatar) return
  uploadButton.disabled = false
  uploadButton.addEventListener('click', () => upload.click())
  upload.addEventListener('change', async () => {
    const file = upload.files?.[0]
    if (!file || uploadButton.disabled) return
    uploadButton.disabled = true
    try {
      validateAvatarFile(file)
      const cropped = await app.cropAvatar(file)
      if (!cropped) return
      showStatus(photo, 'กำลังอัปโหลดรูปโปรไฟล์…')
      const url = await uploadAvatar(cropped)
      if (!url) return
      avatar.innerHTML = `<img src="${escapeHtml(url)}" alt="รูปโปรไฟล์" class="profile-avatar-image">`
      showStatus(photo, 'อัปโหลดรูปโปรไฟล์เรียบร้อยแล้ว', 'success')
      void renderHeaderAuth().catch(console.error)
    } catch (error) { showStatus(photo, thaiError(error), 'error') }
    finally {
      uploadButton.disabled = false
      upload.value = ''
      uploadButton.focus()
    }
  })
}

document.addEventListener('click', async event => {
  const button = event.target.closest('[data-signout]')
  if (!button) return
  button.disabled = true
  try { await signOut() } catch (error) { button.disabled = false; alert(thaiError(error)) }
})

async function initAuthForms() {
  const forms = [...document.querySelectorAll('form[data-auth]')]
  for (const form of forms) setBusy(form, true, 'กำลังโหลด…')
  const selects = [...document.querySelectorAll('form[data-auth] select[name="university"]')]
  if (selects.length) {
    const { data, error } = await supabase.from('universities').select('id,name').order('name')
    if (error) {
      for (const select of selects) {
        select.innerHTML = '<option value="">ไม่ระบุ</option>'
        showStatus(select.closest('form'), 'โหลดรายชื่อมหาวิทยาลัยไม่สำเร็จ กรุณาโหลดหน้าอีกครั้ง', 'error')
      }
      return
    }
    app.universities = data
    for (const select of selects) select.innerHTML = '<option value="">ไม่ระบุ</option>' + data.map(u => `<option value="${escapeHtml(u.id)}">${escapeHtml(u.name)}</option>`).join('')
  }
  bindAuthForms()
  if (isResetPage) {
    await initPasswordReset($('form[data-auth="reset"]'))
    return
  }
  await initProfilePage()
  for (const form of forms) setBusy(form, false)
}
initAuthForms().catch(console.error)
preserveReturnToLinks()
initOAuthButtons()
renderHeaderAuth().catch(console.error)
// Avoid SDK calls while the auth-state callback holds the session lock.
supabase.auth.onAuthStateChange(() => setTimeout(() => renderHeaderAuth().catch(console.error), 0))
