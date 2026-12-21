import assert from 'node:assert/strict'
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { brotliCompressSync, constants as zlibConstants } from 'node:zlib'
import { VERSION } from '../lib/store.js'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = (rel) => fs.readFileSync(path.join(root, rel))
const pkg = JSON.parse(read('package.json').toString('utf8'))
const runtime = read('lib/widget.js').toString('utf8')
const css = read('lib/widget.css').toString('utf8')
const brotli = (buffer) => brotliCompressSync(buffer, { params: { [zlibConstants.BROTLI_PARAM_QUALITY]: 9 } }).length

// One source of truth for the revision shown in package, native store, footer
// and versioned static URLs.
assert.equal(VERSION, '0.11.3')
assert.equal(pkg.version, VERSION)
assert.match(runtime, new RegExp("var VERSION = '" + VERSION.replaceAll('.', '\\.') + "'"))
assert.match(runtime, /'\/widget\.css\?v=' \+ VERSION/)
assert.ok(runtime.includes(".webp?v=' + VERSION"))
assert.match(runtime, /v' \+ esc\(VERSION\)/)

// v0.9.0 shipped one 1,220,110-byte widget.js with three base64 PNGs and two
// stacked stylesheets. The runtime is now a small script; CSS is separately
// cacheable and the browser receives just the sticker it actually draws.
const BASELINE_SHIPPED_JS = 1_220_110
assert.ok(Buffer.byteLength(runtime) <= BASELINE_SHIPPED_JS * 0.10, `runtime ${Buffer.byteLength(runtime)} is not <= 10% of baseline (${BASELINE_SHIPPED_JS})`)
assert.ok(Buffer.byteLength(runtime) < 100_000)
assert.equal(/data:image\/[a-z+]+;base64,[A-Za-z0-9+/=]{1000}/.test(runtime), false)
assert.equal(runtime.includes('_DATA_URI'), false)
assert.equal(runtime.includes('ENHANCEMENT_CSS'), false)
assert.equal(fs.existsSync(path.join(root, 'scripts/embed-mascot.mjs')), false)
assert.ok(Buffer.byteLength(css) < 90_000)

// Compressed wire sizes leave ample budget: runtime + stylesheet + one default
// right-side sticker. These are raw bytes before HTTP headers.
const runtimeBr = brotli(Buffer.from(runtime))
const cssBr = brotli(Buffer.from(css))
const right = read('assets/peek-right.webp')
assert.ok(runtimeBr < 24_000, `runtime brotli ${runtimeBr}`)
assert.ok(cssBr < 17_000, `css brotli ${cssBr}`)
assert.ok(runtimeBr + cssBr + right.length < 80_000)

for (const name of ['peek-right', 'peek-left']) {
  const webp = read(`assets/${name}.webp`)
  assert.equal(webp.subarray(0, 4).toString('ascii'), 'RIFF')
  assert.equal(webp.subarray(8, 12).toString('ascii'), 'WEBP')
  assert.ok(webp.length < 40_000, `${name}.webp ${webp.length}`)
  assert.ok(fs.existsSync(path.join(root, 'assets', name + '.png')), 'source PNG retained')
}
assert.ok(right.length < read('assets/peek-right.png').length / 8)

// Runtime behaviour checks (static assertions; the browser benchmark is documented).
assert.equal(/setInterval\s*\(/.test(runtime), false)
assert.match(runtime, /if \(!htmlChanged && !classChanged\) return/)
assert.match(runtime, /if \(document\.hidden\)/)
assert.ok(runtime.includes('var htmlChanged = force || html !== lastHtml'))
assert.ok(runtime.includes('if (htmlChanged) {'))
assert.match(runtime, /Mascot|sticker that is visible|32 KB WebP/)
// v0.11 desktop UI: draggable settings/material workshop; v0.11.3 restores the
// compact first-version bubble geometry (148px canvas, 23px amount, small pills).
assert.match(runtime, /MATERIAL_PRESETS/)
assert.match(runtime, /--mat-bubble-fill/)
assert.match(runtime, /function onPanelDragStart/)
assert.match(runtime, /function materialHtml/)
assert.match(runtime, /var cloudWidth = 148 \+ Math\.max\(0, Math\.min\(36,/)
assert.ok(runtime.includes('Math.max(.82, Math.min(1.65, size / 96))'))
assert.match(css, /\.mat-range::-webkit-slider-thumb/)
assert.match(css, /\.panel\.is-floating/)
assert.ok(css.includes('padding: 8px 9px;'))
assert.ok(css.includes('font-size: 23px; line-height: 1.16;'))
assert.ok(css.includes('height: 16px; margin-top: 3px; padding: 0 7px;'))
assert.equal(css.includes('padding: 13px 17px 12px'), false)
assert.equal(runtime.includes('tb-live'), false)
// v0.11.3: gauze is soft radial light only; no striped texture over the bubble.
assert.equal(css.includes('repeating-linear-gradient'), false)
assert.match(css, /--bubble-veil-image:\s*radial-gradient\(125% 90% at 20% 0%/)
// v0.11.3 timer: ONE current-state pill (忙 OR 闲) + next-switch countdown.
assert.ok(runtime.includes('tb-phase-pill'))
assert.ok(runtime.includes("pricing.phase === 'idle' ? '闲' : '忙'"))
assert.equal(runtime.includes("pricing.label + ' · ' + pricing.priceLabel"), false)
assert.equal(runtime.includes('tb-phase-pair'), false)
assert.equal(runtime.includes('tb-phase-opt'), false)
assert.ok(css.includes('.tb-phase-pill.peak'))
assert.ok(css.includes('.tb-phase-pill.idle'))
assert.equal(css.includes('.tb-phase-opt'), false)
assert.equal(css.includes('.tb-pricing-head'), false)
assert.match(css, /--mat-panel-protect/)
assert.deepEqual(pkg.dshGo.capabilities, ['audio'])
assert.deepEqual(pkg.dshGo.contributes.media, [{ id: 'chime' }])
assert.match(css, /--panel-bg-color: rgba\(180, 205, 255, \.14\)/)
assert.match(css, /--panel-bg-color: rgba\(228, 239, 255, \.74\)/)
assert.match(css, /--panel-filter: blur\(24px\) saturate\(160%\) brightness\(1\.08\)/)
assert.match(css, /\.theme-glass \.panel \*, \.theme-glass \.panel \*::before, \.theme-glass \.panel \*::after \{ -webkit-backdrop-filter: none !important; backdrop-filter: none !important; \}/)
assert.match(css, /background: rgba\(170, 195, 240, \.22\)/)
assert.match(css, /prefers-reduced-motion: reduce/)

console.log(`assets.test.mjs OK · runtime ${Buffer.byteLength(runtime)} B raw / ${runtimeBr} B br · css ${Buffer.byteLength(css)} B raw / ${cssBr} B br · sticker ${right.length} B`)
