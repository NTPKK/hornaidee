const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')
const source = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8')

function setup({ seen = false, blocked = false, fail = false, page = 'home', storage, motion = false } = {}) {
  const records = [], timers = [], events = []
  const listeners = new Map(), watched = []
  const element = () => ({
    inert: false,
    getBoundingClientRect: () => ({ x: 24, y: 16, width: 40, height: 40 }),
    animate(frames, timing) {
      records.push({ frames, timing })
      return { finished: fail ? Promise.reject(Error('cancelled')) : Promise.resolve(), cancel() {} }
    },
  })
  const logo = element(), target = element(), content = element()
  const intro = { ...element(), hidden: true, remove() { this.removed = true },
    querySelector: selector => selector === '.brand-intro-logo' ? logo : element(),
    querySelectorAll: () => [element(), element(), element()],
  }
  const html = { dataset: {} }
  const reveal = { dataset: { reveal: 'up' } }
  const document = {
    documentElement: html, body: { dataset: { page }, children: [intro, content] },
    getElementById: id => id === 'brand-intro' ? intro : id === 'info-dialog' ? {} : null,
    querySelector: () => target, querySelectorAll: () => [reveal],
    addEventListener(type, fn) { listeners.set(type, fn) },
    dispatchEvent(e) { events.push(e.type); listeners.get(e.type)?.(e) },
  }
  const sandbox = {
    document, URLSearchParams, Event, location: { search: '' }, addEventListener() {},
    setTimeout(fn, ms) { timers.push({ fn, ms }); return timers.length }, clearTimeout() {},
    sessionStorage: storage || {
      getItem() { if (blocked) throw Error('blocked'); return seen ? '1' : null },
      setItem(k, v) { if (blocked) throw Error('blocked'); seen = v === '1' },
    },
  }
  if (motion) Object.assign(sandbox, {
    matchMedia: () => ({ matches: false }),
    IntersectionObserver: class { observe(node) { watched.push({ node, stage: html.dataset.brandIntro }) } },
    MutationObserver: class { observe() {} },
  })
  vm.runInNewContext(source, sandbox)
  return { intro, content, html, records, timers, events, watched, reveal, seen: () => seen }
}

test('page entrances are prepared during logo handoff, before the intro disappears', async () => {
  const p = setup({ motion: true })
  assert.equal(p.watched.length, 0)
  await new Promise(setImmediate)
  assert.equal(p.watched.length, 1)
  assert.equal(p.watched[0].stage, 'moving')
  assert.equal(p.reveal.dataset.revealState, 'pending')
  assert.equal(p.intro.removed, true)
})

test('intro assembles then releases content and remembers completed visit', async () => {
  const p = setup()
  assert.equal(p.content.inert, true)
  await new Promise(setImmediate)
  assert.equal(p.intro.removed, true)
  assert.equal(p.content.inert, false)
  assert.equal(p.html.dataset.brandIntro, undefined)
  assert.equal(p.seen(), true)
  assert.ok(p.records.some(r => r.timing.duration === 850))
  assert.deepEqual(p.events, ['hornaidee:intro-releasing', 'hornaidee:intro-done'])
})
test('completed visits skip intro', () => {
  const p = setup({ seen: true })
  assert.equal(p.intro.hidden, true)
  assert.equal(p.records.length, 0)
  assert.equal(p.content.inert, false)
})
test('direct entry to any page plays intro and navigation to home never repeats it', async () => {
  for (const page of ['search', 'reviews', 'write-review', 'profile', 'dorm', 'login', 'register', 'edit-profile']) {
    const values = new Map()
    const storage = { getItem: key => values.get(key), setItem: (key, value) => values.set(key, value) }
    const entry = setup({ page, storage })
    assert.equal(entry.content.inert, true, page)
    await new Promise(setImmediate)
    assert.equal(entry.intro.removed, true, page)
    const home = setup({ page: 'home', storage })
    assert.equal(home.records.length, 0, page + ' → home')
    assert.equal(home.content.inert, false)
  }
})
test('blocked storage and cancelled animations cannot trap the page', async () => {
  const p = setup({ blocked: true, fail: true })
  await new Promise(setImmediate)
  assert.equal(p.intro.removed, true)
  assert.equal(p.content.inert, false)
  p.timers.find(t => t.ms === 5000).fn()
  assert.equal(p.events.length, 1)
})
