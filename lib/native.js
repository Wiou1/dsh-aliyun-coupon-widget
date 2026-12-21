// Native DSH-go companion (protocol v1, with view v2 controls negotiated for
// the inline AccessKey form).
//
// The phone app draws native Flutter widgets from this declarative view/data;
// it never loads the Web widget's HTML, Shadow DOM or CSS. This module only
// adapts the shared CouponStore snapshot into native UI models. Credential
// writes happen in index.js through the same CouponStore as the desktop widget.

export const NATIVE_STRIP_ID = 'coupon-strip'
export const NATIVE_PANEL_ID = 'coupon-panel'
export const NATIVE_ACCESS_PANEL_ID = 'coupon-access'
export const NATIVE_CHIME_ID = 'chime'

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
      ? 'Manual snapshot · not connected. Tap AccessKey settings below to connect the read-only RAM key.'
      : '手动快照 · 尚未连接实时余额。点下方「AccessKey 设置」连接只读 RAM Key。'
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
      title: `${en ? 'Coupon' : (coupon.kind || '代金券')} · ¥${coupon.balanceDisplay}`,
      subtitle: [face, expiry].filter(Boolean).join(' · '),
      trailing: status,
      icon: 'wallet',
      tone: available ? 'good' : 'muted',
    }
  })
  if (coupons.length === 0) coupons.push({ title: en ? 'No coupons found' : '没有查询到代金券', subtitle: en ? 'The account returned no vouchers.' : '当前账户没有返回代金券。', icon: 'info', tone: 'muted' })
  if (view.coupons.length > 8) coupons.push({ title: en ? `${view.coupons.length - 8} more coupons` : `另有 ${view.coupons.length - 8} 张`, subtitle: en ? 'Showing the first 8 on mobile.' : '手机端仅显示前 8 张。', icon: 'more', tone: 'muted' })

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
    updatedCaption: en ? `Updated ${localDateOnly(view.asOf, true)} ${localTime(view.asOf, true).split(' ')[1] || ''} · UTC+8` : `更新于 ${localDateOnly(view.asOf, false)} ${localTime(view.asOf, false).split(' ')[1] || ''} · UTC+8`,
    priceNote: en ? 'Public price clock only, not billing data.' : '公开价目时钟 · 非账单数据',
    notice,
    noticeTone,
    facts,
    coupons,
  }
}

/** Declarative native panel view; the Flutter app owns all actual styling. */
export function nativePanelView(locale, features = []) {
  const en = isEnglish(locale)
  const audio = Array.isArray(features) && features.includes('audio')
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
      { type: 'stack', title: en ? 'Coupons' : '卡券列表', children: [{ type: 'list', items: { $: 'data.coupons' } }] },
      { type: 'text', text: { $: 'data.updatedCaption' }, tone: 'muted' },
      { type: 'text', text: { $: 'data.priceNote' }, tone: 'muted' },
      {
        type: 'actions',
        items: [
          { label: en ? 'Refresh balance' : '刷新余额', action: 'refresh', icon: 'refresh', style: 'primary' },
          { label: en ? 'AccessKey' : 'AccessKey 设置', action: 'open-access', icon: 'lock', style: 'plain' },
          ...(audio ? [{ label: en ? 'Chime' : '试听提示音', action: 'test-sound', icon: 'speaker', style: 'plain' }] : []),
        ],
      },
    ],
  }
}

/**
 * Data for the native credential page. It intentionally never returns the
 * Secret or even the raw AccessKey ID: only the store's masked identifier and
 * non-sensitive status. Form input values live transiently in the phone UI.
 */
export function nativeAccessData(state, locale) {
  const en = isEnglish(locale)
  const sync = state.sync || {}
  const view = state.view
  const configured = Boolean(sync.configured)
  const live = view.mode === 'live'
  const backend = sync.credentialBackend === 'dsh'
    ? (en ? 'DSH credential service' : 'DSH 凭据服务')
    : (en ? 'Local config file' : '本机配置文件')
  let statusText
  let statusTone = 'info'
  if (sync.lockedByEnv) {
    statusText = en
      ? 'Credentials are provided by environment variables and cannot be changed on the phone.'
      : '当前凭据由环境变量提供，无法在手机端修改。'
  } else if (configured) {
    if (sync.lastError) {
      statusTone = 'warn'
      statusText = en ? `Configured · last sync problem: ${sync.lastError.message}` : `已配置 · 上次同步未成功：${sync.lastError.message}`
    } else {
      statusTone = 'good'
      statusText = live
        ? (en ? 'Connected · live balance is available.' : '已连接 · 正在使用实时余额。')
        : (en ? 'Configured · tap Save and verify to connect.' : '已配置 · 点「保存并验证」重新连接。')
    }
  } else {
    statusText = en ? 'Not connected · enter a dedicated read-only RAM AccessKey below.' : '尚未连接 · 请在下方填写专用只读 RAM AccessKey。'
  }
  const account = configured
    ? [
        { label: en ? 'Status' : '当前状态', value: sync.lockedByEnv ? (en ? 'Environment' : '环境变量') : (en ? 'Configured' : '已配置'), tone: sync.lastError ? 'warn' : 'good' },
        { label: 'AccessKey ID', value: sync.maskedAccessKeyId || '••••••••' },
        { label: en ? 'Storage' : '存储位置', value: sync.lockedByEnv ? (en ? 'Environment variables' : '环境变量') : backend },
        { label: en ? 'Last sync' : '余额更新时间', value: localTime(view.asOf, en) },
      ]
    : [
        { label: en ? 'Status' : '当前状态', value: en ? 'Not configured' : '未配置', tone: 'muted' },
        { label: en ? 'Data' : '当前数据', value: live ? (en ? 'Live balance' : '实时余额') : (en ? 'Manual snapshot' : '手动快照') },
      ]
  const security = en
    ? 'Security: this native input has no password mask, so the Secret is visible while you type. Avoid onlookers and screen recording; it is never echoed back after saving.'
    : '安全提示：原生输入框没有密码遮罩，输入 Secret 时内容会直接显示，请避开他人视线和录屏；保存后不会再回显。'
  const permission = en
    ? 'Use a dedicated RAM user with read-only bss:DescribeCoupons (AliyunBSSReadOnlyAccess). Do not enter a model API key (sk-…).'
    : '请使用专用 RAM 用户，只授予 bss:DescribeCoupons（或 AliyunBSSReadOnlyAccess）；不要填写模型 API Key（sk-…）。'
  const privacy = en
    ? 'Both fields are sent only to your DSH engine and stored on the machine running the engine. Saving immediately tests a live balance query.'
    : '两项内容只发送给运行中的 DSH 引擎并保存在引擎所在主机；保存后会立即验证实时余额。'
  return {
    version: state.version,
    configured,
    lockedByEnv: Boolean(sync.lockedByEnv),
    statusText,
    statusTone,
    account,
    security,
    permission,
    privacy,
    canSave: !sync.lockedByEnv,
    canClear: Boolean(configured && !sync.lockedByEnv),
  }
}

/** Advertised only by apps that understand view-v2 inputs. */
export function hasNativeForm(caps) {
  const components = caps && caps.components
  return Array.isArray(components) && ['stack', 'callout', 'keyValue', 'form', 'textField', 'actions'].every((name) => components.includes(name))
}

/** Native credentials page. Uses view v2 only when the phone advertises inputs. */
export function nativeAccessView(locale, caps) {
  const en = isEnglish(locale)
  const back = { label: en ? 'Back to coupons' : '返回卡券', action: 'back-to-coupons', icon: 'reply', style: 'plain' }
  if (!hasNativeForm(caps)) {
    return {
      v: 1,
      type: 'stack',
      title: en ? 'AccessKey' : 'AccessKey 设置',
      children: [
        { type: 'callout', text: { $: 'data.statusText' }, tone: { $: 'data.statusTone' } },
        { type: 'text', text: en ? 'Update DSH-go to a version with native form fields to enter the AccessKey here.' : '当前 DSH-go 版本不支持原生表单输入，请升级 App 后再在手机端设置 AccessKey。', tone: 'muted' },
        { type: 'actions', items: [back] },
      ],
    }
  }
  return {
    v: 2,
    type: 'stack',
    title: en ? 'AccessKey settings' : 'AccessKey 设置',
    children: [
      { type: 'callout', text: { $: 'data.statusText' }, tone: { $: 'data.statusTone' } },
      { type: 'keyValue', items: { $: 'data.account' } },
      { type: 'callout', text: { $: 'data.security' }, tone: 'warn' },
      {
        type: 'form',
        label: en ? 'Read-only connection' : '连接只读余额',
        submit: { id: 'save-access-key' },
        submitLabel: en ? 'Save and verify' : '保存并验证',
        children: [
          { type: 'textField', label: 'AccessKey ID', bind: 'data.accessKeyId', placeholder: 'LTAI…', maxLength: 128, required: true },
          { type: 'textField', label: 'AccessKey Secret', bind: 'data.accessKeySecret', placeholder: en ? 'Visible while typing' : '输入时可见，保存后不回显', maxLength: 256, required: true },
        ],
      },
      { type: 'text', text: { $: 'data.permission' }, tone: 'muted' },
      { type: 'text', text: { $: 'data.privacy' }, tone: 'muted' },
      { type: 'actions', items: [back, { label: en ? 'Clear credentials' : '清除凭据', action: 'clear-access-key', icon: 'delete', style: 'plain' }] },
    ],
  }
}
