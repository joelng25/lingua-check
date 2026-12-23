# LinguaCheck 2.0.0 — privacitat i permisos

## Finalitat única (English, ready to paste)

Check spelling in supported editable web fields locally, in Catalan, Spanish and US English, and let users review and apply dictionary suggestions and a limited set of basic writing rules.

## Tractament de dades (English, ready to paste)

LinguaCheck 2.0.0 processes editable text only inside the browser, using bundled dictionaries and a packaged local worker. It has no remote provider, no server URL setting, no content upload, no analytics and no runtime dictionary downloads. No checked text is sent in HTTP requests or to LanguageTool. An extension content security policy disallows external connections. Normal visits to a source or privacy-policy link are user-initiated browser navigations and do not attach the checked text.

Settings, personal dictionary entries, ignored rules, per-site words and disabled-site domains are saved in chrome.storage.local. Local correction statistics are also stored on the device. Text scopes and results are cached temporarily in the background process (up to 40 recent scopes); side-panel snippets and the current site domain use chrome.storage.session and are cleared on navigation/tab close and by the browser session lifecycle. Dictionary export creates a user-requested local file. No data is sent to the developer, sold, used for advertising or used for credit decisions.

During an upgrade, old Chrome sync settings may be read once to preserve user preferences, copied to local storage and their old sync keys removed. Remote opt-in, server URL and remote checking level are discarded, including when already present in local settings. The extension never writes new checked text or preferences to sync. Data previously sent by older versions and historical sync copies are outside the 2.0.0 release's control. Websites may independently transmit the text typed into their own fields; this policy describes the extension's behavior.

## Permisos: justificacions preparades

| Permís o accés | Justificació en anglès |
|---|---|
| storage | Stores settings, personal dictionary entries, per-site preferences and correction counts locally, and keeps temporary panel state in session storage. Reads and removes legacy sync keys during migration; no newly written settings or text use sync. |
| sidePanel | Displays the current tab's local spelling suggestions and basic-rule alerts so the user can review and apply them. |
| activeTab | Reads the active tab URL after a toolbar action to enable or disable checking for that site and associate the side panel with the current tab. It is not used to upload browsing history. |
| offscreen | Hosts a packaged offscreen extension document with the dedicated spelling worker so dictionary initialization and suggestion generation do not block the website. It uses runtime messaging with the background script. |
| Content scripts on all_urls | Locates supported editable fields and renders local underlines and suggestions in the top-level page. Recognized sensitive, private, disabled and readonly fields are excluded. This broad page access provides the extension's core cross-site function, not an external network endpoint. |
| Google Docs MAIN-world bridge | Requests accessible canvas annotations for local review only. It accepts no replacement commands, simulates no editing keys, changes no editor menus and loads no external code. Annotation availability and full Google Docs compatibility are not guaranteed. |

No hi ha `tabs`, `host_permissions` d'API ni `optional_host_permissions` de servidors. Els content scripts continuen declarant accés ampli a pàgines: no diguis que l'extensió no té accés al contingut web.

## Caselles del panell

La política de Chrome exigeix declarar també el tractament **local**. No escullis una declaració general que digui que l'extensió no tracta ni utilitza cap dada d'usuari.

- **Contingut del lloc web**: text editable revisat i fragments de suggeriments, només locals.
- **Comunicacions personals**: els camps compatibles poden contenir missatges o correus redactats per l'usuari; també es processen només localment.
- **Activitat de l'usuari**: recompte local de correccions per categoria, sense telemetria ni registre remot de pulsacions.
- **Historial de navegació / context del lloc**, si el formulari l'inclou per a dominis/URL: el domini del lloc actual i els dominis configurats per l'usuari es fan servir per als controls per lloc; no hi ha una base d'historial complet ni transmissió a servidors. Descriu aquest abast limitat.

Declara que no es venen les dades, que no es fan servir per a finalitats alienes a la funció i que no s'utilitzen per decidir solvència. **Codi remot: No.** Tot el JS, el worker i els diccionaris es distribueixen al paquet. No afegeixis una afirmació sobre xifrat propi de l'emmagatzematge: l'extensió no l'implementa.

Política de privacitat: https://joelng25.github.io/lingua-check/ — publica primer `docs/index.html` de la 2.0.0. La política actual de versions anteriors no substitueix aquesta actualització.

Fonts: [Camps de privacitat](https://developer.chrome.com/docs/webstore/cws-dashboard-privacy/) i [FAQ: tractament local de dades](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq/).
