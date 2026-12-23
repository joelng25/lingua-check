import { createRequire } from 'node:module';
import { readFile, writeFile, mkdir, mkdtemp, rename } from 'node:fs/promises';
import { resolve, join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const sharp = require(process.env.SHARP_MODULE || 'sharp');
const root = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const out = join(root, 'store-assets');
await mkdir(join(out, 'source'), { recursive: true });
await mkdir(join(root, '.npm-cache'), { recursive: true });
const profile = await mkdtemp(join(root, '.npm-cache/store-capture-'));
const dist = join(root, 'dist');
const demoUrl = 'https://linguacheck.test/store-demo';
const demo = `<!doctype html><html lang="es"><meta charset="utf-8"><title>LinguaCheck · Demo local</title><style>
*{box-sizing:border-box}body{margin:0;background:#f2f6fb;color:#142d49;font-family:Arial,sans-serif}.shell{width:1120px;margin:auto}header{display:flex;justify-content:space-between;align-items:center;padding:38px 0 24px}.brand{font-size:23px;font-weight:700}.tag{border:1px solid #c9ded8;border-radius:20px;padding:8px 14px;background:#edf9f4;color:#287461;font-size:13px}h1{font-size:42px;letter-spacing:-1.2px;margin:12px 0 14px}.lead{font-size:18px;color:#597087;margin:0 0 28px}.card{padding:28px;background:#fff;border:1px solid #d5e0eb;border-radius:16px;box-shadow:0 12px 35px #23365608}.top{display:flex;justify-content:space-between;font-size:14px;color:#61758b;margin-bottom:20px}.dot{display:inline-block;width:8px;height:8px;background:#229a7a;border-radius:50%;margin-right:8px}label{display:block;font-size:14px;font-weight:700;margin-bottom:12px}textarea,[contenteditable]{padding:26px;width:100%;height:265px;resize:none;font:25px/1.9 Arial,sans-serif;border:1px solid #c9d8e8;background:#fff;border-radius:10px;outline:none;color:#243b55}textarea:focus,[contenteditable]:focus{border-color:#9eb8d4}.foot{display:flex;justify-content:space-between;margin-top:22px;font-size:13px;color:#6b7e91}.note{margin-top:24px;font-size:14px;line-height:1.6;color:#576f87}footer{margin-top:22px;font-size:12px;color:#74869a}[hidden]{display:none!important}
</style><div class="shell"><header><div class="brand">LinguaCheck</div><div class="tag">2.0.0 · Corrección local</div></header><h1>Revisa sin enviar el texto.</h1><p class="lead">Diccionarios incluidos · Català, español y English (US).</p><div class="card"><div class="top"><span><i class="dot"></i>Editor de demostración propio</span><span id="language-label">Català</span></div><label for="draft">Un texto de prueba</label><textarea id="draft" spellcheck="false" lang="ca"></textarea><div id="rich" contenteditable="true" spellcheck="false" hidden></div><div class="foot"><span>Abre un subrayado para revisar las propuestas.</span><span>Sin datos personales</span></div></div><p class="note">La revisión se procesa en el navegador. No hay servidor de corrección ni modo remoto.</p><footer>Demostración propia · Subrayados y sugerencias de la extensión real · No representa compatibilidad con un servicio web concreto.</footer></div></html>`;
await writeFile(join(out, 'source/demo.html'), demo);

const context = await chromium.launchPersistentContext(profile, {
  executablePath: process.env.CHROME_PATH,
  headless: true,
  viewport: { width: 1280, height: 800 },
  deviceScaleFactor: 1,
  locale: 'es-ES',
  colorScheme: 'light',
  args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`, '--disable-background-networking'],
});
const network = [];
const errors = [];
const requests = [];
context.on('request', request => {
  if (/^https?:/.test(request.url())) requests.push({ url: request.url(), method: request.method(), hasBody: Boolean(request.postData()) });
});
context.on('page', page => {
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') errors.push(message.text()); });
});
await context.route(/^https?:/, route => {
  if (route.request().url() === demoUrl) return route.fulfill({ contentType: 'text/html; charset=utf-8', body: demo });
  network.push({ url: route.request().url(), method: route.request().method() });
  return route.abort();
});

async function png(page, filename) {
  const file = join(out, filename);
  await page.screenshot({ path: file, omitBackground: false });
  await sharp(file).removeAlpha().png().toFile(file + '.tmp');
  await rename(file + '.tmp', file);
}

try {
  const sw = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker', { timeout: 15000 });
  const id = new URL(sw.url()).host;
  const options = await context.newPage();
  await options.goto(`chrome-extension://${id}/src/options/index.html`);
  await options.waitForFunction(() => document.querySelector('#debounce').value === '400');
  async function language(code) {
    await options.locator('#language').selectOption(code);
    await options.locator('#theme').selectOption('light');
    await options.locator('#save').click();
    await options.waitForFunction(async code => (await chrome.storage.local.get('settings')).settings.language === code, code);
  }
  await language('ca');
  const page = await context.newPage();
  await page.goto(demoUrl);
  await page.waitForFunction(() => document.querySelector('#draft').hasAttribute('data-lc-original-spellcheck'));
  // Even the first lazy dictionary initialization below happens offline.
  await context.setOffline(true);
  await page.locator('#draft').fill('Aquest llibre és interesant.\nDemà llegirem un altre capítol.');
  const caOffset = 'Aquest llibre és interesant.'.indexOf('interesant');
  await page.locator(`.lc-hit[data-offset="${caOffset}"]`).waitFor({ timeout: 30000 });
  await page.mouse.move(30, 750);
  await png(page, '01-local-catalan.png');

  await language('es');
  await page.bringToFront();
  await page.locator('#language-label').evaluate(e => { e.textContent = 'Español'; });
  await page.locator('#draft').fill('Este texto tiene un eror.\nLa revisión se hace en el navegador.');
  const esOffset = 'Este texto tiene un eror.'.indexOf('eror');
  const hit = page.locator(`.lc-hit[data-offset="${esOffset}"]`);
  await hit.waitFor({ timeout: 30000 });
  await hit.hover();
  const tooltip = page.locator('#lc-tooltip');
  await tooltip.getByRole('button', { name: 'error', exact: true }).waitFor({ timeout: 30000 });
  await png(page, '02-local-suggestions.png');
  const suggestions = await tooltip.locator('.lc-tooltip-suggestions button').allTextContents();

  const popup = await context.newPage();
  await popup.goto(`chrome-extension://${id}/src/popup/index.html`);
  await popup.waitForFunction(() => document.querySelector('#language').value === 'es');
  const rawPopup = join(out, 'source/popup-raw.png');
  await popup.locator('body').screenshot({ path: rawPopup, omitBackground: false });
  const popupSize = await sharp(rawPopup).metadata();
  if (popupSize.height > 650) throw new Error('Popup does not fit the store composition');
  const popupTop = Math.round((800 - popupSize.height) / 2);
  const background = `<svg xmlns="http://www.w3.org/2000/svg" width="1280" height="800"><defs><linearGradient id="b" x2="1" y2="1"><stop stop-color="#eaf2ff"/><stop offset="1" stop-color="#f0faf5"/></linearGradient></defs><rect width="1280" height="800" fill="url(#b)"/><g font-family="Arial,sans-serif"><text x="80" y="110" fill="#245391" font-size="23" font-weight="700">LinguaCheck 2.0.0</text><text x="80" y="275" fill="#153554" font-size="47" font-weight="700">Tu texto se queda aquí.</text><text x="82" y="329" fill="#516f88" font-size="22">Idioma, control por sitio y diccionario personal.</text><path d="M84 382h80" stroke="#21a184" stroke-width="5"/><text x="84" y="439" fill="#344f69" font-size="22">Català · Español · English (US)</text><text x="84" y="481" fill="#344f69" font-size="21">Sin modo remoto.</text><text x="84" y="703" fill="#657e98" font-size="14">Popup real de la extensión · Perfil de demostración</text></g><rect x="783" y="${popupTop - 16}" width="${popupSize.width + 32}" height="${popupSize.height + 32}" rx="14" fill="#fff" stroke="#d5e0ee"/></svg>`;
  await writeFile(join(out, 'source/03-popup-background.svg'), background);
  await sharp(Buffer.from(background)).composite([{ input: rawPopup, left: 799, top: popupTop }]).removeAlpha().png().toFile(join(out, '03-local-popup.png'));

  await options.bringToFront();
  await options.locator('#theme').selectOption('light');
  await options.locator('#save').click();
  await options.locator('#saved').waitFor({ state: 'visible' });
  await options.evaluate(() => window.scrollTo(0, 0));
  await options.mouse.move(30, 750);
  await png(options, '04-local-options.png');

  await page.bringToFront();
  await hit.hover();
  await tooltip.getByRole('button', { name: 'error', exact: true }).click();
  const correctedSpanish = await page.locator('#draft').inputValue();
  if (correctedSpanish !== 'Este texto tiene un error.\nLa revisión se hace en el navegador.') throw new Error('Applying a suggestion changed other text');
  await page.waitForFunction(() => !document.querySelector('.lc-hit'));

  await language('en-US');
  await page.bringToFront();
  await page.locator('#draft').evaluate(e => { e.hidden = true; });
  await page.locator('#rich').evaluate(e => { e.hidden = false; });
  await page.waitForFunction(() => document.querySelector('#rich').hasAttribute('data-lc-original-spellcheck'));
  await page.locator('#rich').fill('This is a smple text.');
  await page.locator('.lc-hit[data-offset="10"]').waitFor({ timeout: 30000 });
  await page.locator('.lc-hit[data-offset="10"]').hover();
  await tooltip.getByRole('button', { name: 'simple', exact: true }).waitFor({ timeout: 30000 });
  await tooltip.getByRole('button', { name: 'simple', exact: true }).click();
  const correctedEnglish = await page.locator('#rich').innerText();
  if (correctedEnglish !== 'This is a simple text.') throw new Error('Contenteditable correction failed');

  // An old persisted remote opt-in must be discarded even if already local.
  await sw.evaluate(async () => {
    const { settings } = await chrome.storage.local.get('settings');
    await chrome.storage.local.set({ settings: { ...settings, remoteEnabled: true, apiUrl: 'https://obsolete-server.invalid/v2/check', checkLevel: 'picky' } });
  });
  await options.reload();
  await options.waitForFunction(async () => {
    const { settings } = await chrome.storage.local.get('settings');
    return !Object.hasOwn(settings, 'remoteEnabled') && !Object.hasOwn(settings, 'apiUrl');
  });
  const legacyCheck = await options.evaluate(() => chrome.runtime.sendMessage({ type: 'CHECK_TEXT', payload: { text: 'hello world' } }));
  if (!legacyCheck?.ok) throw new Error('Checking after legacy settings migration failed');

  const report = {
    version: '2.0.0', capturedAt: new Date().toISOString(), browser: context.browser().version(), viewport: { width: 1280, height: 800, scale: 1 },
    offlineFromFirstDictionaryLoad: true, suggestions, correctedSpanish, correctedEnglish,
    legacyRemoteSettingsErased: true, legacyCheckSucceeded: true, unexpectedHttpRequests: network,
    httpRequests: requests, pageErrors: errors,
    method: 'Unmodified production extension loaded unpacked; own demo HTML; actual local dictionary/worker results; native popup pixels on a background; no UI controls redrawn',
  };
  if (network.length || requests.some(r => r.url !== demoUrl || r.method !== 'GET' || r.hasBody) || errors.length) throw new Error(JSON.stringify(report));
  await writeFile(join(out, 'capture-evidence.json'), JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
} catch (error) {
  console.error({ network, requests, errors });
  for (const page of context.pages()) {
    if (page.url() === demoUrl) console.error(await page.evaluate(() => ({ text: document.querySelector('#draft').value, hits: document.querySelectorAll('.lc-hit').length, overlay: Boolean(document.querySelector('#lingua-check-overlay')) })));
    if (page.url().includes('/options/')) console.error(await page.evaluate(async () => ({ settings: (await chrome.storage.local.get('settings')).settings, check: await chrome.runtime.sendMessage({ type: 'CHECK_TEXT', payload: { text: 'Aquest llibre és interesant.' } }) })));
  }
  throw error;
} finally {
  await context.close();
}
