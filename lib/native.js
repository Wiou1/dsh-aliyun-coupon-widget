// Native DSH-go companion (protocol v1).
//
// The phone app draws native Flutter widgets from this declarative view/data;
// it never loads the Web widget's HTML, Shadow DOM or CSS. This module only
// adapts the shared CouponStore snapshot into native UI models. It does not
// read credentials, change balances or implement another network client.

export const NATIVE_STRIP_ID = 'coupon-strip'
export const NATIVE_PANEL_ID = 'coupon-panel'

const OFFSET_MS = 8 * 60 * 60 * 1000

function isEnglish(locale) {
  return String(locale || '').toLowerCase().startsWith('en')
}

function clipChars(text, max) {
  const chars = Array.from(String(text || ''))
  return chars.length <= max ? chars.join('') : chars.slice(0, max).join('')
}

function pad2(value) {
  return value < 10 ? `0${value}` : String(value)
}

function localTime(iso, en) {
  if (!iso) return en ? 'No data' : '暂无数据'
  const date = new Date(iso)
  if (!Number.isFinite(date.getTime())) return String(iso)
  const bj = new Date(date.getTime() + OFFSET_MS)
  return `${bj.getUTCFullYear()}/${pad2(bj.getUTCMonth() + 1)}/${pad2(bj.getUTCDate())} ${pad2(bj.getUTCHours())}:${pad2(bj.getUTCMinutes())}:${pad2(bj.getUTCSeconds())}`
}

function localDateOnly(iso, en) {
  const text = localTime(iso, en)
  return text.includes(' ') ? text.split(' ')[0] : text
}

function countdownEnglish(pricing) {
  const target = pricing.nextPhase === 'peak' ? 'peak' : 'idle'
  if (pricing.remainingMs < 60_000) return `under 1 min → ${target}`
  return `${pricing.hours}h ${pricing.minutes}m → ${target}`
}

function compactClock(pricing) {
  return `${pad2(pricing.hours)}:${pad2(pricing.minutes)}`
}

/**
 * One-line composer strip, at most 24 Unicode characters including spaces.
 * The balance and the live pricing countdown are both kept when they fit;
 * unusually large balances gracefully drop the countdown rather than letting
 * the bridge cut off a digit or half a word.
 */
export function nativeStripValue(state, locale) {
  const en = isEnglish(locale)
  const view = state.view
  const pricing = state.pricing
  const amount = `¥${view.balanceDisplay}`
  const clock = compactClock(pricing)
  const phase = en ? (pricing.phase === 'idle' ? 'Idle' : 'Peak') : pricing.label
  const next = en ? (pricing.nextPhase === 'peak' ? 'Peak' : 'Idle') : (pricing.nextPhase === 'peak' ? '忙' : '闲')
  const candidates = en
    ? [`${amount}·${phase} ${clock}→${next}`, `${amount}·${phase} ${clock}`, `${amount}·${phase}`, `${amount}`]
    : [`券${amount} · ${phase} ${clock}后转${next}`, `券${amount} · ${phase} ${clock}转${next}`, `券${amount} · ${phase}`, `券${amount}`]
  const text = candidates.find((candidate) => Array.from(candidate).length <= 24) || clipChars(candidates[candidates.length - 1], 24)
  const tone = view.mode !== 'live' ? 'muted' : state.sync.lastError ? 'warn' : 'good'
  return { text, icon: 'wallet', tone }
}

/**
 * JSON data bound by nativeView(). Every field is a primitive, string or an
 * array of plain list items so the dsh-go bridge can diff/patch it cheaply.
 */
export function nativePanelData(state, locale) {
  const en = isEnglish(locale)
  const view = state.view
  const pricing = state.pricing
  const sync = state.sync || {}
  const live = view.mode === 'live'
  let notice
  let noticeTone = 'info'
  if (live && sync.lastError) {
    noticeTone = 'warn'
    notice = en
      ? `Cached balance · last refresh did not succeed: ${sync.lastError.message}`
      : `缓存余额 · 上次刷新未成功：${sync.lastError.message}`
  } else if (live) {
    noticeTone = 'good'
    notice = en ? 'Live · Alibaba Cloud official read-only BSS API' : '实时同步 · 阿里云 BSS 官方只读接口'
  } else if (sync.configured) {
    notice = en
      ? 'Manual snapshot · read-only credentials are configured; tap Refresh balance to fetch live data.'
      : '手动快照 · 已配置只读凭据，点「刷新余额」即可读取实时数据。'
  } else {
    notice = en
      ? 'Manual snapshot · not connected. Open web mode, set a read-only RAM AccessKey in the widget, then come back and refresh.'
      : '手动快照 · 尚未连接实时余额。请到网页版挂件「AccessKey 设置」保存只读 RAM Key，再回来刷新。'
  }

  const facts = [
    { label: en ? 'Data time' : '数据时间', value: localTime(view.asOf, en) },
    { label: en ? 'Face value' : '券面值', value: `¥${view.nominalDisplay}` },
    { label: en ? 'Used' : '已用', value: `¥${view.usedDisplay}` },
    { label: en ? 'Coupons' : '可用卡券', value: en ? `${view.availableCount} available / ${view.couponCount} total` : `${view.availableCount} 张可用 / 共 ${view.couponCount} 张` },
    { label: en ? 'Next switch' : '下次切换', value: `${pricing.nextAtLocal} · UTC+8` },
    { label: en ? 'Clock only' : '计价口径', value: en ? 'Public price calendar, not billing data' : '公开价目时钟 · 非账单数据' },
  ]

  const coupons = view.coupons.slice(0, 8).map((coupon) => {
    const available = coupon.status === 'Available'
    const expiry = coupon.expiryTime ? (en ? `Expires ${localDateOnly(coupon.expiryTime, true)}` : `有效期至 ${localDateOnly(coupon.expiryTime, false)}`) : ''
    const face = en ? `Face ¥${coupon.nominalDisplay}` : `面值 ¥${coupon.nominalDisplay}`
    const status = available ? (en ? 'Available' : (coupon.statusLabel || '可用')) : (en ? 'Unavailable' : (coupon.statusLabel || coupon.status || '不可用'))
    return {
      title: `${en ? 'Coupon' : (coupon.kind || '代金券')} · ¥${coupon.balanceDisplay}${en ? ' left' : ' 可用'}`,
      subtitle: [face, expiry, status].filter(Boolean).join(' · '),
      trailing: coupon.balanceDisplay,
      icon: 'wallet',
      tone: available ? 'good' : 'muted',
    }
  })
  if (coupons.length === 0) coupons.push({ title: en ? 'No coupons found' : '没有查询到代金券', subtitle: en ? 'The account returned no vouchers.' : '当前账户没有返回代金券。', icon: 'info', tone: 'muted' })
  if (view.coupons.length > 8) coupons.push({ title: en ? `And ${view.coupons.length - 8} more` : `另有 ${view.coupons.length - 8} 张`, subtitle: en ? 'Open the web widget for the complete list.' : '完整列表请到网页版挂件查看。', icon: 'more', tone: 'muted' })

  return {
    version: state.version,
    balanceText: `¥${view.balanceDisplay}`,
    balanceTone: live ? (sync.lastError ? 'warn' : 'good') : 'info',
    sourceCaption: live ? (en ? 'Live official balance' : '实时 · 官方余额') : (en ? 'Manual snapshot' : '手动快照'),
    tariffText: en ? (pricing.phase === 'idle' ? 'Off-peak (cheaper)' : 'Peak (standard)') : pricing.summary,
    countdownText: en ? countdownEnglish(pricing) : pricing.countdownText,
    tariffTone: pricing.phase === 'idle' ? 'good' : 'warn',
    percentValue: Math.max(0, Math.min(100, Number(view.percent) || 0)),
    progressCaption: en ? `${view.percent}% available · ${view.availableCount}/${view.couponCount} coupons` : `${view.percent}% 可用 · ${view.availableCount}/${view.couponCount} 张可用`,
    notice,
    noticeTone,
    facts,
    coupons,
  }
}

/** Declarative native panel view; the Flutter app owns all actual styling. */
export function nativePanelView(locale) {
  const en = isEnglish(locale)
  return {
    v: 1,
    type: 'stack',
    title: en ? 'Alibaba Cloud coupons' : '阿里云卡券',
    children: [
      { type: 'callout', text: { $: 'data.notice' }, tone: { $: 'data.noticeTone' } },
      {
        type: 'row',
        children: [
          { type: 'metric', label: en ? 'Available balance' : '可用余额', value: { $: 'data.balanceText' }, tone: { $: 'data.balanceTone' }, caption: { $: 'data.sourceCaption' } },
          { type: 'metric', label: en ? 'Pricing period' : '计价时段', value: { $: 'data.tariffText' }, tone: { $: 'data.tariffTone' }, caption: { $: 'data.countdownText' } },
        ],
      },
      { type: 'progress', value: { $: 'data.percentValue' }, max: 100, label: en ? 'Remaining coupon value' : '卡券剩余比例', caption: { $: 'data.progressCaption' }, tone: 'info' },
      { type: 'stack', title: en ? 'Snapshot' : '快照信息', children: [{ type: 'keyValue', items: { $: 'data.facts' } }] },
      { type: 'stack', title: en ? 'Coupons' : '卡券列表', children: [{ type: 'list', items: { $: 'data.coupons' } }] },
      {
        type: 'actions',
        items: [
          { label: en ? 'Refresh balance' : '刷新余额', action: 'refresh', icon: 'refresh', style: 'primary' },
          { label: en ? 'Open web mode' : '打开网页版', action: 'open-web', icon: 'expand', style: 'plain' },
        ],
      },
    ],
  }
}
