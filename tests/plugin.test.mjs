import assert from 'node:assert/strict'
import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import http from 'node:http'
import { fileURLToPath } from 'node:url'
import { CouponStore } from '../lib/store.js'
import plugin, { apply, createHandler } from '../lib/index.js'

const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'dsh-aliyun-coupon-test-'))
const pluginDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
let nowMs = Date.parse('2026-12-19T02:00:00+08:00')
const now = () => new Date(nowMs)
let queryMode = 'ok'
let queryCalls = 0
const stubQuery = async () => {
  queryCalls++
  if (queryMode === 'fail') throw Object.assign(new Error('Request was throttled.'), { code: 'Throttling.User' })
  return [
    { id: '1', no: 'COUPON-A', kind: '代金券', nominal: '300', balance: '214.0816151873', status: 'Available', statusLabel: '可用', expiryTime: '2027-03-31T23:59:59Z', products: '通用', scenarios: '全网自营', description: '' },
    { id: '2', no: 'COUPON-B', kind: '代金券', nominal: '50', balance: '12.30', status: 'Available', statusLabel: '可用', expiryTime: '2027-01-01T00:00:00Z', products: '通用', scenarios: '', description: '' },
    { id: '3', no: 'COUPON-C', kind: '代金券', nominal: '100', balance: '100', status: 'Expired', statusLabel: '已过期', expiryTime: '2026-01-01T00:00:00Z', products: '', scenarios: '', description: '' },
  ]
}
const store = new CouponStore({ stateDir: dir, env: {}, now, query: stubQuery })
const handler = createHandler({ store })
const server = http.createServer((req, res) => { void handler(req, res) })
await new Promise((resolve) => server.listen(0, '127.0.0.1', resolve))
const { port } = server.address()
const base = `http://127.0.0.1:${port}`

async function json(pathname, options = {}) {
  const response = await fetch(base + pathname, options)
  let body = null
  try { body = await response.json() } catch {}
  return { status: response.status, headers: response.headers, body }
}
function post(pathname, value, extra = {}) {
  return json(pathname, { method: 'POST', headers: { 'Content-Type': 'application/json', ...(extra.headers || {}) }, body: JSON.stringify(value), ...extra })
}

try {
  // Static widget script and baseline snapshot (exact screenshot values).
  const script = await fetch(base + '/aliyun-coupon/widget.js')
  assert.equal(script.status, 200)
  assert.match(script.headers.get('content-type'), /javascript/)
  assert.match(await script.text(), /dsh-aliyun-coupon-host/)
  const head = await fetch(base + '/aliyun-coupon/widget.js', { method: 'HEAD' })
  assert.equal(head.status, 200)
  assert.equal((await head.arrayBuffer()).byteLength, 0)

  // v0.10 static delivery: versioned runtime/CSS are immutable and compressed;
  // only allowlisted WebP stickers are exposed. No embedded payload in JS.
  const identityJs = await fetch(base + '/aliyun-coupon/widget.js?v=0.11.3', { headers: { 'Accept-Encoding': 'identity' } })
  assert.equal(identityJs.status, 200)
  assert.equal(identityJs.headers.get('content-encoding'), null)
  assert.equal(identityJs.headers.get('cache-control'), 'public, max-age=31536000, immutable')
  assert.equal(identityJs.headers.get('vary'), 'Accept-Encoding')
  const jsEtag = identityJs.headers.get('etag')
  assert.match(jsEtag, /^"[A-Za-z0-9_-]+"$/)
  const jsRaw = await identityJs.text()
  assert.equal(Buffer.byteLength(jsRaw), fs.statSync(path.join(pluginDir, 'lib', 'widget.js')).size)
  assert.equal(/data:image\/[a-z+]+;base64,[A-Za-z0-9+/=]{1000}/.test(jsRaw), false)
  assert.equal(jsRaw.includes('MASCOT_DATA_URI'), false)
  assert.ok(Buffer.byteLength(jsRaw) < 100_000)
  assert.match(jsRaw, /Aurora Glass/)
  const notModified = await fetch(base + '/aliyun-coupon/widget.js?v=0.11.3', { headers: { 'Accept-Encoding': 'identity', 'If-None-Match': jsEtag } })
  assert.equal(notModified.status, 304)
  assert.equal((await notModified.arrayBuffer()).byteLength, 0)
  const brJs = await fetch(base + '/aliyun-coupon/widget.js?v=0.11.3', { headers: { 'Accept-Encoding': 'br' } })
  assert.equal(brJs.headers.get('content-encoding'), 'br')
  assert.notEqual(brJs.headers.get('etag'), jsEtag)
  assert.ok(Number(brJs.headers.get('content-length')) < 25_000)
  assert.equal(await brJs.text(), jsRaw)
  const gzCss = await fetch(base + '/aliyun-coupon/widget.css?v=0.11.3', { headers: { 'Accept-Encoding': 'gzip' } })
  assert.equal(gzCss.status, 200)
  assert.match(gzCss.headers.get('content-type'), /^text\/css/)
  assert.equal(gzCss.headers.get('content-encoding'), 'gzip')
  assert.equal(gzCss.headers.get('cache-control'), 'public, max-age=31536000, immutable')
  const cssText = await gzCss.text()
  assert.match(cssText, /--panel-bg-color: rgba\(180, 205, 255, \.14\)/)
  assert.match(cssText, /--panel-filter: blur\(24px\) saturate\(160%\) brightness\(1\.08\)/)
  assert.match(cssText, /backdrop-filter: var\(--panel-filter\)/)
  assert.match(cssText, /@supports not \(\(backdrop-filter/)
  assert.ok(Buffer.byteLength(cssText) < 95_000)
  const bareCss = await fetch(base + '/aliyun-coupon/widget.css', { headers: { 'Accept-Encoding': 'identity' } })
  assert.equal(bareCss.headers.get('cache-control'), 'no-cache')
  assert.match(bareCss.headers.get('content-type'), /^text\/css/)
  for (const asset of ['peek-right.webp', 'peek-left.webp']) {
    const image = await fetch(base + '/aliyun-coupon/assets/' + asset + '?v=0.11.3')
    assert.equal(image.status, 200)
    assert.equal(image.headers.get('content-type'), 'image/webp')
    assert.equal(image.headers.get('content-encoding'), null)
    assert.equal(image.headers.get('cache-control'), 'public, max-age=31536000, immutable')
    const bytes = Buffer.from(await image.arrayBuffer())
    assert.equal(bytes.subarray(0, 4).toString('ascii'), 'RIFF')
    assert.equal(bytes.subarray(8, 12).toString('ascii'), 'WEBP')
    assert.ok(bytes.length < 40_000)
  }
  for (const bad of ['../package.json', '..%2F..%2Fpackage.json', 'peek-right.png', 'mascot.webp', 'unknown.webp', '']) {
    assert.equal((await fetch(base + '/aliyun-coupon/assets/' + bad)).status, 404, 'asset allowlist: ' + bad)
  }
  assert.equal((await fetch(base + '/aliyun-coupon/assets/peek-right.webp', { method: 'POST' })).status, 405)
  assert.equal((await fetch(base + '/aliyun-coupon/widget.css', { method: 'POST' })).status, 405)

  let res = await json('/aliyun-coupon/api/state')
  assert.equal(res.status, 200)
  assert.equal(res.headers.get('cache-control'), 'no-store')
  assert.equal(res.body.ok, true)
  assert.equal(res.body.view.mode, 'manual')
  assert.equal(res.body.view.balance, '214.0816151873')
  assert.equal(res.body.view.balanceDisplay, '214.08')
  assert.equal(res.body.view.nominal, '300')
  assert.equal(res.body.view.used, '85.9183848127')
  assert.equal(res.body.view.percent, '71.36')
  assert.equal(res.body.view.availableCount, 1)
  assert.equal(res.body.view.coupons[0].no, '941588330093')
  assert.equal(res.body.sync.configured, false)
  assert.equal(res.body.view.coupons[0].nominalDisplay, '300.00')
  assert.equal(res.body.pricing.schedule, 'deepseek-2026-09')
  assert.equal(res.body.pricing.timezone, 'Asia/Shanghai')
  assert.equal(res.body.pricing.phase, 'idle')
  assert.equal(res.body.pricing.summary, '闲时（便宜）')
  assert.equal(res.body.pricing.nextAt, '2026-12-21T01:00:00.000Z')
  assert.equal(res.body.pricing.countdownText, '55小时0分后转忙')

  // Unknown route and HTTP guards.
  assert.equal((await json('/aliyun-coupon/api/unknown')).status, 404)
  assert.equal((await json('/aliyun-coupon/api/manual')).status, 405)
  assert.equal((await post('/aliyun-coupon/api/refresh', {}, { headers: { 'Content-Type': 'text/plain' } })).status, 200)
  assert.equal((await json('/aliyun-coupon/api/state', { headers: { 'sec-fetch-site': 'cross-site' } })).status, 403)
  assert.equal((await json('/aliyun-coupon/api/state', { headers: { Origin: 'http://evil.example' } })).status, 403)
  assert.equal((await post('/aliyun-coupon/api/manual', { nominal: '300', balance: '1' }, { headers: { 'Content-Type': 'text/plain' } })).status, 415)
  assert.equal((await json('/aliyun-coupon/api/manual', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: '{oops' })).status, 400)

  // Manual edit uses exact decimal arithmetic and immediately changes the view.
  res = await post('/aliyun-coupon/api/manual', { nominal: '200', balance: '123.4500', couponNo: ' TEST-001 ' })
  assert.equal(res.body.ok, true)
  assert.equal(res.body.state.view.mode, 'manual')
  assert.equal(res.body.state.view.balance, '123.45')
  assert.equal(res.body.state.view.nominal, '200')
  assert.equal(res.body.state.view.used, '76.55')
  assert.equal(res.body.state.view.percent, '61.73')
  assert.equal(res.body.state.view.coupons[0].no, 'TEST-001')
  assert.equal(res.body.state.view.availableCount, 1)
  const savedManual = JSON.parse(fs.readFileSync(path.join(dir, 'state.json'), 'utf8'))
  assert.equal(savedManual.manual.coupons[0].balance, '123.45')

  // Invalid edits are rejected without overwriting the saved snapshot.
  res = await post('/aliyun-coupon/api/manual', { nominal: '100', balance: '100.0000000001' })
  assert.equal(res.body.ok, false)
  assert.equal(res.body.error.code, 'balance-exceeds-nominal')
  assert.equal(res.body.state.view.balance, '123.45')
  res = await post('/aliyun-coupon/api/manual', { nominal: '0', balance: '0' })
  assert.equal(res.body.error.code, 'invalid-nominal')
  res = await post('/aliyun-coupon/api/manual', { nominal: '100', balance: '1e2' })
  assert.equal(res.body.error.code, 'invalid-balance')

  // Refresh without credentials is a clear, non-fatal error; the manual view survives.
  queryMode = 'ok'
  res = await post('/aliyun-coupon/api/refresh', {})
  assert.equal(res.body.ok, false)
  assert.equal(res.body.error.code, 'not-configured')
  assert.equal(res.body.state.view.mode, 'manual')

  // Credential validation and local storage. Secrets never appear in responses.
  res = await post('/aliyun-coupon/api/config', { accessKeyId: 'short', accessKeySecret: 'x' })
  assert.equal(res.body.ok, false)
  res = await post('/aliyun-coupon/api/config', { accessKeyId: 'testaccesskeyid123456', accessKeySecret: 'testsecret12345678' })
  assert.equal(res.body.ok, true)
  assert.equal(res.body.state.sync.configured, true)
  assert.equal(res.body.state.sync.source, 'file')
  assert.equal(res.body.state.sync.maskedAccessKeyId, 'test****3456')
  assert.equal(JSON.stringify(res.body).includes('testsecret12345678'), false)
  const config = JSON.parse(fs.readFileSync(path.join(dir, 'config.json'), 'utf8'))
  assert.equal(config.accessKeySecret, 'testsecret12345678')

  // A successful refresh switches to live data; expired coupons are excluded from totals.
  res = await post('/aliyun-coupon/api/refresh', {})
  assert.equal(res.body.ok, true)
  assert.equal(queryCalls, 1)
  assert.equal(res.body.state.view.mode, 'live')
  assert.equal(res.body.state.view.sourceLabel, '阿里云 BSS')
  assert.equal(res.body.state.view.balance, '226.3816151873')
  assert.equal(res.body.state.view.nominal, '350')
  assert.equal(res.body.state.view.used, '123.6183848127')
  assert.equal(res.body.state.view.percent, '64.68')
  assert.equal(res.body.state.view.couponCount, 3)
  assert.equal(res.body.state.view.availableCount, 2)
  assert.equal(res.body.state.view.coupons[2].statusLabel, '已过期')
  assert.equal(res.body.state.view.asOf, now().toISOString())

  // A failed refresh keeps the last good live values and reports a shaped error.
  queryMode = 'fail'
  res = await post('/aliyun-coupon/api/refresh', {})
  assert.equal(res.body.ok, false)
  assert.equal(res.body.error.code, 'Throttling.User')
  assert.match(res.body.error.hint, /稍后再试/)
  assert.equal(res.body.state.view.mode, 'live')
  assert.equal(res.body.state.view.balance, '226.3816151873')
  assert.equal(res.body.state.sync.lastError.code, 'Throttling.User')
  assert.equal(JSON.stringify(res.body).includes('testsecret12345678'), false)

  // After the 30-second TTL (and the 60-second error backoff), a GET retries in the background.
  queryMode = 'ok'
  nowMs += 61000
  const before = queryCalls
  res = await json('/aliyun-coupon/api/state')
  assert.equal(res.body.view.mode, 'live')
  await new Promise((resolve) => setTimeout(resolve, 25))
  assert.equal(queryCalls, before + 1)
  res = await json('/aliyun-coupon/api/state')
  assert.equal(res.body.sync.lastError, null)

  // Manual edit wins over the cached live result until the next successful refresh.
  res = await post('/aliyun-coupon/api/manual', { nominal: '300', balance: '200.50', couponNo: 'MANUAL-1' })
  assert.equal(res.body.state.view.mode, 'manual')
  assert.equal(res.body.state.view.balance, '200.5')
  assert.equal(res.body.state.view.percent, '66.83')

  // Clearing the file config removes the cached live view and returns to the manual snapshot.
  res = await post('/aliyun-coupon/api/config', { clear: true })
  assert.equal(res.body.ok, true)
  assert.equal(res.body.state.sync.configured, false)
  assert.equal(res.body.state.view.mode, 'manual')
  assert.equal(res.body.state.view.balance, '200.5')
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dir, 'config.json'), 'utf8')), {})

  // Environment credentials take precedence and lock UI writes.
  const envStore = new CouponStore({
    stateDir: dir,
    env: { ALIBABA_CLOUD_ACCESS_KEY_ID: 'envaccesskeyid123456', ALIBABA_CLOUD_ACCESS_KEY_SECRET: 'envsecret12345678' },
    now,
    query: stubQuery,
  })
  const envState = envStore.buildClientState()
  assert.equal(envState.sync.configured, true)
  assert.equal(envState.sync.source, 'env')
  assert.equal(envState.sync.lockedByEnv, true)
  assert.equal(JSON.stringify(envState).includes('envsecret12345678'), false)
  const locked = await envStore.saveConfig({ accessKeyId: 'whatever123456789012', accessKeySecret: 'whateversecret12345' })
  assert.equal(locked.ok, false)
  assert.equal(locked.error.code, 'env-locked')

  // In DSH Desktop/Web the host supplies the official ctx.credentials service.
  // AK/SK are written there, never echoed, and our fallback config file stays empty.
  const vault = new Map()
  const credentialService = {
    async resolve(ref) { return vault.has(ref) ? { value: vault.get(ref), source: 'stored' } : undefined },
    async set(ref, value) { vault.set(ref, value) },
    async unset(ref) { vault.delete(ref) },
  }
  const dshDir = path.join(dir, 'dsh-credentials-state')
  const dshStore = new CouponStore({ stateDir: dshDir, env: {}, now, query: stubQuery, credentialService })
  await dshStore.loadServiceCredentials()
  assert.equal(dshStore.buildClientState().sync.credentialBackend, 'dsh')
  assert.equal(dshStore.buildClientState().sync.configured, false)
  let saved = await dshStore.saveConfig({ accessKeyId: 'dshaccesskey12345678', accessKeySecret: 'dshsecret1234567890' })
  assert.equal(saved.ok, true)
  assert.equal(saved.state.sync.configured, true)
  assert.equal(saved.state.sync.source, 'dsh')
  assert.equal(saved.state.sync.maskedAccessKeyId, 'dsha****5678')
  assert.equal(vault.get('DSH_ALIYUN_COUPON_AK'), 'dshaccesskey12345678')
  assert.equal(vault.get('DSH_ALIYUN_COUPON_SK'), 'dshsecret1234567890')
  assert.equal(JSON.stringify(saved).includes('dshsecret1234567890'), false)
  assert.deepEqual(JSON.parse(fs.readFileSync(path.join(dshDir, 'config.json'), 'utf8')), {})
  const dshRefreshed = await dshStore.refresh()
  assert.equal(dshRefreshed.ok, true)
  assert.equal(dshRefreshed.state.view.mode, 'live')
  assert.equal(JSON.stringify(dshRefreshed).includes('dshsecret1234567890'), false)
  // Blank fields keep already stored sides, so rotating one half is possible.
  saved = await dshStore.saveConfig({ accessKeyId: 'rotatedaccesskey9999', accessKeySecret: '' })
  assert.equal(saved.ok, true)
  assert.equal(vault.get('DSH_ALIYUN_COUPON_AK'), 'rotatedaccesskey9999')
  assert.equal(vault.get('DSH_ALIYUN_COUPON_SK'), 'dshsecret1234567890')
  saved = await dshStore.saveConfig({ clear: true })
  assert.equal(saved.ok, true)
  assert.equal(saved.state.sync.configured, false)
  assert.equal(saved.state.view.mode, 'manual')
  assert.equal(vault.size, 0)

  // Bundle entry shape: injection row is registered synchronously, before webServer arrives.
  assert.equal(plugin.name, 'aliyun-coupon-widget')
  assert.equal(plugin.apply, apply)
  const injectedListeners = []
  const routes = []
  const tapped = []
  const disposersCalled = []
  const fakeRoot = {
    effect(factory) { factory(); return () => {} },
    on(event, listener) { if (event === 'webserver/index-inject') injectedListeners.push(listener); return () => disposersCalled.push('inject') },
    inject(deps, callback) {
      if (deps.includes('dshGo')) return
      assert.deepEqual(deps, ['webServer', 'connection', 'credentials'])
      callback({
        webServer: {
          register(route) { routes.push(route); return () => disposersCalled.push(route.path) },
          tapIndex(tap) { tapped.push(tap); return () => disposersCalled.push('tapIndex') },
        },
        get() { return undefined },
        credentials: {},
        on() { return () => {} },
        effect(factory) { factory(); return () => {} },
      })
    },
  }
  apply(fakeRoot, { stateDir: path.join(dir, 'apply-state'), turnRefreshDelayMs: 10 })
  const table = []
  for (const listener of injectedListeners) listener(table)
  for (const listener of injectedListeners) listener(table)
  assert.equal(injectedListeners.length, 1)
  assert.equal(table.length, 1)
  assert.equal(table[0].kind, 'script')
  assert.equal(table[0].placement, 'body')
  assert.match(table[0].text, /\/aliyun-coupon\/widget\.js/)
  assert.equal(table[0].text.includes('</script>'), false)
  assert.deepEqual(routes.map((r) => r.path).sort(), [
    '/aliyun-coupon/api/config',
    '/aliyun-coupon/api/manual',
    '/aliyun-coupon/api/refresh',
    '/aliyun-coupon/api/state',
    '/aliyun-coupon/assets/peek-left.webp',
    '/aliyun-coupon/assets/peek-right.webp',
    '/aliyun-coupon/widget.css',
    '/aliyun-coupon/widget.js',
  ])
  assert.match(tapped[0]('<html><body><main>app</main></body></html>'), /<script async src="\/aliyun-coupon\/widget\.js\?v=0\.11\.3"/)
  const injectedOnce = tapped[0]('<body><script src="/aliyun-coupon/widget.js"></script></body>')
  assert.equal(injectedOnce.match(/aliyun-coupon\/widget\.js/g).length, 1)

  // Turn-end auto refresh: session/event turn/end is debounced, resolves the
  // host credential service, calls BSS through the store, and writes live data.
  // Other session events do nothing. No browser poll is involved here.
  const autoCalls = []
  const autoListeners = []
  const autoCred = {
    async resolve(ref) {
      if (ref === 'DSH_ALIYUN_COUPON_AK') return { value: 'turnaccesskey12345678' }
      if (ref === 'DSH_ALIYUN_COUPON_SK') return { value: 'turnsecret1234567890' }
      return undefined
    },
    async set() {},
    async unset() {},
  }
  const autoRoot = {
    effect(factory) { factory(); return () => {} },
    on() { return () => {} },
    inject(deps, callback) {
      if (deps.includes('dshGo')) return
      callback({
        webServer: { register() { return () => {} }, tapIndex() { return () => {} } },
        get() { return undefined },
        credentials: autoCred,
        on(event, listener) { if (event === 'session/event') autoListeners.push(listener); return () => {} },
        effect(factory) { factory(); return () => {} },
      })
    },
  }
  apply(autoRoot, {
    stateDir: path.join(dir, 'auto-refresh-state'),
    turnRefreshDelayMs: 25,
    query: async (creds) => {
      autoCalls.push({ id: creds.accessKeyId })
      return [
        { id: '1', no: 'AUTO-1', kind: '代金券', nominal: '300', balance: '199.5', status: 'Available', statusLabel: '可用', expiryTime: null, products: '通用', scenarios: '', description: '' },
      ]
    },
  })
  assert.equal(autoListeners.length, 1)
  autoListeners[0]({ id: 's1' }, { type: 'assistant/message', data: {} })
  autoListeners[0]({ id: 's1' }, { type: 'turn/start', data: {} })
  await new Promise((resolve) => setTimeout(resolve, 50))
  assert.equal(autoCalls.length, 0)
  // Two turn/end events inside the debounce window produce one BSS refresh.
  autoListeners[0]({ id: 's1' }, { type: 'turn/end', data: {} })
  await new Promise((resolve) => setTimeout(resolve, 8))
  autoListeners[0]({ id: 's2' }, { type: 'turn/end', data: {} })
  await new Promise((resolve) => setTimeout(resolve, 90))
  assert.equal(autoCalls.length, 1)
  assert.equal(autoCalls[0].id, 'turnaccesskey12345678')
  const autoState = JSON.parse(fs.readFileSync(path.join(dir, 'auto-refresh-state', 'state.json'), 'utf8'))
  assert.equal(autoState.active, 'live')
  assert.equal(autoState.live.coupons[0].balance, '199.5')

  // Completed-turn chime signal: a monotonic sequence plus timestamp is exposed
  // through the ordinary local state poll, independent of BSS credentials.
  const signalStore = new CouponStore({ stateDir: path.join(dir, 'sound-signal-state'), now })
  assert.equal(signalStore.buildClientState().sync.turnSeq, 0)
  assert.equal(signalStore.buildClientState().sync.lastTurnEndAt, null)
  assert.deepEqual(signalStore.noteTurnEnd(), { seq: 1, at: now().toISOString() })
  signalStore.noteTurnEnd()
  assert.equal(signalStore.buildClientState().sync.turnSeq, 2)
  assert.equal(signalStore.buildClientState().sync.lastTurnEndAt, now().toISOString())

  console.log('plugin.test.mjs OK')
} finally {
  await new Promise((resolve) => server.close(resolve))
  fs.rmSync(dir, { recursive: true, force: true })
}
