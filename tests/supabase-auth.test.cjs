const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

function load({
  forms = [], userResult = { data: { user: null }, error: null }, signIn, signUp, oauth, session = null,
  href = 'https://example.org/login.html', social = null, fetchSettings, database = {}, elements = {}, selects = [],
  resetPasswordForEmail, updateUser, sessionError = null, configureClient, cropAvatar
} = {}) {
  const sdk = { ...database, auth: {
    getUser: async () => userResult,
    getSession: async () => ({ data: { session }, error: sessionError }),
    onAuthStateChange() {},
    signInWithPassword: signIn || (async () => ({ error: null })),
    signUp,
    signInWithOAuth: oauth,
    resetPasswordForEmail, updateUser,
  } }
  const url = new URL(href)
  const ctx = {
    SUPABASE_CONFIG: { url: 'https://example.supabase.co', publishableKey: 'sb_publishable_test' },
    createClient: (url, key, options) => { configureClient?.(options.auth); return sdk },
    URL, URLSearchParams, console, Event, setTimeout, clearTimeout, AbortSignal,
    fetch: fetchSettings,
    location: { href, origin: url.origin, pathname: url.pathname, search: url.search, hash: url.hash, replace(value) { this.redirect = value } },
    history: { replaceState(state, title, value) { this.cleanedUrl = value } },
    document: { body: { dataset: { page: url.pathname.split('/').pop().replace('.html', '') } },
      querySelector: selector => selector === '[data-auth-social]' ? social : elements[selector] || null,
      querySelectorAll: selector => selector.includes('select') ? selects : forms, addEventListener() {}, dispatchEvent() {} },
    FormData: class { constructor(form) { return Object.entries(form.values)[Symbol.iterator]() } },
  }
  ctx.window = ctx
  vm.createContext(ctx)
  const root = path.join(__dirname, '..')
  vm.runInContext(fs.readFileSync(path.join(root, 'member-data.js'), 'utf8'), ctx)
  vm.runInContext(fs.readFileSync(path.join(root, 'auth.js'), 'utf8').replace("if (typeof document === 'undefined') return", 'return'), ctx)
  if (cropAvatar) ctx.Hornaidee.cropAvatar = cropAvatar
  const src = fs.readFileSync(path.join(root, 'supabase-auth.js'), 'utf8')
    .replace(/^import .*$/gm, '').replace(/\bexport /g, '')
  vm.runInContext(src, ctx)
  return ctx
}

function socialGroup(mode) {
  const form = { dataset: { auth: mode } }
  const feedback = { hidden: true, dataset: {} }
  const buttons = ['Google', 'Facebook'].map(name => ({
    textContent: name, disabled: true, dataset: { oauthProvider: name.toLowerCase() },
    addEventListener(type, handler) { this[type] = handler },
  }))
  return { feedback, buttons, closest: () => form, querySelector: () => feedback, querySelectorAll: () => buttons }
}

function recoveryForm(mode) {
  const status = { dataset: {} }
  const submit = { dataset: {}, disabled: true, textContent: 'บันทึก' }
  const fields = { hidden: true }
  const retry = { hidden: true }
  const input = { setAttribute() {}, focus() {} }
  const nodes = {
    '.form-status': status, 'button[type="submit"]': submit,
    '[data-reset-fields]': fields, '[data-reset-retry]': retry,
  }
  const form = {
    dataset: { auth: mode }, values: {},
    querySelector: selector => nodes[selector] || input,
    querySelectorAll: () => [],
    addEventListener(type, fn) { if (type === 'submit') this.submit = () => fn({ preventDefault() {} }) },
    reset() { this.values = {} },
  }
  return { form, status, submit, fields, retry }
}

test('missing auth session is treated as signed out and redirects safely', async () => {
  const ctx = load({ userResult: { data: { user: null }, error: { name: 'AuthSessionMissingError' } } })
  assert.equal(await ctx.HornaideeAuth.getCurrentUser(), null)
  await ctx.HornaideeAuth.requireAuth({ returnTo: '//outside.example/path' })
  assert.equal(ctx.location.redirect, 'login.html?returnTo=index.html')
})

test('registration checks uniqueness and preserves arbitrary usernames with no university', async () => {
  for (const available of [false, true]) {
    const { form, status } = recoveryForm('register')
    form.values = { username: 'ตั๋ม คนเดิม!', email: 'test@example.org', password: 'abcdef12', confirm: 'abcdef12', status: 'general', university: '' }
    const writes = []
    load({ forms: [form], database: { rpc: async (name, args) => {
      assert.equal(name, 'username_available')
      assert.equal(args.candidate, 'ตั๋ม คนเดิม!')
      return { data: available, error: null }
    } }, signUp: async payload => { writes.push(payload); return { data: { session: null }, error: null } } })
    await form.submit()
    assert.equal(writes.length, available ? 1 : 0)
    if (available) {
      assert.equal(writes[0].options.data.username, 'ตั๋ม คนเดิม!')
      assert.equal(writes[0].options.data.university_id, null)
    } else assert.match(status.textContent, /มีคนใช้แล้ว/)
  }
})

test('auth form rejects invalid input and blocks a second submission while busy', async () => {
  let submits = 0, finish
  const status = { dataset: {} }
  const button = { dataset: {}, textContent: 'เข้าสู่ระบบ' }
  const field = { setAttribute() {}, focus() {} }
  const form = { dataset: { auth: 'login' }, values: { email: 'invalid', password: '' },
    querySelector: selector => selector === '.form-status' ? status : selector.startsWith('button') ? button : field,
    querySelectorAll: () => [], addEventListener(type, fn) { if (type === 'submit') this.submit = fn },
  }
  load({ forms: [form], signIn: () => { submits++; return new Promise(resolve => { finish = resolve }) } })
  await form.submit({ preventDefault() {} })
  assert.equal(submits, 0)
  assert.equal(status.dataset.state, 'error')
  form.values = { email: 'test@example.org', password: 'valid-password' }
  const pending = form.submit({ preventDefault() {} })
  await form.submit({ preventDefault() {} })
  assert.equal(submits, 1)
  assert.equal(button.disabled, true)
  finish({ error: null })
  await pending
  assert.equal(button.disabled, false)
})

test('returnTo accepts only known local pages, including protocol-looking paths', async () => {
  const ctx = load()
  for (const value of ['/https://outside.example/path', '/javascript:alert(1)', '//outside.example', 'javascript:alert(1)', '/unknown.html', 'https://outside.example/dorm.html']) {
    await ctx.HornaideeAuth.requireAuth({ returnTo: value })
    assert.equal(ctx.location.redirect, 'login.html?returnTo=index.html', value)
  }
  await ctx.HornaideeAuth.requireAuth({ returnTo: '/dorm.html?id=room&university=ku#reviews' })
  assert.equal(ctx.location.redirect, 'login.html?returnTo=dorm.html%3Fid%3Droom%26university%3Dku%23reviews')
})

test('forgot password validates email and uses the same-site reset page with a neutral response', async () => {
  const { form, status } = recoveryForm('forgot')
  const calls = []
  const back = {}
  load({
    href: 'https://example.org/site/forgot-password.html?returnTo=writereview.html%3Fid%3Dtest',
    forms: [form], elements: { 'a[href="login.html"]': back },
    resetPasswordForEmail: async (email, { redirectTo }) => {
      calls.push({ email, redirectTo })
      return { error: { code: 'user_not_found' } }
    },
  })
  await form.submit()
  assert.equal(status.dataset.state, 'error')
  assert.deepEqual(calls, [])
  form.values.email = ' test@example.org '
  await form.submit()
  assert.deepEqual(calls, [{ email: 'test@example.org', redirectTo: 'https://example.org/site/reset-password.html' }])
  assert.equal(status.dataset.state, 'success')
  assert.equal(status.textContent, 'กรุณาตรวจสอบกล่องข้อความ')
  assert.equal(back.href, 'login.html?returnTo=writereview.html%3Fid%3Dtest')
})

test('a verified recovery link enables password confirmation and saves the new password once', async () => {
  const { form, status, submit, fields, retry } = recoveryForm('reset')
  const calls = []
  const ctx = load({
    href: 'https://example.org/site/reset-password.html#type=recovery&access_token=access&refresh_token=refresh',
    forms: [form], elements: { 'form[data-auth="reset"]': form }, session: { user: { id: 'recovery-user' } },
    configureClient(auth) {
      assert.equal(auth.detectSessionInUrl, true)
      assert.equal(auth.persistSession, false)
      assert.equal(auth.autoRefreshToken, false)
    },
    updateUser: async ({ password }) => { calls.push(password); return { error: null } },
  })
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(ctx.history.cleanedUrl, '/site/reset-password.html')
  assert.equal(fields.hidden, false)
  assert.equal(submit.disabled, false)

  form.values = { password: 'new-password12', confirm: 'mis-typed' }
  await form.submit()
  assert.equal(status.dataset.state, 'error')
  assert.deepEqual(calls, [])

  form.values.confirm = form.values.password
  await form.submit()
  await form.submit()
  assert.deepEqual(calls, ['new-password12'])
  assert.deepEqual(form.values, {})
  assert.equal(status.dataset.state, 'success')
  assert.equal(fields.hidden, true)
  assert.equal(retry.hidden, true)
  assert.equal(submit.disabled, true)
})

test('direct, expired, and unrelated callbacks cannot update a password, even with an existing session', async () => {
  const callback = '#type=recovery&access_token=invalid&refresh_token=invalid'
  for (const fragment of ['', '#error_code=otp_expired', callback.replace('recovery', 'signup'), callback]) {
    const { form, status, submit, fields, retry } = recoveryForm('reset')
    load({
      href: 'https://example.org/reset-password.html' + fragment,
      forms: [form], elements: { 'form[data-auth="reset"]': form }, session: { user: { id: 'signed-in' } },
      sessionError: { code: 'bad_jwt' },
      configureClient(auth) {
        assert.equal(auth.detectSessionInUrl, fragment === callback)
        assert.equal(auth.persistSession, false)
      },
      updateUser: async () => assert.fail('Unverified recovery requested a password update'),
    })
    await new Promise(resolve => setImmediate(resolve))
    form.values = { password: 'new-password12', confirm: 'new-password12' }
    await form.submit()
    assert.equal(fields.hidden, true)
    assert.equal(retry.hidden, false)
    assert.equal(submit.disabled, true)
    assert.equal(status.dataset.state, 'error')
  }
})

test('both account pages start Google and Facebook OAuth with a safe return destination', async () => {
  const calls = []
  for (const mode of ['login', 'register']) {
    const social = socialGroup(mode)
    load({
      href: `https://example.org/${mode}.html?returnTo=dorm.html%3Fid%3Dtest%23reviews`, social,
      fetchSettings: async url => {
        assert.equal(url.href, 'https://example.supabase.co/auth/v1/settings')
        return { ok: true, json: async () => ({ external: { google: true, facebook: true } }) }
      },
      oauth: async options => { calls.push(options); return { error: null } },
      signIn: () => assert.fail('Social sign-in submitted the password form')
    })
    for (const button of social.buttons) {
      assert.equal(button.disabled, false)
      await button.click()
      assert.equal(button.disabled, false)
    }
    assert.equal(social.feedback.hidden, true)
  }
  assert.deepEqual(calls.map(call => call.provider), ['google', 'facebook', 'google', 'facebook'])
  for (const { provider, options } of calls) {
    const callback = new URL(options.redirectTo)
    assert.equal(callback.origin + callback.pathname, 'https://example.org/login.html')
    assert.equal(callback.searchParams.get('oauth'), '1')
    assert.equal(callback.searchParams.get('returnTo'), 'dorm.html?id=test#reviews')
    assert.equal(options.queryParams?.prompt, provider === 'google' ? 'select_account' : undefined)
  }
})

test('a disabled provider or failed OAuth request shows feedback without leaving the form', async () => {
  const social = socialGroup('login')
  const calledProviders = []
  load({
    social,
    fetchSettings: async () => ({ ok: true, json: async () => ({ external: { google: false, facebook: true } }) }),
    oauth: async ({ provider }) => {
      calledProviders.push(provider)
      return { error: new Error('OAuth failed') }
    },
  })
  await social.buttons[0].click()
  assert.equal(social.feedback.dataset.state, 'notice')
  assert.match(social.feedback.textContent, /ยังไม่เปิดใช้งาน.*Google/)
  await social.buttons[1].click()
  assert.equal(social.feedback.dataset.state, 'error')
  assert.match(social.feedback.textContent, /Facebook ไม่สำเร็จ/)
  assert.deepEqual(calledProviders, ['facebook'])
  assert.ok(social.buttons.every(button => !button.disabled))
})

test('OAuth callback redirects a restored session and keeps cancelled sign-in on Login', async () => {
  const session = { user: { id: 'test-user' } }
  const success = load({
    href: 'https://example.org/login.html?oauth=1&returnTo=dorm.html%3Fid%3Dtest%23reviews#access_token=test',
    social: socialGroup('login'), session,
  })
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(success.location.redirect, 'dorm.html?id=test#reviews')

  const social = socialGroup('login')
  const cancelled = load({
    href: 'https://example.org/login.html?oauth=1&returnTo=https%3A%2F%2Foutside.example%2Fdorm.html#error=access_denied',
    social, session,
  })
  assert.equal(cancelled.location.redirect, undefined)
  assert.equal(cancelled.history.cleanedUrl.href, 'https://example.org/login.html?returnTo=index.html')
  assert.equal(social.feedback.dataset.state, 'error')

  const noEmail = socialGroup('login')
  const denied = load({
    href: 'https://example.org/login.html?oauth=1#error_description=Error+getting+user+email',
    social: noEmail, session,
  })
  assert.equal(denied.location.redirect, undefined)
  assert.match(noEmail.feedback.textContent, /สิทธิ์เข้าถึงอีเมล/)

  const email = load({
    href: 'https://example.org/login.html?returnTo=profile.html#access_token=test&type=signup',
    social: socialGroup('login'), session,
  })
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(email.location.redirect, undefined)
  assert.equal(email.history.cleanedUrl, undefined)
})

test('shared integrations use the same session and propagate session failures', async () => {
  const signedOut = load()
  assert.equal(await signedOut.Hornaidee.integrations.checkLogin(), false)
  const signedIn = load({ userResult: { data: { user: { id: 'auth-user' } }, error: null } })
  assert.equal(await signedIn.Hornaidee.integrations.checkLogin(), true)
  const unavailable = load({ userResult: { data: { user: null }, error: new Error('offline') } })
  await assert.rejects(unavailable.Hornaidee.integrations.checkLogin(), /offline/)
})

test('Edit Profile binds account fields and keeps photo feedback separate from saving', async () => {
  const user = { id: 'editor', email: 'editor@example.test' }
  const profile = { display_name: 'สมชาย', username: 'editor', university_id: 'ku', status: 'student' }
  const field = () => ({ value: '', setAttribute() {}, focus() { this.focused = true } })
  const fields = Object.fromEntries(['display', 'username', 'email', 'university', 'status'].map(name => [name, field()]))
  const feedback = () => ({ hidden: true, dataset: {} })
  const saveStatus = feedback(), photoStatus = feedback()
  const submit = { dataset: {}, disabled: true, textContent: 'บันทึกการเปลี่ยนแปลง' }
  const avatar = { textContent: '—', innerHTML: '' }
  const upload = { addEventListener(type, handler) { this[type] = handler }, click() { this.clicked = true } }
  const uploadButton = { disabled: true, addEventListener(type, handler) { this[type] = handler }, focus() {} }
  const form = {
    dataset: { auth: 'profile' },
    get values() { return Object.fromEntries(Object.entries(fields).map(([name, input]) => [name, input.value])) },
    querySelector(selector) {
      if (selector === '.form-status') return saveStatus
      if (selector === 'button[type="submit"]') return submit
      return fields[selector.match(/^\[name="(.+)"\]$/)?.[1]]
    },
    querySelectorAll: () => [],
    addEventListener(type, handler) { this[type] = handler },
  }
  const updates = []
  const original = { type: 'image/jpeg', size: 20 }
  const cropped = { type: 'image/jpeg', size: 5 }
  let confirmCrop = false
  let finishUpload
  load({
    href: 'https://example.org/edit-profile.html',
    forms: [form], selects: [fields.university], userResult: { data: { user }, error: null },
    cropAvatar: async file => {
      assert.equal(file, original)
      return confirmCrop ? cropped : null
    },
    elements: {
      'form[data-auth="profile"]': form, '#profile-avatar': avatar, '#avatar-file': upload,
      '[data-upload-avatar]': uploadButton, '#edit-profile-photo': { querySelector: () => photoStatus },
    },
    database: {
      from(table) {
        if (table === 'universities') return { select: () => ({ order: async () => ({ data: [{ id: 'ku', name: 'มหาวิทยาลัยเกษตรศาสตร์' }] }) }) }
        assert.equal(table, 'profiles')
        return {
          select: () => ({ eq: () => ({ maybeSingle: async () => ({ data: profile }) }) }),
          update: payload => ({ eq(key, id) {
            assert.equal(key, 'id')
            assert.equal(id, user.id)
            updates.push(payload)
            return { select: () => ({ single: async () => ({ data: profile }) }) }
          } }),
        }
      },
      storage: { from(bucket) {
        assert.equal(bucket, 'avatars')
        return {
          upload: (key, file) => {
            assert.match(key, /^editor\/avatar-\d+\.jpg$/)
            assert.equal(file, cropped)
            return new Promise(resolve => { finishUpload = resolve })
          },
          getPublicUrl: () => ({ data: { publicUrl: 'https://example.org/avatar.jpg' } }),
        }
      } },
    },
  })
  await new Promise(resolve => setImmediate(resolve))
  assert.equal(submit.disabled, false)
  assert.equal(fields.email.value, user.email)
  assert.equal(fields.university.value, profile.university_id)
  assert.equal(avatar.textContent, 'สม')

  const submitEvent = { preventDefault() {} }
  fields.display.value = ''
  await form.submit(submitEvent)
  assert.equal(fields.display.focused, true)
  assert.equal(saveStatus.dataset.state, 'error')
  assert.equal(updates.length, 0)
  fields.display.value = 'ชื่อที่แก้แล้ว'
  fields.university.value = ''
  fields.status.value = 'general'
  await form.submit(submitEvent)
  assert.equal(saveStatus.dataset.state, 'success')
  assert.deepEqual({ ...updates[0] }, { display_name: 'ชื่อที่แก้แล้ว', username: 'editor', university_id: null, status: 'general' })

  uploadButton.click()
  assert.equal(upload.clicked, true)
  upload.files = [{ type: 'image/gif', size: 1 }]
  await upload.change()
  assert.equal(photoStatus.dataset.state, 'error')
  assert.equal(avatar.innerHTML, '')
  upload.files = [original]
  await upload.change()
  assert.equal(finishUpload, undefined)
  assert.equal(uploadButton.disabled, false)
  assert.equal(updates.length, 1)
  confirmCrop = true
  const pending = upload.change()
  assert.equal(uploadButton.disabled, true)
  await new Promise(resolve => setImmediate(resolve))
  finishUpload({ error: null })
  await pending
  assert.equal(uploadButton.disabled, false)
  assert.equal(photoStatus.dataset.state, 'success')
  assert.equal(saveStatus.dataset.state, 'success')
  assert.match(avatar.innerHTML, /avatar\.jpg/)
  assert.deepEqual({ ...updates[1] }, { avatar_url: 'https://example.org/avatar.jpg' })
})
