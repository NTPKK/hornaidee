const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

function load({ forms = [], userResult = { data: { user: null }, error: null }, signIn } = {}) {
  const sdk = { auth: {
    getUser: async () => userResult,
    onAuthStateChange() {},
    signInWithPassword: signIn || (async () => ({ error: null })),
  } }
  const ctx = {
    SUPABASE_CONFIG: { url: 'https://example.supabase.co', publishableKey: 'sb_publishable_test' },
    createClient: () => sdk, URL, URLSearchParams, console,
    location: { origin: 'https://example.org', pathname: '/login.html', search: '', replace(value) { this.redirect = value } },
    document: { body: { dataset: { page: 'login' } }, querySelector: () => null,
      querySelectorAll: () => forms, addEventListener() {} },
    FormData: class { constructor(form) { return Object.entries(form.values)[Symbol.iterator]() } },
  }
  ctx.window = ctx
  vm.createContext(ctx)
  const root = path.join(__dirname, '..')
  vm.runInContext(fs.readFileSync(path.join(root, 'auth.js'), 'utf8').replace("if (typeof document === 'undefined') return", 'return'), ctx)
  const src = fs.readFileSync(path.join(root, 'supabase-auth.js'), 'utf8')
    .replace(/^import .*$/m, '').replace(/\bexport /g, '')
  vm.runInContext(src, ctx)
  return ctx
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
