// Rebuild the inline mascot data URIs after replacing assets/mascot*.png.
// Usage: node scripts/embed-mascot.mjs
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const png = fs.readFileSync(path.join(root, 'assets', 'mascot.png'))
const uri = 'data:image/png;base64,' + png.toString('base64')
const peekRightPng = fs.readFileSync(path.join(root, 'assets', 'peek-right.png'))
const peekLeftPng = fs.readFileSync(path.join(root, 'assets', 'peek-left.png'))
const peekRightUri = 'data:image/png;base64,' + peekRightPng.toString('base64')
const peekLeftUri = 'data:image/png;base64,' + peekLeftPng.toString('base64')
const widgetPath = path.join(root, 'lib', 'widget.js')
let source = fs.readFileSync(widgetPath, 'utf8')
const pattern = /var MASCOT_DATA_URI = '[^']*'/
if (!pattern.test(source)) throw new Error('MASCOT_DATA_URI placeholder not found in lib/widget.js')
source = source.replace(pattern, `var MASCOT_DATA_URI = '${uri}'`)
// Drop any earlier embedded peek variants (including the first single-image draft).
source = source.replace(/\n  var PEEK_DATA_URI = '[^']*'/g, '')
source = source.replace(/\n  var PEEK_RIGHT_DATA_URI = '[^']*'/g, '')
source = source.replace(/\n  var PEEK_LEFT_DATA_URI = '[^']*'/g, '')
source = source.replace(pattern, (line) => line + `\n  var PEEK_RIGHT_DATA_URI = '${peekRightUri}'` + `\n  var PEEK_LEFT_DATA_URI = '${peekLeftUri}'`)
fs.writeFileSync(widgetPath, source, 'utf8')
console.log(`embedded mascot ${png.length} + right peek ${peekRightPng.length} + left peek ${peekLeftPng.length} PNG bytes into lib/widget.js`)
