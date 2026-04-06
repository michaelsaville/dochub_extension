# DocHub Vault — Browser Extension

A password manager browser extension for Microsoft Edge (and Chrome) that integrates directly with the [DocHub](https://dochub.pcc2k.com) credentials vault. Designed for PCC2K technicians to access client credentials, autofill login forms, and generate live MFA codes — all without leaving the browser.

---

## Features

- **Client-aware** — every credential is clearly labelled with its client, colour-coded by account
- **Page matching** — automatically surfaces credentials matching the current site
- **One-click autofill** — fills username and password into login forms
- **Password reveal** — show/hide passwords on demand
- **Live MFA/TOTP** — generates live 6-digit codes with a countdown timer; goes amber at <5 seconds remaining
- **Search** — filter across all credentials by label, username, client, or URL
- **Secure** — API key stored in browser extension storage; passwords are only decrypted at reveal time

---

## Installation (Microsoft Edge)

> The extension is a local unpacked extension — it does not go through the Edge Add-ons store.

1. Clone or download this repository to your local machine
2. Open Edge and go to `edge://extensions/`
3. Enable **Developer mode** (toggle, top-right corner)
4. Click **Load unpacked**
5. Select the `dochub-extension` folder
6. The DocHub Vault icon will appear in your toolbar

---

## Setup

### 1. Generate an API Key

In DocHub, go to **Settings → API Keys**:

```
┌─────────────────────────────────────────────────────────────┐
│  Settings                                                   │
│  ─────────────────────────────────────────────────────────  │
│  Platform       API Keys                                    │
│  Asset Types    ─────────────────────────────────────────   │
│  Data Sources   ┌──────────────────────────────────┐ [Gen] │
│  API Keys    ►  │ Key name: Browser Extension      │       │
│  ── Integrations──└──────────────────────────────────┘       │
│  SyncroMSP      ┌─────────────────────────────────────────┐ │
│                 │ ✓ Copy this key — shown once only       │ │
│                 │ dhk_a3f9c2...                           │ │
│                 │                               [Copy]    │ │
│                 └─────────────────────────────────────────┘ │
│                                                             │
│  Name              Created       Last used                  │
│  Browser Extension 06 Apr 2026   Never              [Revoke]│
└─────────────────────────────────────────────────────────────┘
```

Copy the generated key — it is shown **once only**.

---

### 2. Connect the Extension

Click the DocHub Vault icon in your Edge toolbar. On first launch, the setup screen is shown:

```
        ┌───────────────────────────┐
        │  ┌───┐                   │
        │  │ D │  DocHub Vault     │
        │  └───┘                   │
        │  Connect to your DocHub  │
        │  instance                │
        │                          │
        │  DocHub URL              │
        │  ┌──────────────────┐    │
        │  │ https://dochub.. │    │
        │  └──────────────────┘    │
        │                          │
        │  API Key                 │
        │  ┌──────────────────┐    │
        │  │ dhk_...          │    │
        │  └──────────────────┘    │
        │                          │
        │  ┌──────────────────┐    │
        │  │    Connect       │    │
        │  └──────────────────┘    │
        └───────────────────────────┘
```

Enter your DocHub URL (`https://dochub.pcc2k.com`) and the API key you just generated. Click **Connect** — the extension will validate the key before saving.

---

## Usage

### Browsing to a client portal

When you navigate to a page that has matching credentials in the vault, they are automatically surfaced at the top of the list:

```
┌─────────────────────────────────────┐
│ [D] DocHub Vault            [↺] [⚙] │
├─────────────────────────────────────┤
│ 🔍 Search credentials...            │
├─────────────────────────────────────┤
│ ◈ MATCHES FOR THIS PAGE       [2]   │
│ ┌─────────────────────────────────┐ │
│ │ 🌐 Admin Console  [ACME Corp ●] │ │
│ │    admin@acme.com         [Fill]│ │
│ ├─────────────────────────────────┤ │
│ │ 🌐 M365 Portal    [ACME Corp ●] │ │
│ │    michael@acme.com       [Fill]│ │
│ └─────────────────────────────────┘ │
│ ── ACME Corp ─────────────────────  │
│   Router Login        [ACME Corp ●] │
│   Firewall Console    [ACME Corp ●] │
│ ── Smith Family ───────────────────  │
│   Home Router      [Smith Family ■] │
│   NAS Login        [Smith Family ■] │
└─────────────────────────────────────┘
```

Each credential clearly shows which client it belongs to via a **colour-coded badge**. Colours are consistent across the session so you can identify clients at a glance.

Click **Fill** on any row to instantly autofill the current page's login form.

---

### Credential detail — password & MFA

Click any credential row (not the Fill button) to open the detail panel:

```
┌─────────────────────────────────────┐
│ [D] DocHub Vault            [↺] [⚙] │
├─────────────────────────────────────┤
│ 🔍 Search credentials...            │
│ ── ACME Corp ──────────────────────  │
│   Admin Console       [ACME Corp ●] │◄─ tapped
│   M365 Portal         [ACME Corp ●] │
└─────────────────────────────────────┘
        ╔═══════════════════════════╗
        ║ Admin Console             ║
        ║ [● ACME Corp]             ║        [✕]
        ╠═══════════════════════════╣
        ║ Username  admin@acme.com  ║ [□]
        ║ Password  MyP@ssw0rd!     ║ [Hide][□]
        ║ URL       portal.acme.com ║
        ║                           ║
        ║ MFA Code  4 8 2  1 9 3   ║ [□]
        ║           ○ 14s remaining ║
        ║                           ║
        ║ [✏ Autofill] [Copy user] [Copy pass] ║
        ╚═══════════════════════════╝
```

- **Password** is decrypted on demand and can be toggled show/hide
- **MFA Code** updates live — the ring countdown shows seconds remaining in the current 30-second window
- Copy buttons are available for username, password, and the current TOTP code

---

### MFA countdown detail

The TOTP timer gives a clear visual indication of code freshness:

```
  Normal (>5s)          Warning (<5s)
  ┌──────────────┐      ┌──────────────┐
  │              │      │              │
  │  482 193     │      │  482 193     │
  │  ◌ 14s       │      │  ◌ 4s        │
  │  (green)     │      │  (amber)     │
  │              │      │              │
  └──────────────┘      └──────────────┘
```

When the code is about to expire the ring and digits turn **amber** — a cue to wait for the next code before typing.

---

### Searching

Type in the search bar to filter across all credentials by label, username, client name, or URL:

```
┌─────────────────────────────────────┐
│ [D] DocHub Vault            [↺] [⚙] │
├─────────────────────────────────────┤
│ 🔍 router                      [✕] │
├─────────────────────────────────────┤
│ ── ACME Corp ──────────────────────  │
│   Router Login        [ACME Corp ●] │
│ ── Smith Family ───────────────────  │
│   Home Router      [Smith Family ■] │
│ ── Nguyen Dental ──────────────────  │
│   Firewall (router) [Nguyen Dental▲]│
└─────────────────────────────────────┘
```

---

### Settings

Click the ⚙ icon to access settings:

```
┌─────────────────────────────────────┐
│ ← Back          Settings            │
├─────────────────────────────────────┤
│ DocHub URL                          │
│ ┌─────────────────────────────────┐ │
│ │ https://dochub.pcc2k.com        │ │
│ └─────────────────────────────────┘ │
│ API Key                             │
│ ┌───────────────────────┐ [Show]    │
│ │ ••••••••••••••••••••• │           │
│ └───────────────────────┘           │
│                                     │
│ [Save & reconnect]  [Disconnect]    │
│                                     │
│ ┌─────────────────────────────────┐ │
│ │ API endpoint   dochub.pcc2k.com │ │
│ │ Key prefix     dhk_a3f9c2...    │ │
│ │ Credentials    47               │ │
│ └─────────────────────────────────┘ │
└─────────────────────────────────────┘
```

**Disconnect** wipes the API key from the browser entirely.

---

## API Endpoints Used

The extension communicates exclusively with the DocHub REST API:

| Method | Endpoint | Purpose |
|--------|----------|---------|
| `GET` | `/api/v1/credentials` | Load all credentials on open/refresh |
| `GET` | `/api/v1/credentials/search?url=` | Match credentials to current page |
| `GET` | `/api/v1/credentials/{id}/reveal` | Decrypt password + live TOTP |

All requests use `Authorization: Bearer <key>` — no session cookies are involved.

---

## Security Notes

- The API key is stored in `chrome.storage.local` — isolated to the extension, not accessible by web pages
- Passwords are **never cached** — each reveal is a live decryption request to DocHub
- TOTP seeds are held in memory only for the duration the detail panel is open, then discarded
- Revoking the API key in DocHub → Settings → API Keys immediately kills extension access

---

## Files

```
dochub-extension/
├── manifest.json     Extension manifest (Manifest V3)
├── popup.html        Extension popup shell
├── popup.css         Styles (dark theme, matches DocHub)
├── popup.js          All popup logic — auth, rendering, TOTP, autofill
├── content.js        Injected into pages — handles form filling
└── icons/
    ├── icon16.png
    ├── icon48.png
    └── icon128.png
```
