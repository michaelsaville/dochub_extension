// DocHub Vault — Popup Logic

// ── State ────────────────────────────────────────────────────────────────────
let config = { url: '', apiKey: '' }
let allCredentials = []
let pageMatches = []
let currentTabUrl = ''
let openCredential = null   // credential meta currently shown in overlay
let revealedData = null     // { password, totp, totpCode } from /reveal
let totpInterval = null

// Client colour palette (cycles)
const CLIENT_COLOURS = [
  '#4f8ef7', '#8b5cf6', '#10b981', '#f59e0b',
  '#ef4444', '#06b6d4', '#ec4899', '#84cc16',
]
const clientColourMap = new Map()
function clientColour(clientId) {
  if (!clientColourMap.has(clientId)) {
    clientColourMap.set(clientId, CLIENT_COLOURS[clientColourMap.size % CLIENT_COLOURS.length])
  }
  return clientColourMap.get(clientId)
}

// ── DOM refs ─────────────────────────────────────────────────────────────────
const $ = id => document.getElementById(id)
const screens = { setup: $('screen-setup'), main: $('screen-main'), settings: $('screen-settings') }

function showScreen(name) {
  Object.values(screens).forEach(s => s.classList.add('hidden'))
  screens[name].classList.remove('hidden')
}

// ── Init ─────────────────────────────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', async () => {
  const stored = await chrome.storage.local.get(['docHubUrl', 'docHubKey'])
  if (stored.docHubUrl && stored.docHubKey) {
    config = { url: stored.docHubUrl.replace(/\/$/, ''), apiKey: stored.docHubKey }
    showScreen('main')
    getCurrentTabUrl()
    loadCredentials()
  } else {
    showScreen('setup')
  }

  bindEvents()
})

async function getCurrentTabUrl() {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    currentTabUrl = tab?.url || ''
  } catch { currentTabUrl = '' }
}

// ── API ───────────────────────────────────────────────────────────────────────
async function apiGet(path) {
  const res = await fetch(config.url + path, {
    headers: { Authorization: `Bearer ${config.apiKey}` },
  })
  if (!res.ok) throw new Error(`API error ${res.status}`)
  return res.json()
}

async function loadCredentials() {
  setLoading(true)
  try {
    const [credsRes, matchRes] = await Promise.all([
      apiGet('/api/v1/credentials'),
      currentTabUrl ? apiGet(`/api/v1/credentials/search?url=${encodeURIComponent(currentTabUrl)}`) : Promise.resolve({ credentials: [] }),
    ])
    allCredentials = credsRes.credentials || []
    pageMatches = matchRes.credentials || []
    renderList($('search-input').value.trim())
  } catch (e) {
    showError(e.message)
  } finally {
    setLoading(false)
  }
}

async function revealCredential(id) {
  return apiGet(`/api/v1/credentials/${id}/reveal`)
}

// ── Render ────────────────────────────────────────────────────────────────────
function renderList(query = '') {
  const content = $('main-content')
  const loading = $('loading')
  const empty = $('empty-state')

  const q = query.toLowerCase()
  const filter = c =>
    !q ||
    c.label.toLowerCase().includes(q) ||
    (c.username || '').toLowerCase().includes(q) ||
    (c.client?.name || '').toLowerCase().includes(q) ||
    (c.url || '').toLowerCase().includes(q)

  const filtered = allCredentials.filter(filter)
  const matchIds = new Set(pageMatches.map(c => c.id))
  const matches = filtered.filter(c => matchIds.has(c.id))
  const rest = filtered.filter(c => !matchIds.has(c.id))

  content.innerHTML = ''
  loading.classList.add('hidden')

  if (filtered.length === 0) {
    empty.classList.remove('hidden')
    return
  }
  empty.classList.add('hidden')

  // Page matches section
  if (matches.length > 0 && !q) {
    const hdr = document.createElement('div')
    hdr.className = 'section-header match-header'
    hdr.innerHTML = `Matches for this page <span class="section-badge">${matches.length}</span>`
    content.appendChild(hdr)
    matches.forEach(c => content.appendChild(buildCredRow(c, true)))
  }

  // Group rest by client
  const grouped = new Map()
  rest.forEach(c => {
    const key = c.client?.id || 'uncategorised'
    if (!grouped.has(key)) grouped.set(key, { name: c.client?.name || 'Uncategorised', creds: [] })
    grouped.get(key).creds.push(c)
  })

  if (q && matches.length > 0) {
    // Show matches inline without grouping when searching
    matches.forEach(c => content.appendChild(buildCredRow(c, true)))
  }

  grouped.forEach(({ name, creds }, clientId) => {
    const colour = clientColour(clientId)
    const grpHdr = document.createElement('div')
    grpHdr.className = 'client-group-header'
    grpHdr.innerHTML = `<span class="client-dot" style="background:${colour}"></span>${escHtml(name)}`
    content.appendChild(grpHdr)
    creds.forEach(c => content.appendChild(buildCredRow(c, false)))
  })
}

function buildCredRow(cred, isMatch) {
  const colour = clientColour(cred.client?.id || 'uncategorised')
  const row = document.createElement('div')
  row.className = 'cred-row' + (isMatch ? ' match-row' : '')
  row.dataset.id = cred.id

  const icon = credIcon(cred)
  const clientName = cred.client?.name || 'Uncategorised'

  row.innerHTML = `
    <div class="cred-icon">${icon}</div>
    <div class="cred-info">
      <div class="cred-label">${escHtml(cred.label)}</div>
      <div class="cred-meta">${cred.username ? escHtml(cred.username) : '<span style="color:var(--text-muted)">No username</span>'}</div>
    </div>
    <span class="cred-client-badge" style="color:${colour};border-color:${colour}40;background:${colour}12">${escHtml(clientName)}</span>
    <div class="cred-row-actions">
      <button class="quick-btn fill-quick" data-id="${cred.id}" title="Autofill">Fill</button>
    </div>
  `

  row.addEventListener('click', e => {
    if (e.target.closest('.quick-btn')) return
    openDetail(cred)
  })

  row.querySelector('.fill-quick').addEventListener('click', async e => {
    e.stopPropagation()
    await quickFill(cred.id)
  })

  return row
}

function credIcon(cred) {
  if (cred.url) {
    try {
      const host = new URL(cred.url).hostname
      return `<img src="https://www.google.com/s2/favicons?domain=${host}&sz=20" width="16" height="16" style="border-radius:3px" onerror="this.style.display='none'">`
    } catch {}
  }
  return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><rect x="3" y="11" width="18" height="11" rx="2"/><path d="M7 11V7a5 5 0 0 1 10 0v4"/></svg>`
}

// ── Detail Overlay ─────────────────────────────────────────────────────────────
async function openDetail(cred) {
  openCredential = cred
  revealedData = null

  const colour = clientColour(cred.client?.id || 'uncategorised')
  const clientName = cred.client?.name || 'Uncategorised'

  $('ov-label').textContent = cred.label
  $('ov-client').textContent = clientName
  $('ov-client').style.cssText = `color:${colour};border-color:${colour}40;background:${colour}12`

  // Username
  if (cred.username) {
    $('ov-username').textContent = cred.username
    $('ov-user-row').classList.remove('hidden')
  } else {
    $('ov-user-row').classList.add('hidden')
  }

  // Password (hidden until reveal)
  $('ov-password').textContent = '••••••••'
  $('ov-password').classList.add('password-dots')
  $('ov-reveal-btn').textContent = 'Show'

  // URL
  if (cred.url) {
    $('ov-url').textContent = cred.url
    $('ov-url-row').classList.remove('hidden')
  } else {
    $('ov-url-row').classList.add('hidden')
  }

  // Notes
  if (cred.notes) {
    $('ov-notes').textContent = cred.notes
    $('ov-notes-row').classList.remove('hidden')
  } else {
    $('ov-notes-row').classList.add('hidden')
  }

  // TOTP — hide until revealed
  $('ov-totp-row').classList.add('hidden')
  stopTotpTimer()

  $('ov-fill-status').classList.add('hidden')
  $('overlay').classList.remove('hidden')

  // Auto-reveal
  await doReveal()
}

function closeDetail() {
  $('overlay').classList.add('hidden')
  stopTotpTimer()
  openCredential = null
  revealedData = null
}

async function doReveal() {
  if (!openCredential) return
  try {
    $('ov-reveal-btn').textContent = '...'
    const data = await revealCredential(openCredential.id)
    revealedData = data

    $('ov-password').textContent = data.password
    $('ov-password').classList.remove('password-dots')
    $('ov-reveal-btn').textContent = 'Hide'

    if (data.totp) {
      $('ov-totp-row').classList.remove('hidden')
      startTotpTimer(data.totp)
    }
  } catch {
    $('ov-reveal-btn').textContent = 'Show'
  }
}

// ── TOTP Timer ────────────────────────────────────────────────────────────────
async function startTotpTimer(totpSeed) {
  stopTotpTimer()

  async function tick() {
    const code = await generateTotp(totpSeed)
    const secs = 30 - (Math.floor(Date.now() / 1000) % 30)
    const progress = secs / 30
    const circumference = 50.3

    $('ov-totp-code').textContent = code.slice(0, 3) + ' ' + code.slice(3)
    $('ov-totp-secs').textContent = secs
    $('ov-totp-ring').style.strokeDashoffset = circumference * (1 - progress)
    $('ov-totp-ring').style.stroke = secs <= 5 ? 'var(--warning)' : 'var(--success)'
    $('ov-totp-code').style.color = secs <= 5 ? 'var(--warning)' : 'var(--success)'
  }

  await tick()
  totpInterval = setInterval(tick, 1000)
}

function stopTotpTimer() {
  if (totpInterval) { clearInterval(totpInterval); totpInterval = null }
  $('ov-totp-code').textContent = '——————'
}

// TOTP generation using Web Crypto (RFC 6238)
function base32Decode(s) {
  const alpha = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ234567'
  const clean = s.toUpperCase().replace(/\s/g, '').replace(/=+$/, '')
  let bits = 0, val = 0
  const out = []
  for (const ch of clean) {
    const idx = alpha.indexOf(ch)
    if (idx === -1) continue
    val = (val << 5) | idx
    bits += 5
    if (bits >= 8) { out.push((val >>> (bits - 8)) & 0xff); bits -= 8 }
  }
  return new Uint8Array(out)
}

async function generateTotp(secret) {
  const keyBytes = base32Decode(secret)
  const counter = Math.floor(Date.now() / 1000 / 30)
  const buf = new ArrayBuffer(8)
  new DataView(buf).setUint32(4, counter, false)

  const cryptoKey = await crypto.subtle.importKey(
    'raw', keyBytes, { name: 'HMAC', hash: 'SHA-1' }, false, ['sign']
  )
  const sig = await crypto.subtle.sign('HMAC', cryptoKey, buf)
  const hash = new Uint8Array(sig)
  const offset = hash[hash.length - 1] & 0xf
  const code = ((hash[offset] & 0x7f) << 24) | (hash[offset+1] << 16) | (hash[offset+2] << 8) | hash[offset+3]
  return String(code % 1_000_000).padStart(6, '0')
}

// ── Autofill ──────────────────────────────────────────────────────────────────
async function quickFill(credId) {
  const cred = allCredentials.find(c => c.id === credId)
  if (!cred) return
  try {
    const data = await revealCredential(credId)
    await sendFill(cred.username, data.password)
  } catch {}
}

async function sendFill(username, password) {
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
    if (!tab?.id) throw new Error('No active tab')
    const result = await chrome.tabs.sendMessage(tab.id, {
      type: 'DOCHUB_FILL', username, password,
    })
    return result
  } catch {
    // Content script may not be injected on this page — try scripting API fallback
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true })
      await chrome.scripting.executeScript({
        target: { tabId: tab.id },
        func: (u, p) => {
          function setVal(el, v) {
            const s = Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, 'value')?.set
            if (s) s.call(el, v); else el.value = v
            el.dispatchEvent(new Event('input', { bubbles: true }))
            el.dispatchEvent(new Event('change', { bubbles: true }))
          }
          document.querySelectorAll('input[type="password"]').forEach(pw => {
            setVal(pw, p)
            const form = pw.closest('form') || pw.parentElement?.parentElement
            if (form && u) {
              const uf = form.querySelector('input[type="text"],input[type="email"],input[autocomplete="username"],input[autocomplete="email"]')
              if (uf) setVal(uf, u)
            }
          })
        },
        args: [username, password],
      })
      return { ok: true }
    } catch { return { ok: false } }
  }
}

// ── Copy helpers ──────────────────────────────────────────────────────────────
async function copyText(text, btn) {
  try {
    await navigator.clipboard.writeText(text)
    if (btn) {
      btn.classList.add('copied')
      setTimeout(() => btn.classList.remove('copied'), 1500)
    }
  } catch {}
}

// ── Events ────────────────────────────────────────────────────────────────────
function bindEvents() {
  // Setup
  $('setup-connect').addEventListener('click', handleConnect)
  $('setup-key').addEventListener('keydown', e => e.key === 'Enter' && handleConnect())

  // Main
  $('btn-refresh').addEventListener('click', () => { getCurrentTabUrl().then(() => loadCredentials()) })
  $('btn-settings').addEventListener('click', openSettings)

  // Search
  $('search-input').addEventListener('input', e => {
    const q = e.target.value.trim()
    $('search-clear').classList.toggle('hidden', !q)
    renderList(q)
  })
  $('search-clear').addEventListener('click', () => {
    $('search-input').value = ''
    $('search-clear').classList.add('hidden')
    renderList()
  })

  // Settings
  $('btn-back').addEventListener('click', () => showScreen('main'))
  $('btn-save-settings').addEventListener('click', handleSaveSettings)
  $('btn-disconnect').addEventListener('click', handleDisconnect)
  $('btn-show-key').addEventListener('click', () => {
    const inp = $('settings-key')
    inp.type = inp.type === 'password' ? 'text' : 'password'
    $('btn-show-key').textContent = inp.type === 'password' ? 'Show' : 'Hide'
  })

  // Overlay
  $('overlay').addEventListener('click', e => {
    if (e.target === $('overlay') || e.target.classList.contains('overlay-backdrop')) closeDetail()
  })
  $('ov-close').addEventListener('click', closeDetail)

  $('ov-reveal-btn').addEventListener('click', async () => {
    if (revealedData) {
      // Toggle hide
      const pw = $('ov-password')
      if (pw.classList.contains('password-dots')) {
        pw.textContent = revealedData.password
        pw.classList.remove('password-dots')
        $('ov-reveal-btn').textContent = 'Hide'
      } else {
        pw.textContent = '••••••••'
        pw.classList.add('password-dots')
        $('ov-reveal-btn').textContent = 'Show'
      }
    } else {
      await doReveal()
    }
  })

  $('ov-fill-btn').addEventListener('click', async () => {
    if (!openCredential || !revealedData) return
    const result = await sendFill(openCredential.username, revealedData.password)
    const status = $('ov-fill-status')
    status.classList.remove('hidden')
    if (result?.ok !== false) {
      status.textContent = 'Filled successfully'
      status.style.color = 'var(--success)'
      status.style.background = 'rgba(52,201,138,0.1)'
    } else {
      status.textContent = 'No password field found on this page'
      status.style.color = 'var(--warning)'
      status.style.background = 'rgba(245,166,35,0.1)'
    }
    setTimeout(() => status.classList.add('hidden'), 3000)
  })

  $('ov-copy-user-btn').addEventListener('click', () => {
    if (openCredential?.username) copyText(openCredential.username, $('ov-copy-user-btn'))
  })
  $('ov-copy-pass-btn').addEventListener('click', () => {
    if (revealedData?.password) copyText(revealedData.password, $('ov-copy-pass-btn'))
  })

  // Copy buttons inside overlay rows
  document.addEventListener('click', async e => {
    const btn = e.target.closest('.copy-btn')
    if (!btn) return
    const type = btn.dataset.copy
    if (type === 'username' && openCredential?.username) copyText(openCredential.username, btn)
    if (type === 'password' && revealedData?.password) copyText(revealedData.password, btn)
    if (type === 'totp') {
      const code = $('ov-totp-code').textContent.replace(/\s/g, '')
      if (code && code !== '——————') copyText(code, btn)
    }
  })
}

// ── Connect / Settings ────────────────────────────────────────────────────────
async function handleConnect() {
  const url = $('setup-url').value.trim().replace(/\/$/, '')
  const key = $('setup-key').value.trim()
  const errEl = $('setup-error')

  if (!url || !key) { showSetupError('URL and API key are required'); return }

  $('setup-connect').disabled = true
  $('setup-connect').textContent = 'Connecting...'
  errEl.classList.add('hidden')

  try {
    const res = await fetch(url + '/api/v1/credentials', {
      headers: { Authorization: `Bearer ${key}` },
    })
    if (!res.ok) throw new Error(`Server returned ${res.status}`)

    await chrome.storage.local.set({ docHubUrl: url, docHubKey: key })
    config = { url, apiKey: key }
    showScreen('main')
    getCurrentTabUrl().then(() => loadCredentials())
  } catch (e) {
    showSetupError('Could not connect: ' + e.message)
  } finally {
    $('setup-connect').disabled = false
    $('setup-connect').textContent = 'Connect'
  }
}

function showSetupError(msg) {
  const el = $('setup-error')
  el.textContent = msg
  el.classList.remove('hidden')
}

function openSettings() {
  $('settings-url').value = config.url
  $('settings-key').value = config.apiKey
  $('info-url').textContent = config.url || '—'
  $('info-key-prefix').textContent = config.apiKey ? config.apiKey.slice(0, 10) + '...' : '—'
  $('info-count').textContent = allCredentials.length
  showScreen('settings')
}

async function handleSaveSettings() {
  const url = $('settings-url').value.trim().replace(/\/$/, '')
  const key = $('settings-key').value.trim()
  const errEl = $('settings-error')
  errEl.classList.add('hidden')

  if (!url || !key) { errEl.textContent = 'URL and key required'; errEl.classList.remove('hidden'); return }

  $('btn-save-settings').disabled = true
  $('btn-save-settings').textContent = 'Saving...'

  try {
    const res = await fetch(url + '/api/v1/credentials', {
      headers: { Authorization: `Bearer ${key}` },
    })
    if (!res.ok) throw new Error(`Server returned ${res.status}`)

    await chrome.storage.local.set({ docHubUrl: url, docHubKey: key })
    config = { url, apiKey: key }
    showScreen('main')
    loadCredentials()
  } catch (e) {
    errEl.textContent = 'Connection failed: ' + e.message
    errEl.classList.remove('hidden')
  } finally {
    $('btn-save-settings').disabled = false
    $('btn-save-settings').textContent = 'Save & reconnect'
  }
}

async function handleDisconnect() {
  if (!confirm('Disconnect DocHub Vault? Your API key will be removed from this browser.')) return
  await chrome.storage.local.remove(['docHubUrl', 'docHubKey'])
  config = { url: '', apiKey: '' }
  allCredentials = []
  pageMatches = []
  $('setup-url').value = ''
  $('setup-key').value = ''
  showScreen('setup')
}

// ── Utilities ─────────────────────────────────────────────────────────────────
function setLoading(on) {
  $('loading').classList.toggle('hidden', !on)
  $('main-content').classList.toggle('hidden', on)
}

function showError(msg) {
  const content = $('main-content')
  content.innerHTML = `<div style="padding:24px;text-align:center;color:var(--danger);font-size:12px">${escHtml(msg)}</div>`
}

function escHtml(s) {
  return String(s ?? '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;')
}
