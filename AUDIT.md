# Auditoria de LinguaCheck

> Historical audit of earlier development snapshots. The 2.0.0 release removes remote checking entirely; use CHANGELOG.md, README.md and store-assets/privacy.md for current behavior.

Data: 2026-12-23. Base local verificada: `fd97ceafadeaa62c9a38c8273a25261c261510d6`.
Branca inicial main, arbre net, main seguia origin/main localment. No s'ha fet fetch/pull;
no es declara que aquesta refer?ncia remota local sigui l'?ltima del servidor.
Treball exclusiu a audit/lingua-check. Manifest i package: 1.3.4, sense increment.
No push, merge, desplegament, dashboard ni dades de producci?. La branca main no s'ha mogut.

## Abast i inventari

S'han llegit tots els fitxers de codi/configuraci?/tests/documentaci? versionats;
els PNG/JPG s'han inventariat, sense validar visualment les captures de la botiga.
Les instruccions Rails facilitades no descriuen aquest codi: ?s TypeScript/Vite, sense
Rails, OAuth, base de dades o autenticaci? d'usuari. Les APIs de Chrome delimiten els
missatges interns; no hi ha externally_connectable ni pont de xarxa obert a altres extensions.

- src/manifest.json: MV3, Chrome m?nim 116, popup, options, sidePanel, worker ESM.
  Content script a document_idle en document superior, <all_urls>; bootstrap Google Docs
  a document_start en MAIN. all_frames=false en tots dos.
- src/background/service-worker.ts: rep CHECK_TEXT, llegeix settings, detecta llengua
  amb chrome.i18n, cache FIFO de 40 entrades, POST mitjan?ant shared/checker, badges,
  session panel state, diccionari, regles i estad?stiques.
- src/content/index.ts: descoberta, focus/input, debounce, versions de checks,
  scope de par?graf, sincronitzaci? del panel i overlay. field-adapter.ts implementa
  input/textarea/contenteditable, rangs i substitucions; paragraph-scope limita a 2500
  unitats UTF-16. merge-rects agrupa rectangles d'una l?nia; shortcuts gestiona teclat.
- sites/: registre i selectors Gmail, Google Docs, LinkedIn, X, Slack, Reddit,
  Discord, WhatsApp, Notion, Outlook, Teams i gen?ric (tamb? GitHub sense adaptador propi).
  google-docs-adapter llegeix annotations SVG/HTML i usa un pont postMessage per editar.
  gdocs-bootstrap modifica l'entorn MAIN i automatitza men?s; suppress-native-spellcheck
  modifica spellcheck i observa el DOM. Vegeu riscos pendents.
- overlay.ts/styles: UI DOM al document, sense Shadow DOM. Popup/options/sidepanel
  s?n p?gines empaquetades. shared inclou settings, tema, llengua, categories, filtres,
  sessi?, comptadors i tipus. No framework UI.
- scripts: generaci? d'icones Windows i ZIP multiplataforma. Vite + CRXJS empaqueta
  ESM i genera web_accessible_resources. docs/index.html ?s la pol?tica; store inclou
  fitxa, instruccions hist?riques, captures i un redirect a la pol?tica.
- CI: originalment nom?s bun install + bun test; ara frozen lock, tests, typecheck i build.
  README original descrivia npm i Node 18; CI usa Bun i happy-dom requereix Node recent.
  Prioritat CI; README actualitzat i build deslligat de System.Drawing/Windows.

Depend?ncies directes finals (totes devDependencies; cap depend?ncia runtime declarada):

| Paquet | Rang sense canvis | Resoluci? npm/Bun final |
|---|---|---|
| @crxjs/vite-plugin | ^2.0.0-beta.28 | 2.7.1 |
| @types/chrome | ^0.0.287 | 0.0.287 |
| happy-dom | ^21.0.4 | 21.0.4 |
| typescript | ^5.7.2 | 5.9.3 |
| vite | ^6.0.3 | 6.4.6 |

Inventari transitiu complet a package-lock.json i bun.lock; regenerats amb eines.
Actualitzacions principals: Vite 6.4.3?6.4.6, Rollup 4.62.2?4.71.1,
PostCSS 8.5.19?8.5.35, ws 8.22.1?8.23.4. Sense --force ni nous rangs/depend?ncies.

## Troballes per gravetat

### Cr?tic

- **Depend?ncies de desenvolupament:** npm audit inicial: 10 avisos (1 cr?tic, 5 alts,
  4 moderats). Despr?s d'actualitzar rangs: 5 (0 cr?tics, 2 alts, 3 moderats).
  No s'ha demostrat explotaci? de l'extensi? publicada. El cr?tic inicial ja no consta.

### Alt

- **CORREGIT ? HTML no fiable:** category.name desconegut entrava sense escapar a
  innerHTML al tooltip i als chips del panel. Ara es creen nodes amb textContent.
  Tamb? s'han eliminat els altres innerHTML del codi de producci?. Regressi? amb etiqueta img.
- **CORREGIT ? xarxa i resposta:** parseig estructural i rangs enters no negatius
  dins del text; replacements validats. HTTPS o HTTP loopback exclusivament; URL sense
  credencials/query/fragment. Fetch omet cookies/referrer, rebutja redireccions i t?
  timeout de 15 s. No s'ha contactat LanguageTool amb dades reals durant els tests.
- **CORREGIT ? camps sensibles:** descoberta comuna i adaptadors filtren els marcadors
  privats; input password/email/search/url i autocomplete password/cc/OTP ja s'exclo?en.
  S'afegeixen readonly/disabled, aria-hidden, noms/id bancaris coneguts i descendents
  marcats privats/pagament. Es revalida abans d'enviar i d'aplicar. Worker comprova
  enabled, lloc desactivat i mida de la petici?. Aquests filtres no classifiquen contingut
  personal dins de prosa normal, ni poden demostrar que una p?gina hostil etiqueta b? els camps.
- **PENDENT ? contracte API:** la documentaci? p?blica prohibeix peticions automatitzades.
  El comportament per defecte ?s autom?tic. Decideix servidor/contracte perm?s o mode manual;
  canviar prove?dor/consentiment ?s decisi? teva. Debounce 700 ms no garanteix quotes per IP.
- **PENDENT ? Google Docs:** pont MAIN postMessage identificat nom?s per source string,
  accessible a scripts del mateix document; modifica userActivation i envia tecles sint?tiques.
  Automatitza men?s de correcci? sense restaurar fidelment opcions en desactivar.
  No hi ha demostraci? que l'edici? per coordenades sigui fiable amb fonts proporcionals,
  emoji, canvis de layout o fragments de l?nia. Decideix retirar aquesta integraci? o
  substituir-la per una via suportada. Afegir un token visible al document no autentica el pont.
- **PENDENT ? dades i pol?tica:** docs/index.html diu sync local, no recollida de dades
  personals i context enviat al prove?dor: s?n afirmacions incompletes o incorrectes.
  Nom?s scope.text va al POST; contextText s'usa per detecci? Chrome local. Sync pot passar
  pel compte Chrome; session guarda previews/snippets, local guarda stats; la cache viu
  al worker i el prove?dor veu la IP. Revisar pol?tica i categories del dashboard (incloses
  comunicacions personals); no s'ha canviat la pol?tica per la instrucci? expl?cita.
- **PENDENT ? undo/editor:** input assigna value; contenteditable modifica Range directament.
  Aix? no garanteix undo natiu ni sincronitzaci? amb React/Quill/Lexical/ProseMirror.
  Corregit el cursor que podia acabar en un Text desconnectat en normalitzar. Cal triar
  transaccions per editor i provar Ctrl+Z abans d'ampliar promeses de compatibilitat.

### Mitj?

- **CORREGIT ? bucle d'emmagatzematge:** els canvis session del panel ja no refresquen
  settings/rechecks ni buiden cache. Nom?s sync. Prova del worker verifica cache i filtre.
- **CORREGIT ? obsolesc?ncia:** es mantenen versions + text exacte; s'invaliden suggeriments
  en input abans del debounce, i els del panel han de correspondre a un match vigent.
  Cache usa text exacte i variants en comptes d'un hash curt amb col?lisions.
- **CORREGIT ? vida ?til:** es cancel?len timers de camps retirats i observers Docs,
  es desprenen listeners de camps desconnectats; inici desactivat fins a carregar settings;
  reactivar torna a descobrir camps. Es netegen badges/session en tancar pestanyes.
  Un blur antic ja no esborra l'overlay del nou camp. No ?s una prova de heap sense fuites.
- **CORREGIT ? rangs i scroll:** rebuig de rangs de substituci? inv?lids, inclusi? del
  caret en par?grafs >2500, blockquote coherent al text i mirall amb scroll intern copiat.
- **CORREGIT ? build:** npm/Bun seleccionaven Vite diferents; bun.lock s'ha migrat des
  del lock npm. Build usa icones versionades; la regeneraci? queda com a ordre expl?cita.
- **PENDENT ? avisos residuals dev:** @crxjs/vite-plugin, node-html-parser, css-select,
  css-what, domutils (2 alts, 3 moderats agregats). npm audit fix proposa una alternativa
  que retorna depend?ncies antigues amb 11 avisos; s'ha descartat i conservat npm update.
  Cal actualitzaci? upstream o valorar CRXJS major; no imposar overrides fora dels rangs.
- **PENDENT ? rendiment:** observer fa scan agrupat del document cada 300 ms de quietud;
  no perd arrels afegides com abans, per? p?gines grans poden costar. El mirall es crea
  per match i Docs recol?lecta segments repetidament. Cal perfilar Chrome amb textos grans;
  poden caldre caching de layout, ResizeObserver i processament incremental.
- **PENDENT ? layout:** rects per l?nia s'uneixen encara que hi hagi grans espais;
  tooltip no limita viewport i pot quedar despla?at en scroll. Overlay respon a scroll/
  resize via rAF, per? no a tots els canvis de mida de l'editor. Provar zoom, wraps, RTL.
- **PENDENT ? a?llament:** overlay i dades de suggeriments queden al DOM de la p?gina;
  CSS hostil pot modificar la UI. Valorar Shadow DOM per a?llar estils (no ?s frontera
  de confian?a davant scripts del mateix document). Requereix adaptar focus/layout i tests.
- **CORREGIT ? sessi?/cache:** es serialitzen escriptures read-modify-write de panel-state
  perqu? actualitzacions de pestanyes diferents no es perdin (test concurrent amb eliminaci?).
  Cache no es repobla amb un request d'una configuraci? anterior despr?s d'invalidar-la.
  Les ocurr?ncies ignorades es guarden per camp amb WeakMap. Encara cal replantejar
  l'?ncora d'ocurr?ncies en editar el mateix text, perqu? els offsets poden canviar.

### Baix

- **CORREGIT ? UX:** av?s visible de transmissi? al popup/opcions i enlla?os a privacitat
  i LanguageTool; status live d'opcions, respecta reduced-motion en highlight/transicions;
  debounce de configuraci? limitat a 200?3000.
- **PENDENT ? i18n/accessibilitat:** selectors de llengua inclouen ca/es/en i detecci?
  Chrome, per? la UI i categories s?n en castell?. Cal acordar llengua de la UI (navegador
  o selector independent) i traduir tots els textos ca/es/en. Popup/options tenen controls
  natius etiquetats; tooltip usa fletxes/Enter/Esc per? no t? sem?ntica/focus de lector
  de pantalla completa. Contrast i recorregut de teclat no mesurats en Chrome.
- **PENDENT ? control per lloc:** el filtre aplica subdominis per? popup comprova igualtat
  exacta; reactivar un subdomini amb pare bloquejat no el desbloqueja. Decideix UX per
  her?ncia/excepcions; no canviar silenciosament el bloqueig del pare.
- **PENDENT ? docs botiga:** LISTING enumera scripting i host Docs inexistents, atribueix
  tabs a badges, diu dades personals No, usa notes v1.0.3 i promeses massa ?mplies.
  PUBLISH apunta a ruta/email/versions hist?riques; REJECTION_FIX no reflecteix manifest
  1.3.4 (que torna a mencionar Gmail). Revisi? concreta a store/AUDIT-RELEASE.md.

## Manifest V3 i Web Store

No s'han alterat permisos, pol?tica ni versi? perqu? es demana decisi? del propietari.
`storage` necessari per sync/local/session; `sidePanel` necessari per la UI;
`tabs` llegeix URL per control per lloc (badge no necessita aquest perm?s).
Es podria substituir tabs per activeTab + missatges, per? canvia disponibilitat/autoritzaci?:
cal triar-ho. No hi ha activeTab ni scripting sobrants. Host API HTTPS ?s necessari.
Els optional hosts nom?s permeten localhost/127.0.0.1; URLs HTTPS arbitr?ries a opcions
no tenen perm?s declarat i la petici? pot fallar. Decideix suport remot o restringeix la UI.
<all_urls> permet correcci? general per? tamb? contextos amplis: valorar http/https o opt-in.

CSP no expl?cita: aplica la CSP MV3 per defecte als contextos d'extensi?; no s'ha trobat
cap eval/new Function ni c?rrega de JS remot al codi font o build. El bootstrap MAIN no
?s un context privilegiat d'extensi? i est? subjecte a l'entorn de la p?gina.
web_accessible_resources no ?s al font; CRXJS el genera: bootstrap nom?s Docs i 4 chunks
content compartits a <all_urls>. No s'exposen settings o secrets com a fitxers.
No s'han trobat claus/tokens hardcoded; el contacte i l'ID Docs no s?n secrets.
Single purpose consistent amb correcci? de text; no telemetria/ads trobada.
Aix? ?s revisi? de codi, no certificaci? d'aprovaci? de la Web Store.

## Matriu de compatibilitat pendent de Chrome

| Cas | Evid?ncia local | Validaci? manual pendent |
|---|---|---|
| Input/textarea | tests substituci?, cursor, exclusions | undo, React, scroll, wrap, zoom |
| Contenteditable | test DOM/caret despr?s de corregir | formats, salts, selecci?, undo, IME |
| Gmail/Notion/LinkedIn | selectors llegits, filtre com? provat | flux complet amb versions actuals |
| Google Docs | codi/pont revisats | canvas, selecci?, fonts, undo, permisos |
| GitHub | adaptador gen?ric | textarea i editor avan?at |
| Iframes | all_frames=false | no suport general; decidir ampliar permisos/abast |
| Shadow DOM del lloc | no recorregut ni composedPath | no suport general; decidir ampliaci? |
| SPA | descoberta agrupada i neteja camps | canvis ruta, reciclatge de nodes |
| ca/es/en | variants/detecci? unit?ries | resposta real per idioma, canvi de llengua |

## Comandes executades i resultats

A Windows, npm.ps1 tenia errors de permisos del cache global. S'ha usat
`node "C:/Program Files/nodejs/node_modules/npm/bin/npm-cli.js" <arguments>`;
el context elevat usa Node 24.22.1, npm 11.21.3; el context inicial mostrava Node 26.15.1.
Bun no estava al PATH: executor temporal `npm exec --yes --cache .npm-cache --package bun -- bun ...`
(Bun 1.5.0). Aquestes eines temporals no s'afegeixen a package.json.

| Ordre / comprovaci? | Resultat real |
|---|---|
| git status --short --branch; git log -6 --oneline; git rev-parse main | base i arbre inicial verificats |
| git switch -c audit/lingua-check | creada; sandbox requeria escriptura autoritzada de .git |
| npm ci inicial | error permisos cache; reintent amb --cache .npm-cache OK |
| primers bun test tests | 4 pass, 1 error per instal?laci? happy-dom incompleta; resolt reinstal?lant |
| npm audit --json | inicial 10; final 5, exit 1 esperat pels avisos |
| npm outdated --json | majors disponibles CRXJS 3.0.0, types Chrome 0.3.10, TS 7.1.2, Vite 8.4.5; no aplicades |
| npm audit fix | provat, alternativa amb 11 avisos descartada; no --force |
| npm update / npm update --depth 9999 | semver actualitzat; npm avisa que depth ja no t? efecte |
| npm ci --cache .npm-cache final | OK; 58 paquets instal?lats |
| bun install --lockfile-only des de package-lock | migrat amb eina; Vite 6.4.6 coherent |
| bun install --frozen-lockfile final | OK, cap canvi |
| bun test tests final | 27 pass, 0 fail, 77 asserts, 6 fitxers |
| npm run typecheck | OK, TypeScript strict |
| npm run build | OK, 47 m?duls; executat consecutivament i comparat SHA-256 de tots els fitxers |
| comparaci? builds finals | 23 fitxers id?ntics byte a byte; nom?s mateix entorn, no garantia entre SO |
| npm audit --omit=dev | 0 vulnerabilitats; no exclou el risc de les eines del build |
| node scripts/package-store.mjs | ZIP local 62.653 bytes, manifest a arrel; no publicat |
| rg eval/new Function/URLs a src i dist JS | sense execuci? remota trobada; ?nic endpoint runtime empaquetat API HTTPS |
| git diff --check | OK (avisos LF/CRLF informatius) |

No hi havia lint ni scanner de seguretat configurats; no s'afirma lint net ni CI remota passada.
Suite completa local executada amb serveis simulats; no sessions Chrome ni fluxos reals dels llocs.
No mesurats temps d'injecci?, CPU, xarxa real, mem?ria, contrast o cobertura percentual.
Mides Vite finals: content principal 38,78 kB (gzip 11,35), worker 4,81 kB (gzip 2,21),
bootstrap Docs 4,49 kB; dist total 115.690 bytes. No s'inventen millores percentuals.

## Fonts prim?ries consultades

- https://dev.languagetool.org/public-http-api ? restriccions d'?s autom?tic, l?mits i atribuci?.
  Publica 20 peticions/IP/min, 75 KB/IP/min i 20 KB/petici?; l?mits poden canviar.
- https://developer.chrome.com/docs/webstore/program-policies/policies ? dades d'usuari,
  permisos m?nims, transpar?ncia i prop?sit ?nic.
- https://developer.chrome.com/docs/webstore/troubleshooting/ ? coher?ncia de categories
  de dades declarades amb transmissions reals.

## Lliurament i seg?ents passos

Commits tem?tics nom?s a audit/lingua-check. S?rie git format-patch a
`release/lingua-check-audit.patch` (ignorada a Git, s'ha de conservar abans de netejar release).
L'aplicaci? a main i el push s?n passos teus; qualsevol conflicte de git am s'ha de revisar,
mai fer reset destructiu. El ZIP 1.3.4 ?s nom?s comprovaci? local: abans de publicar cal decidir
API, pol?tiques, permisos, Google Docs, versi? nova i completar la matriu manual anterior.
