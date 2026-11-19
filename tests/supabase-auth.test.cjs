const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

function load({
  forms = [], userResult = { data: { user: null }, error: null }, signIn, oauth, session = null,
  href = 'https://example.org/login.html', social = null, fetchSettings, database = {}, elements = {}, selects = []
} = {}) {
  const sdk = { ...database, auth: {
    getUser: async () => userResult,
    getSession: async () => ({ data: { session }, error: null }),
    onAuthStateChange() {},
    signInWithPassword: signIn || (async () => ({ error: null })),
    signInWithOAuth: oauth,
  } }
  const url = new URL(href)
  const ctx = {
    SUPABASE_CONFIG: { url: 'https://example.supabase.co', publishableKey: 'sb_publishable_test' },
    createClient: () => sdk, URL, URLSearchParams, console, Event, setTimeout, clearTimeout, AbortSignal,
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

test('missing auth session is treated as signed out and redirects safely', async () => {
  const ctx = load({ userResult: { data: { user: null }, error: { name: 'AuthSessionMissingError' } } })
  assert.equal(await ctx.HornaideeAuth.getCurrentUser(), null)
  await ctx.HornaideeAuth.requireAuth({ returnTo: '//outside.example/path' })
  assert.equal(ctx.location.redirect, 'login.html?returnTo=index.html')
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
  for (const { options } of calls) {
    const callback = new URL(options.redirectTo)
    assert.equal(callback.origin + callback.pathname, 'https://example.org/login.html')
    assert.equal(callback.searchParams.get('oauth'), '1')
    assert.equal(callback.searchParams.get('returnTo'), 'dorm.html?id=test#reviews')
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
  const uploadButton = { disabled: true, addEventListener(type, handler) { this[type] = handler } }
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
  let finishUpload
  load({
    href: 'https://example.org/edit-profile.html',
    forms: [form], selects: [fields.university], userResult: { data: { user }, error: null },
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
            assert.equal(file.type, 'image/jpeg')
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
  upload.files = [{ type: 'image/jpeg', size: 1 }]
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
