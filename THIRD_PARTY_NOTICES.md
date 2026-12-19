# Third-party notices

The Alibaba Cloud RPC v1 signature layout and the shape of the BSS
`QueryCashCoupons` client were informed by the MIT-licensed project
[`tagayamajin/dsh-bailian-coupon`](https://github.com/tagayamajin/dsh-bailian-coupon)
(`lib/bss.js`, Copyright dsh-bailian-coupon contributors, MIT).
The implementation here is adapted for this widget and uses exact decimal
strings for money. See its repository for the original source and license.

The use of DSH's official credential service (`ctx.credentials.set/resolve/unset`)
for RAM AccessKey storage and the two-credential-entry layout were informed by
[`wai549077/dsh-aliyun-balance`](https://github.com/wai549077/dsh-aliyun-balance)
(MIT). No code from that package is bundled here; it also uses a different
(ACS3-HMAC-SHA256) signer. Its reference helped confirm the shared realtime
data source: the official read-only Alibaba Cloud BSS OpenAPI.
