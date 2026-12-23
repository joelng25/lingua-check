import { DEFAULT_SETTINGS, type Settings } from "./types";

export async function getSettings(): Promise<Settings> {
  const stored = await chrome.storage.local.get("settings");
  if (stored.settings) return { ...DEFAULT_SETTINGS, ...stored.settings };

  // One-time migration: never inherit remote opt-in from an older release.
  const legacy = await chrome.storage.sync.get(DEFAULT_SETTINGS);
  const migrated = await chrome.storage.local.get("settings");
  if (migrated.settings) return { ...DEFAULT_SETTINGS, ...migrated.settings };
  const language = ["auto", "ca", "es", "en-US", "en"].includes(legacy.language)
    ? legacy.language : legacy.language === "en-GB" ? "en-US" : "auto";
  const settings = { ...DEFAULT_SETTINGS, ...legacy, language, remoteEnabled: false, ignoredWordsBySite: {} };
  await chrome.storage.local.set({ settings });
  await chrome.storage.sync.remove(Object.keys(DEFAULT_SETTINGS));
  return settings;
}

let writes: Promise<unknown> = Promise.resolve();

// Serialize read/modify/write updates within this context (not across contexts).
function updateSettings(update: (settings: Settings) => Partial<Settings>): Promise<Settings> {
  const next = writes.then(async () => {
    const settings = await getSettings();
    const updated = { ...settings, ...update(settings) };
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
