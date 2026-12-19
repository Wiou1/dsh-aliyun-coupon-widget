import assert from 'node:assert/strict'
import { pricingAt } from '../lib/pricing.js'
import {
  NATIVE_PANEL_ID,
  NATIVE_STRIP_ID,
  nativePanelData,
  nativePanelView,
  nativeStripValue,
} from '../lib/native.js'

assert.equal(NATIVE_STRIP_ID, 'coupon-strip')
assert.equal(NATIVE_PANEL_ID, 'coupon-panel')

const sundayNight = pricingAt(new Date('2026-12-20T15:28:00Z')) // Beijing 23:28, 9h32 to Monday peak
const coupon = (id, balance, status = 'Available', extra = {}) => ({
  id, no: `NO-${id}`, kind: '代金券', nominal: '300', balance, status,
  statusLabel: status === 'Available' ? '可用' : '已过期',
  expiryTime: '2026-11-28T15:59:59Z', nominalDisplay: '300.00',
  balanceDisplay: Number(balance).toFixed(2), ...extra,
})

function state(overrides = {}) {
  const view = {
    mode: 'manual', sourceLabel: '手动快照', balance: '214.0816151873', balanceDisplay: '214.08',
    nominal: '300', nominalDisplay: '300.00', used: '85.9183848127', usedDisplay: '85.92',
    percent: '71.36', couponCount: 1, availableCount: 1,
    asOf: '2026-12-19T01:17:26+08:00', coupons: [coupon('1', '214.0816151873')],
    ...(overrides.view || {}),
  }
  return {
    ok: true, version: '0.9.0', now: '2026-12-20T15:28:00.000Z', pricing: overrides.pricing || sundayNight,
    sync: { configured: false, lastError: null, ...(overrides.sync || {}) },
    view,
  }
}

// Strip text always fits the protocol's 24-character limit and keeps both
// balance and live countdown for ordinary amounts.
{
  const s = state()
  const zh = nativeStripValue(s, 'zh-CN')
  assert.equal(zh.text, '券¥214.08 · 闲时 09:32后转忙')
  assert.equal(Array.from(zh.text).length, 22)
  assert.equal(zh.icon, 'wallet')
  assert.equal(zh.tone, 'muted')
  const en = nativeStripValue(s, 'en-US')
  assert.equal(en.text, '¥214.08·Idle 09:32→Peak')
  assert.ok(Array.from(en.text).length <= 24)
  assert.equal(en.tone, 'muted')
}

// Tone reflects live health without changing the strip's declared surface.
{
  const live = state({ view: { mode: 'live' }, sync: { configured: true } })
  assert.equal(nativeStripValue(live, 'zh-CN').tone, 'good')
  const cached = state({ view: { mode: 'live' }, sync: { configured: true, lastError: { code: 'network', message: '网络错误' } } })
  assert.equal(nativeStripValue(cached, 'zh-CN').tone, 'warn')
  assert.match(nativeStripValue(cached, 'zh-CN').text, /^券¥214\.08 · 闲时 09:32后转忙$/)
}

// Huge balances never overflow the bridge limit: countdown is dropped first.
{
  const huge = state({ view: { balanceDisplay: '12345678901234567.89' } })
  const zh = nativeStripValue(huge, 'zh-CN')
  const en = nativeStripValue(huge, 'en-US')
  assert.ok(Array.from(zh.text).length <= 24, zh.text)
  assert.ok(zh.text.startsWith('券¥123456'))
  assert.ok(Array.from(en.text).length <= 24, en.text)
  assert.ok(en.text.startsWith('¥123456'))
}

// Manual / disconnected panel: truthful notice, native data binding shape,
// Beijing-formatted data time and the clock card.
{
  const zh = nativePanelData(state(), 'zh-CN')
  assert.equal(zh.version, '0.9.0')
  assert.equal(zh.balanceText, '¥214.08')
  assert.equal(zh.balanceTone, 'info')
  assert.equal(zh.sourceCaption, '手动快照')
  assert.equal(zh.tariffText, '闲时（便宜）')
  assert.equal(zh.countdownText, '9小时32分后转忙')
  assert.equal(zh.tariffTone, 'good')
  assert.equal(zh.percentValue, 71.36)
  assert.equal(zh.progressCaption, '71.36% 可用 · 1/1 张可用')
  assert.equal(zh.noticeTone, 'info')
  assert.match(zh.notice, /尚未连接实时余额/)
  assert.deepEqual(zh.facts.map((f) => f.label), ['数据时间', '券面值', '已用', '可用卡券', '下次切换', '计价口径'])
  assert.equal(zh.facts[0].value, '2026/12/19 01:17:26')
  assert.equal(zh.facts[1].value, '¥300.00')
  assert.equal(zh.facts[2].value, '¥85.92')
  assert.equal(zh.facts[3].value, '1 张可用 / 共 1 张')
  assert.match(zh.facts[4].value, /^2026-12-21 09:00 · UTC\+8$/)
  assert.match(zh.facts[5].value, /非账单数据/)
  assert.deepEqual(zh.coupons, [{
    title: '代金券 · ¥214.08 可用', subtitle: '面值 ¥300.00 · 有效期至 2026/11/28 · 可用',
    trailing: '214.08', icon: 'wallet', tone: 'good',
  }])
  assert.ok(Buffer.byteLength(JSON.stringify(zh)) < 32768)
}

{
  const en = nativePanelData(state(), 'en-US')
  assert.match(en.notice, /Manual snapshot · not connected/)
  assert.equal(en.tariffText, 'Off-peak (cheaper)')
  assert.equal(en.countdownText, '9h 32m → peak')
  assert.equal(en.progressCaption, '71.36% available · 1/1 coupons')
  assert.equal(en.facts[0].label, 'Data time')
  assert.equal(en.coupons[0].title, 'Coupon · ¥214.08 left')
  assert.match(en.coupons[0].subtitle, /^Face ¥300\.00 · Expires 2026\/11\/28 · Available$/)
}

// Configured manual snapshot, healthy live, and cached-on-error states are kept distinct.
{
  const configured = nativePanelData(state({ sync: { configured: true } }), 'zh-CN')
  assert.match(configured.notice, /手动快照 · 已配置只读凭据/)
  assert.equal(configured.noticeTone, 'info')
  const live = state({ view: { mode: 'live', balance: '313.01', balanceDisplay: '313.01' }, sync: { configured: true } })
  const zhLive = nativePanelData(live, 'zh-CN')
  assert.equal(zhLive.balanceText, '¥313.01')
  assert.equal(zhLive.balanceTone, 'good')
  assert.equal(zhLive.noticeTone, 'good')
  assert.match(zhLive.notice, /^实时同步 · 阿里云 BSS/)
  const cached = state({ view: { mode: 'live' }, sync: { configured: true, lastError: { code: 'network', message: '网络错误' } } })
  const zhCached = nativePanelData(cached, 'zh-CN')
  assert.equal(zhCached.balanceTone, 'warn')
  assert.equal(zhCached.noticeTone, 'warn')
  assert.match(zhCached.notice, /^缓存余额 · 上次刷新未成功：网络错误/)
}

// Peak tariff uses warning tone; progress is clamped; max 8 voucher rows plus an overflow hint.
{
  const busy = state({ view: {
    mode: 'live', percent: '104.34', couponCount: 11, availableCount: 10,
    coupons: [coupon('1', '286.880724'), coupon('2', '50', 'Expired'), ...Array.from({ length: 9 }, (_, i) => coupon(`x${i}`, '1'))],
  }, pricing: pricingAt(new Date('2026-10-26T01:00:00Z')) })
  const d = nativePanelData(busy, 'zh-CN')
  assert.equal(d.tariffText, '忙时（较贵）')
  assert.equal(d.tariffTone, 'warn')
  assert.equal(d.percentValue, 100)
  assert.equal(d.coupons.length, 9)
  assert.equal(d.coupons[0].tone, 'good')
  assert.equal(d.coupons[1].tone, 'muted')
  assert.equal(d.coupons[8].title, '另有 3 张')
  assert.ok(Buffer.byteLength(JSON.stringify(d)) < 32768)
}

// Declarative view uses only v1 bridge components and every binding resolves.
for (const locale of ['zh-CN', 'en-US']) {
  const view = nativePanelView(locale)
  const data = locale === 'zh-CN' ? nativePanelData(state(), locale) : nativePanelData(state(), locale)
  assert.equal(view.v, 1)
  assert.equal(view.type, 'stack')
  assert.equal(view.children.length, 6)
  assert.deepEqual(view.children.map((c) => c.type), ['callout', 'row', 'progress', 'stack', 'stack', 'actions'])
  const actions = view.children.at(-1).items
  assert.equal(actions.filter((a) => a.style === 'primary').length, 1)
  assert.deepEqual(actions.map((a) => a.action), ['refresh', 'open-web'])
  const bindings = []
  const walk = (node) => {
    if (Array.isArray(node)) return node.forEach(walk)
    if (!node || typeof node !== 'object') return
    if (typeof node.$ === 'string') bindings.push(node.$)
    Object.values(node).forEach(walk)
  }
  walk(view)
  assert.ok(bindings.length >= 8)
  for (const binding of bindings) {
    assert.match(binding, /^data\./)
    const key = binding.slice(5)
    assert.ok(Object.hasOwn(data, key), `${binding} missing from ${locale} data`)
    assert.notEqual(data[key], undefined)
  }
}

console.log('native.test.mjs OK')
