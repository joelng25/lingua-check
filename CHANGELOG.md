# Changelog

## Unreleased — local quality work (package remains 2.0.0)

- Expand morphology, handle shared plural gender and Catalan elided articles, and add finite pronoun/verb agreement. Protect prose code/URL/mail ranges.
- Add an original controlled corpus with per-language/rule quality gates; this is not a representative human accuracy claim.
- Rank a bounded local candidate pool by curated usage tiers, accents, QWERTY proximity and collocations; suggest splits for common joined words.
- Add explicit Fixed/Multilingual modes with evidence-backed segment checking, separate from the UI language setting.
- Localize options, popup, side panel and suggestions in ca/es/en, add confidence/evidence copy and session-only per-field pause/resume. Save only explicitly edited options to preserve settings changed elsewhere.
- Run browser smokes, privacy/manifest checks, latency p95 and heap budgets in CI and publish test reports as artifacts. Live authenticated editors, native IME and screen readers remain manual validation; see [QUALITY-COMPLETE.md](QUALITY-COMPLETE.md).

- Add conservative ca/es/en agreement rules, more Catalan apostrophes and contractions, and the `gracies → gràcies` suggestion.
- Preserve ambiguous/manual language choices and accept correct foreign dictionary forms. Exclude ambiguous grammatical repetitions.
- Check beyond 30 unknown tokens, offer bounded long-word suggestions, and prepare/compress the Catalan dictionary at build time.
- Pause checks/corrections during IME; discover open Shadow DOM with host privacy checks; preserve native Chromium undo and keyboard dialog focus.
- Make Google Docs review-only and reduce MAIN to annotation setup, removing coordinate-based deletion and activation/menu manipulation. General iframes and closed Shadow DOM remain unsupported.
- Keep the local-only CSP, permissions, dependencies and version unchanged. See [QUALITY-2.1.md](QUALITY-2.1.md) for verification and measured limits.

## 2.0.0 — prepared, not published

- Release the bundled Hunspell/Typo.js spelling engine for Catalan, Spanish and US English, with a limited set of basic writing rules. This is narrower than a full remote grammar checker.
- Run dictionary checking and suggestions in a packaged worker hosted by an offscreen extension document. Dictionaries and redistribution sources are included in the upload ZIP.
- Keep underlines, up to five suggestions, side panel, personal dictionary, ignored rules/words, site controls and local correction counts.
- Include the main-branch fixes for applying a suggestion without removing other text, faster local checks and suggestions, and stale underline cleanup when applying, blurring, changing tabs, scrolling or resizing.
- Remove the optional remote engine, server UI, API test command and optional server permissions. A saved legacy remote configuration cannot cause a network request. Extension-page CSP disallows connections.
- Store new settings locally. Migrate legacy sync preferences without preserving remote settings; discard previously saved local server settings too. Local processing does not erase historical provider/sync copies from older versions.
- Add ca/es/en manifest/store metadata, accurate compatibility and coverage limits, updated privacy policy, four real 1280×800 screenshots and 440×280/1400×560 promotional images.
- Update package.json, package-lock.json and manifest to 2.0.0. No dependency versions are changed by the version bump; bun.lock does not contain a root package version field and remains unchanged.

Release base: main at `8e9dff3`. This entry records the prepared release and does not invent a store publication date or reconstruct undocumented older release history.
