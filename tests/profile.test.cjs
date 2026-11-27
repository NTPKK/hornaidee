const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')

async function render({ signedIn = true, error, hash = '', universityId = null, deleteReview = async () => {} } = {}) {
  const nodes = new Map()
  const element = () => ({
    textContent: '', innerHTML: '', dataset: {}, events: {},
    addEventListener(name, listener) { this.events[name] = listener },
    focus() { this.focused = true },
    replaceChildren(...children) { this.children = children },
  })
  const dialog = Object.assign(element(), {
    showModal() { this.open = true },
    close() { this.open = false },
  })
  const tabEvents = {}
  const hashes = ['#my-reviews', '#saved-dorms', '#personal-info']
  const tabs = hashes.map(hash => ({
    hash, events: {}, attrs: {},
    getAttribute: () => hash.slice(1),
    setAttribute(name, value) { this.attrs[name] = value },
    addEventListener(name, handler) { this.events[name] = handler },
    focus() { this.focused = true },
  }))
  const panels = new Map(hashes.map(hash => [hash.slice(1), element()]))
  const location = { hash }
  const stats = [element(), element(), element()]
  let activityReads = 0
  const user = { id: 'session-user' }
  const auth = { requireAuth: async () => signedIn ? user : null,
    getProfile: async id => {
      assert.equal(id, user.id)
      if (error) throw error
      return { id, username: 'real_user', display_name: '<Real member>', status: 'general', university_id: universityId, created_at: '2026-11-17T00:00:00Z' }
    },
    supabase: { from(table) {
      assert.equal(table, 'universities')
      return { select: () => ({ eq(key, value) {
        assert.equal(key, 'id')
        assert.equal(value, universityId)
        return { single: async () => ({ data: { name: 'มหาวิทยาลัยตัวอย่าง' }, error: null }) }
      } }) }
    } },
  }
  const ctx = {
    location,
    history: { pushState(state, title, hash) { location.hash = hash } },
    addEventListener(name, handler) { tabEvents[name] = handler },
    document: {
      querySelector(selector) { if (!nodes.has(selector)) nodes.set(selector, element()); return nodes.get(selector) },
      querySelectorAll: selector => selector === '.stat-number' ? stats : tabs,
      getElementById: id => id === 'review-delete-dialog' ? dialog : panels.get(id),
      createElement: element,
    },
    Hornaidee: { ui: { escape: s => String(s).replaceAll('<', '&lt;').replaceAll('>', '&gt;') }, waitForAuth: async () => auth,
      integrations: { deleteReview, async getMyActivity() { activityReads++; return { reviews: [{ id: 7, dorm_id: 'room', rating: 4, body: '<img onerror=x>', created_at: '2026-11-17T00:00:00Z', dorm: { name: '<Room>' } }], favorites: [] } } },
    },
  }
  vm.createContext(ctx)
  await vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'profile.js'), 'utf8'), ctx)
  return { nodes, stats, activityReads, tabs, panels, location, tabEvents, dialog }
}

test('profile displays the signed-in member and actual activity, escaping stored review HTML', async () => {
  const { nodes, stats } = await render()
  assert.equal(nodes.get('.user-text h1').textContent, '<Real member>')
  assert.match(nodes.get('.user-meta').textContent, /real_user/)
  assert.equal(stats[0].textContent, '1')
  assert.equal(stats[1].textContent, '0')
  assert.match(nodes.get('.review-cards-container').innerHTML, /&lt;img onerror=x&gt;/)
  assert.doesNotMatch(nodes.get('.review-cards-container').innerHTML, /<img/)
  assert.match(nodes.get('.saved-dorms-list').innerHTML, /ยังไม่ได้บันทึก/)
})

test('signed-out profile returns before querying private activity', async () => {
  const { activityReads } = await render({ signedIn: false })
  assert.equal(activityReads, 0)
})

test('profile read failures show an error instead of a sample identity', async () => {
  const { nodes } = await render({ error: new Error('offline') })
  assert.equal(nodes.get('.profile-notice').textContent, 'offline')
  assert.equal(nodes.has('.user-text h1'), false)
})

test('profile fragment links and keyboard navigation expose only the selected tab panel', async () => {
  const { tabs, panels, location, tabEvents, dialog } = await render({ hash: '#saved-dorms' })
  const shown = () => [...panels].filter(([, panel]) => !panel.hidden).map(([id]) => id)
  assert.deepEqual(shown(), ['saved-dorms'])
  assert.deepEqual(tabs.map(tab => tab.tabIndex), [-1, 0, -1])
  tabs[1].events.keydown({ key: 'ArrowRight', preventDefault() {} })
  assert.equal(location.hash, '#personal-info')
  assert.equal(tabs[2].attrs['aria-selected'], 'true')
  assert.equal(tabs[2].focused, true)
  assert.deepEqual(shown(), ['personal-info'])
  location.hash = ''
  tabEvents.popstate()
  assert.deepEqual(shown(), ['my-reviews'])
})

test('personal information uses the authenticated profile and selected university', async () => {
  const { nodes } = await render({ universityId: 'test-university' })
  assert.equal(nodes.get('#profile-detail-name').textContent, '<Real member>')
  assert.equal(nodes.get('#profile-detail-username').textContent, '@real_user')
  assert.equal(nodes.get('#profile-detail-status').textContent, 'บุคคลทั่วไป')
  assert.equal(nodes.get('.university-name').textContent, 'มหาวิทยาลัยตัวอย่าง')
})

test('own review deletion waits for confirmation, keeps the card on failure and updates the count on success', async () => {
  const attempts = []
  const { nodes, stats, dialog } = await render({ async deleteReview(id) {
    attempts.push(id)
    if (attempts.length === 1) throw new Error('offline')
  } })
  const list = nodes.get('.review-cards-container')
  assert.match(list.innerHTML, /data-delete-review="7"/)
  list.events.click({ target: { closest: () => ({ dataset: { deleteReview: '7' } }) } })
  assert.equal(dialog.open, true)
  assert.deepEqual(attempts, [])
  await nodes.get('#confirm-review-delete').events.click()
  assert.equal(dialog.open, true)
  assert.equal(nodes.get('#review-delete-error').hidden, false)
  assert.equal(stats[0].textContent, '1')
  await nodes.get('#confirm-review-delete').events.click()
  assert.deepEqual(attempts, ['7', '7'])
  assert.equal(dialog.open, false)
  assert.match(list.innerHTML, /ยังไม่ได้เขียนรีวิว/)
  assert.equal(stats[0].textContent, '0')
})
