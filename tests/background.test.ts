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
let permission = true;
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
      return { ok: true, result: await engine.check(message.text, message.lang) };
    },
  },
  offscreen: { Reason: { WORKERS: 'WORKERS' }, async createDocument() { offscreenCreates++; } },
  permissions: { contains: async () => permission },
  storage: {
    local: { get: async () => ({ settings: structuredClone(settings) }) },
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
  permission = true;
  Object.assign(globalThis, { chrome: fakeChrome });
  storageListener({ settings: {} }, 'local');
  globalThis.fetch = (async () => { remoteCalls++; throw new Error('Unexpected network request'); }) as typeof fetch;
  Object.assign(globalThis, { XMLHttpRequest: class { constructor() { remoteCalls++; throw new Error('Unexpected XHR'); } } });
});
afterEach(() => Object.assign(globalThis, { chrome: previousChrome, fetch: previousFetch, XMLHttpRequest: previousXHR }));
function request(host = 'example.org', text = 'hello') {
  return new Promise<any>(resolve => listener({ type: 'CHECK_TEXT', payload: { text } }, { url: `https://${host}/` }, resolve));
}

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

test('remote mode needs opt-in, a valid own URL and granted host permission', async () => {
  settings.remoteEnabled = true;
  expect((await request()).ok).toBe(false);
  settings.apiUrl = 'https://api.languagetool.org';
  expect((await request()).ok).toBe(false);
  settings.apiUrl = 'https://checker.example';
  permission = false;
  expect((await request()).ok).toBe(false);
  expect(remoteCalls).toBe(0);
  permission = true;
  globalThis.fetch = (async (url) => {
    remoteCalls++;
    expect(String(url)).toBe('https://checker.example/v2/check');
    return Response.json({ matches: [] });
  }) as typeof fetch;
  expect((await request()).ok).toBe(true);
  expect(remoteCalls).toBe(1);
  expect(localCalls).toBe(0);
});

test('in-flight responses are rejected if settings change; no fallback to network', async () => {
  settings.remoteEnabled = true;
  settings.apiUrl = 'https://checker.example';
  let release!: () => void;
  const started = new Promise<void>(resolve => {
    globalThis.fetch = (async () => {
      resolve();
      await new Promise<void>(resume => { release = resume; });
      return Response.json({ matches: [] });
    }) as typeof fetch;
  });
  const pending = request();
  await started;
  settings.remoteEnabled = false;
  storageListener({ settings: {} }, 'local');
  release();
  expect((await pending).ok).toBe(false);
  expect((await request()).ok).toBe(true);
  expect(localCalls).toBe(1);
});

test('settings opt-out while permission is pending prevents a remote request', async () => {
  settings.remoteEnabled = true;
  settings.apiUrl = 'https://checker.example';
  let release!: () => void;
  const originalContains = fakeChrome.permissions.contains;
  const started = new Promise<void>(resolve => {
    fakeChrome.permissions.contains = async () => { resolve(); await new Promise<void>(resume => { release = resume; }); return true; };
  });
  try {
    const pending = request();
    await started;
    settings.remoteEnabled = false;
    storageListener({ settings: {} }, 'local');
    release();
    expect((await pending).ok).toBe(false);
    expect(remoteCalls).toBe(0);
  } finally { fakeChrome.permissions.contains = originalContains; }
});
