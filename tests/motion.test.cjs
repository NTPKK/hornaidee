const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const path = require('node:path')
const vm = require('node:vm')

function page({ reduced = false, query = '', saved, storageBlocked = false, unsupported = false } = {}) {
  const listeners = []
  const records = []
  const targets = []
  const watched = new Set()
  const attrs = {}
  const header = { innerHTML: '' }
  let intersect, mutated
  const motionListeners = []
  const preference = { matches: reduced, addEventListener(_, fn) { motionListeners.push(fn) } }
  const toggle = { setAttribute(k, v) { attrs[k] = v } }
  const html = { dataset: {} }
  function target() {
    const node = {
      dataset: { reveal: 'up' },
      parentElement: { children: targets },
      hasAttribute(name) { return name === 'data-reveal' },
      animate(frames, timing) {
        const animation = { cancel() { this.cancelled = true; this.oncancel?.() } }
        records.push({ node, frames, timing, animation })
        return animation
      },
    }
    targets.push(node)
    return node
  }
  const first = target()
  const document = {
    documentElement: html,
    body: { dataset: { page: 'home' } },
    getElementById(id) { return id === 'info-dialog' ? {} : id === 'header' ? header : null },
    querySelector(selector) { return selector === '.motion-toggle' ? toggle : null },
    querySelectorAll(selector) {
      return selector === '[data-reveal-state="pending"]' ? targets.filter(node => node.dataset.revealState === 'pending') : targets
    },
    addEventListener(type, fn) { if (type === 'click') listeners.push(fn) },
  }
  const sandbox = {
    document, URLSearchParams, location: { search: query },
    matchMedia: query => query.includes('prefers-reduced-motion') ? preference : { matches: false },
    sessionStorage: {
      getItem() { if (storageBlocked) throw Error('blocked'); return saved },
      setItem(_, value) { if (storageBlocked) throw Error('blocked'); saved = value },
    },
    IntersectionObserver: class {
      constructor(fn) { intersect = fn }
      observe(node) { watched.add(node) }
      unobserve(node) { watched.delete(node) }
      disconnect() { watched.clear() }
    },
    MutationObserver: class {
      constructor(fn) { mutated = fn }
      observe() {}
      disconnect() {}
    },
  }
  if (unsupported) sandbox.IntersectionObserver = undefined
  vm.runInNewContext(fs.readFileSync(path.join(__dirname, '..', 'script.js'), 'utf8'), sandbox)
  return {
    html, header, attrs, watched, records, first, targets, target,
    reveal(node = first) { intersect([{ target: node, isIntersecting: true }]) },
    click() { for (const fn of listeners) fn({ target: { closest: selector => selector === '.motion-toggle' ? toggle : null } }) },
    mutate() { mutated() },
    reduceMotion() {
      preference.matches = true
      for (const fn of motionListeners) fn()
    },
  }
}

test('old site overrides do not disable scroll reveals when the system allows motion', () => {
  const p = page({ saved: 'reduced', query: '?motion=reduced' })
  assert.equal(p.html.dataset.motion, 'full')
  assert.ok(p.watched.has(p.first))
  assert.equal(p.first.dataset.revealState, 'pending')
  p.reveal()
  assert.equal(p.first.dataset.revealState, 'running')
  p.records[0].animation.onfinish()
  assert.equal(p.first.dataset.revealState, 'done')
})

test('the system preference keeps reveal content visible and cancels motion already in progress', () => {
  const initial = page({ reduced: true, saved: 'full', query: '?motion=full' })
  assert.equal(initial.html.dataset.motion, 'reduced')
  assert.equal(initial.first.dataset.revealState, undefined)
  assert.equal(initial.watched.size, 0)

  const active = page()
  const pending = active.target()
  active.mutate()
  active.reveal()
  active.reduceMotion()
  assert.equal(active.html.dataset.motion, 'reduced')
  assert.equal(active.watched.size, 0)
  assert.equal(active.records[0].animation.cancelled, true)
  assert.equal(pending.dataset.revealState, 'done')
})

test('the shared header contains profile navigation without a motion switch', () => {
  const p = page()
  assert.match(p.header.innerHTML, /header-avatar/)
  assert.doesNotMatch(p.header.innerHTML, /motion-toggle|aria-pressed/)
})

test('new async cards are observed once, staggered, and finished transforms are released', () => {
  const p = page({ saved: 'full' })
  p.reveal()
  const next = p.target()
  p.mutate()
  assert.ok(p.watched.has(next))
  assert.equal(next.dataset.revealState, 'pending')
  assert.equal(p.watched.has(p.first), false)
  p.reveal(next)
  assert.equal(p.records[1].timing.delay, 90)
  assert.equal(p.records[1].timing.fill, 'backwards')
  p.mutate()
  assert.equal(p.watched.size, 0)
})

test('unsupported animation observation leaves content visible without a switch', () => {
  const p = page({ unsupported: true, storageBlocked: true })
  assert.equal(p.html.dataset.motion, 'full')
  assert.equal(p.first.dataset.revealState, undefined)
  assert.equal(p.records.length, 0)
  assert.doesNotMatch(p.header.innerHTML, /motion-toggle/)
})
