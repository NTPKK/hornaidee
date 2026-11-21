const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')
const root = path.join(__dirname, '..')
const sandbox = { URLSearchParams }
vm.createContext(sandbox)
for (const file of ['catalog-data.js', 'script.js', 'catalog.js', 'auth.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), sandbox)
}
const app = sandbox.Hornaidee
const validate = app.auth.validateAuthValues
const account = { username: 'student_1', email: 'demo@example.com', password: 'sample123', confirm: 'sample123', status: 'student', university: '' }

test('โหลดโมดูลส่วนกลาง/ค้นหา/สมาชิกต่อกันโดยข้อมูลและฟังก์ชันไม่ทับกัน', () => {
  assert.equal(app.dorms.length, 5)
  assert.equal(app.filterDorms(app.dorms, app.readFilters(new URLSearchParams())).length, 5)
  assert.equal(typeof app.ui.renderLayout, 'function')
  assert.equal(typeof validate, 'function')
  assert.equal(app.ui.escape('<img onerror="x">'), '&lt;img onerror=&quot;x&quot;&gt;')
})

test('สมัครสมาชิกตรวจข้อมูลจำเป็นและยอมให้ไม่ระบุมหาวิทยาลัย', () => {
  assert.equal(Object.keys(validate('register', account)).length, 0)
  for (const university of app.universities) {
    assert.equal(Object.keys(validate('register', { ...account, university: university.id })).length, 0)
  }
  const errors = validate('register', { ...account, username: 'a!', email: 'bad', password: '123', confirm: '456', status: 'admin', university: 'unknown' })
  assert.deepEqual(Object.keys(errors).sort(), ['confirm', 'email', 'password', 'status', 'university', 'username'])
})

test('Login ไม่บังคับกติกาความยาวของรหัสผ่านใหม่ และต้องกรอก email/password', () => {
  assert.equal(Object.keys(validate('login', { email: ' demo@example.com ', password: 'old' })).length, 0)
  assert.deepEqual(Object.keys(validate('login', {})).sort(), ['email', 'password'])
})

test('แก้โปรไฟล์ตรวจชื่อและสถานะ โดยไม่มีฟิลด์รหัสผ่าน', () => {
  assert.equal(Object.keys(validate('profile', { username: 'demo', display: ' ชื่อทดสอบ ', status: 'general' })).length, 0)
  assert.ok(validate('profile', { username: 'demo', display: '   ', status: 'general' }).display)
  assert.ok(validate('profile', { username: 'demo', display: 'ก'.repeat(81), status: 'general' }).display)
})

test('ทั้ง 6 หน้าอ้างไฟล์ที่มีอยู่และโหลดส่วนกลางก่อนโค้ดของหน้าตัวเอง', () => {
  for (const page of ['index', 'search', 'dorm', 'login', 'register', 'edit-profile']) {
    const html = fs.readFileSync(path.join(root, page + '.html'), 'utf8')
    const scripts = Array.from(html.matchAll(/<script\b[^>]*src="([^"]+)"[^>]*>/g), match => match[1].split("?")[0])
    const styles = Array.from(html.matchAll(/<link\b[^>]*href="([^"]+\.css(?:\?[^"]*)?)"/g), match => match[1].split("?")[0])
    const catalogPage = ['index', 'search', 'dorm'].includes(page)
    const mapScripts = { index: ['catalog-map.js', 'catalog-map-markers.js'], dorm: ['catalog-map.js'] }
    const pageScripts = catalogPage ? ['catalog-data.js', 'script.js', 'catalog-config.js', 'catalog-api.js', 'catalog-actions.js', ...(mapScripts[page] || []), 'catalog.js'] : ['catalog-data.js', 'script.js', 'auth.js']
    const editProfileScripts = page === 'edit-profile' ? ['avatar-crop.js'] : []
    assert.deepEqual(scripts, ['supabase-config.js', ...pageScripts, ...editProfileScripts, 'supabase-auth.js'], page)
    assert.deepEqual(styles, ['style.css', catalogPage ? 'catalog.css' : 'auth.css'], page)
    for (const file of [...scripts, ...styles]) assert.ok(fs.existsSync(path.join(root, file)), file)
    for (const match of html.matchAll(/href="([^"?#]+\.html)(?:[?#][^"]*)?"/g)) {
      assert.ok(fs.existsSync(path.join(root, match[1])), page + ': ' + match[1])
    }
    if (!catalogPage) {
      assert.match(html, /<form[^>]*data-auth="[^"]+"[^>]*method="post"/)
      assert.match(html, /<button[^>]*type="submit"[^>]*disabled/)
    }
  }
})
