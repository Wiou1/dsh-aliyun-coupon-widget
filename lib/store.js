// Local state, exact coupon summaries, and the optional Alibaba Cloud BSS sync.
// No third-party dependencies.

import fs from 'node:fs'
import os from 'node:os'
import path from 'node:path'
import { queryCashCoupons } from './bss.js'
import { pricingAt } from './pricing.js'
import {
  compareDecimals,
  fixedDecimal,
  normalizeDecimal,
  percentOf,
  subtractDecimals,
  sumDecimals,
} from './money.js'

export const VERSION = '0.11.3'
export const DEFAULT_REFRESH_SECONDS = 30
const SCHEMA = 1
const SNAPSHOT_AT = '2026-12-19T01:17:26+08:00'
const CREDENTIAL_NAMES = ['ALIBABA_CLOUD_ACCESS_KEY_ID', 'ALIBABA_CLOUD_ACCESS_KEY_SECRET']
export const AK_REF = 'DSH_ALIYUN_COUPON_AK'
export const SK_REF = 'DSH_ALIYUN_COUPON_SK'

function defaultState() {
  return {
    schema: SCHEMA,
    active: 'manual',
    manual: {
      updatedAt: SNAPSHOT_AT,
      note: '来自阿里云控制台截图',
      coupons: [
        {
          id: '',
          no: '941588330093',
          kind: '代金券',
          nominal: '300',
          balance: '214.0816151873',
          status: 'Available',
          statusLabel: '可用',
          effectiveTime: null,
          grantedTime: null,
          expiryTime: null,
          products: '通用（不适用商品名单除外）',
          scenarios: '全网自营',
          description: '来自阿里云控制台截图',
        },
      ],
    },
    live: null,
  }
}

function clampRefreshSeconds(value) {
  const n = Number(value)
  if (!Number.isFinite(n)) return DEFAULT_REFRESH_SECONDS
  return Math.min(3600, Math.max(10, Math.round(n)))
}

function maskAccessKeyId(id) {
  if (!id) return ''
  if (id.length <= 8) return `${id.slice(0, 2)}****`
  return `${id.slice(0, 4)}****${id.slice(-4)}`
}

function cleanText(value, maxLength) {
  if (typeof value !== 'string') return ''
  return value.replace(/[\u0000-\u001f\u007f]/g, '').trim().slice(0, maxLength)
}

function shapeError(error) {
  const code = String(error?.code || 'unknown')
  const message = String(error?.message || '未知错误')
  let hint = ''
  if (code === 'not-configured' || code === 'missing-credentials') {
    hint = '在挂件里打开「同步」，填入有只读权限的 RAM AccessKey。'
  } else if (code === 'network') {
    hint = '检查本机网络或 DNS 后重试；当前显示的是上次成功的数据。'
  } else if (code === 'InvalidAccessKeyId' || code === 'InvalidAccessKeyId.NotFound') {
    hint = 'AccessKey ID 不存在或已删除，请重新生成。'
  } else if (code === 'SignatureDoesNotMatch') {
    hint = 'AccessKey Secret 不正确，或本机时间偏差过大。'
  } else if (code === 'NotAuthorized' || code === 'Forbidden' || code === 'NoPermission') {
    hint = 'RAM 用户缺少 bss:DescribeCoupons 权限，可附加只读策略 AliyunBSSReadOnlyAccess。'
  } else if (code === 'Throttling' || code === 'Throttling.User' || code === 'ServiceUnavailable') {
    hint = '请求过于频繁或服务暂不可用，稍后再试。'
  } else if (code === 'bad-response') {
    hint = '响应不是合法 JSON，可能被网关或代理改写。'
  } else {
    hint = '请稍后重试；如果持续失败，可先手动更新快照。'
  }
  return { code, message, hint }
}

export class CouponStore {
  constructor({ stateDir, env = process.env, now = () => new Date(), query = queryCashCoupons, credentialService = null } = {}) {
    this.env = env
    this.now = now
    this.query = query
    // DSH's official credential service (ctx.credentials). When present it is
    // the preferred store for RAM AK/SK; the local file is a standalone fallback.
    this.credentialService = credentialService && typeof credentialService.resolve === 'function' ? credentialService : null
    this.serviceCredentials = null
    const home = env.DSH_HOME && env.DSH_HOME.trim() ? env.DSH_HOME.trim() : path.join(os.homedir(), '.dsh')
    this.stateDir = stateDir || (env.ALIYUN_COUPON_STATE_DIR || '').trim() || path.join(home, 'aliyun-coupon-widget')
    this.inflight = null
    this.lastAttemptAt = 0
    this.lastError = null
    this.turnSeq = 0
    this.lastTurnEndAt = null
  }

  get statePath() {
    return path.join(this.stateDir, 'state.json')
  }

  get configPath() {
    return path.join(this.stateDir, 'config.json')
  }

  _readJson(file, fallback) {
    try {
      const parsed = JSON.parse(fs.readFileSync(file, 'utf8'))
      return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : fallback
    } catch {
      return fallback
    }
  }

  _writeJson(file, value) {
    fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 })
    const tmp = `${file}.${process.pid}.${Date.now()}.tmp`
    fs.writeFileSync(tmp, JSON.stringify(value, null, 2), { encoding: 'utf8', mode: 0o600 })
    fs.renameSync(tmp, file)
  }

  readState() {
    const fallback = defaultState()
    const parsed = this._readJson(this.statePath, null)
    if (!parsed || parsed.schema !== SCHEMA) return fallback
    const validCoupons = (value) => Array.isArray(value?.coupons) && value.coupons.every((c) => c && typeof c.balance === 'string' && typeof c.nominal === 'string')
    if (!validCoupons(parsed.manual)) return fallback
    if (parsed.live !== null && parsed.live !== undefined && !validCoupons(parsed.live)) parsed.live = null
    parsed.active = parsed.active === 'live' && parsed.live ? 'live' : 'manual'
    return parsed
  }

  writeState(state) {
    this._writeJson(this.statePath, state)
  }

  readConfig() {
    return this._readJson(this.configPath, {})
  }

  _envCredentials() {
    const envId = String(this.env.ALIBABA_CLOUD_ACCESS_KEY_ID || '').trim()
    const envSecret = String(this.env.ALIBABA_CLOUD_ACCESS_KEY_SECRET || '').trim()
    if (envId && envSecret) return { accessKeyId: envId, accessKeySecret: envSecret, source: 'env' }
    return null
  }

  /**
   * Resolve AK/SK from DSH's credential service. The host calls this before
   * serving state or refreshing; the resolved pair stays only in memory and is
   * never returned to a client.
   */
  async loadServiceCredentials() {
    if (this._envCredentials()) {
      this.serviceCredentials = null
      return
    }
    if (!this.credentialService) return
    try {
      const results = await Promise.all([this.credentialService.resolve(AK_REF), this.credentialService.resolve(SK_REF)])
      const id = results[0] && results[0].value != null ? String(results[0].value).trim() : ''
      const secret = results[1] && results[1].value != null ? String(results[1].value).trim() : ''
      this.serviceCredentials = id && secret ? { accessKeyId: id, accessKeySecret: secret, source: 'dsh' } : null
    } catch {
      this.serviceCredentials = null
    }
  }

  /**
   * Record a completed agent turn. This is independent of Alibaba refresh:
   * the browser sees the increasing sequence on its next local state poll and
   * plays the short completion chime. Ephemeral by design (a fresh host starts
   * at zero, so no stale chime fires after relaunch).
   */
  noteTurnEnd() {
    this.turnSeq += 1
    this.lastTurnEndAt = this.now().toISOString()
    return { seq: this.turnSeq, at: this.lastTurnEndAt }
  }

  resolveCredentials() {
    const fromEnv = this._envCredentials()
    if (fromEnv) return fromEnv
    if (this.serviceCredentials) return this.serviceCredentials
    const stored = this.readConfig()
    const id = typeof stored.accessKeyId === 'string' ? stored.accessKeyId.trim() : ''
    const secret = typeof stored.accessKeySecret === 'string' ? stored.accessKeySecret.trim() : ''
    if (id && secret) return { accessKeyId: id, accessKeySecret: secret, source: 'file' }
    return null
  }

  _refreshSeconds() {
    return clampRefreshSeconds(this.readConfig().refreshSeconds)
  }

  _view() {
    const state = this.readState()
    const liveActive = state.active === 'live' && state.live !== null
    const src = liveActive ? state.live : state.manual
    const coupons = src.coupons.map((coupon) => ({
      ...coupon,
      kind: coupon.kind || '代金券',
      status: coupon.status || 'Available',
      statusLabel: coupon.statusLabel || (coupon.status === 'Available' ? '可用' : coupon.status || '未知'),
      nominalDisplay: fixedDecimal(coupon.nominal, 2),
      balanceDisplay: fixedDecimal(coupon.balance, 2),
    }))
    const available = coupons.filter((coupon) => coupon.status === 'Available')
    const nominal = sumDecimals(available.map((coupon) => coupon.nominal))
    const balance = sumDecimals(available.map((coupon) => coupon.balance))
    const used = subtractDecimals(nominal, balance)
    const percent = percentOf(balance, nominal)
    return {
      mode: liveActive ? 'live' : 'manual',
      sourceLabel: liveActive ? '阿里云 BSS' : '手动快照',
      currency: 'CNY',
      balance,
      balanceDisplay: fixedDecimal(balance, 2),
      nominal,
      nominalDisplay: fixedDecimal(nominal, 2),
      used,
      usedDisplay: fixedDecimal(used, 2),
      percent,
      couponCount: coupons.length,
      availableCount: available.length,
      asOf: liveActive ? src.fetchedAt : src.updatedAt,
      note: liveActive ? '' : String(src.note || ''),
      coupons,
    }
  }

  _sync() {
    const credentials = this.resolveCredentials()
    const state = this.readState()
    const refreshSeconds = this._refreshSeconds()
    const ttl = refreshSeconds * 1000
    const age = state.live ? this.now().getTime() - Date.parse(state.live.fetchedAt) : Infinity
    return {
      configured: Boolean(credentials),
      source: credentials ? credentials.source : null,
      maskedAccessKeyId: credentials ? maskAccessKeyId(credentials.accessKeyId) : '',
      lockedByEnv: Boolean(credentials && credentials.source === 'env'),
      credentialBackend: this.credentialService ? 'dsh' : 'file',
      refreshSeconds,
      stale: Boolean(state.live && (!Number.isFinite(age) || age >= ttl)),
      hasLiveCache: Boolean(state.live),
      lastError: this.lastError,
      turnSeq: this.turnSeq,
      lastTurnEndAt: this.lastTurnEndAt,
    }
  }

  buildClientState() {
    const now = this.now()
    return {
      ok: true,
      version: VERSION,
      now: now.toISOString(),
      view: this._view(),
      sync: this._sync(),
      pricing: pricingAt(now),
    }
  }

  /**
   * Fetch QueryCashCoupons and cache the last successful result. Failures keep
   * the previous cache intact and are reported without any credential values.
   */
  async refresh() {
    await this.loadServiceCredentials()
    const credentials = this.resolveCredentials()
    if (!credentials) {
      const error = shapeError(Object.assign(new Error('还没有配置阿里云只读 AccessKey'), { code: 'not-configured' }))
      return { ok: false, error, state: this.buildClientState() }
    }
    if (this.inflight) return this.inflight
    const task = (async () => {
      this.lastAttemptAt = this.now().getTime()
      try {
        const coupons = await this.query(credentials)
        if (!Array.isArray(coupons)) throw Object.assign(new Error('BSS 响应缺少卡券列表'), { code: 'bad-response' })
        const state = this.readState()
        state.live = { fetchedAt: this.now().toISOString(), coupons }
        state.active = 'live'
        this.writeState(state)
        this.lastError = null
        return { ok: true, state: this.buildClientState() }
      } catch (error) {
        this.lastError = shapeError(error)
        return { ok: false, error: this.lastError, state: this.buildClientState() }
      } finally {
        this.inflight = null
      }
    })()
    this.inflight = task
    return task
  }

  /**
   * Called by the state GET: serve the cache immediately, refresh stale live
   * data in the background, and back off on repeated failures.
   */
  maybeRefreshInBackground() {
    const credentials = this.resolveCredentials()
    if (!credentials || this.inflight) return
    const state = this.readState()
    const ttl = this._refreshSeconds() * 1000
    const now = this.now().getTime()
    const age = state.live ? now - Date.parse(state.live.fetchedAt) : Infinity
    const stale = !state.live || !Number.isFinite(age) || age >= ttl
    const backoff = this.lastError ? 60000 : 0
    if (!stale || now - this.lastAttemptAt < backoff) return
    void this.refresh()
  }

  /** Save the manually entered snapshot. Returns the same envelope as refresh(). */
  saveManual(body) {
    const fail = (code, message) => ({
      ok: false,
      error: { code, message, hint: '' },
      state: this.buildClientState(),
    })
    if (!body || typeof body !== 'object' || Array.isArray(body)) return fail('bad-body', '请求内容格式不正确')
    const nominal = normalizeDecimal(body.nominal ?? body.face ?? '', { maxScale: 18 })
    const balance = normalizeDecimal(body.balance ?? '', { maxScale: 18 })
    if (nominal === null) return fail('invalid-nominal', '面值应为非负数字，例如 300 或 300.00')
    if (balance === null) return fail('invalid-balance', '余额应为非负数字，最多保留 18 位小数')
    if (compareDecimals(nominal, '0') <= 0) return fail('invalid-nominal', '面值必须大于 0')
    if (compareDecimals(balance, nominal) > 0) return fail('balance-exceeds-nominal', '可用余额不能大于面值')
    const state = this.readState()
    const previous = state.manual.coupons[0] || {}
    const no = cleanText(body.couponNo ?? body.no ?? previous.no ?? '', 80)
    const note = cleanText(body.note ?? '', 200) || '手动更新'
    state.manual = {
      updatedAt: this.now().toISOString(),
      note,
      coupons: [
        {
          id: '',
          no,
          kind: '代金券',
          nominal,
          balance,
          status: 'Available',
          statusLabel: '可用',
          effectiveTime: null,
          grantedTime: null,
          expiryTime: null,
          products: previous.products || '通用（不适用商品名单除外）',
          scenarios: previous.scenarios || '全网自营',
          description: note,
        },
      ],
    }
    state.active = 'manual'
    try {
      this.writeState(state)
    } catch (error) {
      return fail('write-failed', `保存到本机失败：${error?.message || error}`)
    }
    return { ok: true, state: this.buildClientState() }
  }

  /** Save or clear RAM credentials. Secrets never appear in responses. */
  async saveConfig(body) {
    await this.loadServiceCredentials()
    if (this._envCredentials()) {
      return { ok: false, error: { code: 'env-locked', message: '当前凭据来自环境变量，界面不能修改', hint: `移除 ${CREDENTIAL_NAMES.join(' / ')} 后重启即可改为本机配置。` }, state: this.buildClientState() }
    }
    const fail = (code, message) => ({ ok: false, error: { code, message, hint: '' }, state: this.buildClientState() })
    if (!body || typeof body !== 'object' || Array.isArray(body)) return fail('bad-body', '请求内容格式不正确')
    if (body.clear === true) {
      try {
        const svc = this.credentialService
        if (svc && typeof svc.unset === 'function') {
          await svc.unset(AK_REF)
          await svc.unset(SK_REF)
        }
        this.serviceCredentials = null
        this._writeJson(this.configPath, {})
        const state = this.readState()
        state.live = null
        state.active = 'manual'
        this.writeState(state)
      } catch (error) {
        return fail('write-failed', `清除配置失败：${error?.message || error}`)
      }
      this.lastError = null
      return { ok: true, state: this.buildClientState() }
    }
    const stored = this.readConfig()
    const existing = this.resolveCredentials()
    const idInput = typeof body.accessKeyId === 'string' ? body.accessKeyId.trim() : ''
    const secretInput = typeof body.accessKeySecret === 'string' ? body.accessKeySecret.trim() : ''
    const accessKeyId = idInput || (existing ? existing.accessKeyId : '')
    const accessKeySecret = secretInput || (existing ? existing.accessKeySecret : '')
    if (!accessKeyId || !accessKeySecret) return fail('missing-credentials', '请同时填写 AccessKey ID 与 AccessKey Secret')
    if (!/^[A-Za-z0-9]{16,64}$/.test(accessKeyId)) return fail('bad-access-key-id', 'AccessKey ID 格式不正确（应为 16–64 位字母或数字）')
    if (!/^[\x21-\x7e]{10,256}$/.test(accessKeySecret)) return fail('bad-access-key-secret', 'AccessKey Secret 格式不正确')
    const next = { accessKeyId, accessKeySecret, refreshSeconds: clampRefreshSeconds(stored.refreshSeconds ?? DEFAULT_REFRESH_SECONDS) }
    const svc = this.credentialService
    if (svc && typeof svc.set === 'function') {
      try {
        await svc.set(AK_REF, accessKeyId)
        await svc.set(SK_REF, accessKeySecret)
        this.serviceCredentials = { accessKeyId, accessKeySecret, source: 'dsh' }
        // Never leave a stale plaintext secret in our own fallback file.
        this._writeJson(this.configPath, {})
      } catch (error) {
        this.serviceCredentials = null
        return fail('write-failed', `写入 DSH 凭据服务失败：${error?.message || error}`)
      }
    } else {
      try {
        this._writeJson(this.configPath, next)
        this.serviceCredentials = null
      } catch (error) {
        return fail('write-failed', `写入本机配置失败：${error?.message || error}`)
      }
    }
    this.lastError = null
    this.lastAttemptAt = 0
    return { ok: true, state: this.buildClientState() }
  }
}

export { shapeError, maskAccessKeyId, defaultState, clampRefreshSeconds }
