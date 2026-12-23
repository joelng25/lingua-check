# Privacy tab draft — local-engine release

Do not claim that the currently published API version already works locally.
Apply with the matching package/policy after the owner's review; nothing here
updates the Web Store dashboard.

Single purpose (English, paste-ready):

> Check spelling in Catalan, Spanish and American English, with a few basic writing rules, in supported web text fields.

Data use disclosure (English, paste-ready):

> LinguaCheck reads editable-field text to offer spelling suggestions and a small set of basic writing rules. Local mode is the default: bundled dictionaries and language detection run in the browser, and checked text is not sent to the developer or an external checking service. Settings, personal dictionary, ignored rules, site preferences and correction counters are stored locally without extension sync. Temporary previews and suggestions are kept in browser session storage or memory. No analytics, advertising, user accounts or model training are used. If you explicitly configure, authorize and enable your own LanguageTool server, the selected text scope is sent to that server; its operator can see the text and your IP address and controls retention. Remote mode is off by default and is never enabled automatically after a local error. Sensitive-field filters reduce exposure but cannot identify all personal information in ordinary prose. You can disable checking globally or per website.

Text en català:

> LinguaCheck llegeix text de camps editables per oferir suggeriments d'ortografia i unes regles bàsiques. Per defecte, els diccionaris i la detecció d'idioma s'executen al navegador i no s'envia el text al desenvolupador ni a un servei extern. La configuració, el diccionari, les regles, les preferències per lloc i els comptadors es desen localment, sense sincronització de l'extensió. Els fragments del panell són temporals. No hi ha telemetria, anuncis, comptes ni entrenament de models. Només si configures, autoritzes i actives el teu propi servidor LanguageTool s'hi envia el fragment revisat. L'operador pot veure el text i la IP i controla la retenció. Els filtres de camps sensibles no reconeixen totes les dades personals dins de prosa normal. Pots desactivar la revisió globalment o per lloc.

Texto en español:

> LinguaCheck lee texto de campos editables para ofrecer sugerencias ortográficas y unas reglas básicas. Por defecto, los diccionarios y la detección de idioma se ejecutan en el navegador y no se envía el texto al desarrollador ni a un servicio externo. La configuración, el diccionario, las reglas, las preferencias por sitio y los contadores se guardan localmente, sin sincronización de la extensión. Los fragmentos del panel son temporales. No hay telemetría, anuncios, cuentas ni entrenamiento de modelos. Solo si configuras, autorizas y activas tu propio servidor LanguageTool se envía el fragmento revisado. El operador puede ver el texto y la IP y controla la retención. Los filtros de campos sensibles no reconocen todos los datos personales en prosa normal. Puedes desactivar la revisión globalmente o por sitio.

Permission explanations:

- storage: local settings, dictionary, site preferences/counters and temporary panel state; one-time import/removal of legacy sync settings.
- sidePanel: show the current field's suggestions.
- activeTab: identify the current site for the popup's per-site control following a user action; no broad tabs permission.
- offscreen: run a packaged spelling worker in an extension document, away from the website UI.
- content script matches: detect supported editable fields and display corrections across websites, top frame only.
- optional HTTPS/loopback HTTP origins: request only the specific own-server origin the user chooses, after showing the transmission notice. No required public API host permission.

Policy source: docs/index.html. Intended URL: https://joelng25.github.io/lingua-check/.
Remote code: none; packaged scripts/dictionaries only, optional server returns JSON.

Owner decisions before submission:

- Review the live dashboard's current data categories against actual handling,
  including website content, user-entered content/personal communications and
  personal information that ordinary prose may contain. Do not select blanket
  "no user data" solely because default processing is local.
- Confirm Limited Use declarations describe correction only: no data sale,
  advertising, unrelated use or human review by the developer. Optional server
  processing must also be disclosed; do not silently omit this feature.
- Publish the revised policy and package together and choose a new version.

Chrome's policy FAQ explicitly requires disclosure even for local-only data
handling: https://developer.chrome.com/docs/webstore/program-policies/user-data-faq .
This is prepared factual copy, not a completed dashboard submission or a legal
certification.
