// Wall-clock pricing-period indicator used by the widget.
//
// This is a clock, not an account balance: the BSS coupon API does not return
// DeepSeek's pricing period and no key or network request is needed. The
// schedule is the public DeepSeek API price calendar (2026-09 revision):
// Beijing time, Monday–Friday 09:00–12:00 and 14:00–18:00 are peak hours
// (standard price); nights, lunch break and weekends are off-peak hours
// (the cheaper price). Beijing time is fixed UTC+08:00, with no DST.
//
// Boundaries are half-open intervals [start, end): at exactly 12:00 the phase
// is already idle, and at exactly 14:00 it is already peak again. The public
// module is pure and accepts an injected Date/epoch so tests never depend on
// the machine clock or timezone.

export const PRICING_SCHEDULE = 'deepseek-2026-09'
export const PRICING_TIMEZONE = 'Asia/Shanghai'
export const PRICING_UTC_OFFSET_MINUTES = 480
export const PEAK_WINDOWS = Object.freeze([
  Object.freeze({ startHour: 9, endHour: 12 }),
  Object.freeze({ startHour: 14, endHour: 18 }),
])

const HOUR_MS = 60 * 60 * 1000
const MINUTE_MS = 60 * 1000
const OFFSET_MS = PRICING_UTC_OFFSET_MINUTES * MINUTE_MS

function pad2(n) {
  return n < 10 ? `0${n}` : String(n)
}

function beijingParts(actualMs) {
  const local = new Date(actualMs + OFFSET_MS)
  return {
    year: local.getUTCFullYear(),
    month: local.getUTCMonth(),
    day: local.getUTCDate(),
    weekday: local.getUTCDay(),
    hour: local.getUTCHours(),
    minute: local.getUTCMinutes(),
    second: local.getUTCSeconds(),
  }
}

function localBoundary(year, month, day, hour) {
  // Date.UTC normalizes day overflow (e.g. Jan 32 → Feb 1) and returns the
  // wall-clock instant as if Beijing were UTC; subtract the fixed offset.
  return Date.UTC(year, month, day, hour, 0, 0, 0) - OFFSET_MS
}

function isWeekday(weekday) {
  return weekday >= 1 && weekday <= 5
}

function nextPeakStart(ms, parts) {
  // Search today and the following seven local days. This always finds the
  // next weekday morning even across Friday night, weekends and year ends.
  for (let offset = 0; offset <= 8; offset++) {
    const noon = localBoundary(parts.year, parts.month, parts.day + offset, 12)
    const weekday = beijingParts(noon).weekday
    if (!isWeekday(weekday)) continue
    for (const window of PEAK_WINDOWS) {
      const start = localBoundary(parts.year, parts.month, parts.day + offset, window.startHour)
      if (start > ms) return start
    }
  }
  throw new Error('pricing schedule has no upcoming peak window')
}

export function pricingAt(input = new Date()) {
  const date = input instanceof Date ? new Date(input.getTime()) : new Date(input)
  const ms = date.getTime()
  if (!Number.isFinite(ms)) throw new TypeError('pricingAt requires a valid Date or timestamp')
  const parts = beijingParts(ms)
  let phase = 'idle'
  let nextAtMs = null

  if (isWeekday(parts.weekday)) {
    for (const window of PEAK_WINDOWS) {
      const start = localBoundary(parts.year, parts.month, parts.day, window.startHour)
      const end = localBoundary(parts.year, parts.month, parts.day, window.endHour)
      if (ms >= start && ms < end) {
        phase = 'peak'
        nextAtMs = end
        break
      }
    }
  }
  if (nextAtMs === null) nextAtMs = nextPeakStart(ms, parts)

  const remainingMs = Math.max(0, nextAtMs - ms)
  const totalMinutes = Math.floor(remainingMs / MINUTE_MS)
  const hours = Math.floor(totalMinutes / 60)
  const minutes = totalMinutes % 60
  const nextPhase = phase === 'peak' ? 'idle' : 'peak'
  const label = phase === 'peak' ? '忙时' : '闲时'
  const priceLabel = phase === 'peak' ? '较贵' : '便宜'
  const nextLabel = nextPhase === 'peak' ? '忙时' : '闲时'
  const nextState = nextPhase === 'peak' ? '忙' : '闲'
  const next = new Date(nextAtMs + OFFSET_MS)
  const nextAtLocal = `${next.getUTCFullYear()}-${pad2(next.getUTCMonth() + 1)}-${pad2(next.getUTCDate())} ${pad2(next.getUTCHours())}:${pad2(next.getUTCMinutes())}`
  const countdownText = remainingMs < MINUTE_MS
    ? `不足1分钟后转${nextState}`
    : `${hours}小时${minutes}分后转${nextState}`

  return {
    schedule: PRICING_SCHEDULE,
    timezone: PRICING_TIMEZONE,
    utcOffsetMinutes: PRICING_UTC_OFFSET_MINUTES,
    phase,
    label,
    priceLabel,
    summary: `${label}（${priceLabel}）`,
    discounted: phase === 'idle',
    nextPhase,
    nextLabel,
    nextAt: new Date(nextAtMs).toISOString(),
    nextAtLocal,
    remainingMs,
    remainingMinutes: totalMinutes,
    hours,
    minutes,
    countdownText,
    shortCountdownText: countdownText.replace(/^0小时/, ''),
    basis: '公开价目时钟 · 非账单数据',
  }
}
