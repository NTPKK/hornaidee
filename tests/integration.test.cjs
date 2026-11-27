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
  const errors = validate('register', { ...account, username: ' ', email: 'bad', password: '123', confirm: '456', status: 'admin', university: 'unknown' })
  assert.deepEqual(Object.keys(errors).sort(), ['confirm', 'email', 'password', 'status', 'university', 'username'])
})

test('Login ไม่บังคับกติกาความยาวของรหัสผ่านใหม่ และต้องกรอก email/password', () => {
  assert.equal(Object.keys(validate('login', { email: ' demo@example.com ', password: 'old' })).length, 0)
  assert.deepEqual(Object.keys(validate('login', {})).sort(), ['email', 'password'])
})

test('username accepts Thai, punctuation and short names while requiring a nonblank value', () => {
  for (const username of ['ก', 'ตั๋ม! นักศึกษา', 'a!', 'Name With Spaces', 'ก'.repeat(40)]) {
    assert.equal(validate('register', { ...account, username }).username, undefined)
  }
  assert.ok(validate('register', { ...account, username: '  ' }).username)
})

test('signup and reset require at least six letters and two digits', () => {
  for (const mode of ['register', 'reset']) {
    for (const password of ['abcdef12', 'abcdefgh123!', 'กขคงจฉ12']) {
      assert.equal(validate(mode, { ...account, password, confirm: password }).password, undefined)
    }
    for (const password of ['abcde123', 'abcdef1', '12345678', 'abcdefgh', 'abcde!!12']) {
      assert.ok(validate(mode, { ...account, password, confirm: password }).password)
    }
  }
})

test('pagination includes exactly 25 records and preserves the page through URL round trips', () => {
  const items = Array.from({ length: 51 }, (_, id) => ({ id }))
  const second = app.paginateDorms(items, 2)
  assert.equal(second.items.length, 25)
  assert.equal(second.items[0].id, 25)
  assert.equal(second.items[24].id, 49)
  assert.equal(app.paginateDorms(items, 99).items.length, 1)
  assert.equal(app.paginateDorms([], 3).page, 1)
  const filters = app.readFilters(new URLSearchParams('q=หอ&page=2&min=1500'))
  assert.equal(app.readFilters(app.serializeFilters(filters)).page, 2)
  assert.equal(app.readFilters(new URLSearchParams('page=-2')).page, 1)
})

test('contact buttons include only validated dorm business channels', () => {
  const dorm = { type: 'dorm', sourceMetadata: { contact: { channels: [{kind:'phone',value:'0649544404'}, {kind:'line',value:'@loft17bkk'}, {kind:'phone',value:'javascript:alert(1)'}] } } }
  assert.equal(app.dormContacts(dorm).length, 2)
  assert.equal(app.dormContacts({ ...dorm, type:'condo' }).length, 0)
  assert.equal(app.dormContacts({ ...dorm, isMappedPlace:true }).length, 0)
  assert.equal(app.ui.memberStatus('student'), 'นักศึกษา')
  assert.equal(app.ui.memberStatus('general'), 'บุคคลทั่วไป')
  assert.doesNotMatch(app.ui.reviewAvatar('ก', 'javascript:alert(1)'), /<img/)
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
    const pageScripts = catalogPage ? ['catalog-data.js', 'script.js', 'catalog-config.js', 'catalog-api.js', 'catalog-actions.js', ...(mapScripts[page] || []), ...(page === 'dorm' ? ['dorm-review-delete.js'] : []), 'catalog.js'] : ['catalog-data.js', 'script.js', 'auth.js']
    const editProfileScripts = page === 'edit-profile' ? ['avatar-crop.js'] : []
    assert.deepEqual(scripts, ['supabase-config.js', ...pageScripts, ...editProfileScripts, 'supabase-auth.js'], page)
    assert.deepEqual(styles, ['style.css', catalogPage ? 'catalog.css' : 'auth.css', ...(['dorm', 'edit-profile'].includes(page) ? ['dorm-review-delete.css'] : [])], page)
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
