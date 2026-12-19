// Exact non-negative decimal helpers. Money never passes through a float here.

const DECIMAL_RE = /^\d+(?:\.\d+)?$/

export function normalizeDecimal(value, { maxScale = 18, maxIntegerDigits = 24 } = {}) {
  if (typeof value !== 'string' && typeof value !== 'number') return null
  let text = String(value).trim()
  if (!DECIMAL_RE.test(text)) return null
  let [integer, fraction = ''] = text.split('.')
  integer = integer.replace(/^0+(?=\d)/, '')
  if (integer.length > maxIntegerDigits) return null
  if (fraction.length > maxScale) fraction = fraction.slice(0, maxScale)
  fraction = fraction.replace(/0+$/, '')
  return fraction ? `${integer}.${fraction}` : integer
}

function parts(a, b) {
  const [ai, af = ''] = a.split('.')
  const [bi, bf = ''] = b.split('.')
  const scale = Math.max(af.length, bf.length)
  const toInt = (integer, fraction) => BigInt(integer + fraction.padEnd(scale, '0'))
  return { scale, a: toInt(ai, af), b: toInt(bi, bf) }
}

function render(value, scale) {
  let text = value.toString().padStart(scale + 1, '0')
  let integer = scale === 0 ? text : text.slice(0, -scale)
  let fraction = scale === 0 ? '' : text.slice(-scale).replace(/0+$/, '')
  integer = integer.replace(/^0+(?=\d)/, '')
  return fraction ? `${integer}.${fraction}` : integer
}

export function addDecimals(a, b) {
  const p = parts(a, b)
  return render(p.a + p.b, p.scale)
}

export function compareDecimals(a, b) {
  const p = parts(a, b)
  return p.a < p.b ? -1 : p.a > p.b ? 1 : 0
}

/** a - b, clamped at zero for display totals. */
export function subtractDecimals(a, b) {
  const p = parts(a, b)
  return render(p.a > p.b ? p.a - p.b : 0n, p.scale)
}

export function sumDecimals(values) {
  let total = '0'
  for (const value of values) total = addDecimals(total, value)
  return total
}

/** Round half-up to a fixed number of fractional digits. */
export function roundDecimal(value, digits = 2) {
  const [integer, fraction = ''] = value.split('.')
  if (fraction.length <= digits) return `${integer}.${fraction.padEnd(digits, '0')}`
  const kept = fraction.slice(0, digits)
  const roundUp = fraction.charCodeAt(digits) >= 53 // '5'
  let scaled = BigInt((integer + kept).replace(/^0+(?=\d)/, '') || '0')
  if (roundUp) scaled += 1n
  const rounded = render(scaled, digits)
  const dot = rounded.indexOf('.')
  if (dot === -1) return `${rounded}.${''.padEnd(digits, '0')}`
  return rounded + ''.padEnd(Math.max(0, digits - (rounded.length - dot - 1)), '0')
}

export function fixedDecimal(value, digits = 2) {
  const [integer, fraction = ''] = value.split('.')
  if (fraction.length <= digits) return `${integer}.${fraction.padEnd(digits, '0')}`
  const rounded = roundDecimal(value, digits)
  return rounded.includes('.') ? rounded : `${rounded}.${''.padEnd(digits, '0')}`
}

/** balance / nominal as a percentage rounded to two decimals. */
export function percentOf(balance, nominal) {
  const p = parts(balance, nominal)
  if (p.b === 0n) return '0.00'
  // P is the percentage in hundredths of a percent, rounded half-up.
  const hundredths = (p.a * 10000n + p.b / 2n) / p.b
  const text = render(hundredths, 2)
  const dot = text.indexOf('.')
  if (dot === -1) return `${text}.00`
  return text + ''.padEnd(Math.max(0, 2 - (text.length - dot - 1)), '0')
}
