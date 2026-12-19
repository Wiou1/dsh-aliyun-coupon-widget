import assert from 'node:assert/strict'
import { enc, extractCoupons, normalizeCoupon, signRpcQuery } from '../lib/bss.js'

assert.equal(enc('a b*c~d/e+='), 'a%20b%2Ac~d%2Fe%2B%3D')
assert.equal(enc('/'), '%2F')

// Official RPC v1 worked example from Alibaba Cloud's "RPC mechanism" docs.
const official = signRpcQuery(
  'DescribeDedicatedHosts',
  { RegionId: 'cn-beijing' },
  {
    accessKeyId: 'testid',
    accessKeySecret: 'testsecret',
    nonce: 'edb2b34af0af9a6d14deaf7c1a5315eb',
    timestamp: '2023-03-13T08:34:30Z',
  },
  { version: '2014-05-26' },
)
const [canonical, signature] = official.split('&Signature=')
assert.equal(
  canonical,
  'AccessKeyId=testid&Action=DescribeDedicatedHosts&Format=JSON&RegionId=cn-beijing&SignatureMethod=HMAC-SHA1&SignatureNonce=edb2b34af0af9a6d14deaf7c1a5315eb&SignatureVersion=1.0&Timestamp=2023-03-13T08%3A34%3A30Z&Version=2014-05-26',
)
assert.equal(decodeURIComponent(signature), '9NaGiOspFP5UPcwX8Iwt2YJXXuk=')

// QueryCashCoupons canonical parameter order and encoding.
const query = signRpcQuery(
  'QueryCashCoupons',
  {},
  {
    accessKeyId: 'testAccessKeyId',
    accessKeySecret: 'testAccessKeySecret',
    nonce: '3ee8e2f7-1b0e-4b6f-9b7c-2f2d3a4b5c6d',
    timestamp: '2026-11-04T18:00:00Z',
  },
)
assert.equal(
  query.split('&Signature=')[0],
  'AccessKeyId=testAccessKeyId&Action=QueryCashCoupons&Format=JSON&SignatureMethod=HMAC-SHA1&SignatureNonce=3ee8e2f7-1b0e-4b6f-9b7c-2f2d3a4b5c6d&SignatureVersion=1.0&Timestamp=2026-11-04T18%3A00%3A00Z&Version=2017-12-14',
)

const coupons = extractCoupons({
  Success: true,
  Data: {
    CashCoupon: [
      { CashCouponId: '1', CashCouponNo: 'Q-aaa', NominalValue: '300.00', Balance: '250.50', Status: 'Available', ExpiryTime: '2027-03-31T23:59:59Z', ApplicableProducts: '通用' },
      { CashCouponId: '2', Balance: '50.00', NominalValue: '50.00', Status: 'Expired' },
    ],
  },
})
assert.equal(coupons.length, 2)
assert.equal(coupons[0].nominal, '300')
assert.equal(coupons[0].balance, '250.5')
assert.equal(coupons[0].statusLabel, '可用')
assert.equal(coupons[1].statusLabel, '已过期')
assert.deepEqual(extractCoupons({ Data: {} }), [])
assert.equal(normalizeCoupon({ Status: 'Cancelled' }).statusLabel, '已作废')

console.log('bss.test.mjs OK')
