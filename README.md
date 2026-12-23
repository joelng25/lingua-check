# LinguaCheck

Chrome extension (Manifest V3) that checks **spelling and grammar in real time** as you type on the web. Inspired by tools like LanguageTool and Grammarly, built with TypeScript, Vite, and the [LanguageTool API](https://dev.languagetool.org/public-http-api).

**Privacy policy:** https://joelng25.github.io/lingua-check/

## Privacy in practice

Checks run automatically after typing pauses (700 ms by default). The selected checking scope (up to 2,500 UTF-16 code units) is sent to LanguageTool or your configured server. Up to 2,500 code units of surrounding text are passed to Chrome language detection locally. Transmission can repeat as the text changes. Password, email, URL, search and payment/autofill-code inputs, plus fields marked `data-lingua-check-ignore`, `data-sensitive` or `data-private`, are excluded. Ordinary text can still contain personal information: disable checking on confidential sites. Old responses are discarded when text changes or a newer check starts.

---

## Features

- Real-time underlines for spelling and grammar errors
- Tooltip with suggestions, apply, ignore, and add to dictionary
- Side panel with full error list and category stats
- Keyboard shortcut: `Ctrl + .` (Mac: `Cmd + .`) to apply the first suggestion
- Badge on the extension icon showing error count per tab
- Personal dictionary and ignored grammar rules
- Per-site enable/disable
- Optional custom LanguageTool server (e.g. localhost)
- Site-specific adapters for popular web apps

---

## Supported sites

| Site | Adapter |
|------|---------|
| Gmail | `gmail.ts` |
| Google Docs | `google-docs.ts` + `gdocs-bootstrap.ts` |
| LinkedIn | `linkedin.ts` |
| X (Twitter) | `twitter.ts` |
| Slack | `slack.ts` |
| Reddit | `reddit.ts` |
| Discord | `discord.ts` |
| WhatsApp Web | `whatsapp.ts` |
| Any other site | `generic.ts` (inputs, textareas, contenteditable) |

---

## Tech stack

- **Manifest V3**
- **TypeScript**
- **Vite** + [@crxjs/vite-plugin](https://crxjs.dev/vite-plugin)
- **LanguageTool API** for grammar checking
- **chrome.storage.sync** for settings
- **chrome.sidePanel** for the error list UI

---

## Project structure

```
lingua-check/
├── src/
│   ├── manifest.json           # Extension manifest (source)
│   ├── background/
│   │   └── service-worker.ts   # API calls, cache, badge, panel state
│   ├── content/
│   │   ├── index.ts            # Main content script entry
│   │   ├── field-adapter.ts    # Input / textarea / contenteditable adapters
│   │   ├── google-docs-adapter.ts
│   │   ├── gdocs-bootstrap.ts  # Google Docs canvas whitelist injection
│   │   ├── overlay.ts          # Underlines + tooltip UI
│   │   ├── shortcuts.ts        # Keyboard + message handlers
│   │   └── sites/              # Per-site field detection
│   │       ├── registry.ts
│   │       ├── generic.ts
│   │       ├── gmail.ts
│   │       ├── google-docs.ts
│   │       └── ...
│   ├── popup/                  # Toolbar popup
│   ├── options/                # Settings page
│   ├── sidepanel/              # Side panel error list
│   ├── shared/
│   │   ├── checker.ts          # LanguageTool API client
│   │   ├── storage.ts          # chrome.storage helpers
│   │   ├── types.ts
│   │   ├── constants.ts
│   │   ├── match-filters.ts
│   │   └── panel-state.ts
│   ├── styles/
│   │   └── overlay.css
│   └── icons/
├── docs/
│   └── index.html              # Privacy policy (GitHub Pages)
├── store/                      # Chrome Web Store assets & copy
├── scripts/
│   ├── generate-icons.mjs
│   └── package-store.mjs       # Build ZIP for store upload
├── dist/                       # Production build (gitignored)
└── release/                    # Store ZIP packages (gitignored)
```

---

## Architecture

```
User types in editable field
        │
        ▼
Content script (site adapter → field adapter)
        │ debounce
        ▼
Service worker ──POST──► LanguageTool API
        │
        ▼
Matches filtered (dictionary, ignored rules)
        │
        ├──► Overlay (underlines + tooltip)
        ├──► Badge count
        └──► Side panel state (chrome.storage.session)
```

### Message types (content ↔ background)

| Type | Purpose |
|------|---------|
| `CHECK_TEXT` | Send text to LanguageTool, return matches |
| `UPDATE_BADGE` | Set error count on extension icon |
| `UPDATE_PANEL` | Sync matches to side panel |
| `ADD_TO_DICTIONARY` | Save word to personal dictionary |
| `IGNORE_RULE` | Persist ignored grammar rule |
| `APPLY_FIRST_SUGGESTION` | Command shortcut handler |
| `APPLY_MATCH` | Apply correction from side panel |
| `HIGHLIGHT_MATCH` | Scroll to / flash underline |

---

## Development

### Prerequisites

- Node.js 22+ (development dependencies require a recent Node runtime); Bun for tests
- Google Chrome 116+

### Install

```bash
git clone https://github.com/joelng25/lingua-check.git
cd lingua-check
npm ci
```

### Dev mode (hot reload)

```bash
npm run dev
```

Load the extension in Chrome:

1. Open `chrome://extensions`
2. Enable **Developer mode**
3. **Load unpacked** → select the `dist/` folder

### Production build

```bash
npm run build
```

### Package for Chrome Web Store

```bash
npm run package:store
```

Output: `release/lingua-check-v{version}.zip`

---

## Configuration

Open extension **Options** or the popup:

| Setting | Description |
|---------|-------------|
| Language | Auto, `ca`, `es`, `en-US`, `en-GB`, `fr`, `de-DE`, `pt-BR`, `pt-PT`, `it`, `nl` |
| Debounce | Delay before checking (ms) |
| Personal dictionary | Words to never flag as errors |
| Ignored rules | Grammar rules to skip globally |
| API URL | Optional custom LanguageTool server |

Default API: `https://api.languagetool.org/v2/check`

---

## Adding a new site adapter

1. Create `src/content/sites/mysite.ts`:

```typescript
import { createFieldAdapter } from "../field-adapter";
import { matchesHost, queryFields, resolveFieldFromSelectors, type SiteAdapter } from "./types";

export const mySiteAdapter: SiteAdapter = {
  id: "mysite",
  label: "My Site",
  matches: (hostname) => matchesHost(hostname, ["example.com"]),
  getFieldSelectors: () => ["div.editor[contenteditable='true']"],
  getExcludeSelectors: () => ["input[type='search']"],
  resolveField: (target) => resolveFieldFromSelectors(target, ["div.editor[contenteditable='true']"], []),
  createAdapter: (element) => createFieldAdapter(element),
};
```

2. Register it in `src/content/sites/registry.ts`
3. Rebuild and test on the target site

---

## Chrome Web Store

See [`store/PUBLISH.md`](store/PUBLISH.md) for the full publishing guide.

| Store form field | Value |
|------------------|-------|
| Single purpose | Real-time spelling and grammar checking in web text fields |
| Remote code | **No** (only JSON API responses, no remote JS execution) |
| Privacy policy | https://joelng25.github.io/lingua-check/ |

Listing copy: [`store/LISTING.md`](store/LISTING.md)

---

## Privacy

LinguaCheck sends text from **active editable fields** to the LanguageTool API (or your custom server) to obtain suggestions. Settings use `chrome.storage.sync` and may sync through your Chrome account. We do not sell data or create user accounts.

Full policy: [`docs/index.html`](docs/index.html) · [Live URL](https://joelng25.github.io/lingua-check/)

---

## Scripts

| Command | Description |
|---------|-------------|
| `npm run dev` | Development build with HMR |
| `npm run build` | Production build → `dist/` |
| `npm run package:store` | Build + ZIP for Chrome Web Store |
| `npm run icons` | Regenerate placeholder icons |

---

## Contact

**joelnogao625@gmail.com**

---

## Acknowledgements

- [LanguageTool](https://languagetool.org) — grammar checking API
- [@crxjs/vite-plugin](https://crxjs.dev/vite-plugin) — Vite integration for Chrome extensions

## Audit and verification

See [AUDIT.md](AUDIT.md) for verified findings, release decisions and remaining limitations.
`npm ci` installs package-lock.json; CI uses `bun install --frozen-lockfile`.
Run `bun test tests`, `npm run typecheck`, then `npm run build`.
There is no configured linter or static security scanner.
Builds use the committed icons; `npm run icons` explicitly regenerates them on Windows.
No live text or production data is needed for the mocked tests.

The public LanguageTool API documentation prohibits automated requests. Before publishing
an update, decide on a permitted server/contract or a user-triggered checking mode:
https://dev.languagetool.org/public-http-api . The audit does not change the default provider.
General iframes and page Shadow DOM are not traversed. Rich editors and Google Docs
need manual Chrome checks, especially selection and undo; adapter presence does not
establish full compatibility. The interface currently remains Spanish (manual checking
supports Catalan and English too).
