import { DEFAULT_API_URL, resolveApiUrl } from "./constants";
import {
  AUTO_LANGUAGE,
  extractDetectedLanguage,
  getPreferredVariants,
  hintToDetectedLanguage,
  resolveApiLanguage,
  type AutoLanguageResolution,
  type DetectedLanguage,
} from "./language";
import type { GrammarMatch, Settings } from "./types";

/** Treat the network response as untrusted, including UTF-16 offsets. */
export function parseMatches(data: unknown, text: string): GrammarMatch[] {
  if (!data || typeof data !== "object" || !Array.isArray((data as { matches?: unknown }).matches)) {
    throw new Error("Invalid LanguageTool response");
  }
  return (data as { matches: unknown[] }).matches.flatMap((entry) => {
    if (!entry || typeof entry !== "object") return [];
    const m = entry as GrammarMatch;
    if (!Number.isSafeInteger(m.offset) || !Number.isSafeInteger(m.length) ||
        m.offset < 0 || m.length < 0 || m.offset + m.length > text.length ||
        typeof m.message !== "string" || typeof m.rule?.id !== "string" ||
        !Array.isArray(m.replacements)) return [];
    return [{ ...m, shortMessage: typeof m.shortMessage === "string" ? m.shortMessage : "",
      rule: { id: m.rule.id, description: typeof m.rule.description === "string" ? m.rule.description : "",
        category: { id: typeof m.rule.category?.id === "string" ? m.rule.category.id : "UNKNOWN",
          name: typeof m.rule.category?.name === "string" ? m.rule.category.name : "" } },
      replacements: m.replacements.filter(r => r && typeof r.value === "string").map(r => ({ value: r.value })) }];
  });
}

export interface CheckTextResult {
  matches: GrammarMatch[];
  detectedLanguage?: DetectedLanguage;
}

export interface CheckLanguageOptions {
  autoResolution?: AutoLanguageResolution;
}

export async function checkText(
  text: string,
  language: string,
  personalDictionary: string[] = [],
  ignoredRules: string[] = [],
  apiUrl: string = DEFAULT_API_URL,
  checkLevel: Settings["checkLevel"] = "picky",
  langOptions?: CheckLanguageOptions,
): Promise<CheckTextResult> {
  if (!text.trim()) {
    return { matches: [] };
  }

  const settingsLanguage = resolveApiLanguage(language);
  const resolution = langOptions?.autoResolution;
  const apiLanguage =
    settingsLanguage === AUTO_LANGUAGE && resolution
      ? resolution.language
      : settingsLanguage;

  const params = new URLSearchParams({
    text,
    language: apiLanguage,
    enabledOnly: "false",
    level: checkLevel === "picky" ? "picky" : "default",
  });

  if (apiLanguage === AUTO_LANGUAGE) {
    const variants =
      resolution?.preferredVariants ??
      getPreferredVariants();
    params.set("preferredVariants", variants);
  }

  const response = await fetch(resolveApiUrl(apiUrl), {
    method: "POST",
    headers: { "Content-Type": "application/x-www-form-urlencoded" },
    body: params.toString(),
    credentials: "omit",
    redirect: "error",
    referrerPolicy: "no-referrer",
    signal: AbortSignal.timeout(15000),
  });

  if (!response.ok) {
    throw new Error(`LanguageTool API error: ${response.status}`);
  }

  const data: unknown = await response.json();
  const parsedMatches = parseMatches(data, text);
  const dictionary = new Set(personalDictionary.map((word) => word.toLowerCase()));
  const rules = new Set(ignoredRules);

  const matches = parsedMatches.filter((match) => {
    if (rules.has(match.rule.id)) return false;

    const word = text.slice(match.offset, match.offset + match.length).toLowerCase();
    return !dictionary.has(word);
  });

  return {
    matches,
    detectedLanguage:
      extractDetectedLanguage(data as Parameters<typeof extractDetectedLanguage>[0]) ??
      (resolution?.hint ? hintToDetectedLanguage(resolution.hint) : undefined),
  };
}
