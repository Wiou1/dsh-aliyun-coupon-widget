// dsh-aliyun-coupon-widget — host half.
//
// Like dsh-whale-widget, this is a standard DSH bundle plugin which exposes
// its own small loopback-only HTTP surface and injects a self-contained browser
// widget. It therefore works in both DSH Desktop (static app shell, structured
// webserver/index-inject rows) and DSH Web (tapIndex).

import fs from 'node:fs'
import path from 'node:path'
import { createHash } from 'node:crypto'
import { brotliCompressSync, gzipSync, constants as zlibConstants } from 'node:zlib'
import { fileURLToPath } from 'node:url'
import { CouponStore, VERSION } from './store.js'
import {
  NATIVE_ACCESS_PANEL_ID,
  NATIVE_CHIME_ID,
  NATIVE_PANEL_ID,
  NATIVE_STRIP_ID,
  nativeAccessData,
  nativeAccessView,
  nativePanelData,
  nativePanelView,
  nativeStripValue,
} from './native.js'
import { NATIVE_CHIME_MIME, nativeChimeWav } from './native-audio.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const PREFIX = '/aliyun-coupon'
const WIDGET_PATH = `${PREFIX}/widget.js`
const WIDGET_CSS_PATH = `${PREFIX}/widget.css`
const ASSET_PREFIX = `${PREFIX}/assets/`
const API = `${PREFIX}/api`
const MAX_BODY_BYTES = 64 * 1024
const RUNTIME_ASSETS = Object.freeze({
  'peek-right.webp': 'image/webp',
  'peek-left.webp': 'image/webp',
})

const LOADER = '(function(){try{var d=document.body||document.documentElement;if(!d)return;' +
  "if(document.querySelector('script[data-dsh-acw]'))return;" +
  "var s=document.createElement('script');s.src='" + WIDGET_PATH + "?v=" + VERSION + "';" +
  's.async=true;s.dataset.dshAcw="1";s.onerror=function(){};d.appendChild(s)' +
  '}catch(e){}})()'

function isLoopbackHostname(hostname) {
  const h = String(hostname || '').toLowerCase().replace(/^\[/, '').replace(/\]$/, '')
  if (!h) return false
  if (h === 'localhost' || h.endsWith('.localhost')) return true
  if (h === '::1') return true
  const m = /^(\d{1,3})\.(\d{1,3})\.(\d{1,3})\.(\d{1,3})$/.exec(h)
  if (!m) return false
  return Number(m[1]) === 127 && [m[2], m[3], m[4]].every((x) => Number(x) <= 255)
}

function isLoopbackAddress(address) {
  let a = String(address || '').toLowerCase()
  if (a.startsWith('::ffff:')) a = a.slice(7)
  return a === '::1' || isLoopbackHostname(a)
}

/**
 * Requests must arrive over loopback with a loopback Host, must not be marked
 * cross-site, and an Origin header (when present) must match Host. When the
 * host provides its own browser trust fence, defer to it as well.
 */
function isTrustedRequest(req, ctx) {
  try {
    const socketAddress = req.socket?.remoteAddress || req.connection?.remoteAddress || ''
    if (!isLoopbackAddress(socketAddress)) return false
    const headers = req.headers || {}
    let hostUrl
    try {
      hostUrl = new URL('http://' + String(headers.host || ''))
    } catch {
      return false
    }
    if (!isLoopbackHostname(hostUrl.hostname)) return false
    if (String(headers['sec-fetch-site'] || '').toLowerCase() === 'cross-site') return false
    const origin = headers.origin
    if (typeof origin === 'string' && origin && origin !== 'null') {
      let originUrl
      try {
        originUrl = new URL(origin)
      } catch {
        return false
      }
      if (originUrl.host.toLowerCase() !== hostUrl.host.toLowerCase()) return false
    }
    let conn = null
    try {
      conn = ctx.get('connection') || ctx.connection
    } catch {
      conn = null
    }
    if (conn && typeof conn.requestRejection === 'function') {
      const code = conn.requestRejection(req)
      if (code !== undefined && code !== null && code !== false) return false
    }
    return true
  } catch {
    return false
  }
}

function sendJson(req, res, status, body, extraHeaders = {}) {
  if (res.writableEnded) return
  const text = JSON.stringify(body)
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store',
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer',
    'Content-Length': String(Buffer.byteLength(text)),
    ...extraHeaders,
  })
  res.end(req.method === 'HEAD' ? undefined : text)
}

async function readJsonBody(req) {
  const chunks = []
  let size = 0
  for await (const chunk of req) {
    size += chunk.length
    if (size > MAX_BODY_BYTES) {
      throw Object.assign(new Error('请求内容过大'), { code: 'too-large', status: 413 })
    }
    chunks.push(chunk)
  }
  if (chunks.length === 0) return {}
  const text = Buffer.concat(chunks).toString('utf8').trim()
  if (!text) return {}
  try {
    const parsed = JSON.parse(text)
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw Object.assign(new Error('请求内容必须是 JSON 对象'), { code: 'bad-body', status: 400 })
    }
    return parsed
  } catch (error) {
    if (error.status) throw error
    throw Object.assign(new Error('请求内容不是合法 JSON'), { code: 'bad-json', status: 400 })
  }
}

/**
 * Build the pure HTTP handler. Exported separately so it can be exercised
 * against a real loopback Node HTTP server without booting DSH.
 */
export function createHandler({ store, ctx = {}, widgetFile = path.join(HERE, 'widget.js'), assetsDir = path.join(HERE, '..', 'assets') }) {
  // Static bytes are immutable for the lifetime of a host process. Cache them
  // once (no readFileSync per poll/bubble) and use a content ETag for revalidation.
  const staticEntries = new Map()
  const staticEntry = (pathname, file, type) => {
    let entry = staticEntries.get(pathname)
    if (!entry) {
      const bytes = fs.readFileSync(file)
      entry = {
        bytes,
        type,
        etag: '"' + createHash('sha256').update(bytes).digest('base64url').slice(0, 16) + '"',
      }
      if (/^(?:application\/javascript|text\/css)\b/.test(type) && bytes.length >= 512) {
        entry.br = brotliCompressSync(bytes, { params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 9 } })
        entry.gz = gzipSync(bytes, { level: 9 })
      }
      staticEntries.set(pathname, entry)
    }
    return entry
  }
  const sendStatic = (req, res, entry, immutable) => {
    const accepted = String(req.headers?.['accept-encoding'] || '')
    const encoding = entry.br && /\bbr\b/i.test(accepted) ? 'br' : entry.gz && /\bgzip\b/i.test(accepted) ? 'gzip' : 'identity'
    const body = encoding === 'br' ? entry.br : encoding === 'gzip' ? entry.gz : entry.bytes
    const etag = encoding === 'identity' ? entry.etag : entry.etag.slice(0, -1) + '-' + encoding + '"'
    const headers = {
      'Content-Type': entry.type,
      'Cache-Control': immutable ? 'public, max-age=31536000, immutable' : 'no-cache',
      ETag: etag,
      Vary: 'Accept-Encoding',
      'X-Content-Type-Options': 'nosniff',
      'Referrer-Policy': 'no-referrer',
    }
    if (encoding !== 'identity') headers['Content-Encoding'] = encoding
    if (String(req.headers?.['if-none-match'] || '') === etag) {
      res.writeHead(304, headers)
      res.end()
      return
    }
    headers['Content-Length'] = String(body.length)
    res.writeHead(200, headers)
    res.end(req.method === 'HEAD' ? undefined : body)
  }
  return async function handle(req, res) {
    if (!isTrustedRequest(req, ctx)) {
      sendJson(req, res, 403, { ok: false, error: { code: 'forbidden', message: '仅允许来自本机 DSH 界面的请求' } })
      return
    }
    const url = new URL(req.url || '/', 'http://127.0.0.1')
    const pathname = url.pathname
    const method = String(req.method || 'GET').toUpperCase()

    try {
      if (pathname === WIDGET_PATH) {
        if (method !== 'GET' && method !== 'HEAD') {
          sendJson(req, res, 405, { ok: false, error: { code: 'method-not-allowed', message: '仅支持 GET' } }, { Allow: 'GET, HEAD' })
          return
        }
        sendStatic(req, res, staticEntry(pathname, widgetFile, 'application/javascript; charset=utf-8'), url.searchParams.get('v') === VERSION)
        return
      }

      if (pathname === WIDGET_CSS_PATH) {
        if (method !== 'GET' && method !== 'HEAD') {
          sendJson(req, res, 405, { ok: false, error: { code: 'method-not-allowed', message: '仅支持 GET' } }, { Allow: 'GET, HEAD' })
          return
        }
        sendStatic(req, res, staticEntry(pathname, path.join(HERE, 'widget.css'), 'text/css; charset=utf-8'), url.searchParams.get('v') === VERSION)
        return
      }

      if (pathname.startsWith(ASSET_PREFIX)) {
        if (method !== 'GET' && method !== 'HEAD') {
          sendJson(req, res, 405, { ok: false, error: { code: 'method-not-allowed', message: '仅支持 GET' } }, { Allow: 'GET, HEAD' })
          return
        }
        const name = pathname.slice(ASSET_PREFIX.length)
        if (!Object.hasOwn(RUNTIME_ASSETS, name)) {
          sendJson(req, res, 404, { ok: false, error: { code: 'not-found', message: '未知静态资源' } })
          return
        }
        sendStatic(req, res, staticEntry(pathname, path.join(assetsDir, name), RUNTIME_ASSETS[name]), url.searchParams.get('v') === VERSION)
        return
      }

      if (pathname === `${API}/state`) {
        if (method !== 'GET' && method !== 'HEAD') {
          sendJson(req, res, 405, { ok: false, error: { code: 'method-not-allowed', message: '仅支持 GET' } }, { Allow: 'GET, HEAD' })
          return
        }
        await store.loadServiceCredentials()
        store.maybeRefreshInBackground()
        sendJson(req, res, 200, store.buildClientState())
        return
      }

      if (pathname === `${API}/refresh`) {
        if (method !== 'POST') {
          sendJson(req, res, 405, { ok: false, error: { code: 'method-not-allowed', message: '仅支持 POST' } }, { Allow: 'POST' })
          return
        }
        const result = await store.refresh()
        sendJson(req, res, 200, result)
        return
      }

      if (pathname === `${API}/manual` || pathname === `${API}/config`) {
        if (method !== 'POST') {
          sendJson(req, res, 405, { ok: false, error: { code: 'method-not-allowed', message: '仅支持 POST' } }, { Allow: 'POST' })
          return
        }
        const contentType = String(req.headers?.['content-type'] || '').toLowerCase()
        if (!contentType.startsWith('application/json')) {
          sendJson(req, res, 415, { ok: false, error: { code: 'unsupported-media-type', message: '请使用 application/json' } })
          return
        }
        let body
        try {
          body = await readJsonBody(req)
        } catch (error) {
          sendJson(req, res, error.status || 400, { ok: false, error: { code: error.code || 'bad-body', message: error.message } })
          return
        }
        const result = pathname === `${API}/manual` ? store.saveManual(body) : await store.saveConfig(body)
        sendJson(req, res, 200, result)
        return
      }

      sendJson(req, res, 404, { ok: false, error: { code: 'not-found', message: '未知路由' } })
    } catch (error) {
      try {
        sendJson(req, res, 500, { ok: false, error: { code: 'internal-error', message: '挂件服务内部错误' } })
      } catch {
        // Response may already be closed by the client.
      }
    }
  }
}

function apply(root, config = {}) {
  const rowDisposers = []
  // One store is shared by the Web routes and the native DSH-go bridge. Both
  // surfaces then see the same cached balance, pricing clock and refresh
  // error without running two independent BSS clients.
  let sharedStore = null
  const credentialServiceFrom = (ctx) => {
    try {
      return ctx.credentials || (ctx && typeof ctx.get === 'function' ? ctx.get('credentials') : null)
    } catch {
      return null
    }
  }
  const storeFor = (ctx) => {
    const credentialService = credentialServiceFrom(ctx)
    if (!sharedStore) {
      sharedStore = new CouponStore({ stateDir: config.stateDir, env: process.env, credentialService, query: config.query })
    } else if (!sharedStore.credentialService && credentialService) {
      sharedStore.credentialService = credentialService
    }
    return sharedStore
  }
  root.effect(() => () => {
    for (const dispose of rowDisposers) {
      try {
        dispose()
      } catch {
        // Ignore disposal errors from a plugin being unloaded.
      }
    }
  })

  // Register this immediately: Desktop collects the injection table once at boot.
  rowDisposers.push(root.on('webserver/index-inject', (table) => {
    try {
      if (!Array.isArray(table)) return
      for (const row of table) {
        if (!row) continue
        if (row.kind === 'script-src' && row.src === WIDGET_PATH) return
        if (row.kind === 'script' && typeof row.text === 'string' && row.text.includes(WIDGET_PATH)) return
      }
      table.push({ kind: 'script', placement: 'body', text: LOADER })
    } catch {
      // A malformed host table must not crash the host.
    }
  }))

  root.inject(['webServer', 'connection', 'credentials'], (ctx) => {
    const store = storeFor(ctx)
    const handler = createHandler({ store, ctx, widgetFile: config.widgetFile })
    const disposers = []
    const addRoute = (pathname) => {
      const dispose = ctx.webServer.register({ kind: 'exact', path: pathname, handler })
      if (typeof dispose === 'function') disposers.push(dispose)
    }
    addRoute(WIDGET_PATH)
    addRoute(WIDGET_CSS_PATH)
    for (const asset of Object.keys(RUNTIME_ASSETS)) addRoute(`${ASSET_PREFIX}${asset}`)
    addRoute(`${API}/state`)
    addRoute(`${API}/refresh`)
    addRoute(`${API}/manual`)
    addRoute(`${API}/config`)

    // After every completed agent turn, ask the read-only BSS endpoint for a
    // fresh balance. A short debounce coalesces rapid adjacent turn/end events
    // (e.g. a subagent finishing right next to the main turn). The browser
    // widget polls the local cache every few seconds and then shows both the
    // new balance and any observed consumption bubble.
    let turnRefreshTimer = null
    let disposed = false
    const turnRefreshDelayMs = Number.isFinite(Number(config.turnRefreshDelayMs))
      ? Math.max(1, Number(config.turnRefreshDelayMs))
      : 1200
    const scheduleTurnRefresh = () => {
      if (disposed) return
      if (turnRefreshTimer) clearTimeout(turnRefreshTimer)
      turnRefreshTimer = setTimeout(async () => {
        turnRefreshTimer = null
        if (disposed) return
        try {
          await store.loadServiceCredentials()
          if (!store.resolveCredentials()) return
          await store.refresh()
        } catch {
          // A failed background refresh is recorded on the store and must
          // never disturb the agent turn that triggered it.
        }
      }, turnRefreshDelayMs)
      if (turnRefreshTimer && typeof turnRefreshTimer.unref === 'function') turnRefreshTimer.unref()
    }
    if (typeof ctx.on === 'function') {
      try {
        const disposeTurnListener = ctx.on('session/event', (session, event) => {
          try {
            if (event && event.type === 'turn/end') {
              store.noteTurnEnd()
              scheduleTurnRefresh()
            }
          } catch {
            // Event payloads are untrusted; never throw into the session bus.
          }
        })
        if (typeof disposeTurnListener === 'function') disposers.push(disposeTurnListener)
      } catch {
        // Older hosts without session/event still have the 30s TTL polling.
      }
    }

    if (typeof ctx.webServer.tapIndex === 'function') {
      const dispose = ctx.webServer.tapIndex((html) => {
        try {
          if (typeof html !== 'string' || html.includes(WIDGET_PATH)) return html
          const tag = `<script async src="${WIDGET_PATH}?v=${VERSION}" data-dsh-acw="1"></script>`
          if (html.includes('</body>')) return html.replace('</body>', tag + '</body>')
          return html + tag
        } catch {
          return html
        }
      })
      if (typeof dispose === 'function') disposers.push(dispose)
    }

    ctx.effect(() => () => {
      disposed = true
      if (turnRefreshTimer) {
        clearTimeout(turnRefreshTimer)
        turnRefreshTimer = null
      }
      for (const dispose of disposers) {
        try {
          dispose()
        } catch {
          // Ignore disposal errors.
        }
      }
    })
  })

  // Native DSH-go companion. Cordis only runs this callback on a host that
  // exposes ctx.dshGo; Desktop/Web hosts without the bridge are unaffected.
  root.inject(['dshGo'], (ctx) => {
    const store = storeFor(ctx)
    const nativeDisposers = []
    let disposed = false
    // DSH's credential service is async. Resolve once in the background; each
    // tick rebuilds from the store and therefore picks up the credentials.
    try {
      Promise.resolve(store.loadServiceCredentials()).catch(() => {})
    } catch {
      // The file/env fallback still works without a credential service.
    }
    const tickEverySecond = (emit, makeValue) => {
      let stopped = false
      const tick = () => {
        if (stopped || disposed) return
        try {
          if (store.resolveCredentials()) store.maybeRefreshInBackground()
          emit(makeValue(store.buildClientState()))
        } catch {
          // A feed must never throw into the app bridge or the agent turn.
        }
      }
      tick()
      const timer = setInterval(tick, 1000)
      if (timer && typeof timer.unref === 'function') timer.unref()
      return () => {
        stopped = true
        clearInterval(timer)
      }
    }
    const register = (dispose) => {
      if (typeof dispose === 'function') nativeDisposers.push(dispose)
    }
    try {
      register(ctx.dshGo.strip(NATIVE_STRIP_ID, (scope, emit, caps) => {
        const locale = caps && caps.locale
        return tickEverySecond(emit, (state) => nativeStripValue(state, locale))
      }))
      register(ctx.dshGo.panel(NATIVE_PANEL_ID, {
        view: (scope, caps) => nativePanelView(caps && caps.locale, caps && caps.features),
        data: (scope, emit, caps) => {
          const locale = caps && caps.locale
          return tickEverySecond(emit, (state) => nativePanelData(state, locale))
        },
        actions: {
          refresh: (scope, event) => {
            const en = String(event && event.locale || '').toLowerCase().startsWith('en')
            return {
              pending: { label: en ? 'Refreshing…' : '正在刷新余额', timeoutMs: 45_000 },
              result: async (signal) => {
                if (signal && signal.aborted) return { toast: en ? 'Cancelled' : '已取消刷新' }
                let result = null
                try {
                  result = await store.refresh()
                } catch {
                  result = null
                }
                if (signal && signal.aborted) return { toast: en ? 'Cancelled' : '已取消刷新' }
                const patch = nativePanelData(result && result.state ? result.state : store.buildClientState(), event && event.locale)
                if (result && result.ok) return { toast: en ? 'Balance refreshed' : '余额已刷新', patch }
                const code = result && result.error && result.error.code
                if (code === 'not-configured' || code === 'missing-credentials') {
                  return { toast: en ? 'Not connected · open AccessKey settings' : '尚未连接，请点「AccessKey 设置」', patch }
                }
                if (code === 'Throttling' || code === 'Throttling.User' || code === 'ServiceUnavailable') {
                  return { toast: en ? 'Busy right now · try again shortly' : '请求过于频繁，请稍后再试', patch }
                }
                return { toast: en ? 'Refresh failed · check network or RAM' : '刷新失败，请检查网络或只读授权', patch }
              },
            }
          },
          'open-access': () => ({ open: `panel:${NATIVE_ACCESS_PANEL_ID}` }),
          'test-sound': () => [{ type: 'audio', op: 'play', instance: 'coupon-chime', src: `media:${NATIVE_CHIME_ID}`, key: `preview-${Date.now()}` }],
        },
      }))
      // Native AccessKey page: every field goes straight to the shared store;
      // no browser, WebView or web widget is involved. The view is v2 only for
      // apps advertising form/textField components, with a v1 notice otherwise.
      let lastAccessSnapshot = ''
      const emitAccessState = (emit, locale) => {
        try {
          const value = nativeAccessData(store.buildClientState(), locale)
          const key = JSON.stringify(value)
          if (key === lastAccessSnapshot) return
          lastAccessSnapshot = key
          emit(value)
        } catch {
          // A status feed must never interfere with the configuration action.
        }
      }
      register(ctx.dshGo.panel(NATIVE_ACCESS_PANEL_ID, {
        view: (scope, caps) => nativeAccessView(caps && caps.locale, caps),
        data: (scope, emit, caps) => {
          const locale = caps && caps.locale
          emitAccessState(emit, locale)
          const timer = setInterval(() => { if (!disposed) emitAccessState(emit, locale) }, 1000)
          if (timer && typeof timer.unref === 'function') timer.unref()
          return () => clearInterval(timer)
        },
        actions: {
          'back-to-coupons': () => ({ open: `panel:${NATIVE_PANEL_ID}` }),
          'save-access-key': (scope, event) => {
            const locale = event && event.locale
            const en = String(locale || '').toLowerCase().startsWith('en')
            const raw = event && event.value && typeof event.value === 'object' ? event.value : {}
            const values = raw.values && typeof raw.values === 'object' ? raw.values : raw.data && typeof raw.data === 'object' ? raw.data : raw
            return {
              pending: { label: en ? 'Saving & verifying…' : '正在保存并验证', timeoutMs: 45_000 },
              result: async (signal) => {
                if (signal && signal.aborted) return { toast: en ? 'Cancelled' : '已取消' }
                const saved = await store.saveConfig({
                  accessKeyId: typeof values.accessKeyId === 'string' ? values.accessKeyId.trim() : '',
                  accessKeySecret: typeof values.accessKeySecret === 'string' ? values.accessKeySecret.trim() : '',
                })
                if (!saved || !saved.ok) {
                  const err = saved && saved.error ? saved.error : {}
                  const patch = nativeAccessData(saved && saved.state ? saved.state : store.buildClientState(), locale)
                  const message = en ? 'Could not save · check AccessKey format and permission' : `保存失败：${err.message || '请检查 AccessKey 格式'}`
                  return { toast: message.slice(0, 40), patch }
                }
                if (signal && signal.aborted) return { toast: en ? 'Saved; verification cancelled' : '凭据已保存，验证已取消' }
                let refreshed = null
                try {
                  refreshed = await store.refresh()
                } catch {
                  refreshed = null
                }
                const finalState = refreshed && refreshed.state ? refreshed.state : store.buildClientState()
                const patch = nativeAccessData(finalState, locale)
                if (refreshed && refreshed.ok) return { toast: en ? 'Saved & connected · balance verified' : '已保存并连接，余额验证成功', patch }
                const err = refreshed && refreshed.error ? refreshed.error : {}
                if (en) return { toast: 'Saved, but balance verification failed', patch }
                return { toast: ('凭据已保存，验证失败：' + (err.message || '请检查网络或只读授权')).slice(0, 40), patch }
              },
            }
          },
          'clear-access-key': async (scope, event) => {
            const locale = event && event.locale
            const en = String(locale || '').toLowerCase().startsWith('en')
            const sync = store.buildClientState().sync
            if (sync.lockedByEnv) return { toast: en ? 'Provided by environment · cannot clear here' : '当前由环境变量提供，手机端不能清除' }
            const cleared = await store.saveConfig({ clear: true })
            const patch = nativeAccessData(cleared && cleared.state ? cleared.state : store.buildClientState(), locale)
            if (cleared && cleared.ok) return { toast: en ? 'Credentials cleared · manual snapshot restored' : '已清除凭据，恢复手动快照', patch }
            return { toast: en ? 'Could not clear credentials' : '清除凭据失败', patch }
          },
        },
      }))
      register(ctx.dshGo.media(NATIVE_CHIME_ID, async () => ({ body: nativeChimeWav(), contentType: NATIVE_CHIME_MIME })))
    } catch {
      // A malformed/older bridge must not break the existing Web widget.
    }
    if (typeof ctx.effect === 'function') {
      ctx.effect(() => () => {
        disposed = true
        for (const dispose of nativeDisposers.splice(0)) {
          try {
            dispose()
          } catch {
            // Ignore disposal errors from an unloading plugin.
          }
        }
      })
    }
  })
}

const plugin = { name: 'aliyun-coupon-widget', apply }
export default plugin
export { apply }
