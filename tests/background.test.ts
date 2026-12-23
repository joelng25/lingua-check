import { afterEach, beforeEach, expect, test } from 'bun:test';
import { LocalEngine } from '../src/engines/local';
import { DEFAULT_SETTINGS } from '../src/shared/types';
import type { Settings } from '../src/shared/types';

let listener: (message: any, sender: any, respond: (response: any) => void) => boolean;
let storageListener: (changes: any, area: string) => void;
let settings: Settings;
let localCalls = 0;
let remoteCalls = 0;
let offscreenCreates = 0;
const engine = new LocalEngine();
const previousChrome = globalThis.chrome;
const previousFetch = globalThis.fetch;
const previousXHR = globalThis.XMLHttpRequest;
const fakeChrome = {
  runtime: {
    ContextType: { OFFSCREEN_DOCUMENT: 'OFFSCREEN_DOCUMENT' },
    getContexts: async () => offscreenCreates ? [{}] : [],
    onInstalled: { addListener() {} },
    onMessage: { addListener(fn: typeof listener) { listener = fn; } },
    async sendMessage(message: any) {
      expect(message.target).toBe('local-engine');
      localCalls++;
      return { ok: true, result: message.type==='LOCAL_ENGINE_SUGGEST' ? await engine.suggestWord(message.word,message.lang,message.context) : await engine.check(message.text, message.lang,{mode:message.mode}) };
    },
  },
  offscreen: { Reason: { WORKERS: 'WORKERS' }, async createDocument() { offscreenCreates++; } },
  storage: {
    local: {
      get: async () => ({ settings: structuredClone(settings) }),
      set: async (value: { settings: Settings }) => { settings = value.settings; },
    },
    onChanged: { addListener(fn: typeof storageListener) { storageListener = fn; } },
  },
  commands: { onCommand: { addListener() {} } },
  tabs: { onActivated: { addListener() {} }, onUpdated: { addListener() {} }, onRemoved: { addListener() {} } },
};
Object.assign(globalThis, { chrome: fakeChrome });
await import('../src/background/service-worker');
Object.assign(globalThis, { chrome: previousChrome });

beforeEach(() => {
  settings = { ...structuredClone(DEFAULT_SETTINGS), language: 'en-US', disabledSites: ['private.example'] };
  localCalls = remoteCalls = offscreenCreates = 0;
  Object.assign(globalThis, { chrome: fakeChrome });
  storageListener({ settings: {} }, 'local');
  globalThis.fetch = (async () => { remoteCalls++; throw new Error('Unexpected network request'); }) as typeof fetch;
  Object.assign(globalThis, { XMLHttpRequest: class { constructor() { remoteCalls++; throw new Error('Unexpected XHR'); } } });
});
afterEach(() => Object.assign(globalThis, { chrome: previousChrome, fetch: previousFetch, XMLHttpRequest: previousXHR }));
function request(host = 'example.org', text = 'hello', extra:Record<string,unknown>={}) {
  return new Promise<any>(resolve => listener({ type: 'CHECK_TEXT', payload: { text,...extra } }, { url: `https://${host}/` }, resolve));
}

test('auto language fallback is field-specific and part of the cache key; manual selection wins',async()=>{
 settings.language='auto';
 expect((await request('example.org','casa',{stickyLanguage:'ca'})).detectedLanguage.code).toBe('ca');
 expect((await request('example.org','casa',{stickyLanguage:'es'})).detectedLanguage.code).toBe('es');
 expect((await request('example.org','casa',{stickyLanguage:'invalid'})).detectedLanguage.code).toBe('en');
 settings.language='ca';
 storageListener({settings:{}},'local');
 expect((await request('example.org','hello',{stickyLanguage:'es'})).detectedLanguage.code).toBe('ca');
 expect(remoteCalls).toBe(0);
},20000);
test('all quality rules and deferred long-word suggestions stay local with fetch/XHR traps',async()=>{
 for(const [language,text] of [['ca','La casa són boniques. gracies hello'],['es','La casa son bonitas'],['en','This are good']]) {
  settings.language=language;
  storageListener({settings:{}},'local');
  expect((await request('example.org',text)).matches.some((m:any)=>m.rule.id.endsWith('AGREEMENT'))).toBe(true);
 }
 const response=await new Promise<any>(resolve=>listener({type:'SUGGEST_WORD',payload:{word:'electroencephalographicallx',lang:'en'}},{url:'https://example.org/'},resolve));
 expect(response.ok).toBe(true);
 expect(remoteCalls).toBe(0);
},20000);
test('fixed/multilingual settings reach the worker and cannot reuse each other cached result',async()=>{
 settings.language='ca';settings.languageMode='fixed';
 const fixed=await request('example.org','hello gràcies');
 expect(fixed.matches.some((match:any)=>match.rule.id==='LOCAL_SPELLING')).toBe(true);
 settings.languageMode='multilingual';storageListener({settings:{}},'local');
 expect((await request('example.org','hello gràcies')).matches).toEqual([]);
 expect(localCalls).toBe(2);expect(remoteCalls).toBe(0);
},20000);

test('worker refuses disabled sites, global disable and oversized requests before checking', async () => {
  expect((await request('private.example')).ok).toBe(false);
  settings.enabled = false;
  expect((await request()).ok).toBe(false);
  settings.enabled = true;
  expect((await request('example.org', 'a'.repeat(2501))).ok).toBe(false);
  expect(localCalls).toBe(0);
  expect(remoteCalls).toBe(0);
});

test('default background/offscreen routing with real dictionaries performs no fetch or XHR', async () => {
  // The runtime transport is mocked; dictionary loading and correction are real.
  for (const [language, text] of [['ca', 'aquest llibre'], ['es', 'hola mundo'], ['en-US', 'hello world']]) {
    settings.language = language;
    const result = await request('example.org', text);
    expect(result.ok).toBe(true);
    expect(result.matches).toEqual([]);
  }
  expect(localCalls).toBe(3);
  expect(offscreenCreates).toBe(1);
  expect(remoteCalls).toBe(0);
}, 20000);

test('cache ignores panel session and stats writes but invalidates changed local settings', async () => {
  expect((await request()).ok).toBe(true);
  storageListener({}, 'session');
  storageListener({ stats: {} }, 'local');
  storageListener({}, 'sync');
  expect((await request()).ok).toBe(true);
  expect(localCalls).toBe(1);
  storageListener({ settings: {} }, 'local');
  expect((await request()).ok).toBe(true);
  expect(localCalls).toBe(2);
});

test('personal dictionary, per-site words and ignored rules filter engine results', async () => {
  settings.ignoredWordsBySite = { 'example.org': ['zqxword'] };
  expect((await request('example.org', 'zqxword')).matches).toEqual([]);
  expect((await request('other.example', 'zqxword')).matches).toHaveLength(1);
  settings.personalDictionary = ['zqxword'];
  storageListener({ settings: {} }, 'local');
  expect((await request('other.example', 'zqxword')).matches).toEqual([]);
  settings.ignoredRules = ['LOCAL_DOUBLE_SPACE'];
  storageListener({ settings: {} }, 'local');
  expect((await request('example.org', 'hello  world')).matches).toEqual([]);
}, 20000);

test('legacy remote opt-in and server URL cannot route checked text to the network', async () => {
  Object.assign(settings, { remoteEnabled: true, apiUrl: 'https://checker.example', checkLevel: 'picky' });
  expect((await request()).ok).toBe(true);
  expect(remoteCalls).toBe(0);
  expect(localCalls).toBe(1);
  expect(settings).not.toHaveProperty('remoteEnabled');
  expect(settings).not.toHaveProperty('apiUrl');
});

test('in-flight responses are rejected if settings change; no fallback to network', async () => {
  let release!: () => void;
  const originalSend = fakeChrome.runtime.sendMessage;
  const started = new Promise<void>(resolve => {
    fakeChrome.runtime.sendMessage = async (message) => {
      resolve();
      await new Promise<void>(resume => { release = resume; });
      return originalSend(message);
    };
  });
  try {
    const pending = request();
    await started;
    settings.language = 'ca';
    storageListener({ settings: {} }, 'local');
    release();
    expect((await pending).ok).toBe(false);
    fakeChrome.runtime.sendMessage = originalSend;
    expect((await request('example.org', 'hola')).ok).toBe(true);
    expect(localCalls).toBe(2);
    expect(remoteCalls).toBe(0);
  } finally { fakeChrome.runtime.sendMessage = originalSend; }
});

test('the removed server test command cannot send even a fixed sample', () => {
  let answered = false;
  expect(listener({ type: 'TEST_API', payload: { apiUrl: 'https://checker.example' } }, {}, () => { answered = true; })).toBe(false);
  expect(answered).toBe(false);
  expect(remoteCalls).toBe(0);
});
