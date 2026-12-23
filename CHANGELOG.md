# Changelog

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
