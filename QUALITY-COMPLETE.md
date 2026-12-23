# Millores de qualitat de LinguaCheck

Treball a `feat/quality-complete` des del `main` local
`4a86fe758a64c4650768f6fd697f58e1b1310ae1`. La versió continua sent **2.0.0**;
no s'han canviat dependències de l'aplicació, permisos ni CSP. No s'ha fet push,
merge, desplegament ni publicació. Els `.patch` i `scripts/tmp-mas.ts` que ja
existien s'han preservat fora dels commits.

## Resultat de les set línies de treball

| Prioritat | Implementació | Verificació i límit |
|---|---|---|
| 1. Corpus i qualitat mesurable | 360 casos etiquetats, independents de les dades del motor; precisió/recall per idioma i regla, incloent-hi negatius i correccions esperades | Cap regressió en aquesta mostra. És un corpus **sintètic i controlat**, no textos de producció ni una validació humana representativa. |
| 2. Morfologia | Lema, gènere, nombre, plurals irregulars, gènere comú, adjectius invariables, pronoms i formes verbals explícites | Casos nous com `La finestra estan obertes`, `These children is good`, `She have books`, `L'alumna són bonics`. No s'infereix el gènere de sufixos. |
| 3. Suggeriments | Prioritat d'accents, ús habitual curat, proximitat QWERTY i col·locacions locals; separació de paraules enganxades | `helo` prioritza `hello`, `help`; `helloworld` proposa `hello world`; `alot` proposa `a lot`. L'ordre contextual es recalcula sense guardar el context a la cache. |
| 4. Text multilingüe | Modes fix i multilingüe explícits, segments per frase i indicis al paràgraf | Una coincidència en un diccionari estranger no basta per ocultar un error. L'idioma de correcció triat no es modifica; el multilingüe pot revisar un segment en un altre idioma quan hi ha evidència. |
| 5. Editors reals | Smokes ampliats, desfer/refer, format, inserció de tipus enganxat, Shadow DOM i intents d'entrada als serveis reals | Fixtures en Chrome superades. GitHub/Gmail/Docs reals han demanat login. IME i lector natius bloquejats pel pont de Windows. **Aquesta validació manual continua pendent.** |
| 6. Interfície | Opcions, popup, panell i avisos en ca/es/en; idioma d'interfície independent, confiança, explicacions i pausa per camp | Provat en Chrome des de la UI, amb desament/recarrega. Només es desen les opcions editades per no sobreescriure canvis d'un altre context. |
| 7. Garanties automatitzades | CI amb corpus, build/ZIP, smokes, p95, heap, permisos i CSP estricta; informes com a artifacts | Comprovacions executades localment; workflow configurat però **no executat remotament** perquè no s'ha fet push. |

## Cobertura lingüística i límits

| Idioma | Lemes nominals | Formes nominals | Famílies d'adjectius | Paradigmes verbals |
|---|---:|---:|---:|---:|
| Català | 99 | 197 | 45 | 3 |
| Castellà | 97 | 194 | 45 | 3 |
| Anglès | 78 | 156 | — | 3 |

Les formes i variants són dades originals curades del projecte. No s'han
reutilitzat banderes d'afixos d'Hunspell com si fossin etiquetes de gènere o
categoria: no ofereixen aquesta garantia. Quan dues entrades comparteixen una
forma, es conserva l'ambigüitat; per exemple, `alumnes` pot ser masculí o femení.
No es presenta gènere gramatical per als noms anglesos.

La concordança nominal cobreix contextos simples amb determinants coneguts i
adjectius del lèxic. Les còpules es comproven en inicis de clàusula clars; els
complements preposicionals, coordinacions, noms propis i anàlisis ambigües no
es tracten com si fossin un subjecte inequívoc. L'article apostrofat `l'`/`l’`
s'admet davant noms singulars amb gènere conegut. No hi ha anàlisi sintàctica
completa, resolució general de pronoms, estil avançat ni garantia de detectar
tots els errors. Les excepcions de repetició continuen sent conservadores.

Les propostes fan servir nivells d'ús **curats**, no freqüències estadístiques
obtingudes dels textos dels usuaris. La proximitat de teclat és una aproximació
QWERTY; les col·locacions formen una llista limitada. Es manté un conjunt de fins
a 12 candidats per reordenar, amb un màxim de 5 resultats visibles i protecció
del lloc reservat a una proposta de dues edicions (`ordenaro → ordenador`).
Les paraules llargues conserven l'expansió limitada a una edició.

URLs, correus, codi entre backticks, blocs de codi i destinacions Markdown es
protegeixen amb rangs UTF-16. El text visible d'un enllaç encara es comprova.
No es garanteix reconèixer totes les sintaxis de programació o noms propis.

El mode fix comprova només l'idioma base; Auto encara pot escollir aquest idioma
amb l'heurística existent. En multilingüe, els indicis de frase/paràgraf eviten
l'acceptació indiscriminada des dels tres diccionaris. Una paraula aïllada sense
indicis pot quedar marcada: és una decisió conservadora, no un canvi automàtic
de preferència. `I can can food` també es preserva en un camp multilingüe català.

## Comprovacions executades

- `npm run test`: **125 pass, 0 fail**, 762 assertions, 21 fitxers.
- `npm run typecheck`: correcte.
- `npm run build`: correcte; també executat per `package:store` sobre el build final.
- `npm run package:store`: correcte, ZIP local amb versió 2.0.0.
- `bun scripts/evaluate-corpus.ts`: **360 casos**, cap fallada esperada ni avís
  inesperat en la mostra controlada. Les mètriques d'aquesta mostra no són una
  estimació d'encert en textos reals.
- `node scripts/check-package-privacy.mjs`: correcte en manifest d'origen i build.
- `node scripts/smoke-local.mjs`, `check-browser-budgets.mjs` i `smoke-quality.mjs`:
  correctes amb Chrome for Testing **158.0.8127.88**.
- `node scripts/probe-live-editors.mjs`: tres entrades reals observades; totes
  bloquejades per inici de sessió, sense escriure text ni enviar formularis.
- `git diff --check`: correcte. No s'ha declarat cap linter o escàner de seguretat
  extern com a executat. La CI remota no s'ha executat.

El smoke comprova correcció, desfer i refer natius en textarea i contenteditable,
conservació de format i dos paràgrafs, esdeveniments d'enganxat/IME sintètics,
diàleg amb teclat i focus, Shadow DOM obert amb host privat, mode de revisió de
Docs, tres idiomes a Opcions/popup/panell i pausa/represa del camp. La prova
d'enganxat no ha llegit ni alterat el porta-retalls del sistema.

## Rendiment i privacitat

La darrera execució en perfil aïllat recull 20 comprovacions no repetides per
idioma en calent, a més d'una primera càrrega per idioma. El temps fred inclou
offscreen, worker i diccionari; no és una mediana de múltiples arrencades.

| Mesura | Català | Castellà | Anglès |
|---|---:|---:|---:|
| Primera petició, aquesta execució | 220,0 ms | 75,8 ms | 42,4 ms |
| P95 de 20 mostres en calent | 4,1 ms | 2,8 ms | 2,4 ms |

Heap retingut després de GC amb els tres idiomes: **21.706.912 bytes**.
Els límits de CI són 2.000 ms en fred, 100 ms al p95 en calent i 80 MiB de heap;
són sostres de regressió per a runners compartits, no objectius de producte.
La comparació d'inicialització de la primera iteració es conserva a
[QUALITY-2.1.md](QUALITY-2.1.md); no s'ha reutilitzat com si fos una mesura actual.

El benchmark de Bun amb diccionaris calents i 11 repeticions compara el `main`
base amb la branca, emprant el mateix loader de dades originals:

| Mesura | Base | Branca |
|---|---:|---:|
| Paràgraf de 256 unitats, sense propostes, mediana | 0,081 ms | 0,214 ms |
| 80 desconeguts, sense propostes, mediana | 0,227 ms | 0,413 ms |
| 80 desconeguts, amb propostes anticipades, màxim | 477,4 ms | 536,7 ms |
| Proposta catalana llarga, una crida | 6,7 ms | 8,1 ms |

La nova anàlisi i el conjunt de candidats afegeixen feina; **no s'afirma una
acceleració uniforme**. Les medianes reutilitzen caches i el màxim inclou la
primera generació de propostes. La interfície continua demanant suggeriments
sota demanda i no espera aquestes expansions per subratllar.

No hi ha transports HTTP al codi font propi segons el test configurat. Es
mantenen les trampes fetch/XHR amb diccionaris reals, la CSP `connect-src 'none'`
i els quatre permisos originals. El gate de CSP rebutja directives duplicades,
orígens afegits al costat de `'none'` i permisos inesperats.

En els smokes locals només apareixen quatre GET fixos de fixtures, interceptats
localment, sense cos ni text revisat; no hi ha HTTP inesperat. Les entrades
reals són navegacions separades de lectura i no introdueixen contingut.
El context de suggeriments està limitat a 500 unitats i viatja únicament per
missatgeria local; no es desa en la cache d'ordre contextual. Les pauses són
només de sessió. Les proves no són una captura de tot el trànsit del sistema ni
una garantia sobre les peticions que pugui fer el lloc web per compte propi.

## Verificació manual encara bloquejada

GitHub ha redirigit a `/login`; Gmail i Docs, a `accounts.google.com`. No hi ha
hagut sessió importada, credencials, text escrit ni formulari enviat. Per tant,
les fixtures no acrediten els editors autenticats actuals.

Per a les proves natives s'ha aplicat la skill
[computer-use](C:/Users/joeln/.codex/plugins/cache/openai-bundled/computer-use/26.1218.42203/skills/computer-use/SKILL.md).
La inicialització ha funcionat però `@oai/sky list_apps` ha fallat tres vegades,
incloent-hi reintent i reinicialització, amb:

> Computer Use native pipe is unavailable: failed to connect native pipe: El sistema no puede encontrar el archivo especificado. (os error 2)

Els passos de reintent i reinicialització de la guia de recuperació no han
restablert el pont natiu. No s'ha substituït una prova nativa per una prova
sintètica presentada com a real. Cal validar lector de pantalla, IME del sistema,
porta-retalls real i editors autenticats seguint el
[protocol manual](docs/manual-editor-validation.md).

Google Docs continua **sense substitució automàtica**; la disponibilitat/ordre
d'anotacions i l'alineació en el servei real encara s'han de validar. Iframes
generals, Shadow DOM tancat, altres navegadors i tots els editors col·laboratius
no queden coberts per aquesta execució.

## Lliurament i reproducció

[docs/quality-complete-evidence.json](docs/quality-complete-evidence.json)
conté les mètriques, versions, controls, observacions de navegador i empremta del
ZIP. Els logs complets i la captura catalana d'Opcions són a `release/`, ignorat
per Git. El ZIP final té 54 entrades; el manifest coincideix amb el build validat
i les fonts/llicències/readmes dels tres diccionaris s'han comparat byte a byte
amb els originals instal·lats. La mida i SHA-256 consten a l'evidència.

Comandes principals amb Bun al PATH:

```text
npm run test
npm run typecheck
npm run build
npm run package:store
bun scripts/evaluate-corpus.ts
node scripts/check-package-privacy.mjs
node scripts/smoke-local.mjs
node scripts/check-browser-budgets.mjs
node scripts/smoke-quality.mjs
```

Els smokes requereixen `PLAYWRIGHT_MODULE` i `CHROME_PATH` si Playwright/Chrome
for Testing no estan disponibles per defecte. El workflow documenta la
instal·lació aïllada de Playwright 1.62.1 i Chromium. El probe de serveis reals
és opcional i no forma part de CI. `summarize-complete.ts` agrega informes ja
executats; no torna a executar ni acredita per si mateix typecheck/build.

Integració local, sense push:

```powershell
cd C:\Users\joeln\Documents\GitHub\lingua-check
git switch main
git merge --ff-only feat/quality-complete
```

Si `main` ha avançat de forma divergent, `--ff-only` s'aturarà. Durant aquest
treball s'ha mantingut `main` a la base indicada.
