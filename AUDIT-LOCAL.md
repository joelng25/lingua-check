# Auditoria del motor local de LinguaCheck

> Historical audit of earlier development snapshots. The 2.0.0 release removes remote checking entirely; use QUALITY-2.1.md, CHANGELOG.md, README.md and store-assets/privacy.md for current behavior.

Data: 23-12-2026. Treball a `feat/local-engine`, reprès amb canvis parcials.
Base de la tasca: `a37f719`, que ja inclou els quatre commits de l'auditoria.
`main` local continua a `fd97ceafadeaa62c9a38c8273a25261c261510d6`:
no s'hi ha fusionat aquesta sèrie, no s'ha fet push ni s'ha publicat res.
No s'ha fet fetch: no s'afirma que la referència remota local sigui l'última.
Manifest i package conserven `1.3.4`; no és una versió nova preparada per publicar.

## Resultat i arquitectura

Correcció local predeterminada en català, castellà i anglès americà. La interfície
`CorrectionEngine.check(text, lang)` retorna rangs UTF-16, missatge, categoria i
suggeriments. El content script manté el protocol CHECK_TEXT; el background tria
un motor i aplica els filtres comuns de diccionari/regles/lloc.

`LocalEngine` combina Typo.js i diccionaris Hunspell empaquetats, amb regles
senzilles. Un document offscreen allotja un Web Worker ESM; els diccionaris es
carreguen amb imports locals quan es necessiten i es reutilitzen. No s'utilitzen
fetch/XHR per obtenir diccionaris ni detecció externa d'idioma. La detecció local
és una heurística petita; el text ambigu cau a anglès i hi ha selecció manual.

El motor remot requereix URL pròpia, activació explícita i permís de l'origen.
No hi ha endpoint públic predeterminat ni fallback remot en fallar el local.
Es rebutja languagetool.org i els seus subdominis, també amb punt final al host.
S'admet HTTPS i HTTP només a localhost/127.0.0.1. El test de connexió envia una
frase fixa; el mode remot actiu envia el fragment revisat i el servidor veu la IP.
L'extensió no pot demostrar que una URL configurada pertanyi realment a l'usuari.

Les preferències, el diccionari, les paraules ignorades per lloc i els comptadors
es desen a storage.local. La migració importa els ajustos sync una vegada,
elimina les claus antigues i força remoteEnabled=false. Els idiomes antics no
suportats passen a Auto; en-GB passa a en-US, canvi documentat. La serialització
d'escriptures protegeix actualitzacions concurrents dins del mateix context;
no és una transacció global entre popup, opcions i background.

## Privacitat, permisos i seguretat

- Sense host_permissions requerit per a l'API pública. Hosts opcionals HTTPS i
  HTTP loopback: les opcions demanen només l'origen concret triat per l'usuari.
- `tabs` substituït per `activeTab` per llegir la URL actual després de l'acció
  de l'usuari. Continuen storage, sidePanel i els content scripts generals;
  s'afegeix offscreen per executar el worker fora de la pàgina.
- CSP d'extensió amb scripts/workers propis, sense eval ni excepció WASM.
  El document offscreen afegeix connect-src 'none'. Typo.js rep les dades com a
  strings: els seus loaders genèrics de xarxa no es criden.
- S'han mantingut els filtres de camps sensibles a descoberta, abans de revisar,
  en rebre resultats i abans de substituir. Prova real amb un textarea que passa
  a data-private després de descobrir-lo: no apareixen noves correccions.
- Respostes obsoletes descartades per versió/text al content script i per versió
  dels ajustos al background, inclòs un opt-out durant l'espera del permís remot.
- Offscreen rebutja missatges de content scripts i altres extensions; peticions
  correlacionades per id, tractament de fallades i timeout de 20 segons.
- Normalització NFC/apòstrof als filtres de paraules i accés segur a mapes per
  domini, inclosos noms que coincideixen amb propietats del prototip d'Object.
- Cache de fins a 40 fragments/resultats en memòria i snippets al storage.session
  per al panell: el text no és absent de la memòria del navegador. La política
  ho explica, juntament amb l'absència de xifrat propi de storage.local.

`docs/index.html`, README i els esborranys de privacitat diferencien el mode local
del servidor opcional. No s'afirma que el navegador sencer no faci xarxa ni que
les versions publicades anteriorment ja fossin locals. Els enllaços externs
continuen fent navegacions normals quan l'usuari els obre.

## Dependències i llicències

S'han fixat versions exactes: typo-js 2.0.0, dictionary-ca 3.0.0,
dictionary-es 4.0.0 i dictionary-en 4.0.0. Resta de dependències sense nous rangs.
Bun i npm tenen lockfiles regenerats/verificats amb les eines corresponents.

Typo.js: BSD-3-Clause; packaging dels diccionaris: MIT. Català: triada
LGPL-2.1-or-later entre les alternatives ofertes; castellà: MPL-1.1 entre les
alternatives; anglès: notices SCOWL/Ispell/WordNet i altres permisos MIT/BSD-style.
NOTICE i licenses/ inclouen les atribucions i els textos. El ZIP porta els
.aff/.dic originals sense modificar, llicència, readme i versió de cada paquet,
a més dels mateixos strings serialitzats en chunks locals. Per tant, les fonts
dels recursos es distribueixen dins del paquet, no només amb enllaços externs.
Això documenta la redistribució escollida; no és una certificació jurídica.

Fonts revisades:

- https://github.com/cfinke/Typo.js
- https://github.com/wooorm/dictionaries/tree/main/dictionaries/ca
- https://github.com/wooorm/dictionaries/tree/main/dictionaries/es
- license/readme/package.json dels tres paquets instal·lats.
- https://developer.chrome.com/docs/extensions/reference/api/offscreen
- https://developer.chrome.com/docs/webstore/program-policies/user-data-faq

## Qualitat: comparació honesta amb el motor anterior

| Aspecte | Motor anterior | Motor local actual |
|---|---|---|
| Ortografia | Resposta del servidor LanguageTool | Diccionaris Hunspell ca/es/en-US amb Typo.js |
| Gramàtica | Segons regles, idioma i servidor | Repeticions, espais, majúscules i unes poques regles enumerades |
| Concordança/context/estil | Depenia de LanguageTool | No implementat |
| Idiomes | Més idiomes/variants al selector | ca/es/en-US; heurística limitada |
| Privacitat per defecte | Enviava text al servidor | Text revisat dins del navegador |
| Connexió i quotes | Necessitava servidor i límits d'API | Offline després d'instal·lar; sense quotes d'API |
| Cost local | Bundle més petit | Diccionaris, temps inicial i més memòria |

No s'ha cridat l'API pública per fer un A/B, ni s'han inventat resultats del motor
anterior. La columna anterior descriu l'arquitectura/capacitat, no una taxa de
detecció mesurada. No es pot afirmar superioritat de velocitat o precisió.

Corpus sintètic executat amb `bun run scripts/sample-local.ts`:

| Text | Llengua | Resultat observat |
|---|---|---|
| aquest llibre | ca | cap avís |
| el el llibre | ca | el el → el |
| de el carrer | ca | de el → del |
| el amic | ca | el amic → l'amic |
| Hola. avui | ca | a → A |
| hola mundo | es | cap avís |
| de el libro | es | de el → del |
| Hola? | es | inserir ¿ a l'inici |
| hello world | en | cap avís |
| helo world | en | hello entre els suggeriments |
| hello  world | en | dos espais → un |
| This are good. | en | cap avís: error de concordança no cobert |
| La casa son bonitas. | es | cap avís: concordança no coberta |
| La casa són boniques. | ca | cap avís: concordança no coberta |
| I can can food. | en | avís de repetició: fals positiu possible en una frase vàlida |

El corpus no és representatiu ni permet calcular precisió global. També es proven
excepcions com Dr. smith, de El Salvador, de él i ¿Hola?, i offsets amb emoji i
accents descompostos. Els apòstrofs catalans només cobreixen amic, avi, home i arbre.
La detecció de signes espanyols no analitza clàusules. Cal revisar cada proposta.

## Mesures locals

Build final: **51 fitxers, 8.945.183 bytes** sense comprimir, incloses fonts i
llicències. ZIP de prova: **2.442.634 bytes**. Els .aff/.dic també s'inclouen com a
fonts de redistribució, de manera que hi ha duplicació intencionada amb els chunks.

Mides de chunks (bytes de fitxer, no memòria): català 2.926.573, castellà 873.380,
anglès 554.891; worker 28.409. Content principal 39.440; background 6.204.
Els diccionaris no es carreguen amb el content script.

Mesura amb Chrome for Testing **158.0.8127.88**, headless, perfil aïllat i textos
sintètics. Darrera execució registrada a release/local-browser-smoke.json:

| Llengua | Primera petició (ms) | Segona petició amb diccionari carregat (ms) |
|---|---:|---:|
| ca | 430,8 | 4,0 |
| es | 115,0 | 3,3 |
| en-US | 64,0 | 2,8 |

La primera petició ca inclou crear offscreen/worker; es/en només carreguen el seu
diccionari al mateix worker. La segona utilitza un text diferent per evitar la
cache del background. No inclou el debounce de 700 ms. És una observació puntual
amb textos correctes curts: generar suggeriments per a errors pot costar més.
No són mitjanes ni mesures de cold disk cache.

Heap V8 del worker amb els tres diccionaris i després de revisar: usedSize
52.004.916 bytes, totalSize 81.620.992. Després de forçar GC: usedSize 33.219.092,
totalSize 34.820.096; backingStorageSize 4.298.555. Mesurat amb Runtime.getHeapUsage
sobre el worker, no sobre la pàgina. No és RSS total, ni pic de memòria, ni prova
de fuites. Els diccionaris es retenen mentre viu el worker. No s'han mesurat
CPU sostinguda, grans editors o impacte sobre bateria.

El test real comprova correcció textarea `helo world → hello world`, exclusió
després de data-private, zero errors de pàgina/consola i zero peticions HTTP(S)
inesperades interceptades; el fetch del service worker està bloquejat expressament.
Les proves unitàries intercepten tant fetch com XHR amb diccionaris reals. Això
no és una captura de tot el trànsit del sistema operatiu o d'altres pestanyes.

## Comprovacions executades

| Ordre | Resultat |
|---|---|
| git status --short; git log -7 --oneline; git rev-parse main | estat parcial/base i main verificats abans de modificar |
| npm ci --cache .npm-cache | OK, 62 paquets; els 5 avisos dev preexistents continuen (2 alts, 3 moderats) |
| bun install --lockfile-only --ignore-scripts | OK, lockfile actualitzat amb eina |
| bun install --frozen-lockfile | OK, cap canvi |
| bun run test | **54 pass, 0 fail**, 11 fitxers, 183 asserts en l'execució final |
| bun run typecheck | OK |
| bun run build | OK, 51 mòduls de la compilació principal; chunks del worker separats |
| npm run build, dues execucions consecutives | OK; SHA-256 dels **51 fitxers idèntics** en el mateix entorn |
| npm audit --omit=dev --json --cache .npm-cache | 0 avisos per dependències de producció |
| node scripts/smoke-local.mjs amb PLAYWRIGHT_MODULE/CHROME_PATH | OK en Chrome aïllat; peticions locals, textarea i camp sensible |
| bun run scripts/sample-local.ts | OK; 15 frases i resultats a release/local-samples.json |
| STORE_VERSION=1.3.4-local-preview; node scripts/package-store.mjs | ZIP local, manifest 1.3.4; 51 entrades, fonts i llicències verificades |
| git diff --check | OK; avisos informatius LF/CRLF de Windows |
| git am del format-patch en un clon local aïllat de main | sèrie aplicada i arbre final idèntic a feat/local-engine |

El context restringit mostrava Node 26.15.1; els builds autoritzats fora del
sandbox, Node 24.22.1. Bun 1.5.0 s'ha executat des de .npm-cache perquè no era al
PATH. El primer bun install va fallar per accés al directori temporal; el primer
build de CI dins del sandbox per permisos de lectura d'esbuild. Les mateixes
comprovacions autoritzades fora del sandbox han passat. No eren errors del codi.

La prova Chrome completa va revelar que fer clic al subratllat perdia el focus
i el gestor de selecció tancava el tooltip: corregit amb mousedown que conserva
el focus i exclusions de la UI als gestors mouseup/dblclick. El recorregut real
passa després del canvi. També s'han normalitzat els separadors del ZIP a '/'
a Windows i comprovat que inclou totes les fonts i notices.

No hi ha linter ni scanner estàtic configurats: no es declaren passats. No es
presenta CI remota com a executada. No s'ha contactat cap servidor de correcció
real ni s'han usat sessions/dades de producció per validar el canvi.

## Límits i decisions del propietari

- Triar una versió nova abans de publicar: el ZIP és de prova, no una actualització
  de Web Store amb número nou. No s'ha tocat la publicació.
- Revisar i publicar els esborranys ca/es/en de store-assets/listing.md i el text
  de store-assets/privacy.md, juntament amb la política docs/index.html. La política
  viva i la fitxa actual no s'han modificat. El tractament local també s'ha de
  declarar segons la FAQ de Chrome; no marcar tot com «cap dada» automàticament.
- Validar el canvi de permisos offscreen/activeTab i el text d'instal·lació real.
  Els hosts opcionals són per a la URL pròpia, no un permís requerit per a l'API pública.
- Revisió humana de qualitat: decidir si aquesta cobertura limitada serveix al
  producte. No hi ha gramàtica complexa, més idiomes ni detecció robusta de textos
  curts/mixtos. Fins a 30 tokens desconeguts per fragment; paraules de més de 40
  unitats s'ometen i de més de 24 no generen suggeriments. Timeout de 20 segons
  amb error, sense fallback remot. Un error de revisió no vol dir «text correcte».
- Pendents heretats: Google Docs i el seu pont MAIN, transaccions/undo d'editors
  rics, IME, layout/zoom/RTL, iframes i Shadow DOM generals, i18n completa i
  accessibilitat amb lector de pantalla. El canvi de motor no demostra aquests
  fluxos. El popup conserva les limitacions d'herència del bloqueig de subdominis.
- Poden quedar metadades/resultats locals en cache i session segons el cicle de
  vida documentat. Una petició remota ja enviada no es pot retirar del servidor.

## Lliurament Git

Commits temàtics només a feat/local-engine. La sèrie exportada a
`release/lingua-check-local.patch` cobreix `main..feat/local-engine`, inclosos els
quatre commits d'auditoria que encara no són al main local. No aplicar-los dues
vegades si un main remot ja els incorpora: revisar la història/conflictes.
El patch i el ZIP són artefactes ignorats a Git; conservar-los abans de netejar
release. Les ordres d'aplicació són a `store-assets/APPLY-LOCAL.md`; no s'han
executat contra main ni s'ha fet push.
