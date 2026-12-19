import assert from 'node:assert/strict'
import {
  PEAK_WINDOWS,
  PRICING_SCHEDULE,
  PRICING_TIMEZONE,
  PRICING_UTC_OFFSET_MINUTES,
  pricingAt,
} from '../lib/pricing.js'

// Construct an absolute instant from a Beijing wall-clock time, independent of
// the timezone of the machine running the tests.
function bj(year, month, day, hour, minute = 0, second = 0) {
  return new Date(Date.UTC(year, month - 1, day, hour - 8, minute, second))
}

assert.equal(PRICING_SCHEDULE, 'deepseek-2026-09')
assert.equal(PRICING_TIMEZONE, 'Asia/Shanghai')
assert.equal(PRICING_UTC_OFFSET_MINUTES, 480)
assert.deepEqual(PEAK_WINDOWS.map((w) => [w.startHour, w.endHour]), [[9, 12], [14, 18]])

// Monday before the morning window: off-peak, 30 seconds until busy.
{
  const p = pricingAt(bj(2026, 10, 26, 8, 59, 30))
  assert.equal(p.phase, 'idle')
  assert.equal(p.summary, '闲时（便宜）')
  assert.equal(p.discounted, true)
  assert.equal(p.nextPhase, 'peak')
  assert.equal(p.nextLabel, '忙时')
  assert.equal(p.nextAt, '2026-10-26T01:00:00.000Z')
  assert.equal(p.nextAtLocal, '2026-10-26 09:00')
  assert.equal(p.remainingMs, 30_000)
  assert.equal(p.remainingMinutes, 0)
  assert.equal(p.countdownText, '不足1分钟后转忙')
}

// Exactly 09:00 is already peak; interval is half-open [09:00, 12:00).
{
  const p = pricingAt(bj(2026, 10, 26, 9))
  assert.equal(p.phase, 'peak')
  assert.equal(p.summary, '忙时（较贵）')
  assert.equal(p.discounted, false)
  assert.equal(p.nextPhase, 'idle')
  assert.equal(p.nextAt, '2026-10-26T04:00:00.000Z')
  assert.equal(p.remainingMs, 3 * 3600_000)
  assert.equal(p.hours, 3)
  assert.equal(p.minutes, 0)
  assert.equal(p.countdownText, '3小时0分后转闲')
}

// One second before noon is still peak, rounding down to 0h 0m (not zero yet).
{
  const p = pricingAt(bj(2026, 10, 26, 11, 59, 59))
  assert.equal(p.phase, 'peak')
  assert.equal(p.remainingMs, 1000)
  assert.equal(p.countdownText, '不足1分钟后转闲')
}

// Exactly noon is idle again; lunch break is off-peak and ends at 14:00.
{
  const p = pricingAt(bj(2026, 10, 26, 12))
  assert.equal(p.phase, 'idle')
  assert.equal(p.nextAt, '2026-10-26T06:00:00.000Z')
  assert.equal(p.nextAtLocal, '2026-10-26 14:00')
  assert.equal(p.countdownText, '2小时0分后转忙')
}

// Exactly 14:00 is peak again, until 18:00.
{
  const p = pricingAt(bj(2026, 10, 26, 14))
  assert.equal(p.phase, 'peak')
  assert.equal(p.nextAt, '2026-10-26T10:00:00.000Z')
  assert.equal(p.countdownText, '4小时0分后转闲')
}

// Monday after work: next busy period is Tuesday 09:00 (15 hours).
{
  const p = pricingAt(bj(2026, 10, 26, 18))
  assert.equal(p.phase, 'idle')
  assert.equal(p.nextAtLocal, '2026-10-27 09:00')
  assert.equal(p.remainingMs, 15 * 3600_000)
}

// Friday 18:00 → Monday 09:00: the whole weekend is off-peak (63 hours).
{
  const p = pricingAt(bj(2026, 12, 18, 18))
  assert.equal(p.phase, 'idle')
  assert.equal(p.nextAt, '2026-12-21T01:00:00.000Z')
  assert.equal(p.nextAtLocal, '2026-12-21 09:00')
  assert.equal(p.hours, 63)
  assert.equal(p.countdownText, '63小时0分后转忙')
}

// Weekend days are always off-peak, including Saturday 10:00 and Sunday 15:00.
for (const instant of [bj(2026, 12, 19, 2), bj(2026, 12, 19, 10), bj(2026, 12, 20, 15), bj(2026, 12, 20, 23, 28)]) {
  const p = pricingAt(instant)
  assert.equal(p.phase, 'idle')
  assert.equal(p.nextPhase, 'peak')
  assert.equal(p.nextAt, '2026-12-21T01:00:00.000Z')
}

// Matches the reference layout wording: 9小时32分后转忙.
{
  const p = pricingAt(bj(2026, 12, 20, 23, 28))
  assert.equal(p.summary, '闲时（便宜）')
  assert.equal(p.hours, 9)
  assert.equal(p.minutes, 32)
  assert.equal(p.countdownText, '9小时32分后转忙')
  assert.equal(p.shortCountdownText, '9小时32分后转忙')
  assert.equal(p.basis, '公开价目时钟 · 非账单数据')
}

// Sub-hour countdown: omit the "0小时" prefix only in the compact variant.
{
  const p = pricingAt(bj(2026, 10, 26, 8, 28))
  assert.equal(p.countdownText, '0小时32分后转忙')
  assert.equal(p.shortCountdownText, '32分后转忙')
}

// Accepts epoch milliseconds as well as Date, and never mutates its input.
{
  const instant = bj(2026, 10, 26, 13)
  const saved = instant.getTime()
  assert.deepEqual(pricingAt(instant.getTime()), pricingAt(instant))
  assert.equal(instant.getTime(), saved)
}

assert.throws(() => pricingAt(new Date('not a date')), /valid Date or timestamp/)

console.log('pricing.test.mjs OK')
