# LinguaCheck

Chrome Manifest V3 extension for **local spelling checks in Catalan, Spanish and
American English**, plus a small set of basic writing rules. TypeScript + Vite;
no Rails, OAuth, account, AI model or backend is needed for local checking.

This branch replaces the automatic public LanguageTool API with bundled Hunspell
resources and Typo.js. Grammar coverage is narrower than LanguageTool. The UI is
currently Spanish; checking supports `ca`, `es` and `en-US`.

## What it checks

- Dictionary spelling, with up to three suggestions per unknown word.
- Adjacent repeated words and double spaces (preserving line indentation).
- Lowercase after sentence punctuation, with a few abbreviation exclusions.
- Missing Spanish opening `¿` / `¡` (a suggested insertion, not clause parsing).
- Catalan `de el → del`, `a el → al`, `per el → pel`; Spanish `de el → del`.
- Catalan apostrophes before four masculine nouns: amic, avi, home, arbre.

These are suggestions to review. Quoted text, names, abbreviations, code and valid
repetitions can produce false positives. Agreement, meaning, advanced grammar,
style and rewriting are not implemented. See [AUDIT-LOCAL.md](AUDIT-LOCAL.md) for
sample results and the differences from the previous engine.

Underlines, tooltips, the side panel, `Ctrl+.` / `Cmd+.`, personal dictionary,
ignored rules, per-site ignored words, per-site disable, themes and local
correction counts remain available. Clear site-specific ignored words in Options.

## Privacy in practice

**Local mode is the default. Checked text is not sent outside the browser by the
extension.** Dictionaries and language detection are local; no runtime dictionary
downloads or analytics are used. Checks run after a pause (700 ms by default),
with a scope of at most 2,500 UTF-16 code units. A worker runs inside an offscreen
extension document, rather than blocking the website.

Password, email, URL, search, payment/autofill-code inputs, readonly/disabled
fields and fields marked `data-lingua-check-ignore`, `data-sensitive` or
`data-private` are excluded. Ordinary prose may still contain personal data;
these filters cannot identify every confidential field. Disable the extension
on confidential sites if needed.

Settings, dictionary, ignored words, site domains and counters use
`chrome.storage.local` and are not synced by the extension. An upgrade imports
previous sync settings once, removes the old sync keys and leaves remote mode
**off**, even if a server URL was previously saved. Unsupported legacy languages
become Auto; British English becomes American English. Prior sync copies and
previous provider retention are outside this migration's control.

The background keeps up to 40 recent scopes/results in memory; the side panel
keeps previews/snippets in `chrome.storage.session`, cleared on navigation/tab
close and by Chrome session lifecycle. Dictionaries stay loaded while the worker
lives; suggestion memoization is cleared after each check. Local storage is not
application-level encrypted. Exporting a dictionary creates a local text file.

**Optional own server:** explicitly enable it in Options, enter your LanguageTool
URL and grant access to that origin. The selected scope is then posted to that
server; it can contain personal communications or other personal data. Its
operator can see your IP and controls retention. No automatic fallback sends
text remotely if the local engine fails. Disable the option to return to local
checking. The public `languagetool.org` service is rejected. HTTPS is required,
except HTTP on `localhost` / `127.0.0.1`. The Test button sends only a fixed sample.
Opening privacy/source links makes an ordinary browser navigation.

Policy source: [docs/index.html](docs/index.html). The
[live policy](https://joelng25.github.io/lingua-check/) describes the published
release until the owner publishes this branch's policy and package.

## Development

Node.js 22+ (Typo.js requires >=20.16; use the documented newer runtime), Bun and
Chrome 116+. Exact dependencies are recorded in package.json and the lockfiles.
CI uses **Bun**, with its frozen lockfile. npm is also supported through
package-lock.json; keep both locks updated with their package managers.

```bash
npm ci
npm run test
npm run typecheck
npm run build
```

`npm run test` requires Bun on PATH. CI runs:

```bash
bun install --frozen-lockfile
bun run test
bun run typecheck
bun run build
```

There is no configured linter or static security scanner; do not report those as
passing. Tests use Bun and happy-dom, with mocked Chrome messaging/storage and
network. `tests/background.test.ts` uses real dictionaries with fetch/XHR traps;
`scripts/smoke-local.mjs` optionally checks the real extension in Chrome for
Testing using a separately installed Playwright. Set `PLAYWRIGHT_MODULE` and
`CHROME_PATH` if needed; it uses only an isolated `.npm-cache` profile and synthetic
text. It writes timing/heap evidence to `release/local-browser-smoke.json`.
`bun run scripts/sample-local.ts` writes the sample corpus to `release/local-samples.json`.

`npm run build` first generates dictionary data and redistribution files from
installed packages. `generated/` and `public/dictionary-sources/` are ignored, never
hand-edited, and need no network after dependency installation. `npm run dev`
starts Vite; load `dist/` through Chrome's **Load unpacked** in developer mode.
`npm run package:store` builds and creates `release/lingua-check-v{version}.zip`.
Packaging does not publish. `npm run icons` explicitly regenerates the icons on
Windows; ordinary builds use the committed icons.

## Architecture

```text
Content/site adapter → CHECK_TEXT → background → CorrectionEngine
                                                ├─ Local (default)
                                                │  offscreen document → Web Worker
                                                │  → lazy bundled dictionary + rules
                                                └─ Own server (explicit opt-in)
                                                   HTTPS LanguageTool JSON API
Results → shared dictionary/rule filters → overlay, badge, side panel
```

`src/engines/types.ts` defines `CorrectionEngine.check(text, lang)`; both engines
return matches with UTF-16 ranges, category, message and suggestions. The content
script does not choose providers. Responses for old checks, changed text or
changed settings are discarded. Settings changes clear the background cache.
`src/engines/`, `src/offscreen/` and `scripts/prepare-dictionaries.mjs` implement
local processing; `src/shared/checker.ts` validates optional remote responses.

Local language detection is a small word/character heuristic, not a statistical
model. Short/ambiguous text defaults to English; choose a language manually when
needed. Dictionaries load on first use and are reused. Spelling is capped at
30 unknown tokens per scope; tokens shorter than two or longer than 40 UTF-16
units are skipped, and unknown tokens longer than 24 receive no suggestions.
A stalled/crashed worker returns an error after at most 20 seconds and restarts
on demand. A check error does not mean the text is correct.

The generic adapter supports normal inputs, textareas and contenteditable.
Site adapters include Gmail, Google Docs, LinkedIn, X, Slack, Reddit, Discord,
WhatsApp, Teams, Outlook and Notion. Presence of an adapter does not prove full
compatibility. Google Docs' existing MAIN-world bridge, rich editor undo/selection,
layout, IME and real site flows still need manual verification. General iframes
and website Shadow DOM are not traversed. See the historical [AUDIT.md](AUDIT.md).

To add a site adapter, follow `src/content/sites/types.ts` and register it in
`registry.ts`. Always apply common sensitive-field eligibility checks during
field discovery, before checking and before applying a correction.

## Permissions and CSP

- `storage`: settings/counters (local) and panel snippets (session); legacy sync migration.
- `sidePanel`: optional list of suggestions.
- `activeTab`: current URL for per-site controls after a toolbar action; replaces `tabs`.
- `offscreen`: hosts the dedicated local worker; only runtime messaging is used there.
- Content scripts on `<all_urls>`: editable-field support across sites, top frame only.
- Optional HTTPS origins and loopback HTTP origins: own-server access requested only
  when the user configures/tests that server. No required API host permission.

The extension CSP permits packaged scripts/workers only: no eval, remote code or
WASM exception. Offscreen `connect-src 'none'` also restricts network connections.
The worker imports only local extension JavaScript data chunks.

## Dependencies and redistribution

Runtime: `typo-js@2.0.0`, `dictionary-ca@3.0.0`, `dictionary-es@4.0.0`,
`dictionary-en@4.0.0`. Dev: Vite, CRXJS, TypeScript, Chrome types and happy-dom.
Typo.js was selected for its browser ESM/types, active 2.0 package, direct string
inputs and compatibility with MV3 without eval or WASM. It is a Hunspell-style
implementation, not a guarantee of every native Hunspell feature.

- Catalan: Softcatalà, redistributed under LGPL-2.1-or-later.
- Spanish: Santiago Bosio/rla-es contributors, redistributed under MPL-1.1.
- American English: SCOWL and constituent MIT/BSD-style copyright notices.
- Typo.js: BSD-3-Clause; dictionary packaging: Titus Wormer, MIT.

[NOTICE](NOTICE) and [licenses/](licenses/) include the attributions and terms.
Every build/ZIP also includes unmodified `.aff`/`.dic` source, original license,
readme and version under `dictionary-sources/{ca,es,en}/`, plus `licenses/NOTICE`.
The corresponding source is distributed inside the package, alongside the
serialized data chunks. Primary projects: [Typo.js](https://github.com/cfinke/Typo.js),
[dictionaries](https://github.com/wooorm/dictionaries).

## Release drafts

[store-assets/listing.md](store-assets/listing.md) contains new ca/es/en copy;
[store-assets/privacy.md](store-assets/privacy.md) contains privacy-tab text.
These are drafts for the local-engine release, not statements that the currently
published version is local. The owner must choose a new version, review permissions,
publish the matching policy and update the store. No push or publication is automatic.

Contact: **joelnogao625@gmail.com**.
