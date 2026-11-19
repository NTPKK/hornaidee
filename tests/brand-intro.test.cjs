const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')
const source = fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8')

function setup({ seen = false, blocked = false, fail = false, stalled = false, page = 'home', storage, observe = false, reduced = false } = {}) {
  const records = [], timers = [], events = []
  const listeners = new Map(), watched = []
  const motionListeners = new Set()
  const preference = {
    matches: reduced,
    addEventListener(_, fn) { motionListeners.add(fn) },
    removeEventListener(_, fn) { motionListeners.delete(fn) },
  }
  const intro = {
    setAttribute() {},
    remove() { this.removed = true },
    animate(frames, timing) {
      records.push({ frames, timing })
      const finished = stalled ? new Promise(() => {}) : fail ? Promise.reject(Error('cancelled')) : Promise.resolve()
      return { finished, cancel() {} }
    },
  }
  const content = { inert: false }
  const html = { dataset: {} }
  const reveal = { dataset: { reveal: 'up' } }
  const document = {
    documentElement: html,
    body: { dataset: { page }, children: [content], appendChild(node) { node.mounted = true } },
    getElementById: id => id === 'info-dialog' ? {} : null,
    createElement: () => intro,
    querySelectorAll: () => [reveal],
    addEventListener(type, fn) { listeners.set(type, fn) },
    dispatchEvent(e) { events.push(e.type); listeners.get(e.type)?.(e) },
  }
  const sandbox = {
    document, URLSearchParams, Event, location: { search: '' }, addEventListener() {}, removeEventListener() {},
    matchMedia: () => preference,
    setTimeout(fn, ms) { timers.push({ fn, ms }); return timers.length }, clearTimeout() {},
    sessionStorage: storage || {
      getItem() { if (blocked) throw Error('blocked'); return seen ? '1' : null },
      setItem(k, v) { if (blocked) throw Error('blocked'); seen = v === '1' },
    },
  }
  if (observe) Object.assign(sandbox, {
    IntersectionObserver: class { observe(node) { watched.push({ node, introRemoved: intro.removed }) } disconnect() {} },
    MutationObserver: class { observe() {} },
  })
  vm.runInNewContext(source, sandbox)
  return {
    intro, content, html, records, timers, events, watched, reveal, seen: () => seen,
    reduceMotion() {
      preference.matches = true
      for (const fn of motionListeners) fn()
    },
  }
}

test('scroll reveals wait for the intro to finish', async () => {
  const p = setup({ observe: true })
  assert.equal(p.watched.length, 0)
  await new Promise(setImmediate)
  assert.equal(p.watched.length, 1)
  assert.equal(p.watched[0].introRemoved, true)
  assert.equal(p.reveal.dataset.revealState, 'pending')
  assert.equal(p.intro.removed, true)
})

test('intro fades once without movement, then releases content and remembers the visit', async () => {
  const p = setup()
  assert.equal(p.content.inert, true)
  await new Promise(setImmediate)
  assert.equal(p.intro.removed, true)
  assert.equal(p.content.inert, false)
  assert.equal(p.seen(), true)
  assert.equal(p.records.length, 1)
  assert.equal(p.records[0].timing.duration, 240)
  assert.equal(JSON.stringify(p.records[0].frames), '[{"opacity":1},{"opacity":0}]')
  assert.deepEqual(p.events, ['hornaidee:intro-done'])
})
test('completed visits skip intro', () => {
  const p = setup({ seen: true })
  assert.equal(p.intro.mounted, undefined)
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
test('blocked storage, cancelled animations, and the watchdog all release the page', async () => {
  const p = setup({ blocked: true, fail: true })
  await new Promise(setImmediate)
  assert.equal(p.intro.removed, true)
  assert.equal(p.content.inert, false)
  p.timers.find(t => t.ms === 500).fn()
  assert.equal(p.events.length, 1)

  const stalled = setup({ stalled: true })
  stalled.timers.find(t => t.ms === 500).fn()
  assert.equal(stalled.intro.removed, true)
  assert.equal(stalled.content.inert, false)
})

test('reduced motion skips the intro and immediately releases an active intro', () => {
  const initial = setup({ reduced: true, observe: true })
  assert.equal(initial.intro.mounted, undefined)
  assert.equal(initial.records.length, 0)
  assert.equal(initial.content.inert, false)
  assert.equal(initial.reveal.dataset.revealState, undefined)

  const active = setup({ stalled: true })
  assert.equal(active.content.inert, true)
  active.reduceMotion()
  assert.equal(active.intro.removed, true)
  assert.equal(active.content.inert, false)
})
