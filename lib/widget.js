/* dsh-aliyun-coupon-widget — browser client v0.11.3 "Aurora Glass".
 * Runtime only: no embedded image data or CSS. The host serves widget.css and
 * the optimized WebP stickers as same-origin, versioned static routes.
 */
(function () {
  'use strict'
  var VERSION = '0.11.3'
  var BASE = '/aliyun-coupon'
  var CSS_URL = BASE + '/widget.css?v=' + VERSION
  var ART = {
    right: BASE + '/assets/peek-right.webp?v=' + VERSION,
    left: BASE + '/assets/peek-left.webp?v=' + VERSION,
  }
  var HOST_ID = 'dsh-aliyun-coupon-host'
  var LAYOUT_KEY = 'dsh-aliyun-coupon-widget.layout.v2'
  var LEDGER_KEY = 'dsh-aliyun-coupon-widget.consumption.v1'
  var SETTINGS_KEY = 'dsh-aliyun-coupon-widget.settings.v1'
  var PANEL_POS_KEY = 'dsh-aliyun-coupon-widget.panel-position.v1'
  var LEDGER_LIMIT = 60
  var SNAP_MARGIN = 10
  var SNAP_DISTANCE = 36
  var MIN_SIZE = 64
  var MAX_SIZE = 160
  var DEFAULT_SIZE = 96
  var MOBILE_DEFAULT_SIZE = 84
  var POLL_MS = 3000
  var MATERIAL_DEFAULTS = {
    preset: 'frost', linked: false, autoContrast: true,
    bubble: { fill: 100, veil: 100, blur: 22, tint: 'ice' },
    panel: { fill: 100, veil: 100, blur: 24, tint: 'ice' },
  }
  var MATERIAL_PRESETS = {
    frost: { bubble: { fill: 100, veil: 100, blur: 22, tint: 'ice' }, panel: { fill: 100, veil: 100, blur: 24, tint: 'ice' } },
    veil: { bubble: { fill: 58, veil: 150, blur: 18, tint: 'pearl' }, panel: { fill: 72, veil: 145, blur: 20, tint: 'pearl' } },
    clear: { bubble: { fill: 32, veil: 35, blur: 12, tint: 'ice' }, panel: { fill: 46, veil: 35, blur: 14, tint: 'ice' } },
  }
  var MATERIAL_TINTS = ['ice', 'pearl', 'mint', 'lavender']

  var existing = document.getElementById(HOST_ID)
  if (existing) {
    try { existing.dispatchEvent(new CustomEvent('dsh-acw:reload')) } catch (_) {}
    return
  }
  if (!document.body) return

  var ICON = {
    ticket: '<svg width="21" height="21" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.6V6.8A1.8 1.8 0 0 1 4.8 5h14.4A1.8 1.8 0 0 1 21 6.8v1.8a2.5 2.5 0 0 0 0 4.8v3.8a1.8 1.8 0 0 1-1.8 1.8H4.8A1.8 1.8 0 0 1 3 17.2v-3.8a2.5 2.5 0 0 0 0-4.8Z"/><path d="M15 5v14" stroke-dasharray="2 2.5"/><path d="M7.6 9.5h3.6M7.6 12.4h2.5"/></svg>',
    ticketSm: '<svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M3 8.6V6.8A1.8 1.8 0 0 1 4.8 5h14.4A1.8 1.8 0 0 1 21 6.8v1.8a2.5 2.5 0 0 0 0 4.8v3.8a1.8 1.8 0 0 1-1.8 1.8H4.8A1.8 1.8 0 0 1 3 17.2v-3.8a2.5 2.5 0 0 0 0-4.8Z"/><path d="M15 5v14" stroke-dasharray="2 2.5"/><path d="M7.6 9.5h3.6M7.6 12.4h2.5"/></svg>',
    refresh: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 11a8.1 8.1 0 0 0-14.9-4.6L3 9"/><path d="M3 4v5h5"/><path d="M4 13a8.1 8.1 0 0 0 14.9 4.6L21 15"/><path d="M21 20v-5h-5"/></svg>',
    edit: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M12 20h9"/><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L8 18l-4 1 1-4Z"/></svg>',
    gear: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="3.2"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.9l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.9-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.9.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.9 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.9l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.9.3h.1a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.9-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.9v.1a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1Z"/></svg>',
    close: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M6 6l12 12M18 6 6 18"/></svg>',
    back: '<svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="m15 18-6-6 6-6"/></svg>',
    check: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.2" stroke-width="1.8"/><path d="m8.2 12.2 2.6 2.6 5-5.2"/></svg>',
    warn: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M10.3 3.9 2.5 17.4a1.8 1.8 0 0 0 1.5 2.7h16a1.8 1.8 0 0 0 1.5-2.7L13.7 3.9a2 2 0 0 0-3.4 0Z"/><path d="M12 9v4.2M12 16.8h.01"/></svg>',
    info: '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="9.2"/><path d="M12 11v5.5M12 7.4h.01"/></svg>',
    lock: '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><rect x="4" y="10" width="16" height="11" rx="2.5"/><path d="M8 10V7a4 4 0 0 1 8 0v3"/></svg>',
    note: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="M14 3H6.8A1.8 1.8 0 0 0 5 4.8v14.4A1.8 1.8 0 0 0 6.8 21h10.4a1.8 1.8 0 0 0 1.8-1.8V8Z"/><path d="M14 3v5h5M8.5 12.5h7M8.5 16h5"/></svg>',
    cloud: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round"><path d="M7.2 18.5h10.3a4 4 0 0 0 .6-7.96A6 6 0 0 0 6.4 9.2a4.7 4.7 0 0 0 .8 9.3Z"/></svg>',
    trend: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M3 7.5 9.2 13.3l3.8-3.8L20.5 16"/><path d="M15.2 16h5.3v-5.3"/></svg>',
    down: '<svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" stroke-linejoin="round"><path d="M12 5v14M6.5 13.5 12 19l5.5-5.5"/></svg>',
    clock: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="8.6"/><path d="M12 7.4v4.9l3.1 1.9"/></svg>',
  }

  var host = document.createElement('div')
  host.id = HOST_ID
  var shadow = host.attachShadow({ mode: 'open' })
  var sheet = document.createElement('link')
  sheet.rel = 'stylesheet'
  sheet.href = CSS_URL
  shadow.appendChild(sheet)
  var wrap = document.createElement('div')
  wrap.className = 'acw'
  shadow.appendChild(wrap)

  var model = null
  var ui = {
    open: false,
    bubble: false,
    pane: 'overview',
    settingsTab: 'appearance',
    materialTarget: 'bubble',
    loading: true,
    fatal: '',
    busy: '',
    toast: null,
    spend: null,
    formError: '',
    settingsError: '',
    draft: null,
  }
  var settings = readSettings()
  var layout = readLayout()
  var panelPos = readPanelPos()
  var ledger = readLedger()
  var toastTimer = null
  var spendTimer = null
  var liveRetryTimer = null
  var suppressClick = false
  var drag = null
  var panelDrag = null
  var materialSaveTimer = null
  var pollTimer = null
  var lastHtml = ''
  var lastPanelPane = ''
  var lastMaterialCss = ''
  var lastTurnSeq = null
  var audioCtx = null

  function esc(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, function (ch) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]
    })
  }

  function groupDigits(value) {
    var text = String(value == null ? '' : value)
    var sign = ''
    if (text.charAt(0) === '-') { sign = '-'; text = text.slice(1) }
    var pieces = text.split('.')
    pieces[0] = pieces[0].replace(/\B(?=(\d{3})+(?!\d))/g, ',')
    return sign + pieces.join('.')
  }

  function exactMoney(value) {
    var text = String(value == null ? '' : value)
    if (text.indexOf('.') === -1) return text + '.00'
    var decimals = text.length - text.indexOf('.') - 1
    return decimals < 2 ? text + '0'.repeat(2 - decimals) : text
  }

  function clampPercent(value) {
    var n = Number(value)
    if (!isFinite(n)) return 0
    return Math.max(0, Math.min(100, n))
  }

  function formatTime(iso) {
    if (!iso) return ''
    var d = new Date(iso)
    if (isNaN(d.getTime())) return String(iso)
    function pad(n) { return n < 10 ? '0' + n : String(n) }
    return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + pad(d.getHours()) + ':' + pad(d.getMinutes())
  }

  function clampSize(value) {
    var n = Number(value)
    if (!isFinite(n)) return DEFAULT_SIZE
    return Math.max(MIN_SIZE, Math.min(MAX_SIZE, Math.round(n)))
  }

  function materialNumber(value, min, max, fallback) {
    var n = Number(value)
    if (!isFinite(n)) return fallback
    return Math.max(min, Math.min(max, Math.round(n)))
  }

  function normalizeSurface(raw, fallback) {
    var src = raw && typeof raw === 'object' ? raw : {}
    return {
      fill: materialNumber(src.fill, 0, 140, fallback.fill),
      veil: materialNumber(src.veil, 0, 180, fallback.veil),
      blur: materialNumber(src.blur, 0, 32, fallback.blur),
      tint: MATERIAL_TINTS.indexOf(src.tint) >= 0 ? src.tint : fallback.tint,
    }
  }

  function normalizeMaterial(raw) {
    var src = raw && typeof raw === 'object' ? raw : {}
    var preset = src.preset === 'veil' || src.preset === 'clear' || src.preset === 'custom' ? src.preset : 'frost'
    var basePreset = preset === 'custom' ? MATERIAL_PRESETS.frost : MATERIAL_PRESETS[preset]
    return {
      preset: preset,
      linked: src.linked === true,
      autoContrast: src.autoContrast !== false,
      bubble: normalizeSurface(src.bubble, basePreset.bubble),
      panel: normalizeSurface(src.panel, basePreset.panel),
    }
  }

  function cloneSurface(surface) {
    return { fill: surface.fill, veil: surface.veil, blur: surface.blur, tint: surface.tint }
  }

  function applyMaterialPreset(name) {
    if (name === 'classic') {
      settings.theme = 'classic'
      saveSettings()
      ui.settingsError = ''
      render()
      return
    }
    var preset = MATERIAL_PRESETS[name]
    if (!preset) return
    settings.theme = 'glass'
    settings.material.preset = name
    settings.material.bubble = cloneSurface(preset.bubble)
    settings.material.panel = settings.material.linked ? cloneSurface(preset.bubble) : cloneSurface(preset.panel)
    saveSettings()
    applyVisualSettings()
    ui.settingsError = ''
    render()
  }

  function scheduleMaterialSave() {
    if (materialSaveTimer) clearTimeout(materialSaveTimer)
    materialSaveTimer = setTimeout(function () { materialSaveTimer = null; saveSettings() }, 120)
  }

  function readPanelPos() {
    try {
      var p = JSON.parse(window.localStorage.getItem(PANEL_POS_KEY) || 'null')
      if (p && Number.isFinite(p.left) && Number.isFinite(p.top)) return { left: p.left, top: p.top }
    } catch (_) {}
    return null
  }

  function savePanelPos() {
    try {
      if (panelPos) window.localStorage.setItem(PANEL_POS_KEY, JSON.stringify(panelPos))
      else window.localStorage.removeItem(PANEL_POS_KEY)
    } catch (_) {}
  }

  function usesMobileLayout() {
    var width = window.innerWidth || 0
    if (width <= 520) return true
    var shell = document.documentElement && document.documentElement.hasAttribute('data-dsh-app-layout')
    if (shell && width <= 760) return true
    try {
      if (width <= 760 && window.matchMedia && window.matchMedia('(pointer: coarse)').matches) return true
    } catch (_) {}
    return false
  }

  function detectDarkTheme() {
    var root = document.documentElement
    var body = document.body
    if (!root) return false
    // DSH marks its dark theme on both html and body; DSH-go also sets
    // data-theme / data-color-scheme. Prefer explicit host markers over the OS
    // preference because the wallpaper theme can override the system scheme.
    if (body && body.hasAttribute('data-ds-dark-theme')) return true
    var markers = [
      root.getAttribute('data-ds-theme-source'),
      root.getAttribute('data-theme'),
      root.getAttribute('data-color-scheme'),
      body && body.getAttribute('data-theme'),
      body && body.getAttribute('data-color-scheme'),
    ]
    for (var i = 0; i < markers.length; i++) {
      var marker = String(markers[i] || '').toLowerCase()
      if (marker === 'dark' || marker === 'night') return true
      if (marker === 'light' || marker === 'day') return false
    }
    try {
      var scheme = window.getComputedStyle(root).colorScheme || ''
      if (/\bdark\b/.test(scheme) && !/\blight\b/.test(scheme)) return true
      if (/\blight\b/.test(scheme) && !/\bdark\b/.test(scheme)) return false
    } catch (_) {}
    try { return Boolean(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) } catch (_) {}
    return false
  }

  function readSettings() {
    var fresh = { size: usesMobileLayout() ? MOBILE_DEFAULT_SIZE : DEFAULT_SIZE, bubbles: true, sound: true, snap: true, theme: 'glass', roleImage: null, roleName: '小魔女', material: normalizeMaterial(null) }
    try {
      var parsed = JSON.parse(window.localStorage.getItem(SETTINGS_KEY) || 'null')
      if (!parsed || typeof parsed !== 'object') return fresh
      fresh.size = clampSize(parsed.size)
      fresh.bubbles = parsed.bubbles !== false
      fresh.sound = parsed.sound !== false
      fresh.snap = parsed.snap !== false
      fresh.theme = parsed.theme === 'classic' ? 'classic' : 'glass'
      fresh.material = normalizeMaterial(parsed.material)
      if (typeof parsed.roleImage === 'string' && /^data:image\/(?:png|jpeg|webp);base64,/.test(parsed.roleImage) && parsed.roleImage.length < 1800000) fresh.roleImage = parsed.roleImage
      if (typeof parsed.roleName === 'string' && parsed.roleName.trim()) fresh.roleName = parsed.roleName.trim().slice(0, 16)
    } catch (_) {}
    return fresh
  }

  function saveSettings() {
    try { window.localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings)) } catch (_) {}
  }

  function applyVisualSettings() {
    host.style.setProperty('--acw-size', clampSize(settings.size) + 'px')
    var dark = detectDarkTheme()
    var mobile = usesMobileLayout()
    host.classList.toggle('acw-env-dark', dark)
    host.classList.toggle('acw-mobile', mobile)
    if (wrap) {
      wrap.classList.toggle('is-dark-env', dark)
      wrap.classList.toggle('is-mobile-env', mobile)
      var mat = settings.material || normalizeMaterial(null)
      var key = JSON.stringify(mat)
      if (key !== lastMaterialCss) {
        lastMaterialCss = key
        var b = mat.bubble, p = mat.panel
        wrap.style.setProperty('--mat-bubble-fill', (b.fill / 100).toString())
        wrap.style.setProperty('--mat-bubble-veil', (b.veil / 100).toString())
        wrap.style.setProperty('--mat-bubble-blur', b.blur + 'px')
        wrap.style.setProperty('--mat-bubble-protect', (mat.autoContrast ? Math.max(0, Math.min(1, (62 - b.fill) / 62)) * .9 : 0).toFixed(3))
        wrap.style.setProperty('--mat-panel-fill', (p.fill / 100).toString())
        wrap.style.setProperty('--mat-panel-veil', (p.veil / 100).toString())
        wrap.style.setProperty('--mat-panel-blur', p.blur + 'px')
        wrap.style.setProperty('--mat-panel-protect', (mat.autoContrast ? Math.max(0, Math.min(1, (72 - p.fill) / 72)) * .8 : 0).toFixed(3))
        wrap.setAttribute('data-bubble-tint', b.tint)
        wrap.setAttribute('data-panel-tint', p.tint)
      }
    }
  }

  function readLayout() {
    try {
      var parsed = JSON.parse(window.localStorage.getItem(LAYOUT_KEY) || 'null')
      if (parsed && Number.isFinite(parsed.left) && Number.isFinite(parsed.top)) {
        return {
          left: parsed.left,
          top: parsed.top,
          x: parsed.x === 'left' || parsed.x === 'right' ? parsed.x : null,
          y: parsed.y === 'top' || parsed.y === 'bottom' ? parsed.y : null,
        }
      }
    } catch (_) {}
    return null
  }

  function saveLayout() {
    try {
      if (layout) window.localStorage.setItem(LAYOUT_KEY, JSON.stringify(layout))
      else window.localStorage.removeItem(LAYOUT_KEY)
    } catch (_) {}
  }

  function positionHost(left, top) {
    var rect = host.getBoundingClientRect()
    var width = rect.width || clampSize(settings.size)
    var height = rect.height || clampSize(settings.size)
    var maxLeft = Math.max(0, window.innerWidth - width)
    var maxTop = Math.max(SNAP_MARGIN, window.innerHeight - height - SNAP_MARGIN)
    var x = Math.round(Math.max(0, Math.min(left, maxLeft)))
    var y = Math.round(Math.max(SNAP_MARGIN, Math.min(top, maxTop)))
    host.style.left = x + 'px'
    host.style.top = y + 'px'
    host.style.right = 'auto'
    host.style.bottom = 'auto'
    return { left: x, top: y, width: width, height: height }
  }

  // Free positioning while the pointer is down. Snapping happens on release.
  function clampHostPosition(left, top) {
    var p = positionHost(left, top)
    layout = { left: p.left, top: p.top, x: null, y: null }
    return layout
  }

  function applyLayout() {
    if (!layout) return
    var rect = host.getBoundingClientRect()
    var width = rect.width || clampSize(settings.size)
    var height = rect.height || clampSize(settings.size)
    var left = layout.left
    var top = layout.top
    if (layout.x === 'left') left = 0
    else if (layout.x === 'right') left = window.innerWidth - width
    if (layout.y === 'top') top = SNAP_MARGIN
    else if (layout.y === 'bottom') top = window.innerHeight - height - SNAP_MARGIN
    var p = positionHost(left, top)
    layout.left = p.left
    layout.top = p.top
  }

  // Whale-style magnetic edges: release near any screen edge and the pill docks
  // to it. Corners dock on both axes; dragging away again frees that axis.
  function snapHostAfterDrag() {
    var rect = host.getBoundingClientRect()
    var width = rect.width || clampSize(settings.size)
    var height = rect.height || clampSize(settings.size)
    var left = rect.left
    var top = rect.top
    var x = null
    var y = null
    if (!settings.snap) {
      layout = { left: Math.round(left), top: Math.round(top), x: null, y: null }
      saveLayout()
      render()
      positionThoughtBubble()
      return
    }
    // Left/right edge docking is flush with the viewport so the character can
    // genuinely hang off the edge. Vertical snapping keeps a small margin.
    if (left <= SNAP_DISTANCE) {
      left = 0
      x = 'left'
    } else if (window.innerWidth - (left + width) <= SNAP_DISTANCE) {
      left = window.innerWidth - width
      x = 'right'
    }
    if (top <= SNAP_MARGIN + SNAP_DISTANCE) {
      top = SNAP_MARGIN
      y = 'top'
    } else if (window.innerHeight - (top + height) <= SNAP_MARGIN + SNAP_DISTANCE) {
      top = window.innerHeight - height - SNAP_MARGIN
      y = 'bottom'
    }
    layout = { left: Math.round(left), top: Math.round(top), x: x, y: y }
    host.style.transition = 'left .22s cubic-bezier(.2,.8,.2,1), top .22s cubic-bezier(.2,.8,.2,1)'
    positionHost(left, top)
    saveLayout()
    render()
    positionThoughtBubble()
    setTimeout(function () { host.style.transition = '' }, 260)
  }

  // ---- Observed consumption ledger -------------------------------------------------
  // The BSS API reports a balance, not an itemised bill. We keep a tiny local
  // ledger and record each observed balance drop between two live snapshots.
  // Recharges/increases are not spending. Drops within one sync interval are
  // naturally one event (the API cannot split them further).
  function readLedger() {
    var fresh = { lastBalance: null, lastLiveAsOf: null, events: [] }
    try {
      var parsed = JSON.parse(window.localStorage.getItem(LEDGER_KEY) || 'null')
      if (!parsed || typeof parsed !== 'object') return fresh
      fresh.lastBalance = typeof parsed.lastBalance === 'string' && parseDecimalInput(parsed.lastBalance) ? parsed.lastBalance : null
      fresh.lastLiveAsOf = typeof parsed.lastLiveAsOf === 'string' ? parsed.lastLiveAsOf : null
      if (Array.isArray(parsed.events)) {
        fresh.events = parsed.events.filter(function (e) {
          return e && typeof e.delta === 'string' && parseDecimalInput(e.delta) && e.delta !== '0'
        }).slice(0, LEDGER_LIMIT).map(function (e) {
          return {
            at: typeof e.at === 'string' ? e.at : '',
            before: typeof e.before === 'string' ? e.before : '',
            after: typeof e.after === 'string' ? e.after : '',
            delta: e.delta,
          }
        })
      }
    } catch (_) {}
    return fresh
  }

  function saveLedger() {
    try { window.localStorage.setItem(LEDGER_KEY, JSON.stringify(ledger)) } catch (_) {}
  }

  function resetLedger() {
    ledger = { lastBalance: null, lastLiveAsOf: null, events: [] }
    try { window.localStorage.removeItem(LEDGER_KEY) } catch (_) {}
    ui.spend = null
    if (spendTimer) { clearTimeout(spendTimer); spendTimer = null }
  }

  function observeLiveBalance(payload) {
    var view = payload && payload.view
    if (!view || view.mode !== 'live' || !view.balance) return null
    var snapshotId = String(view.asOf || payload.now || '')
    if (snapshotId && snapshotId === ledger.lastLiveAsOf) return null
    var previous = ledger.lastBalance
    ledger.lastBalance = view.balance
    ledger.lastLiveAsOf = snapshotId
    var event = null
    if (previous && parseDecimalInput(previous) && parseDecimalInput(view.balance) && compareDecimalInput(view.balance, previous) < 0) {
      var delta = decimalSub(previous, view.balance)
      if (parseDecimalInput(delta) && delta !== '0') {
        event = { at: view.asOf || payload.now || new Date().toISOString(), before: previous, after: view.balance, delta: delta }
        ledger.events.unshift(event)
        if (ledger.events.length > LEDGER_LIMIT) ledger.events.length = LEDGER_LIMIT
      }
    }
    saveLedger()
    return event
  }

  function showConsumption(event) {
    if (!event) return
    if (!settings.bubbles) return
    ui.spend = event
    if (spendTimer) clearTimeout(spendTimer)
    spendTimer = setTimeout(function () {
      spendTimer = null
      ui.spend = null
      // Never rebuild a form the user is currently editing; the event is in
      // the persisted ledger and will appear when they return to the overview.
      if (!ui.busy && (!ui.open || ui.pane === 'overview')) render()
    }, 8000)
  }

  function decimalAdd(a, b) {
    var pa = parseDecimalInput(a) || ['0']
    var pb = parseDecimalInput(b) || ['0']
    var af = pa[1] || ''
    var bf = pb[1] || ''
    var scale = Math.max(af.length, bf.length)
    var sum = BigInt(pa[0] + af.padEnd(scale, '0')) + BigInt(pb[0] + bf.padEnd(scale, '0'))
    var text = sum.toString().padStart(scale + 1, '0')
    var integer = (scale ? text.slice(0, -scale) : text).replace(/^0+(?=\d)/, '')
    var fraction = scale ? text.slice(-scale).replace(/0+$/, '') : ''
    return fraction ? integer + '.' + fraction : integer
  }

  function decimalSub(a, b) {
    var pa = parseDecimalInput(a) || ['0']
    var pb = parseDecimalInput(b) || ['0']
    var af = pa[1] || ''
    var bf = pb[1] || ''
    var scale = Math.max(af.length, bf.length)
    var ai = BigInt(pa[0] + af.padEnd(scale, '0'))
    var bi = BigInt(pb[0] + bf.padEnd(scale, '0'))
    var diff = ai > bi ? ai - bi : 0n
    var text = diff.toString().padStart(scale + 1, '0')
    var integer = (scale ? text.slice(0, -scale) : text).replace(/^0+(?=\d)/, '')
    var fraction = scale ? text.slice(-scale).replace(/0+$/, '') : ''
    return fraction ? integer + '.' + fraction : integer
  }

  function roundedMoney2(value) {
    var p = parseDecimalInput(value) || ['0']
    var fraction = p[1] || ''
    if (fraction.length <= 2) return p[0] + '.' + fraction.padEnd(2, '0')
    var kept = BigInt(p[0] + fraction.slice(0, 2))
    if (fraction.charCodeAt(2) >= 53) kept += 1n
    var text = kept.toString().padStart(3, '0')
    return text.slice(0, -2) + '.' + text.slice(-2)
  }

  function spendAmount(delta) {
    var rounded = roundedMoney2(delta)
    if (rounded === '0.00') return '<¥0.01'
    return '¥' + groupDigits(rounded)
  }

  function localDateKey(date) {
    function pad(n) { return n < 10 ? '0' + n : String(n) }
    return date.getFullYear() + '-' + pad(date.getMonth() + 1) + '-' + pad(date.getDate())
  }

  function todayConsumption() {
    var events = ledger.events || []
    var today = localDateKey(new Date())
    var count = 0
    var total = '0'
    for (var i = 0; i < events.length; i++) {
      var d = new Date(events[i].at)
      if (!isNaN(d.getTime()) && localDateKey(d) === today) {
        count++
        total = decimalAdd(total, events[i].delta)
      }
    }
    return { count: count, total: total }
  }

  function formatEventTime(iso) {
    var d = new Date(iso)
    if (!iso || isNaN(d.getTime())) return '--:--:--'
    function pad(n) { return n < 10 ? '0' + n : String(n) }
    var clock = pad(d.getHours()) + ':' + pad(d.getMinutes()) + ':' + pad(d.getSeconds())
    return localDateKey(d) === localDateKey(new Date()) ? clock : pad(d.getMonth() + 1) + '-' + pad(d.getDate()) + ' ' + clock
  }

  function consumptionHtml(floating) {
    if (!ui.spend) return ''
    return '<div class="spend-pop ' + (floating ? 'floating' : 'inline') + '" role="status" title="' + esc('余额 ¥' + ui.spend.before + ' → ¥' + ui.spend.after) + '">' +
      '<span class="spend-icon">' + ICON.down + '</span>' +
      '<span class="spend-copy"><small>本次消耗</small><b>−' + esc(spendAmount(ui.spend.delta)) + '</b></span>' +
      '</div>'
  }

  function consumptionSectionHtml() {
    var events = ledger.events || []
    var today = todayConsumption()
    var todayCount = today.count
    var todayTotal = today.total
    var summary = todayCount > 0 ? '今日 ' + todayCount + ' 笔 · <b>−' + esc(spendAmount(todayTotal)) + '</b>' : '今日 0 笔'
    var html = '<div class="spend-section-head"><span class="label">' + ICON.trend + '最近消耗</span><span class="summary">' + summary + '</span></div>'
    if (!events.length) {
      html += '<div class="spend-empty">实时余额每次下降都会在这里记一笔，并在挂件旁弹出消耗气泡。</div>'
    } else {
      html += '<div class="spend-list" role="list" aria-label="最近的余额消耗记录">'
      for (var j = 0; j < events.length; j++) {
        var ev = events[j]
        html += '<div class="spend-row" role="listitem" title="' + esc('余额 ¥' + exactMoney(ev.before) + ' → ¥' + exactMoney(ev.after)) + '"><i class="pin"></i><span class="when">' + esc(formatEventTime(ev.at)) + '</span><span class="amt">−' + esc(spendAmount(ev.delta)) + '</span></div>'
      }
      html += '</div>'
    }
    html += '<div class="spend-note">按相邻两次实时同步的余额减少额记录；同一同步周期内的多次扣减会合并，充值等余额增加不计入。</div>'
    return html
  }

  async function getJson(path) {
    var response = await fetch('/aliyun-coupon/api/' + path, {
      method: 'GET', cache: 'no-store', credentials: 'same-origin', headers: { Accept: 'application/json' },
    })
    var payload = null
    try { payload = await response.json() } catch (_) {}
    if (!response.ok || !payload) {
      throw new Error((payload && payload.error && payload.error.message) || ('本机服务返回 HTTP ' + response.status))
    }
    return payload
  }

  async function postJson(path, body) {
    var response = await fetch('/aliyun-coupon/api/' + path, {
      method: 'POST', cache: 'no-store', credentials: 'same-origin',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify(body || {}),
    })
    var payload = null
    try { payload = await response.json() } catch (_) {}
    if (!payload) throw new Error('本机服务返回异常（HTTP ' + response.status + '）')
    return payload
  }

  function getAudioContext() {
    if (audioCtx) return audioCtx
    var AudioCtor = window.AudioContext || window.webkitAudioContext
    if (!AudioCtor) return null
    try { audioCtx = new AudioCtor() } catch (_) { audioCtx = null }
    return audioCtx
  }

  function unlockAudio() {
    try {
      var ctx = getAudioContext()
      if (ctx && ctx.state === 'suspended') ctx.resume().catch(function () {})
    } catch (_) {}
  }

  // A short, soft rising three-note chime synthesized locally with Web Audio:
  // no audio file, no network request. Only plays when a new turn/end signal
  // arrives from the host (or when the user presses 试听提示音).
  function playCompletionSound(force) {
    if (!force && !settings.sound) return
    try {
      var ctx = getAudioContext()
      if (!ctx) return
      var fire = function () {
        try {
          var start = ctx.currentTime + 0.025
          var notes = [
            [659.25, 0, .20, .082],
            [783.99, .095, .24, .074],
            [1046.50, .19, .40, .066],
          ]
          for (var i = 0; i < notes.length; i++) {
            var when = start + notes[i][1]
            var length = notes[i][2]
            var osc = ctx.createOscillator()
            var gain = ctx.createGain()
            osc.type = 'sine'
            osc.frequency.setValueAtTime(notes[i][0], when)
            gain.gain.setValueAtTime(0.0001, when)
            gain.gain.exponentialRampToValueAtTime(notes[i][3], when + .022)
            gain.gain.exponentialRampToValueAtTime(0.0001, when + length)
            osc.connect(gain)
            gain.connect(ctx.destination)
            osc.start(when)
            osc.stop(when + length + .035)
          }
        } catch (_) {}
      }
      if (ctx.state === 'suspended') ctx.resume().then(fire).catch(function () {})
      else fire()
    } catch (_) {}
  }

  function observeTurnSignal(payload) {
    var seq = Number(payload && payload.sync && payload.sync.turnSeq)
    if (!isFinite(seq) || seq < 0) seq = 0
    if (lastTurnSeq === null) { lastTurnSeq = seq; return }
    if (seq > lastTurnSeq) {
      lastTurnSeq = seq
      if (settings.sound) playCompletionSound(false)
    } else if (seq < lastTurnSeq) {
      // Host restarted: reset baseline silently.
      lastTurnSeq = seq
    }
  }

  function clearToastTimer() {
    if (toastTimer) { clearTimeout(toastTimer); toastTimer = null }
  }

  function setToast(type, text) {
    clearToastTimer()
    ui.toast = { type: type, text: text }
    toastTimer = setTimeout(function () {
      ui.toast = null
      toastTimer = null
      render()
    }, type === 'error' ? 6500 : 3400)
  }

  async function loadState(silent) {
    if (ui.busy) return
    if (!model && !silent) { ui.loading = true; render() }
    try {
      var payload = await getJson('state')
      if (!payload || !payload.view) throw new Error('本机服务返回的数据格式不正确')
      model = payload
      ui.fatal = ''
      observeTurnSignal(payload)
      var spendEvent = observeLiveBalance(payload)
      if (spendEvent) showConsumption(spendEvent)
      // First run with credentials configured: the host answers with the
      // existing snapshot while it fetches live data in the background. Check
      // back quickly (not on the 15-second poll) until the live cache arrives.
      if (payload.view.mode === 'manual' && payload.sync && payload.sync.configured && !payload.sync.hasLiveCache && !payload.sync.lastError) {
        if (liveRetryTimer) clearTimeout(liveRetryTimer)
        liveRetryTimer = setTimeout(function () {
          liveRetryTimer = null
          if (model && model.view && model.view.mode === 'manual' && !ui.busy) loadState(true)
        }, 650)
      }
    } catch (error) {
      if (!model) ui.fatal = error && error.message ? error.message : '无法读取本机余额数据'
    } finally {
      ui.loading = false
      if (!ui.busy && (!ui.open || ui.pane === 'overview')) render()
    }
  }

  function toastHtml(floating) {
    if (!ui.toast) return ''
    var icon = ui.toast.type === 'ok' ? ICON.check : ui.toast.type === 'error' ? ICON.warn : ICON.info
    return '<div class="toast ' + esc(ui.toast.type) + (floating ? ' floating' : '') + '" role="status">' + icon + '<span>' + esc(ui.toast.text) + '</span></div>'
  }

  function statusSummary(view) {
    if (!view || view.availableCount === 0) return { text: '无可用', cls: 'muted' }
    return { text: '可用', cls: '' }
  }

  function ticketHtml(view) {
    // Render only the sticker that is visible. The default right-docked widget
    // therefore downloads one 32 KB WebP instead of three base64 PNGs.
    var dock = !layout ? 'right' : layout.x === 'left' ? 'left' : 'right'
    var role = settings.roleImage
      ? { src: settings.roleImage, cls: 'mascot-img mascot-full' }
      : dock === 'left'
        ? { src: ART.left, cls: 'mascot-img mascot-peek peek-left' }
        : { src: ART.right, cls: 'mascot-img mascot-peek peek-right' }
    var mascot = '<img class="' + role.cls + '" src="' + esc(role.src) + '" alt="" aria-hidden="true" draggable="false" decoding="async">'
    if (!view) {
      var offline = Boolean(ui.fatal)
      return '<button type="button" class="ticket is-loading" id="acw-ticket" aria-label="' + (offline ? '阿里云卡券暂不可用，点击重试' : '阿里云卡券正在读取余额') + '" title="' + (offline ? '点击重试' : '正在读取本机余额') + '">' +
        mascot +
        '</button>'
    }
    var syncInfo = model.sync || {}
    var stateLabel = view.mode === 'live' ? (syncInfo.lastError ? '上次缓存的余额' : '实时余额') : '手动快照，尚未连接实时同步'
    var title = '阿里云卡券 · ' + stateLabel + '｜点击弹出余额气泡；按住角色拖动，松手自动挂边'
    if (ui.fatal) title = '点击重试读取本机余额'
    return '<button type="button" class="ticket" id="acw-ticket" aria-expanded="' + (ui.bubble ? 'true' : 'false') + '" aria-haspopup="dialog" aria-label="' + esc(title + '，可用余额 ' + view.balanceDisplay + ' 元') + '" title="' + esc(title) + '">' +
      mascot +
      '</button>'
  }

  function thoughtBubbleHtml(view) {
    var syncInfo = model.sync || {}
    var cls = view.mode === 'live' ? (syncInfo.lastError ? 'error' : '') : 'manual'
    var status = view.mode === 'live' ? (syncInfo.lastError ? '缓存余额' : '实时同步') : '手动快照'
    var today = todayConsumption()
    // No empty-state copy inside the bubble: only show consumption when it exists.
    var used = today.count > 0 ? '<div class="tb-sub">今日已用 ' + esc(spendAmount(today.total)) + '</div>' : ''
    var shownAmount = groupDigits(view.balanceDisplay)
    var pricing = model.pricing || null
    var tariff = pricing
      ? '<div class="tb-pricing ' + esc(pricing.phase) + '" title="' + esc('DeepSeek API 计价时段：' + pricing.summary + '，' + pricing.countdownText + '（' + pricing.nextAtLocal + ' 北京时间）') + '">' +
          '<span class="tb-phase-pill ' + esc(pricing.phase) + '" aria-label="' + esc(pricing.phase === 'idle' ? '当前闲时' : '当前忙时') + '">' + (pricing.phase === 'idle' ? '闲' : '忙') + '</span>' +
          '<span class="tb-pricing-next">' + esc(pricing.shortCountdownText) + '</span>' +
        '</div>'
      : ''
    // Compact first-version footprint: longer balances still get a little more
    // room before the unscaled cloud is scaled with the character.
    var cloudWidth = 148 + Math.max(0, Math.min(36, (shownAmount.length - 7) * 6))
    return '<div class="thought-wrap" style="width:' + cloudWidth + 'px" role="status" aria-live="polite" title="点击角色或右上角菜单">' +
      '<div class="thought-bubble">' +
        '<div class="tb-title">阿里云卡券余额</div>' +
        '<div class="tb-amount' + (shownAmount.length > 8 ? ' long' : '') + '"><span class="cur">¥</span><span>' + esc(shownAmount) + '</span></div>' +
        used +
        tariff +
        '<span class="tb-status ' + cls + '"><i></i>' + esc(status) + '</span>' +
      '</div>' +
      '<i class="tb-dot d1"></i><i class="tb-dot d2"></i>' +
      '</div>'
  }

  function menuButtonHtml() {
    return '<button type="button" id="acw-menu-btn" class="menu-btn" data-action="open-settings" aria-label="打开挂件设置" title="设置"><i></i><i></i><i></i></button>'
  }

  function couponCardHtml(c) {
    var isAvailable = c.status === 'Available'
    var kind = c.kind || '代金券'
    var no = c.no || c.id || ''
    var rows = ''
    if (no) rows += '<div class="meta-row"><span class="k">券编号</span><span class="v"><code>' + esc(no) + '</code></span></div>'
    if (c.scenarios) rows += '<div class="meta-row"><span class="k">适用范围</span><span class="v">' + esc(c.scenarios) + '</span></div>'
    if (c.products) rows += '<div class="meta-row"><span class="k">适用商品</span><span class="v">' + esc(c.products) + '</span></div>'
    if (c.expiryTime) rows += '<div class="meta-row"><span class="k">到期时间</span><span class="v">' + esc(formatTime(c.expiryTime)) + '</span></div>'
    if (!isAvailable && c.description) rows += '<div class="meta-row"><span class="k">说明</span><span class="v">' + esc(c.description) + '</span></div>'
    return '<div class="coupon ' + (isAvailable ? '' : 'muted') + '">' +
      '<div class="coupon-top"><span class="coupon-kind">' + esc(kind) + '</span><span class="tag ' + (isAvailable ? 'ok' : 'off') + '">' + esc(c.statusLabel || (isAvailable ? '可用' : c.status || '未知')) + '</span></div>' +
      '<div class="coupon-money"><span><small>可用余额</small><b>¥' + esc(groupDigits(exactMoney(c.balance))) + '</b></span><span class="face"><small>面值</small><b>¥' + esc(groupDigits(c.nominalDisplay || c.nominal)) + '</b></span></div>' +
      (rows ? '<div class="coupon-meta">' + rows + '</div>' : '') +
      '</div>'
  }

  function noticeHtml() {
    var sync = model.sync || {}
    if (!sync.configured || !sync.lastError) return ''
    var err = sync.lastError
    return '<div class="notice warn" role="alert"><b>' + ICON.warn + '实时同步未成功' + (model.view.mode === 'live' ? '，显示上次同步结果' : '，当前显示手动快照') + '</b><span>' + esc(err.message || '') + '</span>' + (err.hint ? '<small>' + esc(err.hint) + '</small>' : '') + '</div>'
  }

  function pricingCardHtml() {
    var p = model && model.pricing
    if (!p) return ''
    return '<div class="tariff-card ' + esc(p.phase) + '" role="group" aria-label="DeepSeek API 计价时段">' +
      '<div class="tariff-main">' +
        '<span class="tariff-icon">' + ICON.clock + '</span>' +
        '<div class="tariff-copy"><span class="tariff-label">计价时段</span><strong>' + esc(p.summary) + '</strong></div>' +
        '<span class="tariff-live">' + esc(p.countdownText) + '</span>' +
      '</div>' +
      '<div class="tariff-meta"><span>下次切换 ' + esc(p.nextAtLocal) + '</span><span>北京时间 · UTC+8</span></div>' +
      '<div class="tariff-note">工作日 09:00–12:00、14:00–18:00 为忙时，其余为闲时。仅为公开价目时钟，实际扣费以 DeepSeek 账单为准。</div>' +
    '</div>'
  }

  function overviewHtml() {
    var view = model.view
    var sync = model.sync || {}
    var pct = clampPercent(view.percent)
    var isLive = view.mode === 'live'
    var html = toastHtml(false)
    html += consumptionHtml(false)
    html += '<div class="panel-head"><div class="panel-title"><span class="logo sm">' + ICON.ticketSm + '</span><div><b>卡券明细</b><small>阿里云 · 优惠券与代金券</small></div></div><button type="button" class="icon-btn" data-action="close" aria-label="收起卡券明细" title="收起">' + ICON.close + '</button></div>'
    html += '<div class="source-line"><span class="mode-pill ' + (isLive ? 'live' : '') + '"><i class="pulse"></i>' + esc(view.sourceLabel) + (isLive ? ' · 官方接口' : sync.configured ? ' · 已暂停实时' : ' · 未连接实时') + '</span><span class="asof">' + esc(formatTime(view.asOf)) + ' 更新</span></div>'
    html += noticeHtml()
    html += '<div class="hero-label">可用余额（元）</div><div class="hero-amount"><span class="cur">¥</span>' + esc(groupDigits(exactMoney(view.balance))) + '</div>'
    html += '<div class="hero-sub"><span>面值 ¥' + esc(groupDigits(view.nominalDisplay)) + '</span><span class="sep"></span><span>剩余 ' + esc(view.percent) + '%</span><span class="sep"></span><span>' + (view.couponCount === 0 ? '暂无卡券' : view.couponCount + ' 张 · ' + view.availableCount + ' 张可用') + '</span></div>'
    html += '<div class="bar" role="progressbar" aria-label="卡券剩余比例" aria-valuemin="0" aria-valuemax="100" aria-valuenow="' + esc(view.percent) + '"><div class="bar-fill" style="width:' + pct + '%"></div></div>'
    html += '<div class="bar-labels"><span>已用 ¥' + esc(groupDigits(exactMoney(view.used))) + '</span><b>' + esc(view.percent) + '% 可用</b></div>'
    html += pricingCardHtml()
    html += consumptionSectionHtml()
    html += '<div class="section-head"><span class="label">卡券列表</span><span class="count">' + view.availableCount + ' 可用 / ' + view.couponCount + ' 张</span></div>'
    if (!view.coupons || view.coupons.length === 0) {
      html += '<div class="empty">没有查询到代金券</div>'
    } else {
      for (var i = 0; i < view.coupons.length; i++) html += couponCardHtml(view.coupons[i])
    }
    if (!isLive && view.note) html += '<div class="footnote">' + ICON.note + '<span>' + esc(view.note) + '</span></div>'
    var refreshing = ui.busy === 'refresh'
    html += '<div class="actions">' +
      '<button type="button" class="btn btn-primary" data-action="refresh" ' + (ui.busy ? 'disabled' : '') + '>' + '<span class="' + (refreshing ? 'spin' : '') + '">' + ICON.refresh + '</span>' + (refreshing ? '同步中…' : '刷新余额') + '</button>' +
      '<button type="button" class="btn btn-secondary" data-action="pane-edit" ' + (ui.busy ? 'disabled' : '') + '>' + ICON.edit + '编辑</button>' +
      '<button type="button" class="btn btn-icon" data-action="open-settings" aria-label="挂件设置" title="挂件设置" ' + (ui.busy ? 'disabled' : '') + '>' + ICON.gear + (sync.configured ? '<span class="live-dot"></span>' : '') + '</button>' +
      '</div>'
    html += '<div class="panel-foot">' + ICON.lock + '<span>数据仅保存在本机，不上传</span></div>'
    return html
  }

  function editHtml() {
    var first = (model.view.coupons && model.view.coupons[0]) || {}
    var d = ui.draft || { nominal: first.nominal || '', balance: first.balance || '', couponNo: first.no || first.id || '' }
    ui.draft = d
    var html = '<div class="form-head"><button type="button" class="icon-btn" data-action="pane-overview" aria-label="返回明细" title="返回">' + ICON.back + '</button><div><b>编辑卡券快照</b><small>保存后立即更新挂件显示</small></div></div>'
    html += '<form id="acw-edit-form" autocomplete="off" novalidate>'
    html += '<label class="field"><span class="field-label">面值（元）</span><span class="input-wrap"><span class="prefix">¥</span><input name="nominal" type="text" inputmode="decimal" spellcheck="false" maxlength="40" placeholder="例如 300.00" value="' + esc(d.nominal) + '" ' + (ui.busy ? 'disabled' : '') + '></span></label>'
    html += '<label class="field"><span class="field-label">可用余额（元）<em>最多 18 位小数</em></span><span class="input-wrap"><span class="prefix">¥</span><input name="balance" type="text" inputmode="decimal" spellcheck="false" maxlength="40" placeholder="例如 214.08" value="' + esc(d.balance) + '" ' + (ui.busy ? 'disabled' : '') + '></span></label>'
    html += '<label class="field"><span class="field-label">卡券编号 <em>选填</em></span><span class="input-wrap"><input name="couponNo" type="text" spellcheck="false" maxlength="80" placeholder="例如 941588330093" value="' + esc(d.couponNo) + '" ' + (ui.busy ? 'disabled' : '') + '></span></label>'
    html += '<div class="form-hint">金额按十进制精确计算，不经过浮点数。手动保存只更新本机快照，不会修改阿里云账户。</div>'
    if (ui.formError) html += '<div class="field-error" role="alert">' + esc(ui.formError) + '</div>'
    html += '<div class="form-actions"><button type="button" class="btn btn-secondary" data-action="pane-overview" ' + (ui.busy ? 'disabled' : '') + '>取消</button><button type="submit" class="btn btn-primary" ' + (ui.busy ? 'disabled' : '') + '>' + (ui.busy === 'manual' ? '保存中…' : '保存快照') + '</button></div>'
    html += '</form>'
    return html
  }

  function connectHtml() {
    var sync = model.sync || {}
    var html = '<div class="form-head"><button type="button" class="icon-btn" data-action="pane-overview" aria-label="返回明细" title="返回">' + ICON.back + '</button><div><b>实时同步</b><small>阿里云 BSS OpenAPI · 只读查询</small></div></div>'
    html += '<p class="lead">通过官方 <code>QueryCashCoupons</code> 实时读取账户内的代金券。连接后后台每 30 秒自动同步，挂件每 3 秒读取最新结果，并且每轮对话结束都会自动刷新余额。模型 API Key（<code>sk-…</code>）不能查询余额，需要独立的 RAM AccessKey。</p>'
    html += '<div class="callout"><b>最小权限：</b>给专用 RAM 用户授予 <code>bss:DescribeCoupons</code>（或只读策略 <code>AliyunBSSReadOnlyAccess</code>）。Secret 只保存在本机，接口不会回传明文。</div>'
    if (ui.formError) html += '<div class="field-error" role="alert">' + esc(ui.formError) + '</div>'

    if (sync.lockedByEnv) {
      html += '<div class="env-card"><div class="who">' + ICON.cloud + '<span>已由环境变量提供凭据</span></div><div class="masked">' + esc(sync.maskedAccessKeyId || '已配置') + '</div><p>当前为只读配置，无法在界面更换。移除环境变量 <code>ALIBABA_CLOUD_ACCESS_KEY_ID</code> 与 <code>ALIBABA_CLOUD_ACCESS_KEY_SECRET</code> 并重启 DSH 后，可改存到本机。</p></div>'
      html += '<div class="form-actions"><button type="button" class="btn btn-secondary" data-action="pane-overview" ' + (ui.busy ? 'disabled' : '') + '>返回</button><button type="button" class="btn btn-primary" data-action="sync-now" ' + (ui.busy ? 'disabled' : '') + '>' + '<span class="' + (ui.busy === 'refresh' ? 'spin' : '') + '">' + ICON.refresh + '</span>' + (ui.busy === 'refresh' ? '同步中…' : '立即同步') + '</button></div>'
      return html
    }

    var saved = Boolean(sync.configured && sync.source !== 'env')
    var idPlaceholder = saved ? '已保存 ' + sync.maskedAccessKeyId + '，留空则不变' : 'LTAI…（RAM AccessKey ID）'
    html += '<form id="acw-connect-form" autocomplete="off" novalidate>'
    html += '<label class="field"><span class="field-label">AccessKey ID' + (saved ? '<em>已保存</em>' : '') + '</span><span class="input-wrap"><input name="accessKeyId" type="text" spellcheck="false" autocomplete="off" maxlength="64" placeholder="' + esc(idPlaceholder) + '" ' + (ui.busy ? 'disabled' : '') + '></span></label>'
    html += '<label class="field"><span class="field-label">AccessKey Secret' + (saved ? '<em>已保存，不回显</em>' : '') + '</span><span class="input-wrap"><input name="accessKeySecret" type="password" autocomplete="new-password" spellcheck="false" maxlength="256" placeholder="' + (saved ? '留空则保持不变' : '只读 RAM 用户的 AccessKey Secret') + '" ' + (ui.busy ? 'disabled' : '') + '></span></label>'
    html += '<div class="form-hint">保存时会立即测试一次同步。首次填写两项都必填；之后只改其中一项即可。</div>'
    html += '<div class="form-actions"><button type="button" class="btn btn-secondary" data-action="pane-overview" ' + (ui.busy ? 'disabled' : '') + '>取消</button><button type="submit" class="btn btn-primary" ' + (ui.busy ? 'disabled' : '') + '>' + '<span class="' + (ui.busy === 'config' || ui.busy === 'connect-refresh' ? 'spin' : '') + '">' + (ui.busy === 'config' || ui.busy === 'connect-refresh' ? ICON.refresh : ICON.cloud) + '</span>' + (ui.busy === 'config' ? '保存中…' : ui.busy === 'connect-refresh' ? '同步中…' : '保存并同步') + '</button></div>'
    html += '</form>'
    if (saved) html += '<button type="button" class="link-btn" data-action="clear-config" ' + (ui.busy ? 'disabled' : '') + '>断开实时同步并清除本机凭据</button>'
    return html
  }

  function settingsDragHead(title, subtitle, withBack) {
    return '<div class="panel-head settings-head" data-panel-drag title="按住标题栏拖动设置窗">' +
      (withBack ? '<button type="button" class="icon-btn material-back" data-action="pane-settings" aria-label="返回设置" title="返回设置">' + ICON.back + '</button>' : '') +
      '<div class="panel-title"><b>' + esc(title) + '</b><small>' + esc(subtitle) + '</small></div>' +
      '<div class="settings-head-tools"><span class="panel-grip" aria-hidden="true">⠿</span>' +
      '<button type="button" class="settings-close" data-action="close" aria-label="收起设置" title="收起">' + ICON.close + '</button></div>' +
      '</div>'
  }

  var MATERIAL_NAMES = { frost: '冰霜', veil: '薄纱', clear: '清透', custom: '自定义' }
  var TINT_NAMES = { ice: '冰蓝', pearl: '月白', mint: '薄荷', lavender: '雾紫' }

  function materialSummary() {
    if (settings.theme === 'classic') return '经典不透明 · 切回玻璃可调'
    var name = MATERIAL_NAMES[settings.material.preset] || '自定义'
    return name + ' · 通透度 / 薄纱 / 模糊可调'
  }

  function materialPresetButtons(compact) {
    var names = ['frost', 'veil', 'clear', 'classic']
    var labels = { frost: '冰霜', veil: '薄纱', clear: '清透', classic: '经典' }
    var html = '<div class="material-presets' + (compact ? ' compact' : '') + '" role="group" aria-label="材质预设">'
    for (var i = 0; i < names.length; i++) {
      var id = names[i]
      var active = id === 'classic' ? settings.theme === 'classic' : (settings.theme === 'glass' && settings.material.preset === id)
      html += '<button type="button" class="mat-preset" data-action="material-preset" data-preset="' + id + '" aria-pressed="' + (active ? 'true' : 'false') + '" title="' + (id === 'classic' ? '不透明冰蓝实色' : '玻璃材质 · ' + labels[id]) + '">' + labels[id] + '</button>'
    }
    return html + '</div>'
  }

  function settingsHtml() {
    var busyRefresh = ui.busy === 'refresh'
    var roleName = settings.roleImage ? settings.roleName : '小魔女'
    var tab = ui.settingsTab === 'function' ? 'function' : 'appearance'
    var subtitle = settings.theme === 'glass' ? 'Aurora Glass · 明暗自动适配' : '经典不透明 · 冰蓝实色'
    var html = toastHtml(false) + consumptionHtml(false)
    html += settingsDragHead('挂件设置', subtitle, false)
    html += '<div class="settings-tabs" role="tablist" aria-label="设置分类">' +
      '<button type="button" role="tab" class="settings-tab" data-action="settings-tab" data-tab="appearance" aria-selected="' + (tab === 'appearance' ? 'true' : 'false') + '">外观</button>' +
      '<button type="button" role="tab" class="settings-tab" data-action="settings-tab" data-tab="function" aria-selected="' + (tab === 'function' ? 'true' : 'false') + '">功能</button>' +
      '</div>'
    html += '<div class="settings-body">'
    if (tab === 'appearance') {
      html += '<div class="set-row"><span class="set-label">角色</span><div class="set-control">' +
        '<span class="set-value" title="' + esc(roleName) + '">' + esc(roleName) + '</span>' +
        '<button type="button" class="set-btn" data-action="import-role" ' + (ui.busy ? 'disabled' : '') + '>导入</button>' +
        '<input type="file" id="acw-role-file" accept="image/png,image/jpeg,image/webp" hidden>' +
        '</div></div>'
      html += '<div class="set-row"><span class="set-label">大小</span><div class="set-control">' +
        '<input type="range" class="size-range" id="acw-size-range" min="' + MIN_SIZE + '" max="' + MAX_SIZE + '" step="2" value="' + clampSize(settings.size) + '" aria-label="挂件大小">' +
        '<input type="number" class="size-box" id="acw-size-box" min="' + MIN_SIZE + '" max="' + MAX_SIZE + '" step="2" value="' + clampSize(settings.size) + '" aria-label="挂件大小像素">' +
        '</div></div>'
      html += '<div class="set-row material-row"><span class="set-label">材质</span>' + materialPresetButtons(true) + '</div>'
      html += '<button type="button" class="workshop-entry" data-action="pane-material"><span class="workshop-icon">✦</span><span class="workshop-copy"><b>材质工坊</b><small>' + esc(materialSummary()) + '</small></span><span class="workshop-arrow" aria-hidden="true">›</span></button>'
    } else {
      html += '<div class="set-row"><span class="set-label">实时同步</span><div class="set-control">' +
        '<button type="button" class="set-btn wide" data-action="pane-connect" ' + (ui.busy ? 'disabled' : '') + '>' + ICON.cloud + 'AccessKey 设置</button>' +
        '</div></div>'
      html += '<div class="set-row"><span class="set-label">消耗气泡</span><div class="set-control">' +
        '<span class="set-value">实时消耗时弹出</span><input type="checkbox" class="set-check" id="acw-bubbles-toggle" data-setting="bubbles" aria-label="消耗气泡全局开关"' + (settings.bubbles ? ' checked' : '') + '>' +
        '</div></div>'
      html += '<div class="set-row"><span class="set-label">会话完成音</span><div class="set-control">' +
        '<button type="button" class="set-btn wide" data-action="test-sound">试听提示音</button>' +
        '<input type="checkbox" class="set-check" id="acw-sound-toggle" data-setting="sound" aria-label="每轮对话完成提示音"' + (settings.sound ? ' checked' : '') + '>' +
        '</div></div>'
      html += '<div class="set-row"><span class="set-label">吸附与翻转</span><div class="set-control">' +
        '<button type="button" class="set-btn wide" data-action="toggle-snap" aria-pressed="' + (settings.snap ? 'true' : 'false') + '">' + (settings.snap ? '已开启 · 自动镜像' : '已关闭 · 自由摆放') + '</button>' +
        '</div></div>'
      html += '<div class="set-separator"></div><div class="function-tools">' +
        '<button type="button" class="set-btn wide" data-action="clear-ledger" ' + (ui.busy ? 'disabled' : '') + '>清除消耗记录</button>' +
        '<button type="button" class="set-btn wide dashed" data-action="reset-appearance">恢复默认外观</button>' +
        '</div>'
    }
    html += '</div>'
    if (ui.settingsError) html += '<div class="field-error" role="alert">' + esc(ui.settingsError) + '</div>'
    html += '<div class="settings-quick">' +
      '<button type="button" class="set-btn wide" data-action="refresh" ' + (ui.busy ? 'disabled' : '') + '><span class="' + (busyRefresh ? 'spin' : '') + '">' + ICON.refresh + '</span>' + (busyRefresh ? '正在刷新…' : '刷新余额') + '</button>' +
      '<button type="button" class="set-btn wide" data-action="pane-overview">卡券明细</button>' +
      '</div>'
    html += '<div class="set-version">v' + esc(VERSION) + ' · 可用标题栏拖动</div>'
    return html
  }

  function materialRangeHtml(key, label, value, min, max, unit) {
    var shown = key === 'blur' ? value + ' px' : value + '%'
    return '<label class="mat-control"><span class="mat-control-head"><span>' + esc(label) + '</span><output data-mat-output="' + key + '">' + esc(shown) + '</output></span>' +
      '<input type="range" class="mat-range" data-mat-key="' + key + '" min="' + min + '" max="' + max + '" step="1" value="' + value + '" aria-label="' + esc(label) + '"></label>'
  }

  function materialHtml() {
    var mat = settings.material
    var target = ui.materialTarget === 'panel' ? 'panel' : 'bubble'
    var vals = mat.linked ? mat.bubble : mat[target]
    var scopeName = mat.linked ? '气泡与面板同步' : target === 'bubble' ? '当前调节：气泡' : '当前调节：面板'
    var html = toastHtml(false) + consumptionHtml(false)
    html += settingsDragHead('材质工坊', '拖动即时预览 · 自动保存', true)
    html += '<div class="mat-preview" aria-hidden="true"><span class="mat-preview-orb"><small>余额预览</small><b>¥ 194.21</b></span><span class="mat-preview-caption">' + esc(scopeName) + '</span></div>'
    if (!mat.linked) {
      html += '<div class="mat-targets" role="group" aria-label="调节对象">' +
        '<button type="button" class="mat-target" data-action="mat-target" data-target="bubble" aria-pressed="' + (target === 'bubble' ? 'true' : 'false') + '">气泡</button>' +
        '<button type="button" class="mat-target" data-action="mat-target" data-target="panel" aria-pressed="' + (target === 'panel' ? 'true' : 'false') + '">面板</button>' +
        '</div>'
    }
    if (settings.theme === 'classic') html += '<div class="mat-classic-note">' + ICON.info + '<span>经典主题为不透明实色。选择下方任一玻璃预设即可预览并调节。</span></div>'
    html += materialPresetButtons(true)
    html += '<div class="mat-controls">' +
      materialRangeHtml('fill', '底色浓度', vals.fill, 0, 140, '%') +
      materialRangeHtml('veil', '薄纱感', vals.veil, 0, 180, '%') +
      materialRangeHtml('blur', '模糊度', vals.blur, 0, 32, 'px') +
      '</div>'
    html += '<div class="mat-tone-label">色调</div><div class="mat-tones" role="group" aria-label="色调">'
    for (var i = 0; i < MATERIAL_TINTS.length; i++) {
      var tint = MATERIAL_TINTS[i]
      html += '<button type="button" class="mat-tone tint-' + tint + '" data-action="set-tint" data-tint="' + tint + '" aria-pressed="' + (vals.tint === tint ? 'true' : 'false') + '"><i></i>' + TINT_NAMES[tint] + '</button>'
    }
    html += '</div>'
    html += '<div class="mat-options">' +
      '<label class="mat-check"><input type="checkbox" class="set-check" data-material-setting="linked"' + (mat.linked ? ' checked' : '') + '><span><b>气泡与面板同步</b><small>关闭后可分别调节两者</small></span></label>' +
      '<label class="mat-check"><input type="checkbox" class="set-check" data-material-setting="autoContrast"' + (mat.autoContrast ? ' checked' : '') + '><span><b>自动保护文字可读性</b><small>越通透，越会保留柔和的文字衬底</small></span></label>' +
      '</div>'
    html += '<div class="mat-actions"><button type="button" class="set-btn wide dashed" data-action="reset-material">恢复默认材质</button><button type="button" class="set-btn wide" data-action="pane-settings">完成</button></div>'
    html += '<div class="set-version">v' + esc(VERSION) + ' · 单层模糊，后台不增加轮询</div>'
    return html
  }

  // Idempotent paint: polls typically arrive with identical visible data, so
  // keep the existing DOM (and hover/focus/scroll state) instead of rebuilding.
  // A different state still replaces the markup, then positions once per frame.
  function render(force) {
    var view = model && model.view ? model.view : null
    applyVisualSettings()
    var html = ticketHtml(view)
    if (ui.open && view && !ui.fatal) {
      var pane = ui.pane === 'edit' ? editHtml() : ui.pane === 'connect' ? connectHtml() : ui.pane === 'settings' ? settingsHtml() : ui.pane === 'material' ? materialHtml() : overviewHtml()
      var settingsPane = ui.pane === 'settings' || ui.pane === 'material'
      html += '<div class="panel' + (settingsPane ? ' settings-panel' : '') + '" id="acw-panel" role="dialog" aria-label="' + (ui.pane === 'material' ? '材质工坊' : ui.pane === 'settings' ? '挂件设置' : '阿里云卡券明细') + '">' + pane + '</div>'
    } else if (!ui.open && !ui.fatal && view) {
      if (ui.bubble) html += thoughtBubbleHtml(view) + menuButtonHtml()
      else if (ui.spend) html += consumptionHtml(true)
      else if (ui.toast) html += toastHtml(true)
    }
    var dock = !layout ? 'right' : layout.x === 'right' ? 'right' : layout.x === 'left' ? 'left' : ''
    var classes = 'acw'
    classes += ' theme-' + (settings.theme === 'classic' ? 'classic' : 'glass')
    if (detectDarkTheme()) classes += ' is-dark-env'
    if (usesMobileLayout()) classes += ' is-mobile-env'
    if (dock) classes += ' is-dock-' + dock
    if (ui.open && view && !ui.fatal) classes += ' is-open'
    if (ui.bubble && !ui.open && view && !ui.fatal) classes += ' is-bubbled'
    if (settings.roleImage) classes += ' has-custom-role'
    var htmlChanged = force || html !== lastHtml
    var classChanged = classes !== wrap.className
    if (!htmlChanged && !classChanged) return
    if (classChanged) wrap.className = classes
    if (htmlChanged) {
      // Keep reading position when a live minute tick rebuilds the same pane.
      var oldPanel = shadow.getElementById('acw-panel')
      var keepScroll = oldPanel && ui.open && lastPanelPane === ui.pane ? oldPanel.scrollTop : 0
      wrap.innerHTML = html
      lastHtml = html
      lastPanelPane = ui.open ? ui.pane : ''
      if (keepScroll) {
        var newPanel = shadow.getElementById('acw-panel')
        if (newPanel) newPanel.scrollTop = keepScroll
      }
      var ticket = shadow.getElementById('acw-ticket')
      if (ticket) ticket.addEventListener('pointerdown', onPointerDown)
      var handles = shadow.querySelectorAll('[data-panel-drag]')
      for (var hi = 0; hi < handles.length; hi++) handles[hi].addEventListener('pointerdown', onPanelDragStart)
    }
    if (layout) applyLayout()
    positionThoughtBubble()
    requestAnimationFrame(function () { positionThoughtBubble(); adjustPanel() })
  }

  // Adaptive cloud placement. The bubble scales with the chosen character
  // size, grows a little for long balances, prefers the whale-style upper-left
  // pose (upper-right when docked left), flips at horizontal bounds, moves
  // below when there is no room above, and never exceeds the viewport. The
  // hamburger is positioned OUTSIDE both the oval and the character artwork.
  function positionThoughtBubble() {
    var cloud = shadow.querySelector('.thought-wrap')
    if (!cloud) return
    var menu = shadow.getElementById('acw-menu-btn')
    var rect = host.getBoundingClientRect()
    var size = rect.width || clampSize(settings.size)
    var k = Math.max(.82, Math.min(1.65, size / 96))
    var w = cloud.offsetWidth || 136
    var h = cloud.offsetHeight || 93
    var vw = window.innerWidth, vh = window.innerHeight
    var dock = !layout ? 'right' : layout.x === 'right' ? 'right' : layout.x === 'left' ? 'left' : ''
    var charCenter = rect.left + size / 2 + (dock === 'left' ? -.5 : .5)
    var rightStyle = dock !== 'left'
    var visualW = w * k
    var visualH = h * k
    var left
    if (rightStyle) left = charCenter + 13 * k - visualW
    else left = charCenter - 13 * k
    // A freely dragged widget flips to the other shoulder if the preferred
    // upper-left pose would cross the left viewport boundary.
    if (!dock && left < 8) {
      var alternate = charCenter - 13 * k
      if (alternate + visualW <= vw - 8) { left = alternate; rightStyle = false }
    }
    left = Math.max(8, Math.min(left, Math.max(8, vw - 8 - visualW)))
    var top = rect.top - visualH
    var below = false
    if (top < 8) {
      below = true
      top = rect.bottom + 10 * k
      if (top + visualH > vh - 8) top = Math.max(8, vh - 8 - visualH)
    }
    cloud.classList.toggle('is-flipped', !rightStyle)
    cloud.classList.toggle('is-below', below)
    cloud.style.transform = 'scale(' + k + ')'
    cloud.style.left = (left - rect.left) + 'px'
    cloud.style.top = (top - rect.top) + 'px'
    if (!menu) return
    var mw = menu.offsetWidth || 28, mh = menu.offsetHeight || 28
    var mx = rightStyle ? left + visualW + 2 : left - 2 - mw
    var my = top + 10 * k
    // At very small character sizes there may be no room beside the oval:
    // hover above it instead of ever covering the mascot or the bubble.
    if (mx < 4 || mx + mw > vw - 4) {
      mx = rightStyle ? left + visualW - mw : left
      mx = Math.max(4, Math.min(vw - 4 - mw, mx))
      my = top - 4 - mh
      if (my < 4) my = top + visualH + 4
    }
    my = Math.max(4, Math.min(my, vh - 4 - mh))
    menu.style.left = (mx - rect.left) + 'px'
    menu.style.top = (my - rect.top) + 'px'
  }

  function adjustPanel() {
    var panel = shadow.getElementById('acw-panel')
    if (!panel) return
    var floatingPane = ui.pane === 'settings' || ui.pane === 'material'
    if (!usesMobileLayout() && floatingPane) {
      panel.classList.add('is-floating')
      panel.classList.remove('align-right', 'below')
      panel.style.right = 'auto'
      panel.style.bottom = 'auto'
      panel.style.maxHeight = Math.max(220, Math.min(570, window.innerHeight - 16)) + 'px'
      var pw = panel.offsetWidth || 300
      var ph = panel.offsetHeight || 320
      var pos = panelPos
      if (!pos) {
        var anchor = host.getBoundingClientRect()
        var dockLeft = layout && layout.x === 'left'
        pos = { left: dockLeft ? anchor.left : anchor.right - pw, top: anchor.bottom - ph }
      }
      pos.left = Math.round(Math.max(8, Math.min(pos.left, Math.max(8, window.innerWidth - 8 - pw))))
      pos.top = Math.round(Math.max(8, Math.min(pos.top, Math.max(8, window.innerHeight - 8 - ph))))
      panelPos = pos
      panel.style.left = pos.left + 'px'
      panel.style.top = pos.top + 'px'
      return
    }
    panel.classList.remove('is-floating')
    panel.style.left = ''
    panel.style.top = ''
    panel.style.right = ''
    panel.style.bottom = ''
    panel.style.maxHeight = ''
    panel.style.transform = ''
    if (usesMobileLayout()) return
    var rect = host.getBoundingClientRect()
    var pw = panel.offsetWidth || 340
    var alignRight = rect.left + pw > window.innerWidth - 8 && rect.right - pw >= 8
    panel.classList.toggle('align-right', alignRight)
    // The panel replaces the ticket visually. Prefer growing upward from the
    // ticket's bottom edge; if the user dragged the widget near the top, grow
    // downward from its top edge instead. Never exceed the viewport.
    var spaceAbove = rect.bottom - 8
    var spaceBelow = window.innerHeight - rect.top - 8
    var preferBelow = spaceAbove < 570 && spaceBelow > spaceAbove
    panel.classList.toggle('below', preferBelow)
    panel.style.maxHeight = Math.max(180, Math.min(570, preferBelow ? spaceBelow : spaceAbove)) + 'px'
  }

  function togglePanel() {
    if (!model) { loadState(false); return }
    ui.open = !ui.open
    ui.pane = 'overview'
    ui.settingsTab = 'appearance'
    ui.formError = ''
    ui.draft = null
    render()
    if (ui.open) loadState(true)
  }

  function closePanel() {
    if (!ui.open) return
    ui.open = false
    ui.pane = 'overview'
    ui.settingsTab = 'appearance'
    ui.formError = ''
    ui.draft = null
    render()
  }

  function openPane(pane) {
    ui.pane = pane
    ui.formError = ''
    ui.draft = null
    render()
  }

  function onPanelDragStart(event) {
    if (event.button !== undefined && event.button !== 0 && event.pointerType === 'mouse') return
    var button = event.target && event.target.closest ? event.target.closest('button') : null
    if (button) return
    var panel = shadow.getElementById('acw-panel')
    if (!panel || (ui.pane !== 'settings' && ui.pane !== 'material')) return
    var handle = event.currentTarget
    var mobile = usesMobileLayout()
    var rect = panel.getBoundingClientRect()
    panelDrag = {
      id: event.pointerId, x: event.clientX, y: event.clientY,
      left: rect.left, top: rect.top, handle: handle, panel: panel,
      mobile: mobile, moved: false,
    }
    try { handle.setPointerCapture(event.pointerId) } catch (_) {}
    handle.addEventListener('pointermove', onPanelDragMove)
    handle.addEventListener('pointerup', onPanelDragEnd)
    handle.addEventListener('pointercancel', onPanelDragEnd)
    if (!mobile) event.preventDefault()
  }

  function onPanelDragMove(event) {
    if (!panelDrag || event.pointerId !== panelDrag.id) return
    var dx = event.clientX - panelDrag.x
    var dy = event.clientY - panelDrag.y
    if (!panelDrag.moved && Math.sqrt(dx * dx + dy * dy) <= 3) return
    panelDrag.moved = true
    event.preventDefault()
    if (panelDrag.mobile) {
      // Mobile keeps the familiar bottom sheet: drag its header down to dismiss.
      var down = Math.max(0, dy)
      panelDrag.panel.style.animation = 'none'
      panelDrag.panel.style.transform = 'translateY(' + Math.round(down) + 'px)'
      return
    }
    var pw = panelDrag.panel.offsetWidth || 300
    var ph = panelDrag.panel.offsetHeight || 320
    var left = Math.round(Math.max(8, Math.min(panelDrag.left + dx, Math.max(8, window.innerWidth - 8 - pw))))
    var top = Math.round(Math.max(8, Math.min(panelDrag.top + dy, Math.max(8, window.innerHeight - 8 - ph))))
    panelDrag.panel.classList.add('is-dragging')
    panelDrag.panel.style.left = left + 'px'
    panelDrag.panel.style.top = top + 'px'
    panelPos = { left: left, top: top }
  }

  function onPanelDragEnd(event) {
    if (!panelDrag || event.pointerId !== panelDrag.id) return
    var state = panelDrag
    panelDrag = null
    try { state.handle.releasePointerCapture(event.pointerId) } catch (_) {}
    state.handle.removeEventListener('pointermove', onPanelDragMove)
    state.handle.removeEventListener('pointerup', onPanelDragEnd)
    state.handle.removeEventListener('pointercancel', onPanelDragEnd)
    if (state.mobile) {
      var pulled = Math.max(0, event.clientY - state.y)
      state.panel.style.transform = ''
      state.panel.style.animation = ''
      if (state.moved && pulled > 72 && event.type !== 'pointercancel') closePanel()
      return
    }
    state.panel.classList.remove('is-dragging')
    if (state.moved) savePanelPos()
  }

  function onPointerDown(event) {
    if (event.button !== undefined && event.button !== 0 && event.pointerType === 'mouse') return
    var rect = host.getBoundingClientRect()
    host.style.transition = ''
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: rect.left, top: rect.top, moved: false }
    try { event.currentTarget.setPointerCapture(event.pointerId) } catch (_) {}
    event.currentTarget.addEventListener('pointermove', onPointerMove)
    event.currentTarget.addEventListener('pointerup', onPointerUp)
    event.currentTarget.addEventListener('pointercancel', onPointerUp)
  }

  function onPointerMove(event) {
    if (!drag || event.pointerId !== drag.id) return
    var dx = event.clientX - drag.x
    var dy = event.clientY - drag.y
    if (!drag.moved && Math.sqrt(dx * dx + dy * dy) > 4) {
      drag.moved = true
      host.classList.add('acw-dragging')
      wrap.classList.add('is-dragging')
      wrap.classList.remove('is-dock-right', 'is-dock-left')
    }
    if (!drag.moved) return
    event.preventDefault()
    clampHostPosition(drag.left + dx, drag.top + dy)
    adjustPanel()
  }

  function onPointerUp(event) {
    if (!drag) return
    var wasMoved = drag.moved
    var target = event.currentTarget
    drag = null
    host.classList.remove('acw-dragging')
    wrap.classList.remove('is-dragging')
    try { target.releasePointerCapture(event.pointerId) } catch (_) {}
    target.removeEventListener('pointermove', onPointerMove)
    target.removeEventListener('pointerup', onPointerUp)
    target.removeEventListener('pointercancel', onPointerUp)
    if (wasMoved) {
      suppressClick = true
      snapHostAfterDrag()
      setTimeout(function () { suppressClick = false }, 0)
    }
  }

  function parseDecimalInput(text) {
    var trimmed = String(text == null ? '' : text).trim()
    if (!/^\d+(?:\.\d+)?$/.test(trimmed)) return null
    var bits = trimmed.split('.')
    bits[0] = bits[0].replace(/^0+(?=\d)/, '')
    if (bits[0].length > 24) return null
    if (bits[1] !== undefined && bits[1].length > 18) return null
    return bits
  }

  function compareDecimalInput(a, b) {
    var pa = parseDecimalInput(a), pb = parseDecimalInput(b)
    if (!pa || !pb) return NaN
    var af = pa[1] || '', bf = pb[1] || ''
    var scale = Math.max(af.length, bf.length)
    var ai = BigInt(pa[0] + af.padEnd(scale, '0'))
    var bi = BigInt(pb[0] + bf.padEnd(scale, '0'))
    return ai < bi ? -1 : ai > bi ? 1 : 0
  }

  async function refreshFromServer() {
    if (ui.busy) return
    if (!model || !model.sync || !model.sync.configured) {
      ui.open = true
      ui.pane = 'connect'
      ui.formError = ''
      render()
      return
    }
    ui.busy = 'refresh'
    ui.formError = ''
    render()
    try {
      var payload = await postJson('refresh', {})
      if (payload.state) model = payload.state
      if (payload.ok) {
        var consumed = observeLiveBalance(model)
        if (consumed) showConsumption(consumed)
        else setToast('ok', '余额已从阿里云同步')
      } else {
        setToast('error', (payload.error && payload.error.message) || '同步失败，请稍后重试')
      }
    } catch (error) {
      setToast('error', error && error.message ? error.message : '无法连接本机服务')
    } finally {
      ui.busy = ''
      render()
    }
  }

  async function submitManual(form) {
    if (ui.busy) return
    var nominal = form.elements.nominal.value.trim()
    var balance = form.elements.balance.value.trim()
    var couponNo = form.elements.couponNo.value.trim()
    ui.draft = { nominal: nominal, balance: balance, couponNo: couponNo }
    var pn = parseDecimalInput(nominal), pb = parseDecimalInput(balance)
    if (!pn) { ui.formError = '面值应为非负数字，例如 300 或 300.00'; render(); return }
    if (!pb) { ui.formError = '余额应为非负数字，最多保留 18 位小数'; render(); return }
    if (compareDecimalInput(nominal, '0') <= 0) { ui.formError = '面值必须大于 0'; render(); return }
    if (compareDecimalInput(balance, nominal) > 0) { ui.formError = '可用余额不能大于面值'; render(); return }
    ui.busy = 'manual'
    ui.formError = ''
    render()
    try {
      var payload = await postJson('manual', { nominal: nominal, balance: balance, couponNo: couponNo })
      if (payload.state) model = payload.state
      if (payload.ok) {
        ui.pane = 'overview'
        ui.draft = null
        setToast('ok', '快照已保存，挂件余额已更新')
      } else {
        ui.formError = (payload.error && payload.error.message) || '保存失败'
      }
    } catch (error) {
      ui.formError = error && error.message ? error.message : '无法连接本机服务'
    } finally {
      ui.busy = ''
      render()
    }
  }

  async function submitConnect(form) {
    if (ui.busy) return
    var id = form.elements.accessKeyId.value.trim()
    var secret = form.elements.accessKeySecret.value.trim()
    ui.busy = 'config'
    ui.formError = ''
    render()
    try {
      var saved = await postJson('config', { accessKeyId: id, accessKeySecret: secret })
      if (saved.state) model = saved.state
      if (!saved.ok) {
        ui.formError = (saved.error && saved.error.message) || '保存凭据失败'
        return
      }
      ui.busy = 'connect-refresh'
      resetLedger()
      render()
      var refreshed = await postJson('refresh', {})
      if (refreshed.state) model = refreshed.state
      if (refreshed.ok) {
        observeLiveBalance(model)
        ui.pane = 'overview'
        ui.formError = ''
        setToast('ok', '已连接阿里云 BSS，卡券余额已同步')
      } else {
        var err = refreshed.error || {}
        ui.formError = '凭据已保存，但同步失败：' + (err.message || '未知错误') + (err.hint ? '。' + err.hint : '')
      }
    } catch (error) {
      ui.formError = error && error.message ? error.message : '无法连接本机服务'
    } finally {
      ui.busy = ''
      render()
    }
  }

  async function syncNow() {
    if (ui.busy) return
    ui.busy = 'refresh'
    ui.formError = ''
    render()
    try {
      var refreshed = await postJson('refresh', {})
      if (refreshed.state) model = refreshed.state
      if (refreshed.ok) {
        var noticed = observeLiveBalance(model)
        ui.pane = 'overview'
        if (noticed) showConsumption(noticed)
        else setToast('ok', '已从阿里云同步最新余额')
      } else {
        var err = refreshed.error || {}
        ui.formError = (err.message || '同步失败') + (err.hint ? '。' + err.hint : '')
      }
    } catch (error) {
      ui.formError = error && error.message ? error.message : '无法连接本机服务'
    } finally {
      ui.busy = ''
      render()
    }
  }

  async function clearConfig() {
    if (ui.busy) return
    ui.busy = 'clear'
    ui.formError = ''
    render()
    try {
      var payload = await postJson('config', { clear: true })
      if (payload.state) model = payload.state
      if (payload.ok) {
        resetLedger()
        ui.pane = 'overview'
        setToast('ok', '已清除本机凭据，恢复手动快照')
      } else {
        ui.formError = (payload.error && payload.error.message) || '清除失败'
      }
    } catch (error) {
      ui.formError = error && error.message ? error.message : '无法连接本机服务'
    } finally {
      ui.busy = ''
      render()
    }
  }

  async function importRole(file) {
    if (!file) return
    if (!/^image\/(?:png|jpeg|webp)$/i.test(file.type || '')) {
      ui.settingsError = '请选择 PNG、JPG 或 WebP 图片。透明背景 PNG 的挂边效果最好。'
      render()
      return
    }
    if (file.size > 8 * 1024 * 1024) {
      ui.settingsError = '图片大于 8 MB，请先压缩后再导入。'
      render()
      return
    }
    try {
      var dataUrl = await new Promise(function (resolve, reject) {
        var reader = new FileReader()
        reader.onload = function () { resolve(String(reader.result || '')) }
        reader.onerror = function () { reject(new Error('读取图片失败')) }
        reader.readAsDataURL(file)
      })
      var image = await new Promise(function (resolve, reject) {
        var img = new Image()
        img.onload = function () { resolve(img) }
        img.onerror = function () { reject(new Error('无法解码这张图片')) }
        img.src = dataUrl
      })
      if (!image.naturalWidth || !image.naturalHeight) throw new Error('图片没有有效尺寸')
      function shrink(maxSide) {
        var scale = Math.min(1, maxSide / Math.max(image.naturalWidth, image.naturalHeight))
        var canvas = document.createElement('canvas')
        canvas.width = Math.max(1, Math.round(image.naturalWidth * scale))
        canvas.height = Math.max(1, Math.round(image.naturalHeight * scale))
        var ctx = canvas.getContext('2d')
        ctx.imageSmoothingEnabled = true
        ctx.imageSmoothingQuality = 'high'
        ctx.clearRect(0, 0, canvas.width, canvas.height)
        ctx.drawImage(image, 0, 0, canvas.width, canvas.height)
        return canvas.toDataURL('image/png')
      }
      var png = shrink(384)
      if (png.length > 1500000) png = shrink(256)
      if (png.length >= 1800000) throw new Error('图片处理后仍过大，请换一张更简单的透明 PNG')
      settings.roleImage = png
      settings.roleName = (String(file.name || '').replace(/\.[^.]+$/, '').trim() || '自定义角色').slice(0, 16)
      saveSettings()
      ui.settingsError = ''
      setToast('ok', '已导入自定义角色：' + settings.roleName)
      render()
    } catch (error) {
      ui.settingsError = (error && error.message) || '导入角色失败'
      render()
    }
  }

  shadow.addEventListener('click', function (event) {
    var ticket = event.target && event.target.closest ? event.target.closest('#acw-ticket') : null
    if (ticket) {
      if (suppressClick) { suppressClick = false; return }
      if (!model || !model.view || ui.fatal) { loadState(false); return }
      ui.bubble = !ui.bubble
      ui.settingsError = ''
      render()
      if (ui.bubble) loadState(true)
      return
    }
    var button = event.target && event.target.closest ? event.target.closest('[data-action]') : null
    if (!button || button.disabled) return
    var action = button.getAttribute('data-action')
    if (action === 'close') closePanel()
    else if (action === 'open-settings') {
      ui.bubble = false
      ui.open = true
      ui.pane = 'settings'
      ui.settingsTab = 'appearance'
      ui.materialTarget = 'bubble'
      ui.formError = ''
      ui.settingsError = ''
      render()
      loadState(true)
    }
    else if (action === 'pane-edit') { ui.editDraftFromView = true; ui.draft = null; openPane('edit') }
    else if (action === 'pane-connect') openPane('connect')
    else if (action === 'pane-settings') openPane('settings')
    else if (action === 'pane-material') openPane('material')
    else if (action === 'pane-overview') { openPane('overview') }
    else if (action === 'settings-tab') {
      ui.settingsTab = button.getAttribute('data-tab') === 'function' ? 'function' : 'appearance'
      render()
    }
    else if (action === 'mat-target') {
      ui.materialTarget = button.getAttribute('data-target') === 'panel' ? 'panel' : 'bubble'
      render()
    }
    else if (action === 'material-preset') applyMaterialPreset(button.getAttribute('data-preset'))
    else if (action === 'reset-material') {
      settings.material = normalizeMaterial(null)
      saveSettings()
      ui.settingsError = ''
      applyVisualSettings()
      render()
    }
    else if (action === 'set-tint') {
      var tint = button.getAttribute('data-tint')
      if (MATERIAL_TINTS.indexOf(tint) >= 0) {
        if (settings.material.linked) {
          settings.material.bubble.tint = tint
          settings.material.panel.tint = tint
        } else {
          settings.material[ui.materialTarget === 'panel' ? 'panel' : 'bubble'].tint = tint
        }
        settings.material.preset = 'custom'
        saveSettings()
        applyVisualSettings()
        render()
      }
    }
    else if (action === 'refresh') refreshFromServer()
    else if (action === 'sync-now') syncNow()
    else if (action === 'clear-config') clearConfig()
    else if (action === 'import-role') { var picker = shadow.getElementById('acw-role-file'); if (picker) picker.click() }
    else if (action === 'clear-ledger') { resetLedger(); ui.settingsError = ''; setToast('ok', '消耗记录已清除'); render() }
    else if (action === 'test-sound') playCompletionSound(true)
    else if (action === 'toggle-snap') { settings.snap = !settings.snap; saveSettings(); render() }
    else if (action === 'toggle-theme') { settings.theme = settings.theme === 'glass' ? 'classic' : 'glass'; saveSettings(); ui.settingsError = ''; render() }
    else if (action === 'reset-appearance') {
      var keepLayout = layout
      settings = { size: usesMobileLayout() ? MOBILE_DEFAULT_SIZE : DEFAULT_SIZE, bubbles: true, sound: true, snap: true, theme: 'glass', roleImage: null, roleName: '小魔女', material: normalizeMaterial(null) }
      layout = keepLayout
      saveSettings()
      ui.settingsError = ''
      setToast('ok', '已恢复默认外观与大小')
      render()
    }
  })

  shadow.addEventListener('submit', function (event) {
    if (event.target && event.target.id === 'acw-edit-form') {
      event.preventDefault()
      submitManual(event.target)
    } else if (event.target && event.target.id === 'acw-connect-form') {
      event.preventDefault()
      submitConnect(event.target)
    }
  })

  shadow.addEventListener('input', function (event) {
    var target = event.target
    if (!target) return
    if (target.getAttribute && target.getAttribute('data-mat-key')) {
      var matKey = target.getAttribute('data-mat-key')
      var limits = matKey === 'fill' ? [0, 140] : matKey === 'veil' ? [0, 180] : matKey === 'blur' ? [0, 32] : null
      if (!limits) return
      var matValue = materialNumber(target.value, limits[0], limits[1], 100)
      var material = settings.material
      if (settings.theme === 'classic') {
        settings.theme = 'glass'
        wrap.classList.remove('theme-classic')
        wrap.classList.add('theme-glass')
      }
      if (material.linked) {
        material.bubble[matKey] = matValue
        material.panel[matKey] = matValue
      } else {
        material[ui.materialTarget === 'panel' ? 'panel' : 'bubble'][matKey] = matValue
      }
      material.preset = 'custom'
      applyVisualSettings()
      scheduleMaterialSave()
      var output = shadow.querySelector('[data-mat-output="' + matKey + '"]')
      if (output) output.textContent = matKey === 'blur' ? matValue + ' px' : matValue + '%'
      var presetButtons = shadow.querySelectorAll('[data-action="material-preset"]')
      for (var pi = 0; pi < presetButtons.length; pi++) presetButtons[pi].setAttribute('aria-pressed', 'false')
      return
    }
    if (target.id === 'acw-size-range') {
      var size = clampSize(target.value)
      settings.size = size
      saveSettings()
      applyVisualSettings()
      var box = shadow.getElementById('acw-size-box')
      if (box) box.value = String(size)
      if (layout) applyLayout()
      adjustPanel()
      return
    }
    if (!target.name) return
    if (ui.pane === 'edit' && ui.draft) ui.draft[target.name] = target.value
  })

  shadow.addEventListener('change', function (event) {
    var target = event.target
    if (!target) return
    if (target.getAttribute && target.getAttribute('data-material-setting')) {
      var materialName = target.getAttribute('data-material-setting')
      var mat = settings.material
      if (materialName === 'linked') {
        mat.linked = Boolean(target.checked)
        if (mat.linked) {
          var source = ui.materialTarget === 'panel' ? mat.panel : mat.bubble
          var copy = cloneSurface(source)
          mat.bubble = cloneSurface(copy)
          mat.panel = copy
        }
      } else if (materialName === 'autoContrast') {
        mat.autoContrast = Boolean(target.checked)
      }
      saveSettings()
      applyVisualSettings()
      render()
      return
    }
    if (target.getAttribute && target.getAttribute('data-mat-key')) {
      if (materialSaveTimer) { clearTimeout(materialSaveTimer); materialSaveTimer = null }
      saveSettings()
      return
    }
    if (target.id === 'acw-size-box') {
      var size = clampSize(target.value)
      settings.size = size
      target.value = String(size)
      var range = shadow.getElementById('acw-size-range')
      if (range) range.value = String(size)
      saveSettings()
      applyVisualSettings()
      if (layout) applyLayout()
      adjustPanel()
    } else if (target.getAttribute && target.getAttribute('data-setting')) {
      var settingName = target.getAttribute('data-setting')
      if (settingName === 'bubbles') {
        settings.bubbles = Boolean(target.checked)
        saveSettings()
        if (!settings.bubbles) {
          ui.spend = null
          if (spendTimer) { clearTimeout(spendTimer); spendTimer = null }
        }
      } else if (settingName === 'sound') {
        settings.sound = Boolean(target.checked)
        saveSettings()
        if (settings.sound) unlockAudio()
      }
    } else if (target.id === 'acw-role-file') {
      var file = target.files && target.files[0]
      target.value = ''
      if (file) importRole(file)
    }
  })

  host.addEventListener('dsh-acw:reload', function () { loadState(true) })

  document.addEventListener('pointerdown', function (event) {
    if (!ui.open && !ui.bubble) return
    if (event.target === host || event.composedPath().indexOf(host) !== -1) return
    if (ui.open) closePanel()
    else if (ui.bubble) { ui.bubble = false; render() }
  }, true)

  window.addEventListener('keydown', function (event) {
    if (event.key !== 'Escape') return
    if (ui.open) closePanel()
    else if (ui.bubble) { ui.bubble = false; render() }
  })
  // Browsers require a user gesture before Web Audio can make sound. Capture
  // the first click/keypress anywhere in DSH so the completion chime is ready
  // by the time an agent turn finishes.
  window.addEventListener('pointerdown', unlockAudio, { capture: true, passive: true })
  window.addEventListener('keydown', unlockAudio, { capture: true })

  window.addEventListener('resize', function () {
    applyVisualSettings()
    if (layout) applyLayout()
    positionThoughtBubble()
    adjustPanel()
  })

  try {
    var schemeWatch = window.matchMedia('(prefers-color-scheme: dark)')
    if (schemeWatch && typeof schemeWatch.addEventListener === 'function') {
      schemeWatch.addEventListener('change', function () { applyVisualSettings() })
    }
  } catch (_) {}

  // Poll only while the tab is visible, one request in flight at a time. The
  // old interval kept waking and fetching in background tabs.
  function schedulePoll() {
    if (pollTimer) clearTimeout(pollTimer)
    pollTimer = setTimeout(async function () {
      pollTimer = null
      if (document.hidden) return
      await loadState(true)
      if (!document.hidden && !pollTimer) schedulePoll()
    }, POLL_MS)
  }
  document.addEventListener('visibilitychange', function () {
    if (document.hidden) {
      if (pollTimer) { clearTimeout(pollTimer); pollTimer = null }
      return
    }
    if (model) loadState(true)
    if (!pollTimer) schedulePoll()
  })

  // The external stylesheet may arrive just after the first paint; reposition
  // the cloud/sheet once real widths are available.
  sheet.addEventListener('load', function () { render(true) })
  document.body.appendChild(host)
  applyVisualSettings()
  if (layout) applyLayout()
  render()
  loadState(false)
  schedulePoll()
})()
