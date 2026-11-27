const test = require('node:test')
const assert = require('node:assert/strict')
const fs = require('node:fs')
const vm = require('node:vm')
const path = require('node:path')

function setup({ user = { id: 'session-uuid' }, respond = () => ({ data: null, error: null }) } = {}) {
  const calls = []
  const client = { from(table) {
    const call = { table, filters: [], orders: [] }
    calls.push(call)
    const query = {
      select(columns) { call.columns = columns; return this },
      eq(name, value) { call.filters.push([name, value]); return this },
      order(name, options) { call.orders.push([name, options]); return this },
      range(from, to) { call.range = [from, to]; return this },
      insert(payload) { call.action = 'insert'; call.payload = payload; return this },
      upsert(payload, options) { call.action = 'upsert'; call.payload = payload; call.options = options; return this },
      delete() { call.action = 'delete'; return this },
      maybeSingle() { call.single = true; return this },
      single() { call.single = true; return this },
      then(resolve, reject) { return Promise.resolve(respond(call)).then(resolve, reject) },
    }
    return query
  } }
  const ctx = {}
  vm.createContext(ctx)
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'member-data.js'), 'utf8'), ctx)
  return { api: ctx.Hornaidee.createMemberData(client, async () => user), calls }
}

test('review ownership comes from session; only canonical columns reach the database', async () => {
  const { api, calls } = setup({ respond: () => ({ data: { id: 7 }, error: null }) })
  await api.submitReview({ userId: 'forged-id', dormId: 'room', rating: 4, title: ' title ', body: ' body ', experienceConfirmed: true })
  assert.deepEqual(JSON.parse(JSON.stringify(calls[0].payload)), {
    user_id: 'session-uuid', dorm_id: 'room', rating: 4, title: 'title', body: 'body', experience_confirmed: true,
  })
  assert.equal(calls[0].table, 'reviews')
})

test('signed-out and invalid reviews never create a database request', async () => {
  const out = setup({ user: null })
  await assert.rejects(out.api.submitReview({}), /เข้าสู่ระบบ/)
  assert.equal(out.calls.length, 0)
  const ctx = setup()
  for (const patch of [{ rating: 0 }, { rating: 1.5 }, { rating: 6 }, { body: ' ' }, { body: 'x'.repeat(10001) }, { title: 'x'.repeat(201) }, { experienceConfirmed: false }]) {
    await assert.rejects(ctx.api.submitReview({ dormId: 'room', rating: 5, body: 'ok', experienceConfirmed: true, ...patch }))
  }
  assert.equal(ctx.calls.length, 0)
})

test('own review IDs are scoped to the signed-in member and selected dorm', async () => {
  const guest = setup({ user: null })
  assert.equal((await guest.api.getOwnReviewIds('room')).length, 0)
  assert.equal(guest.calls.length, 0)
  const { api, calls } = setup({ respond: call => ({ data: call.range[0] === 0 ? [{ id: 7 }] : [], error: null }) })
  assert.deepEqual(Array.from(await api.getOwnReviewIds('room')), ['7'])
  for (const call of calls) {
    assert.equal(call.columns, 'id')
    assert.deepEqual(call.filters, [['user_id', 'session-uuid'], ['dorm_id', 'room']])
  }
})

test('review deletion requires a member and confirms absence using the same ID and owner filters', async () => {
  const out = setup({ user: null })
  await assert.rejects(out.api.deleteReview('7'), /เข้าสู่ระบบ/)
  assert.equal(out.calls.length, 0)
  const { api, calls } = setup()
  await assert.rejects(api.deleteReview('invalid'), /รหัสรีวิว/)
  await api.deleteReview('7')
  assert.equal(calls[0].action, 'delete')
  assert.equal(calls[1].columns, 'id')
  for (const call of calls) {
    assert.equal(call.table, 'reviews')
    assert.deepEqual(call.filters, [['user_id', 'session-uuid'], ['id', '7']])
  }
  const unchanged = setup({ respond: () => ({ data: { id: 7 }, error: null }) })
  await assert.rejects(unchanged.api.deleteReview('7'), /ยืนยัน/)
})

test('favorites are idempotent and confirmed after persistence, scoped to the session UUID', async () => {
  let saved = false
  const { api, calls } = setup({ respond: call => {
    if (call.action) { saved = call.action === 'upsert'; return { error: null } }
    return { data: saved ? { dorm_id: 'room' } : null, error: null }
  } })
  assert.equal(await api.setFavorite('room', true), true)
  assert.equal(await api.setFavorite('room', true), true)
  assert.equal(await api.setFavorite('room', false), false)
  assert.equal(calls[0].options.ignoreDuplicates, true)
  assert.equal(calls[0].options.onConflict, 'user_id,dorm_id')
  for (const call of calls.filter(c => !c.payload)) assert.ok(call.filters.some(([key, value]) => key === 'user_id' && value === 'session-uuid'))
})

test('favorite failures never report a successful state change', async () => {
  const bad = setup({ respond: () => ({ error: new Error('RLS denied') }) })
  await assert.rejects(bad.api.setFavorite('room', true), /RLS denied/)
  const unconfirmed = setup()
  await assert.rejects(unconfirmed.api.setFavorite('room', true), /ยืนยัน/)
})

test('profile activity loads all server-limited pages and scopes both collections', async () => {
  const { api, calls } = setup({ respond: call => {
    const offset = call.range[0]
    return { data: offset === 0 ? (call.table === 'reviews' ? [{ id: 1 }, { id: 2 }] : [{ dorm_id: 'one' }]) : [], error: null }
  } })
  const data = await api.getMyActivity()
  assert.equal(data.reviews.length, 2)
  assert.equal(data.favorites.length, 1)
  for (const call of calls) assert.deepEqual(call.filters, [['user_id', 'session-uuid']])
  assert.deepEqual(calls.filter(c => c.table === 'reviews').map(c => c.range[0]), [0, 2])
})

test('review migration drops only rental review gates and the schema retains ownership and favorites policies', () => {
  const root = path.join(__dirname, '..')
  const schema = fs.readFileSync(path.join(root, 'supabase-schema.sql'), 'utf8')
  const migration = fs.readFileSync(path.join(root, 'supabase/migrations/202611180003_merge_housing_places.sql'), 'utf8')
  const reviewMigration = fs.readFileSync(path.join(root, 'supabase/migrations/202611190001_open_reviews_for_all_dorms.sql'), 'utf8')
  assert.doesNotMatch(schema, /create table if not exists public\.housing_places/)
  for (const action of ['insert', 'update']) {
    assert.match(reviewMigration, new RegExp('drop policy if exists reviews_rental_listing_' + action + ' on public\\.reviews;'))
    assert.doesNotMatch(schema, new RegExp('create policy reviews_rental_listing_' + action))
    assert.match(schema, new RegExp('create policy reviews_' + action + '_own'))
  }
  const favorite = /create policy favorites_rental_listing_insert[^;]+;/
  assert.equal(schema.match(favorite)?.[0].replace(/\r\n/g, '\n'), migration.match(favorite)?.[0].replace(/\r\n/g, '\n'))
  assert.ok(schema.match(favorite))
  assert.doesNotMatch(reviewMigration, /public\.favorites|disable row level security/)
})
