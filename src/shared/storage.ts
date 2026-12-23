import { DEFAULT_SETTINGS, type Settings } from "./types";

const REMOVED_SETTINGS = ["remoteEnabled", "apiUrl", "checkLevel"];

/** Old server settings are neither returned nor retained by the local-only release. */
function localSettings(input: Record<string, unknown>): Settings {
  const allowed = Object.fromEntries(
    Object.keys(DEFAULT_SETTINGS).filter(key => Object.hasOwn(input, key)).map(key => [key, input[key]]),
  );
  const settings = { ...DEFAULT_SETTINGS, ...allowed } as Settings;
  settings.uiLanguage=['system','ca','es','en'].includes(settings.uiLanguage)?settings.uiLanguage:'system';
  settings.languageMode=settings.languageMode==='fixed'?'fixed':'multilingual';
  settings.language = ["auto", "ca", "es", "en-US", "en"].includes(settings.language)
    ? settings.language : settings.language === "en-GB" ? "en-US" : "auto";
  return settings;
}

async function readLocal(input: Record<string, unknown>): Promise<Settings> {
  const settings = localSettings(input);
  if (Object.keys(input).some(key => !Object.hasOwn(DEFAULT_SETTINGS, key)) || input.language !== settings.language || input.uiLanguage!==settings.uiLanguage || input.languageMode!==settings.languageMode) {
    await chrome.storage.local.set({ settings });
  }
  return settings;
}

export async function getSettings(): Promise<Settings> {
  const stored = await chrome.storage.local.get("settings");
  if (stored.settings) return readLocal(stored.settings);

  // Read legacy settings once; no newly written text or preferences use Chrome sync.
  const legacy = await chrome.storage.sync.get({ ...DEFAULT_SETTINGS, remoteEnabled: false, apiUrl: "", checkLevel: "picky" });
  const migrated = await chrome.storage.local.get("settings");
  if (migrated.settings) return readLocal(migrated.settings);
  const settings = localSettings({ ...legacy, ignoredWordsBySite: {} });
  await chrome.storage.local.set({ settings });
  await chrome.storage.sync.remove([...Object.keys(DEFAULT_SETTINGS), ...REMOVED_SETTINGS]);
  return settings;
}

let writes: Promise<unknown> = Promise.resolve();

// Serialize read/modify/write updates within this context (not across contexts).
function updateSettings(update: (settings: Settings) => Partial<Settings>): Promise<Settings> {
  const next = writes.then(async () => {
    const settings = await getSettings();
    const updated = localSettings({ ...settings, ...update(settings) });
    await chrome.storage.local.set({ settings: updated });
    return updated;
  });
  writes = next.catch(() => {});
  return next;
}

export async function saveSettings(partial: Partial<Settings>): Promise<void> {
  await updateSettings(() => partial);
}

export async function ignoreWordForSite(hostname: string, word: string): Promise<void> {
  if (!hostname || !word.trim()) return;
  await updateSettings(settings => ({ ignoredWordsBySite: {
    ...settings.ignoredWordsBySite,
    [hostname]: Array.from(new Set([...(Object.hasOwn(settings.ignoredWordsBySite,hostname) ? settings.ignoredWordsBySite[hostname] : []), word.trim()])),
  } }));
}

export async function addToPersonalDictionary(word: string): Promise<string[]> {
  const normalized = word.trim();
  const settings = await updateSettings(settings => normalized ? {
    personalDictionary: Array.from(new Set([...settings.personalDictionary, normalized])),
  } : {});
  return settings.personalDictionary;
}

export async function addIgnoredRule(ruleId: string): Promise<string[]> {
  const normalized = ruleId.trim();
  const settings = await updateSettings(settings => normalized ? {
    ignoredRules: Array.from(new Set([...settings.ignoredRules, normalized])),
  } : {});
  return settings.ignoredRules;
}

export async function removeIgnoredRule(ruleId: string): Promise<string[]> {
  const settings = await updateSettings(settings => ({
    ignoredRules: settings.ignoredRules.filter(rule => rule !== ruleId),
  }));
  return settings.ignoredRules;
}

export function isSiteDisabled(hostname: string, disabledSites: string[]): boolean {
  return disabledSites.some(site => hostname === site || hostname.endsWith(`.${site}`));
}
