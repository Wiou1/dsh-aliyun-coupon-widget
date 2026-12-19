// Minimal Alibaba Cloud BSS OpenAPI client (RPC v1, HMAC-SHA1).
// Only node: built-ins are used. Reference:
// https://help.aliyun.com/zh/user-center/developer-reference/api-bssopenapi-2017-12-14-querycashcoupons
// https://help.aliyun.com/zh/sdk/product-overview/rpc-mechanism

import crypto from 'node:crypto'
import { normalizeDecimal } from './money.js'

export const BSS_VERSION = '2017-12-14'
export const DEFAULT_ENDPOINT = 'business.aliyuncs.com'

/** RFC 3986 unreserved characters stay literal; everything else is percent-encoded. */
export function enc(value) {
  return encodeURIComponent(String(value)).replace(
    /[!'()*]/g,
    (c) => '%' + c.charCodeAt(0).toString(16).toUpperCase(),
  )
}

function timestampUtc(date = new Date()) {
  return date.toISOString().replace(/\.\d{3}Z$/, 'Z')
}

/**
 * Return a complete, signed query string for an Alibaba Cloud RPC v1 GET.
 * `nonce` and `timestamp` are injectable for deterministic tests.
 */
export function signRpcQuery(action, params, creds, options = {}) {
  const p = {
    Format: options.format || 'JSON',
    Version: options.version || BSS_VERSION,
    AccessKeyId: creds.accessKeyId,
    SignatureMethod: 'HMAC-SHA1',
    SignatureVersion: '1.0',
    SignatureNonce: creds.nonce || crypto.randomUUID(),
    Timestamp: creds.timestamp || timestampUtc(),
    Action: action,
  }
  for (const [key, value] of Object.entries(params || {})) {
    if (value === undefined || value === null || value === '') continue
    p[key] = String(value)
  }
  const canonical = Object.keys(p)
    .sort()
    .map((key) => `${enc(key)}=${enc(p[key])}`)
    .join('&')
  const stringToSign = `GET&${enc('/')}&${enc(canonical)}`
  const signature = crypto
    .createHmac('sha1', `${creds.accessKeySecret}&`)
    .update(stringToSign, 'utf8')
    .digest('base64')
  return `${canonical}&Signature=${enc(signature)}`
}

/** Explicit identity encoding avoids proxy-decompression surprises in DSH's host. */
function withIdentityEncoding(init = {}) {
  const headers = new Headers(init.headers || {})
  headers.set('accept-encoding', 'identity')
  return { ...init, headers }
}

export async function callBss(action, params, creds, options = {}) {
  if (options.allowNetwork === false) {
    throw Object.assign(new Error('network disabled in this test'), { code: 'network-disabled' })
  }
  const endpoint = options.endpoint || DEFAULT_ENDPOINT
  const timeoutMs = options.timeoutMs || 15000
  const query = signRpcQuery(action, params, creds, options)
  const url = `https://${endpoint}/?${query}`
  let response
  try {
    response = await fetch(
      url,
      withIdentityEncoding({
        method: 'GET',
        signal: AbortSignal.timeout(timeoutMs),
        headers: { accept: 'application/json' },
      }),
    )
  } catch (error) {
    const wrapped = new Error(`无法连接阿里云 BSS（${endpoint}）：${error?.message || error}`)
    wrapped.code = 'network'
    throw wrapped
  }
  const text = await response.text()
  let json
  try {
    json = JSON.parse(text)
  } catch {
    const error = new Error(`BSS 返回了非 JSON 响应（HTTP ${response.status}）`)
    error.code = 'bad-response'
    throw error
  }
  if (!response.ok) {
    const error = new Error(json.Message || `BSS HTTP ${response.status}`)
    error.code = json.Code || 'http-error'
    error.status = response.status
    throw error
  }
  if (json.Success === false) {
    const error = new Error(json.Message || `BSS 调用失败：${action}`)
    error.code = json.Code || 'bss-error'
    throw error
  }
  return json
}

const STATUS_LABELS = { Available: '可用', Expired: '已过期', Cancelled: '已作废' }

export function normalizeCoupon(raw) {
  const amount = (value) => normalizeDecimal(value ?? '0') ?? '0'
  return {
    id: String(raw.CashCouponId || ''),
    no: String(raw.CashCouponNo || ''),
    kind: '代金券',
    nominal: amount(raw.NominalValue),
    balance: amount(raw.Balance),
    status: String(raw.Status || ''),
    statusLabel: STATUS_LABELS[raw.Status] || String(raw.Status || '未知'),
    effectiveTime: raw.EffectiveTime || null,
    grantedTime: raw.GrantedTime || null,
    expiryTime: raw.ExpiryTime || null,
    products: String(raw.ApplicableProducts || ''),
    scenarios: String(raw.ApplicableScenarios || ''),
    description: String(raw.Description || ''),
  }
}

/** Normalize the API payload; amount aggregation is done with exact decimals by the caller. */
export function extractCoupons(payload) {
  const list = Array.isArray(payload?.Data?.CashCoupon) ? payload.Data.CashCoupon : []
  return list.map(normalizeCoupon)
}

export async function queryCashCoupons(creds, options = {}) {
  const payload = await callBss('QueryCashCoupons', {}, creds, options)
  return extractCoupons(payload)
}
