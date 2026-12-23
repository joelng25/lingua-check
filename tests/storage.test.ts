import { afterEach, expect, test } from 'bun:test';
import { addToPersonalDictionary, getSettings, ignoreWordForSite, saveSettings } from '../src/shared/storage';
import { DEFAULT_SETTINGS } from '../src/shared/types';
const original = globalThis.chrome;
afterEach(() => Object.assign(globalThis, { chrome: original }));
function storage(legacy = {}) {
  const local: Record<string, any> = {};
  const removed: string[] = [];
  Object.assign(globalThis, { chrome: { storage: {
    local: { get: async () => structuredClone(local), set: async (value: any) => Object.assign(local, structuredClone(value)) },
    sync: { get: async () => ({ ...DEFAULT_SETTINGS, ...legacy }), remove: async (keys: string[]) => removed.push(...keys) },
  } } });
  return { local, removed };
}
test('legacy settings migrate locally, preserve dictionary and disable remote mode', async () => {
  const { local, removed } = storage({ language: 'en-GB', apiUrl: 'https://old.example', remoteEnabled: true, personalDictionary: ['Joeln'], disabledSites: ['private.example'] });
  const result = await getSettings();
  expect(result.remoteEnabled).toBe(false);
  expect(result.language).toBe('en-US');
  expect(result.personalDictionary).toEqual(['Joeln']);
  expect(result.disabledSites).toEqual(['private.example']);
  expect(local.settings).toEqual(result);
  expect(removed).toContain('personalDictionary');
});
test('subsequent loads use local storage and unsupported legacy languages use auto', async () => {
  const { local } = storage({ language: 'fr' });
  expect((await getSettings()).language).toBe('auto');
  await saveSettings({ remoteEnabled: false, language: 'ca' });
  expect((await getSettings()).language).toBe('ca');
  expect(local.settings.remoteEnabled).toBe(false);
});
test('concurrent dictionary and per-site updates keep all words in the background context', async () => {
  const { local } = storage();
  await getSettings();
  await Promise.all([addToPersonalDictionary(' alpha '), addToPersonalDictionary('beta'), ignoreWordForSite('example.org', 'gamma'), ignoreWordForSite('example.org', 'delta')]);
  expect(local.settings.personalDictionary).toEqual(['alpha', 'beta']);
  expect(local.settings.ignoredWordsBySite).toEqual({ 'example.org': ['gamma', 'delta'] });
});

test('single-label site names cannot inherit object prototype entries', async () => {
  const { local } = storage();
  await ignoreWordForSite('constructor', 'word');
  expect(local.settings.ignoredWordsBySite.constructor).toEqual(['word']);
});
