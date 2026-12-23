# Informe de qualitat local

23-12-2026. Branca `feat/quality-2.1`, creada des del `main` local
`25e88b95c39e8b14a21e5646b651975e4832ba6a`. Manifest, package i lockfiles
conserven la versió **2.0.0**. No s'ha fet push, merge ni publicació.
Els `.patch` que ja hi havia al directori s'han conservat fora dels commits.
No s'ha fet fetch ni s'afirma que `origin/main` estigui actualitzat.

## Canvis i cobertura

| Àmbit | Comportament nou | Límits deliberats |
|---|---|---|
| Concordança ca/es | Determinant–nom–adjectiu i subjecte–còpula–adjectiu amb formes explícites de gènere/nombre | 10 parelles de noms i 7 famílies d'adjectius per idioma; sense endevinar gènere per sufixos. La còpula només es revisa en contextos simples d'inici de frase i amb predicat conegut. |
| Concordança en | `this/that/these/those`, noms comuns i `is/are` | L'anglès no flexiona aquests adjectius per gènere. No és un analitzador de concordança pronominal completa. |
| Apòstrofs ca | Llista ampliada de noms masculins/femenins; `el ordinador`, `la escola`, `la illa`, `de universitat`, `de el amic` | Excepcions explícites com `la universitat`, `la història`, `el iogurt`, `de ioga`; no es generalitza a qualsevol vocal, sigla o nom propi. |
| Contraccions | `del/al/pel`, `dels/als/pels`, `cal/can`; també `al` en castellà | Es preserven casos com `de El Salvador`; davant noms masculins apostrofables es proposa `de l'amic`, no `del amic`. |
| `gracies` | Error ortogràfic amb `gràcies` com a primera proposta, també en diferit i amb majúscules | Es prioritza l'agraïment habitual sobre la forma verbal rara admesa pel diccionari. Un ús deliberat es pot ignorar o afegir al diccionari personal. |
| Idioma | Indicis únics, llindar/marge de confiança i salutacions curtes. La selecció manual preval sempre. Auto conserva l'idioma anterior del camp si hi ha ambigüitat. | Un camp Auto nou sense indicis continua començant en anglès. No hi ha model estadístic. |
| Text barrejat | Una paraula desconeguda en l'idioma principal es contrasta amb formes exactes dels altres dos diccionaris locals, amb memòria cau limitada | Pot ocultar una errada que casualment sigui una paraula vàlida d'un altre idioma. No s'accepten noms propis estrangers només per la seva majúscula, per no ocultar `Dias → días`. |
| Repeticions | No es marquen `can can`, `had had`, `that that` ni ca/es `que que`; es mantenen duplicacions no ambigües | S'ometen també errors reals amb aquestes combinacions ambigües. No s'intenta resoldre'n tota la sintaxi. |
| Suggeriments | Paraules de 2–128 unitats UTF-16, incloses les de més de 24; fins a 5 propostes | Per a paraules llargues només s'expandeix una edició. No es garanteix trobar correccions amb diversos errors. |
| Fragments amb molts errors | Es marquen tots els desconeguts dins del límit existent de 2.500 unitats UTF-16; desapareix el tall de 30 | Les crides directes al motor calculen propostes anticipades per a 8 desconeguts únics. La interfície ja les demana sota demanda per a qualsevol paraula marcada. |

Exemples comprovats amb rangs UTF-16, inclòs un emoji al davant:

- `La casa son bonitas` → `La casa es bonita` (es).
- `La casa són boniques` → `La casa és bonica` (ca).
- `This are good` → `This is good` (en).
- `Un libro roja` → `Un libro rojo`; `Una taula vermell` → `Una taula vermella`.
- `electroencefalogràficamenx` → `electroencefalogràficament` amb el diccionari real.

Hi ha casos negatius de frases correctes, coordinacions, complements de nom,
noms desconeguts i adjectius invariables. Per exemple, no es corregeixen
`La casa i el cotxe són bonics`, `El color de la casa és bonic`,
`La casa son cuatro paredes`, `This is good` ni `I can can food`.
La cobertura acotada evita inferències arriscades; no prova absència universal
de falsos positius.

## Inicialització i rendiment

El build prepara l'estat del parser català de Typo.js i el comprimeix amb gzip.
El worker importa el chunk empaquetat, descodifica bytes sense una gran matriu
temporal i utilitza `DecompressionStream` amb un `Response` sobre un stream local.
No es crida `fetch`. Es restauren Map, Set, RegExp i índexs de bytes.
Les fonts `.aff/.dic` originals, avisos i llicències continuen dins del ZIP.

El format depèn d'internals de **Typo.js 2.0.0**. El generador rebutja una altra
versió fins que es revisi el codec. El test compara totes les entrades/flags del
diccionari i una mostra determinista de bases, formes derivades i rebutjos amb
un parser original. No es modifica el diccionari font.

Mesura amb Chrome for Testing **158.0.8127.88**, mateix equip i script, tres
perfils nous per versió, sense benchmark concurrent. La primera petició inclou
offscreen, arrencada del worker i càrrega del diccionari. La següent petició
afegeix un punt perquè no sigui un encert de la cache de resultats.

| Mesura | `main` | Branca |
|---|---:|---:|
| Primera comprovació ca, tres execucions | 217,9 / 229,5 / 239,6 ms | 153,6 / 129,9 / 138,2 ms |
| Primera comprovació ca, mediana | 229,5 ms | **138,2 ms (−39,8%)** |
| Comprovació ca immediata en calent, mediana | 2,9 ms | **1,7 ms** |
| Primera comprovació es, mediana | 57,3 ms | 59,1 ms |
| Primera comprovació en, mediana | 42,0 ms | 38,3 ms |
| Comprovació es / en en calent, medianes | 2,3 / 2,3 ms | 2,5 / 2,6 ms |
| Chunk català sense compressió del ZIP | 2,93 MB | **1,00 MB (−66% aprox.)** |
| Heap retingut del worker després de GC, tres idiomes, mediana | 33.193.228 bytes | **21.531.652 bytes** |

Els 430 ms anteriors eren una mesura històrica: no s'han reutilitzat com a base
de la comparació actual. Una primera variant de la descompressió provocava un
retard immediat en calent; la conversió de bytes amb una sola assignació el va
eliminar en les tres execucions finals. No s'afirma acceleració en tots els
idiomes ni dispositius: es/en presenten petites variacions en calent.

Benchmark complementari amb **Bun 1.5.0**, diccionaris calents, 11 repeticions,
mateix loader de dades originals als dos motors per separar el cost de les
regles/suggeriments del canvi d'inicialització:

| Corpus | `main` | Branca |
|---|---:|---:|
| Paràgraf de 256 unitats, sense propostes, mediana | 0,050 ms | 0,061 ms |
| 80 desconeguts, sense propostes, mediana | 0,151 ms; només marca 30 | 0,193 ms; marca 80 |
| 80 desconeguts, amb propostes anticipades, màxim observat | 1.661,6 ms | 421,9 ms |
| Mateix corpus, amb cache de suggeriments, mediana | 0,190 ms | 0,197 ms |
| Proposta catalana de 26 caràcters | Cap; tall de longitud | 7,7 ms; proposta correcta |

El màxim inclou la primera generació de propostes; les medianes reutilitzen la
cache i no s'han de presentar com a cost de suggerir paraules noves. La branca
fa més feina quan comprova els 80 errors. El primer desconegut pot carregar els
altres idiomes; les comprovacions monolingües correctes no els carreguen.
El flux normal de subratllat no espera aquestes expansions de suggeriments.

## Compatibilitat

| Funció | Canvi i verificació | Pendent o limitació |
|---|---|---|
| Google Docs / MAIN | Revisió de les anotacions disponibles. Retirats substitució per coordenades, Delete/tecles sintètiques, falsificació de `userActivation` i automatització dels menús. El MAIN només demana anotacions. Test d'ordres falsificades ignorades. | **Sense substitució automàtica.** No hi ha un rang editable fiable ni undo transaccional sobre canvas. Text complet, ordre de segments, posició i disponibilitat d'anotacions en Docs real no verificats. |
| Desfer | Inserció nativa `insertText` preferida en textarea i contenteditable; respecta `beforeinput`. Chrome real conserva format i desfà la correcció amb Ctrl+Z. No es restaura tot l'`innerHTML` sobre canvis d'un editor controlat. | `execCommand` és una API antiga. El fallback DOM no garanteix historial propi de tots els editors. No hi ha prova d'editors col·laboratius reals. |
| IME | `compositionstart/end` i `isComposing` pausen comprovacions i aplicació, invaliden respostes pendents i reprenen la comprovació al final. | Tests DOM i esdeveniments sintètics en Chrome; cap mètode d'entrada real del sistema provat. |
| Shadow DOM | Descoberta recursiva de roots oberts, observació de mutacions, focus per `composedPath`, selecció del root i exclusions als hosts. Correcció real en textarea dins d'un root obert. | Roots tancats inaccessibles; editors rics específics dins de shadows encara requereixen proves. Un root afegit a un host ja connectat pot descobrir-se amb el focus següent. |
| Iframes | Revisats manifest, context DOM i encaminament de panell/ordres; test que no s'hi injecta la interfície. | Es conserva `all_frames: false`. Suport general requereix identitat/routing per frame, gestió del panell/badge i exclusions per origen; no s'activa sense aquesta implementació. |
| Accessibilitat | Subratllats amb rol/botó i nom accessible, Tab/Enter/Espai, diàleg etiquetat, estat polite, Escape i retorn del focus; focus mantingut en carregar propostes asíncrones. Arbre accessible comprovat en Chrome. | **Cap lector de pantalla real operat.** Falta validar NVDA/JAWS/VoiceOver i recorreguts llargs. |
| Gmail / GitHub | Correcció en fixtures locals amb l'origen i els selectors dels adaptadors, en Chrome real. | No s'han obert sessions ni serveis reals; no es certifica el Gmail/GitHub actual. |

Les propostes buides ja no provoquen un bucle de peticions diferides. Es
revalida privacitat, camp actiu, generació i text quan arriben suggeriments.
Un canvi de focus durant l'espera no pot aplicar una proposta a un altre camp.

## Privacitat i comprovacions executades

- `npm run test`: **109 pass, 0 fail**, 468 assertions, 19 fitxers; 82 tests a la base.
- `npm run typecheck`: correcte.
- `npm run build`: correcte.
- `npm run package:store`: correcte; ZIP local `release/lingua-check-v2.0.0.zip`.
- Chrome: `scripts/smoke-local.mjs` abans/després i `scripts/smoke-quality.mjs`
  sobre el build definitiu, sense errors de pàgina ni HTTP inesperat.
- Tests del background amb diccionaris reals i trampes de `fetch`/XHR, també
  per als casos nous i propostes llargues. Cerca automàtica de transports HTTP
  al codi font propi, incloent-hi adaptadors i MAIN: cap.
- CSP d'origen i del ZIP: `connect-src 'none'`; sense permisos d'host de servidor,
  sense motor remot ni dependències noves. Permisos i versió conservats.
- ZIP inspeccionat: 53 entrades, 2.457.388 bytes, manifest 2.0.0 i fonts dels
  tres diccionaris amb llicències. SHA-256 del paquet d'aquesta execució:
  `c558e8a765cf3bb569f9227d4e338b622b2e4857f6026d5156da7e314d976500`.
- `git diff --check`: correcte. No hi ha linter ni escàner de seguretat
  configurats; no s'han declarat com a executats. La CI remota no s'ha executat.

En el smoke de compatibilitat només hi ha quatre GET sense cos i amb URL fixa,
servits per la intercepció local de Playwright. Cap conté text revisat; no s'han
fet peticions als serveis d'aquests dominis. Qualsevol altre HTTP queda avortat
i fa fallar la prova. Les proves de navegador i les trampes són evidència dels
escenaris executats, no una captura de tot el trànsit del sistema. El lloc web
real pot transmetre independentment el que s'hi escriu.

## Evidència i reproducció

[docs/quality-evidence.json](docs/quality-evidence.json) conserva les mesures,
les comprovacions de navegador i el manifest/empremta del paquet. Els informes
complets i logs d'aquesta execució queden a `release/quality-*.json` i `.log`
(ignorats per Git); els perfils aïllats són a `.npm-cache/`.

Comandes de comprovació, amb Bun al PATH:

```text
npm run test
npm run typecheck
npm run build
npm run package:store
bun run scripts/benchmark-quality.ts
node scripts/smoke-local.mjs
node scripts/smoke-quality.mjs
```

Per als smokes, defineix `PLAYWRIGHT_MODULE` apuntant a Playwright instal·lat
separadament i `CHROME_PATH` a Chrome for Testing. No s'ha afegit Playwright a
les dependències de l'extensió. Per comparar el benchmark, passa com a primer
argument l'arrel d'una còpia de `main`; executa'l des d'aquest repositori amb
les dependències instal·lades. El segon argument és la ruta JSON de sortida.
Cada benchmark ha d'executar-se sense un altre benchmark concurrent.

`scripts/summarize-quality.mjs` reconstrueix l'evidència a partir dels informes
locals abans/després i comprova l'empremta del ZIP contra la inspecció guardada.

Per integrar tots els commits mantenint un fast-forward local:

```powershell
cd C:\Users\joeln\Documents\GitHub\lingua-check
git switch main
git merge --ff-only feat/quality-2.1
```

La branca descendeix directament de la base indicada. Si `main` avança de forma
divergent, `--ff-only` s'aturarà; no cal forçar-lo. No s'ha canviat `main` durant
aquest treball.
