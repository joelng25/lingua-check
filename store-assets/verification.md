# Comprovacions de la release 2.0.0

Base: `main` a `8e9dff3`; branca `release/2.0.0`. No s'han incorporat els patches no versionats de la carpeta original.

| Comprovació executada | Resultat |
|---|---|
| npm ci amb package-lock.json 2.0.0 | Correcte |
| npm run test (Bun) | 82 pass, 0 fail, 17 fitxers |
| npm run typecheck | Correcte |
| npm run build | Correcte |
| npm run package:store | Correcte |
| scripts/smoke-local.mjs en Chromium | ca/es/en-US, worker real, camps sensibles, aplicació de correccions: correcte; 0 peticions inesperades |
| scripts/capture-store.mjs | Funcionament offline, textarea/contenteditable i migració de configuració remota: correcte |
| Manifest localitzat carregat en Chromium | ca/es/en correctes; resums 110/111/101 caràcters, tots ≤132 |
| Captures i promocions | 4 × 1280×800, 440×280 i 1400×560; RGB sense alfa |
| Integritat del ZIP | Correcta; tots els fitxers coincideixen amb el build provat |
| Fitxers permesos i patrons de secrets | 53 entrades, 2443416 bytes; cap incidència |

No hi ha linter ni escàner de seguretat estàtica separat configurats a package.json o a la CI. La revisió de secrets comprova patrons coneguts i una llista explícita de fitxers permesos; no es presenta com una garantia universal. Les llicències i els originals .aff/.dic es conserven al paquet i no són fitxers sobrers.

Les proves de navegador utilitzen Chromium 161.0.8219.4. No s'ha provat Chrome 116 ni tots els serveis/editors reals; la fitxa no promet compatibilitat universal. No s'ha modificat cap dada de producció ni cap compte. Els logs complets són al lliurament outputs/.

La captura de xarxa conté només el GET sintètic de la demostració, sense cos i resolt pel test; cap text es transmet per HTTP. El codi remot, el comandament TEST_API i els permisos de servidor s'han retirat, i la CSP bloqueja connexions de les pàgines de l'extensió. El tractament local continua declarat, d'acord amb la [FAQ de Chrome](https://developer.chrome.com/docs/webstore/program-policies/user-data-faq/).
