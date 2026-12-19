// dsh-aliyun-coupon-widget — host half.
//
// Like dsh-whale-widget, this is a standard DSH bundle plugin which exposes
// its own small loopback-only HTTP surface and injects a self-contained browser
// widget. It therefore works in both DSH Desktop (static app shell, structured
// webserver/index-inject rows) and DSH Web (tapIndex).

import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { CouponStore, VERSION } from './store.js'

const HERE = path.dirname(fileURLToPath(import.meta.url))
const PREFIX = '/aliyun-coupon'
const WIDGET_PATH = `${PREFIX}/widget.js`
const API = `${PREFIX}/api`
const MAX_BODY_BYTES = 64 * 1024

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
export function createHandler({ store, ctx = {}, widgetFile = path.join(HERE, 'widget.js') }) {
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
        const bytes = fs.readFileSync(widgetFile)
        res.writeHead(200, {
          'Content-Type': 'application/javascript; charset=utf-8',
          'Cache-Control': 'no-cache, no-store, must-revalidate',
          'X-Content-Type-Options': 'nosniff',
          'Content-Length': String(bytes.length),
        })
        res.end(method === 'HEAD' ? undefined : bytes)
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
    let credentialService = null
    try {
      credentialService = ctx.credentials || (typeof ctx.get === 'function' ? ctx.get('credentials') : null)
    } catch {
      credentialService = null
    }
    const store = new CouponStore({ stateDir: config.stateDir, env: process.env, credentialService, query: config.query })
    const handler = createHandler({ store, ctx, widgetFile: config.widgetFile })
    const disposers = []
    const addRoute = (pathname) => {
      const dispose = ctx.webServer.register({ kind: 'exact', path: pathname, handler })
      if (typeof dispose === 'function') disposers.push(dispose)
    }
    addRoute(WIDGET_PATH)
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
}

const plugin = { name: 'aliyun-coupon-widget', apply }
export default plugin
export { apply }
