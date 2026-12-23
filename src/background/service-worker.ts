import { WorkerEngine } from "../engines/worker-client";
import {resolveLocalLanguage} from "../engines/detect-language";
import { filterMatches } from "../shared/match-filters";
import {
  clearPanelStateForTab,
  setPanelStateForTab,
} from "../shared/panel-state";
import { addIgnoredRule, addToPersonalDictionary, getSettings, isSiteDisabled, ignoreWordForSite } from "../shared/storage";
import { recordCorrection } from "../shared/stats";
import type { CheckRequest, CheckResponse, PanelState } from "../shared/types";

const engine = new WorkerEngine();
let settingsVersion = 0;
const cache = new Map<string, CheckResponse>();
const tabCounts = new Map<number, number>();
const BADGE_COLOR = "#e53935";

function setTabBadge(tabId: number, count: number): void {
  tabCounts.set(tabId, count);
  void chrome.action.setBadgeText({
    tabId,
    text: count > 0 ? String(count) : "",
  });
  void chrome.action.setBadgeBackgroundColor({ tabId, color: BADGE_COLOR });
}

async function updatePanelState(tabId: number, payload: Omit<PanelState, "tabId" | "updatedAt">): Promise<void> {
  await setPanelStateForTab(tabId, {
    ...payload,
    tabId,
    updatedAt: Date.now(),
  });
}

chrome.runtime.onInstalled.addListener(() => {
  void chrome.sidePanel.setPanelBehavior({ openPanelOnActionClick: false });
});

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if(message?.target === "local-engine") return false;
  if (message.type === "SUGGEST_WORD") {
    void (async () => {
      try {
        const version=settingsVersion;
        const settings = await getSettings();
        const hostname = sender.url ? new URL(sender.url).hostname : "";
        if (!settings.enabled || isSiteDisabled(hostname, settings.disabledSites)) throw new Error("Checking disabled");
        const word = message.payload?.word;
        const lang = typeof message.payload?.lang === "string" ? message.payload.lang : settings.language;
        if (typeof word !== "string" || !word.trim() || word.length > 128) throw new Error("Invalid suggest request");
        const context=typeof message.payload?.context==='string'?message.payload.context.slice(0,500):'';
        const suggestions = await engine.suggest(word, lang,context);
        if(version!==settingsVersion) throw new Error('Settings changed; retry suggestions');
        sendResponse({ ok: true, suggestions });
      } catch (error) {
        sendResponse({ ok: false, error: error instanceof Error ? error.message : "Unknown error", suggestions: [] });
      }
    })();
    return true;
  }
  if (message.type === "CHECK_TEXT") {
    const request = message.payload as CheckRequest;

    void (async () => {
      try {
        const version = settingsVersion;
        const settings = await getSettings();
        const hostname = sender.url ? new URL(sender.url).hostname : "";
        if (!settings.enabled || isSiteDisabled(hostname, settings.disabledSites)) throw new Error("Checking disabled");
        if (!request || typeof request.text !== "string" || request.text.length > 2500) throw new Error("Invalid check request");
        if(version !== settingsVersion) throw new Error("Settings changed; retry checking");
        const sticky=request.stickyLanguage;
        const fallback=sticky==="ca" || sticky==="es" || sticky==="en" ? sticky : "en";
        const context=typeof request.contextText==="string" ? request.contextText.slice(0,2500) : request.text;
        const language=resolveLocalLanguage(context,settings.language,fallback);
        const cacheKey = JSON.stringify([version,hostname,language,settings.languageMode,request.text]);
        if(cache.has(cacheKey)) {sendResponse(cache.get(cacheKey));return;}
        if(version !== settingsVersion) throw new Error("Settings changed; retry checking");
        const result = await engine.check(request.text,language,{mode:settings.languageMode});
        if(version !== settingsVersion) throw new Error("Settings changed; retry checking");
        result.matches = filterMatches(result.matches,request.text,{
          personalDictionary:[...settings.personalDictionary,...(Object.hasOwn(settings.ignoredWordsBySite,hostname) ? settings.ignoredWordsBySite[hostname] : [])],
          ignoredRules:settings.ignoredRules,ignoredOccurrences:new Set(),
        });

        const response: CheckResponse = {
          ok: true,
          matches: result.matches,
          detectedLanguage: result.detectedLanguage,
        };
        if (version === settingsVersion) cache.set(cacheKey, response);

        if (cache.size > 40) {
          const firstKey = cache.keys().next().value;
          if (firstKey) cache.delete(firstKey);
        }

        sendResponse(response);
      } catch (error) {
        sendResponse({
          ok: false,
          error: error instanceof Error ? error.message : "Unknown error",
        });
      }
    })();

    return true;
  }

  if (message.type === "UPDATE_BADGE") {
    const tabId = sender.tab?.id;
    const count = Number(message.payload?.count ?? 0);

    if (tabId !== undefined) {
      setTabBadge(tabId, count);
    }

    return false;
  }

  if (message.type === "UPDATE_PANEL") {
    const tabId = sender.tab?.id;
    if (tabId === undefined) return false;

    void (async () => {
      const payload = message.payload as {
        hostname: string;
        textPreview: string;
        matches: PanelState["matches"];
        matchCount: number;
      };

      if (payload.matchCount === 0) {
        await clearPanelStateForTab(tabId);
        return;
      }

      await updatePanelState(tabId, {
        hostname: payload.hostname,
        textPreview: payload.textPreview,
        matchCount: payload.matchCount,
        matches: payload.matches,
      });
    })();

    return false;
  }

  if (message.type === "ADD_TO_DICTIONARY") {
    const word = String(message.payload?.word ?? "");

    void (async () => {
      await addToPersonalDictionary(word);
      cache.clear();
      sendResponse({ ok: true });
    })();

    return true;
  }

  if(message.type === "IGNORE_SITE_WORD") {
    const hostname = sender.url ? new URL(sender.url).hostname : "";
    if(!hostname || typeof message.payload?.word !== "string") return false;
    void ignoreWordForSite(hostname,message.payload.word).then(()=>{cache.clear();sendResponse({ok:true});});
    return true;
  }
  if (message.type === "IGNORE_RULE") {
    const ruleId = String(message.payload?.ruleId ?? "");

    void (async () => {
      await addIgnoredRule(ruleId);
      cache.clear();
      sendResponse({ ok: true });
    })();

    return true;
  }

  if (message.type === "RECORD_CORRECTION") {
    const categoryId = String(message.payload?.categoryId ?? "UNKNOWN");
    void recordCorrection(categoryId).then((stats) => sendResponse({ ok: true, stats }));
    return true;
  }

  return false;
});

chrome.commands.onCommand.addListener((command) => {
  if (command !== "apply-first-suggestion") return;

  void chrome.tabs.query({ active: true, currentWindow: true }).then(([tab]) => {
    if (!tab?.id) return;
    void chrome.tabs.sendMessage(tab.id, { type: "APPLY_FIRST_SUGGESTION" });
  });
});

chrome.storage.onChanged.addListener((_changes, areaName) => {
  if (areaName === "local" && _changes.settings) { settingsVersion += 1; cache.clear(); }
});

chrome.tabs.onActivated.addListener(({ tabId }) => {
  const count = tabCounts.get(tabId) ?? 0;
  setTabBadge(tabId, count);
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === "loading") {
    tabCounts.delete(tabId);
    void chrome.action.setBadgeText({ tabId, text: "" });
    void clearPanelStateForTab(tabId);
  }
});

chrome.tabs.onRemoved.addListener((tabId) => {
  tabCounts.delete(tabId);
  void clearPanelStateForTab(tabId);
});
