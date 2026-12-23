import { readFile, mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { mkdtemp } from 'node:fs/promises';
import { createRequire } from 'node:module';

// Optional real-browser smoke check. No browser tooling is added to the extension.
// Set PLAYWRIGHT_MODULE to an installed Playwright module and CHROME_PATH to
// Chrome for Testing (regular Chrome may reject --load-extension).
const require = createRequire(import.meta.url);
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');
const dist = resolve('dist');
await mkdir('.npm-cache', { recursive: true });
const profile = await mkdtemp(resolve('.npm-cache/chrome-local-smoke-'));
const context = await chromium.launchPersistentContext(profile, {
  executablePath: process.env.CHROME_PATH,
  headless: true,
  args: [`--disable-extensions-except=${dist}`, `--load-extension=${dist}`, '--disable-background-networking', '--remote-debugging-port=0'],
});
const network = [];
context.setDefaultTimeout(15000);
const errors = [];
context.on('page', page => {
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => { if(message.type()==='error') errors.push(message.text()); });
});
await context.route(/^https?:/, route => {
  if(route.request().url() === 'https://linguacheck.test/editor') return route.fulfill({
    contentType:'text/html',
    body:'<!doctype html><meta charset="utf-8"><title>Local test</title><textarea id="editor" style="font:20px sans-serif;width:500px;height:120px"></textarea>',
  });
  network.push(route.request().url()); return route.abort();
});
try {
  const sw = context.serviceWorkers()[0] || await context.waitForEvent('serviceworker', { timeout: 15000 });
  const id = new URL(sw.url()).host;
  await sw.evaluate(() => {
    globalThis.fetch = async () => { throw new Error('Unexpected service worker fetch in local mode'); };
  });
  const page = await context.newPage();
  await page.goto(`chrome-extension://${id}/src/options/index.html`);
  await page.waitForFunction(() => document.querySelector('#debounce').value !== '');
  const samples = [['ca', 'aquest llibre'], ['es', 'hola mundo'], ['en-US', 'hello world']];
  const timings = [];
  const warmTimings = [];
  const warmSamples = [];
  for (const [language, text] of samples) {
    const result = await page.evaluate(async ({ language, text }) => {
      const { settings } = await chrome.storage.local.get('settings');
      await chrome.storage.local.set({ settings: { ...settings, language } });
      const start = performance.now();
      const response = await chrome.runtime.sendMessage({ type: 'CHECK_TEXT', payload: { text } });
      return { ms: performance.now() - start, response };
    }, { language, text });
    if (!result.response?.ok || result.response.matches.length) throw new Error(JSON.stringify(result));
    timings.push({ language, ...result });
    warmTimings.push(await page.evaluate(async ({language,text}) => {
      const start = performance.now();
      const response = await chrome.runtime.sendMessage({type:'CHECK_TEXT',payload:{text:`${text}.`}});
      if(!response?.ok || response.matches.length) throw new Error('Warm check failed');
      return {language,ms:performance.now()-start};
    }, {language,text}));
    for(let iteration=0;iteration<20;iteration++) warmSamples.push(await page.evaluate(async({language,text,iteration})=>{
      const start=performance.now();
      const response=await chrome.runtime.sendMessage({type:'CHECK_TEXT',payload:{text:`${text}. ${iteration}`}});
      if(!response?.ok||response.matches.length) throw new Error('Warm sample failed');
      return {language,ms:performance.now()-start};
    },{language,text,iteration}));
  }
  const correction = await page.evaluate(() => chrome.runtime.sendMessage({ type: 'CHECK_TEXT', payload: { text: 'helo  world' } }));
  if (!correction.ok || !correction.matches.some(m => m.rule.id === 'LOCAL_SPELLING')) throw new Error('Missing spelling correction');
  const editor = await context.newPage();
  await editor.goto('https://linguacheck.test/editor');
  await editor.waitForFunction(()=>document.querySelector('#editor').getAttribute('spellcheck')==='false');
  await editor.locator('#editor').fill('helo world');
  await editor.locator('.lc-hit[data-offset="0"]').waitFor();
  await editor.locator('.lc-hit[data-offset="0"]').click();
  await editor.getByRole('button', {name:'hello', exact:true}).click();
  if(await editor.locator('#editor').inputValue() !== 'hello world') throw new Error('Textarea correction failed');
  const textareaCorrection = await editor.locator('#editor').inputValue();
  // A field becoming sensitive after discovery must not produce new corrections.
  await editor.locator('#editor').evaluate(element=>element.setAttribute('data-private',''));
  await editor.locator('#editor').fill('helo world');
  await editor.waitForTimeout(1000);
  if(await editor.locator('.lc-hit').count()) throw new Error('Sensitive field was checked');
  const cdp = await context.browser().newBrowserCDPSession();
  await cdp.send('Target.setDiscoverTargets', { discover: true, filter: [{}] });
  const targets = (await cdp.send('Target.getTargets')).targetInfos;
  const worker = targets.find(t => t.type === 'worker');
  let heap = null;
  let retainedHeap = null;
  let workerResources = [];
  if (worker) {
    const [port, endpoint] = (await readFile(resolve(profile, 'DevToolsActivePort'), 'utf8')).trim().split(/\r?\n/);
    const socket = new WebSocket(`ws://127.0.0.1:${port}${endpoint}`);
    await new Promise((resolveOpen, reject) => { socket.onopen = resolveOpen; socket.onerror = reject; });
    let sequence = 0;
    const requests = new Map();
    const attached = [];
    socket.onmessage = event => {
      const message = JSON.parse(event.data);
      if (message.method === 'Target.attachedToTarget') attached.push(message.params);
      const pending = requests.get(message.id);
      if (pending) { clearTimeout(pending.timer); requests.delete(message.id); message.error ? pending.reject(message.error) : pending.resolve(message.result); }
    };
    const send = (method, params = {}, sessionId) => new Promise((resolveResult, reject) => {
      const id = ++sequence;
      const timer = setTimeout(() => { requests.delete(id); reject(new Error(`CDP timeout: ${method}`)); }, 5000);
      requests.set(id, { resolve: resolveResult, reject, timer });
      socket.send(JSON.stringify({ id, method, params, sessionId }));
    });
    try {
      const offscreen = targets.find(t => t.type === 'background_page' && t.url.includes('/offscreen/'));
      const parent = await send('Target.attachToTarget', { targetId: offscreen.targetId, flatten: true });
      await send('Target.setAutoAttach', { autoAttach: true, waitForDebuggerOnStart: false, flatten: true }, parent.sessionId);
      const { sessionId } = attached.find(t => t.targetInfo.type === 'worker') || {};
      if (!sessionId) throw new Error('No worker debugger session');
      const resourceResult = await send('Runtime.evaluate', {expression:'({url:location.href,resources:performance.getEntriesByType("resource").map(entry=>entry.name)})',returnByValue:true}, sessionId);
      if(!resourceResult.result.value.url.includes('/assets/local-worker-')) throw new Error('Unexpected worker target');
      workerResources = resourceResult.result.value.resources;
      if(workerResources.some(url=>/^https?:/.test(url))) throw new Error('Unexpected worker network resource');
      heap = await send('Runtime.getHeapUsage', {}, sessionId);
      await send('HeapProfiler.collectGarbage', {}, sessionId);
      retainedHeap = await send('Runtime.getHeapUsage', {}, sessionId);
      await send('Target.detachFromTarget', { sessionId: parent.sessionId });
    } finally { socket.close(); }
  }
  if (!heap) throw new Error('Missing local worker heap measurement');
  const report = { browser: context.browser().version(), timings, warmTimings, warmSamples, correction, textareaCorrection, sensitiveFieldExcluded:true, workerHeap: heap, workerHeapAfterGC:retainedHeap, workerResources, blockedNetworkRequests: network, pageErrors: errors };
  await mkdir('release', { recursive: true });
  await writeFile('release/local-browser-smoke.json', JSON.stringify(report, null, 2));
  console.log(JSON.stringify(report, null, 2));
  if (network.length || errors.length) throw new Error('Unexpected network request or page error');
} catch(error) {
  console.error({pageErrors:errors,network});
  for(const page of context.pages()) {
    if(page.url().includes('linguacheck.test')) console.error(await page.evaluate(()=>({html:document.querySelector('#lc-tooltip')?.outerHTML,hits:document.querySelectorAll('.lc-hit').length,text:document.querySelector('textarea').value})));
  }
  throw error;
}
finally { await context.close(); }
