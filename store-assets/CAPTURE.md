# Captures reals de LinguaCheck 2.0.0

Generades amb `scripts/capture-store.mjs`, Chromium 161.0.8219.4 i el build de producció de `dist/` carregat amb `--load-extension`. Perfil de prova separat, tema clar, viewport 1280×800 i escala 1. No s'usen dades personals ni el perfil del navegador de l'usuari.

La pàgina pròpia de `source/demo.html` se serveix des de Playwright en una URL `.test` interceptada, sense enviar la navegació a un servidor. La connexió es desactiva abans de carregar el primer diccionari i escriure el primer text. Els subratllats i suggeriments provenen del worker i dels diccionaris reals; no s'han simulat respostes ni redibuixat controls.

Ordre de càrrega al panell:

1. `01-local-catalan.png`: subratllat real de «interesant» en català.
2. `02-local-suggestions.png`: cinc propostes reals per a «eror» en castellà.
3. `03-local-popup.png`: píxels del popup real sobre un fons de presentació. L'original és `source/popup-raw.png` i el fons és un SVG; no es modifiquen els controls.
4. `04-local-options.png`: captura directa de les opcions actuals, sense servidor ni nivell remot.

Les quatre captures són PNG RGB de 1280×800. Les promocions 440×280 i 1400×560 són composicions de marca; les fonts són a `source/` i es regeneren amb `scripts/build-store-promos.mjs`. La icona manté els 128×128 existents i el seu canal alfa, permès per a icones.

Eines de captura: Playwright i Sharp instal·lats externament al projecte. Es poden indicar els mòduls amb `PLAYWRIGHT_MODULE` i `SHARP_MODULE`, i el Chromium amb `CHROME_PATH`. No s'afegeixen dependències de captura a l'extensió. Executa primer `npm run build`, després `node scripts/capture-store.mjs` i `node scripts/build-store-promos.mjs` amb les eines disponibles.

`capture-evidence.json` registra les correccions aplicades, l'absència de peticions HTTP inesperades i l'eliminació dels ajustos remots antics. `validation.json` comprova dimensions, RGB i càrrega del manifest en ca/es/en. `verification.md` resumeix les comprovacions de la release.
