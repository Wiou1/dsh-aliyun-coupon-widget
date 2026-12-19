import assert from 'node:assert/strict'
import {
  addDecimals,
  compareDecimals,
  fixedDecimal,
  normalizeDecimal,
  percentOf,
  roundDecimal,
  subtractDecimals,
  sumDecimals,
} from '../lib/money.js'

assert.equal(normalizeDecimal('300'), '300')
assert.equal(normalizeDecimal('00300.0000'), '300')
assert.equal(normalizeDecimal('214.0816151873'), '214.0816151873')
assert.equal(normalizeDecimal('0000.000'), '0')
assert.equal(normalizeDecimal('0.1234567890123456789'), '0.123456789012345678')
assert.equal(normalizeDecimal('-1'), null)
assert.equal(normalizeDecimal('1e3'), null)
assert.equal(normalizeDecimal('1,000'), null)
assert.equal(normalizeDecimal(''), null)
assert.equal(normalizeDecimal(null), null)

assert.equal(addDecimals('0.1', '0.2'), '0.3')
assert.equal(addDecimals('214.0816151873', '85.9183848127'), '300')
assert.equal(subtractDecimals('300', '214.0816151873'), '85.9183848127')
assert.equal(subtractDecimals('1', '2'), '0')
assert.equal(sumDecimals(['0.1', '0.2', '0.30']), '0.6')
assert.equal(compareDecimals('300', '300.000'), 0)
assert.equal(compareDecimals('214.08', '300'), -1)
assert.equal(compareDecimals('300.1', '300'), 1)

assert.equal(fixedDecimal('300', 2), '300.00')
assert.equal(fixedDecimal('214.0816151873', 2), '214.08')
assert.equal(fixedDecimal('85.9183848127', 2), '85.92')
assert.equal(fixedDecimal('0.005', 2), '0.01')
assert.equal(roundDecimal('1.999', 2), '2.00')
assert.equal(roundDecimal('9.994', 2), '9.99')

assert.equal(percentOf('214.0816151873', '300'), '71.36')
assert.equal(percentOf('123.45', '200'), '61.73')
assert.equal(percentOf('250.5', '300'), '83.50')
assert.equal(percentOf('0', '300'), '0.00')
assert.equal(percentOf('0', '0'), '0.00')
assert.equal(percentOf('300', '300'), '100.00')

console.log('money.test.mjs OK')
