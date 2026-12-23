import { matchOccurrenceKey } from "../shared/match-filters";
import { toPanelMatchItems } from "../shared/panel-state";
import { getSettings, isSiteDisabled } from "../shared/storage";
import { DEFAULT_SETTINGS,type GrammarMatch,type Settings } from "../shared/types";
import { FieldCheckGate, type CheckTimers } from "./check-gate";
import {t,setUiLanguage} from '../shared/i18n';
import {FieldPauseState} from './field-pause';
import {isFieldComposing,setFieldComposing} from "./composition";
import { createFieldAdapter, getFieldSelection, isSafeToCheck, type FieldAdapter } from "./field-adapter";
import { OverlayManager } from "./overlay";
import {
  matchesAfterApply,
  matchesAfterDroppingRule,
  matchesAfterDroppingWord,
  matchesAfterIgnoreOccurrence,
  matchesFittingCurrentText,
} from "./overlay-matches";
import { registerShortcuts } from "./shortcuts";
import { setNativeSpellcheckSuppressed, suppressElementSpellcheck } from "./suppress-native-spellcheck";
import {
  getActiveSiteAdapter,
  getSiteAdapter,
  getSiteEditableFields,
  resolveSiteField,
} from "./sites/registry";

const overlay = new OverlayManager();
const checkGate = new FieldCheckGate();
const checkTimers: CheckTimers = {
  setTimeout: (fn, ms) => window.setTimeout(fn, ms),
  clearTimeout: (id) => window.clearTimeout(id),
};
const activeFields = new Map<HTMLElement, FieldAdapter>();
const pauses=new FieldPauseState();
const pauseTimers=new Map<HTMLElement,number>();
const resumeButtons=new Map<HTMLElement,HTMLButtonElement>();
function layoutResumeButtons():void {let index=0;for(const button of resumeButtons.values()) button.style.bottom=`${16+index++*44}px`;}
function pauseField(adapter:FieldAdapter):void {
  pauses.pause(adapter.element);
  checkGate.beginImmediate(adapter,checkTimers);overlay.clear();syncPanel('',[]);updateBadge(0);
  if(pauseTimers.has(adapter.element)) window.clearTimeout(pauseTimers.get(adapter.element));
  const resume=(fromButton=false)=>{
    pauses.resume(adapter.element);pauseTimers.delete(adapter.element);resumeButtons.get(adapter.element)?.remove();resumeButtons.delete(adapter.element);layoutResumeButtons();
    if(enabled&&adapter.element.isConnected&&isSafeToCheck(adapter.element)&&(fromButton||activeAdapter===adapter||isFieldFocused(adapter))) {if(fromButton)adapter.element.focus();activeAdapter=adapter;recheckImmediately(adapter);}
  };
  pauseTimers.set(adapter.element,window.setTimeout(()=>resume(),15*60*1000));
  resumeButtons.get(adapter.element)?.remove();const resumeButton=document.createElement('button');resumeButton.type='button';resumeButton.className='lc-resume-field';
  resumeButton.textContent=t('Reanudar campo');resumeButton.title=t('Campo pausado. Se reanudará automáticamente.');
  Object.assign(resumeButton.style,{position:'fixed',bottom:'16px',right:'16px',zIndex:'2147483647'});
  resumeButton.addEventListener('click',()=>{window.clearTimeout(pauseTimers.get(adapter.element));resume(true);});document.body.appendChild(resumeButton);
  resumeButtons.set(adapter.element,resumeButton);layoutResumeButtons();
}
overlay.setPauseHandler(pauseField);
const ignoredOccurrences = new WeakMap<FieldAdapter, Set<string>>();
const fieldLanguages = new WeakMap<FieldAdapter, string>();
const matchOriginals = new WeakMap<FieldAdapter, Map<string, string>>();
const settledApplyText = new WeakMap<FieldAdapter, string>();
let ignoreApplyInput: FieldAdapter | null = null;

let settingsCache: Settings = {
  ...DEFAULT_SETTINGS,
  enabled: true,
  language: "auto",
  debounceMs: 400,
  disabledSites: [],
  personalDictionary: [],
  ignoredWordsBySite: {},
  ignoredRules: [],
  theme: "system",
};
let enabled = false;
let activeAdapter: FieldAdapter | null = null;
let siteAdapter = getSiteAdapter();

async function bootstrap(): Promise<void> {
  settingsCache = await getSettings();
  setUiLanguage(settingsCache.uiLanguage);
  siteAdapter = getSiteAdapter();
  enabled = settingsCache.enabled && !isSiteDisabled(location.hostname, settingsCache.disabledSites);
  setNativeSpellcheckSuppressed(enabled);
  scanForFields();
}

void bootstrap();

function applyMatch(match: GrammarMatch, replacement: string): void {
  if (!activeAdapter || pauses.isPaused(activeAdapter.element) || activeAdapter.canApply===false || !enabled || !isSafeToCheck(activeAdapter.element) || !overlay.getMatches().includes(match)) return;
  const expected = matchOriginals.get(activeAdapter)?.get(matchOccurrenceKey(match));
  if (expected===undefined || activeAdapter.getText().slice(match.offset, match.offset + match.length) !== expected) return;
  applyReplacementAndRefresh(activeAdapter, match, replacement, expected);
}

function applyRawMatch(offset: number, length: number, replacement: string): void {
  if (!activeAdapter || activeAdapter.canApply===false) return;
  const adapter=activeAdapter;
  const version=checkGate.version(adapter);
  const match = overlay.getMatches().find((item) => item.offset === offset && item.length === length);
  if (!match || !enabled || !isSafeToCheck(activeAdapter.element)) return;
  void (async () => {
    if (match.replacements.length === 0) await overlay.loadSuggestions(match);
    const chosen = replacement || match.replacements[0]?.value;
    if (!chosen || !match.replacements.some(item => item.value === chosen)) return;
    if(activeAdapter!==adapter || checkGate.version(adapter)!==version) return;
    applyMatch(match,chosen);
  })();
}

overlay.setApplyHandler(applyMatch);
overlay.setSuggestHandler(async (match) => {
  const adapter=activeAdapter;
  if (!adapter || pauses.isPaused(adapter.element) || !enabled || !isSafeToCheck(adapter.element)) return [];
  const word = adapter.getMatchText(match);
  const lang = match.language ?? fieldLanguages.get(adapter) ?? settingsCache.language;
  const version=checkGate.version(adapter);
  try {
    const context=adapter.getText().slice(Math.max(0,match.offset-160),match.offset+match.length+160);
    const response = await chrome.runtime.sendMessage({ type: "SUGGEST_WORD", payload: { word, lang, context } });
    if(!enabled || activeAdapter!==adapter || !isSafeToCheck(adapter.element) || checkGate.version(adapter)!==version || adapter.getMatchText(match)!==word) return [];
    return Array.isArray(response?.suggestions) ? response.suggestions : [];
  } catch {
    return [];
  }
});
overlay.setIgnoreSiteWordHandler((_match, word) => {
  if (!activeAdapter) return;
  checkGate.beginImmediate(activeAdapter, checkTimers);
  paintMatches(activeAdapter, matchesAfterDroppingWord(overlay.getMatches(), activeAdapter.getText(), word));
  void chrome.runtime.sendMessage({ type: "IGNORE_SITE_WORD", payload: { word } }).then(() => {
    if (activeAdapter) recheckImmediately(activeAdapter);
  });
});

overlay.setDictionaryHandler((match, word) => {
  if (activeAdapter) {
    checkGate.beginImmediate(activeAdapter, checkTimers);
    paintMatches(activeAdapter, matchesAfterDroppingWord(overlay.getMatches(), activeAdapter.getText(), word));
  }
  void (async () => {
    try {
      await chrome.runtime.sendMessage({
        type: "ADD_TO_DICTIONARY",
        payload: { word },
      });

      settingsCache.personalDictionary = Array.from(
        new Set([...settingsCache.personalDictionary, word.trim()]),
      );

      if (activeAdapter) {
        recheckImmediately(activeAdapter);
      }
    } catch {
      // Extension context may be invalidated during reload.
    }
  })();

  void match;
});

overlay.setIgnoreOccurrenceHandler((match) => {
  if (!activeAdapter) return;
  const occurrences = ignoredOccurrences.get(activeAdapter) ?? new Set<string>();
  occurrences.add(matchOccurrenceKey(match));
  ignoredOccurrences.set(activeAdapter, occurrences);
  checkGate.beginImmediate(activeAdapter, checkTimers);
  paintMatches(activeAdapter, matchesAfterIgnoreOccurrence(overlay.getMatches(), match));
  recheckImmediately(activeAdapter);
});

overlay.setIgnoreRuleHandler((match) => {
  if (activeAdapter) {
    checkGate.beginImmediate(activeAdapter, checkTimers);
    paintMatches(activeAdapter, matchesAfterDroppingRule(overlay.getMatches(), match.rule.id));
  }
  void (async () => {
    try {
      await chrome.runtime.sendMessage({
        type: "IGNORE_RULE",
        payload: { ruleId: match.rule.id },
      });

      settingsCache.ignoredRules = Array.from(
        new Set([...settingsCache.ignoredRules, match.rule.id]),
      );

      if (activeAdapter) {
        recheckImmediately(activeAdapter);
      }
    } catch {
      // Extension context may be invalidated during reload.
    }
  })();
});

registerShortcuts({
  getActiveAdapter: () => activeAdapter,
  getOverlay: () => overlay,
  applyMatch,
  applyRawMatch,
  highlightMatch: (offset, length) => overlay.highlightMatch(offset, length),
});

let selectionTimer: number | null = null;

function handleTextSelection(): void {
  if (!enabled || !activeAdapter) return;
  if(overlay.hasInteractiveFocus()) return;
  if (overlay.getMatches().length === 0) return;

  const selection = getFieldSelection(activeAdapter);
  if (!selection) {
    if (!overlay.isTooltipOpen()) return;
    overlay.closeTooltip();
    return;
  }

  overlay.showTooltipForSelection(selection.offset, selection.length, selection.rect);
}

document.addEventListener("selectionchange", () => {
  if (!enabled || !activeAdapter) return;
  if (selectionTimer !== null) window.clearTimeout(selectionTimer);
  selectionTimer = window.setTimeout(() => {
    selectionTimer = null;
    handleTextSelection();
  }, 60);
});

document.addEventListener(
  "mouseup",
  (event) => {
    if (event.target instanceof Element && event.target.closest("#lingua-check-overlay, #lc-tooltip")) return;
    if (!enabled || !activeAdapter) return;
    window.setTimeout(handleTextSelection, 0);
  },
  true,
);

document.addEventListener(
  "dblclick",
  (event) => {
    if (event.target instanceof Element && event.target.closest("#lingua-check-overlay, #lc-tooltip")) return;
    if (!enabled || !activeAdapter) return;
    window.setTimeout(handleTextSelection, 0);
  },
  true,
);

chrome.storage.onChanged.addListener(async (_changes, areaName) => {
  if (areaName !== "local" || !_changes.settings) return;
  settingsCache = await getSettings();
  setUiLanguage(settingsCache.uiLanguage);
  overlay.clear();
  enabled = settingsCache.enabled && !isSiteDisabled(location.hostname, settingsCache.disabledSites);
  setNativeSpellcheckSuppressed(enabled);

  if (!enabled) {
    overlay.clear();
    updateBadge(0);
    for (const [element] of activeFields) {
      detachField(element);
    }
    activeFields.clear();
    activeAdapter = null;
    return;
  }

  scanForFields();
  for (const adapter of activeFields.values()) {
    void checkField(adapter);
  }
});

function isFieldFocused(adapter: FieldAdapter): boolean {
  if (adapter.kind === "googledocs") {
    return activeAdapter?.element === adapter.element;
  }

  let active = document.activeElement;
  while(active?.shadowRoot?.activeElement) active=active.shadowRoot.activeElement;
  if (!active) return false;
  return active === adapter.element || adapter.element.contains(active);
}

function getAdapterForElement(element: HTMLElement): FieldAdapter | null {
  if (!isSafeToCheck(element)) return null;
  if (activeFields.has(element)) {
    return activeFields.get(element) ?? null;
  }

  const adapter =
    siteAdapter.createAdapter?.(element) ?? createFieldAdapter(element);

  if (!adapter) return null;

  activeFields.set(element, adapter);
  return adapter;
}

function attachField(element: HTMLElement): FieldAdapter | null {
  const adapter = getAdapterForElement(element);
  if (!adapter) return null;

  suppressElementSpellcheck(element);

  const handlersKey = "__lcHandlers";
  if ((element as HTMLElement & { __lcHandlers?: object })[handlersKey]) {
    return adapter;
  }

  const onCompositionStart = () => {
    setFieldComposing(element,true);
    checkGate.beginImmediate(adapter,checkTimers);
    if(overlay.getActiveField()===adapter) overlay.clear();
  };
  const onCompositionEnd = () => {
    setFieldComposing(element,false);
    scheduleCheck(adapter);
  };
  const onInput = (event:Event) => {
    if((event as InputEvent).isComposing) { onCompositionStart(); return; }
    if(isFieldComposing(element)) return;
    if (ignoreApplyInput === adapter || settledApplyText.get(adapter) === adapter.getText()) return;
    settledApplyText.delete(adapter);
    scheduleCheck(adapter);
  };
  const onFocus = () => {
    activeAdapter = adapter;
    if (ignoreApplyInput === adapter) return;
    if (settledApplyText.get(adapter) === adapter.getText() && overlay.getActiveField() === adapter) return;
    scheduleCheck(adapter);
  };
  const onBlur = () => {
    if (adapter.kind === "googledocs") return;

    window.setTimeout(() => {
      if (isFieldFocused(adapter) || overlay.hasInteractiveFocus() || activeAdapter !== adapter) return;
      overlay.closeTooltip();
      syncOverlayToCurrentText(adapter);
      void checkField(adapter);
    }, 150);
  };

  const handlers: Record<string, EventListener | MutationObserver> = {
    onInput,
    onFocus,
    onBlur,
    onCompositionStart,
    onCompositionEnd,
  };

  if (adapter.kind === "googledocs") {
    activeAdapter = adapter;

    let docsMutationTimer: number | null = null;
    const docsObserver = new MutationObserver(() => {
      if (docsMutationTimer !== null) window.clearTimeout(docsMutationTimer);
      docsMutationTimer = window.setTimeout(() => {
        docsMutationTimer = null;
        if (ignoreApplyInput === adapter || settledApplyText.get(adapter) === adapter.getText()) return;
        settledApplyText.delete(adapter);
        scheduleCheck(adapter);
      }, settingsCache.debounceMs);
    });
    docsObserver.observe(element, {
      childList: true,
      subtree: true,
      characterData: true,
    });
    handlers.docsObserver = docsObserver;
    handlers.clearDocsTimer = () => { if (docsMutationTimer !== null) window.clearTimeout(docsMutationTimer); };

    element.addEventListener("focus", onFocus, true);
    scheduleCheck(adapter);
  } else {
    element.addEventListener("compositionstart",onCompositionStart);
    element.addEventListener("compositionend",onCompositionEnd);
    element.addEventListener("input", onInput);
    element.addEventListener("focus", onFocus, true);
    element.addEventListener("blur", onBlur, true);

    if (adapter.kind === "contenteditable") {
      const fieldObserver = new MutationObserver(() => {
        if (ignoreApplyInput === adapter) return;
        syncOverlayToCurrentText(adapter);
        if (settledApplyText.get(adapter) === adapter.getText()) return;
        settledApplyText.delete(adapter);
        if (overlay.getActiveField() === adapter || isFieldFocused(adapter) || activeAdapter === adapter) {
          scheduleCheck(adapter);
        }
      });
      fieldObserver.observe(element, { childList: true, subtree: true, characterData: true });
      handlers.fieldObserver = fieldObserver;
    }
  }

  (element as HTMLElement & { __lcHandlers?: object })[handlersKey] = handlers;

  return adapter;
}

function detachField(element: HTMLElement): void {
  const handlers = (element as HTMLElement & { __lcHandlers?: Record<string, EventListener | MutationObserver> }).__lcHandlers;
  const adapter = activeFields.get(element);
  if (adapter) {
    checkGate.beginImmediate(adapter, checkTimers);
  }
  window.clearTimeout(pauseTimers.get(element));pauseTimers.delete(element);pauses.resume(element);
  resumeButtons.get(element)?.remove();resumeButtons.delete(element);layoutResumeButtons();
  if (!handlers) { activeFields.delete(element); return; }

  if (handlers.onInput) element.removeEventListener("input", handlers.onInput as EventListener);
  if (handlers.onCompositionStart) element.removeEventListener("compositionstart",handlers.onCompositionStart as EventListener);
  if (handlers.onCompositionEnd) element.removeEventListener("compositionend",handlers.onCompositionEnd as EventListener);
  setFieldComposing(element,false);
  if (handlers.onFocus) element.removeEventListener("focus", handlers.onFocus as EventListener, true);
  if (handlers.onBlur) element.removeEventListener("blur", handlers.onBlur as EventListener, true);
  if (typeof handlers.clearDocsTimer === "function") (handlers.clearDocsTimer as () => void)();
  if (handlers.docsObserver instanceof MutationObserver) handlers.docsObserver.disconnect();
  if (handlers.fieldObserver instanceof MutationObserver) handlers.fieldObserver.disconnect();

  delete (element as HTMLElement & { __lcHandlers?: object }).__lcHandlers;
  activeFields.delete(element);
}

function applyReplacementAndRefresh(
  adapter: FieldAdapter,
  match: GrammarMatch,
  replacement: string,
  expected: string,
): void {
  const before = adapter.getText();
  ignoreApplyInput = adapter;
  try {
    adapter.applyReplacement(match.offset, match.length, replacement, expected);
  } finally {
    ignoreApplyInput = null;
  }
  const after = adapter.getText();
  settledApplyText.set(adapter, after);
  if (after === before) {
    syncOverlayToCurrentText(adapter);
    recheckImmediately(adapter);
    return;
  }
  const remaining = matchesAfterApply(overlay.getMatches(), match, replacement.length);
  paintMatches(adapter, remaining);
  void chrome.runtime.sendMessage({
    type: "RECORD_CORRECTION",
    payload: { categoryId: match.rule.category?.id ?? "UNKNOWN" },
  });
  recheckImmediately(adapter);
}

function paintMatches(adapter: FieldAdapter, matches: GrammarMatch[]): void {
  const text = adapter.getText();
  const fitted = matchesFittingCurrentText(matches, text, matchOriginals.get(adapter));
  matchOriginals.set(
    adapter,
    new Map(fitted.map((item) => [matchOccurrenceKey(item), text.slice(item.offset, item.offset + item.length)])),
  );
  if (!isFieldFocused(adapter) && activeAdapter !== adapter && overlay.getActiveField() !== adapter) return;
  if (isFieldFocused(adapter)) activeAdapter = adapter;
  overlay.render(adapter, fitted);
  updateBadge(fitted.length);
  syncPanel(text, fitted);
}

function syncOverlayToCurrentText(adapter: FieldAdapter): void {
  if (overlay.getActiveField() !== adapter && activeAdapter !== adapter) return;
  const text = adapter.getText();
  const fitted = matchesFittingCurrentText(overlay.getMatches(), text, matchOriginals.get(adapter));
  if (fitted.length === overlay.getMatches().length && fitted.every((match, index) => match === overlay.getMatches()[index])) {
    return;
  }
  paintMatches(adapter, fitted);
}

function recheckImmediately(adapter: FieldAdapter): void {
  checkGate.beginImmediate(adapter, checkTimers);
  void checkField(adapter);
}

function scheduleCheck(adapter: FieldAdapter): void {
  if(isFieldComposing(adapter.element)||pauses.isPaused(adapter.element)) {if(activeAdapter===adapter){overlay.clear();syncPanel('',[]);updateBadge(0);}return;}
  if (activeAdapter === adapter) {
    overlay.clear();
    syncPanel("", []);
    updateBadge(0);
  }
  checkGate.schedule(adapter, settingsCache.debounceMs, () => {
    void checkField(adapter);
  }, checkTimers);
}

function updateBadge(count: number): void {
  try {
    void chrome.runtime.sendMessage({
      type: "UPDATE_BADGE",
      payload: { count },
    });
  } catch {
    // Extension context may be invalidated during reload.
  }
}

function syncPanel(text: string, matches: GrammarMatch[]): void {
  try {
    void chrome.runtime.sendMessage({
      type: "UPDATE_PANEL",
      payload: {
        hostname: location.hostname,
        textPreview: text.slice(0, 240),
        matchCount: matches.length,
        matches: toPanelMatchItems(text, matches).map(match=>({...match,canApply:activeAdapter?.canApply!==false})),
      },
    });
  } catch {
    // Extension context may be invalidated during reload.
  }
}

async function checkField(adapter: FieldAdapter): Promise<void> {
  const version = checkGate.bump(adapter);
  if (!enabled || pauses.isPaused(adapter.element) || !adapter.element.isConnected || !isSafeToCheck(adapter.element) || activeFields.get(adapter.element) !== adapter) return;

  const scope = adapter.getCheckScope();
  const fullText = adapter.getText();

  if (!scope.text.trim()) {
    overlay.clear();
    updateBadge(0);
    syncPanel("", []);
    return;
  }

  try {
    const response = await chrome.runtime.sendMessage({
      type: "CHECK_TEXT",
      payload: {
        text: scope.text,
        contextText: (fullText || scope.text).slice(0, 2500),
        stickyLanguage: fieldLanguages.get(adapter) ?? null,
      },
    });

    if (!response?.ok || !enabled || pauses.isPaused(adapter.element) || !isSafeToCheck(adapter.element) || activeFields.get(adapter.element) !== adapter) return;

    if (checkGate.version(adapter) !== version) return;
    if (fullText !== adapter.getText()) {
      void checkField(adapter);
      return;
    }

    const currentText = adapter.getText();
    const rawMatches = (response.matches ?? []) as GrammarMatch[];
    const scoped = rawMatches
      .map((match) => ({
        ...match,
        offset: match.offset + scope.baseOffset,
      }))
      .filter((match) => !ignoredOccurrences.get(adapter)?.has(matchOccurrenceKey(match)));
    const scopeEnd = scope.baseOffset + scope.text.length;
    const preserved = overlay.getActiveField() === adapter
      ? overlay.getMatches().filter((match) => match.offset + match.length <= scope.baseOffset || match.offset >= scopeEnd)
      : [];
    const matches = matchesFittingCurrentText(
      [...preserved, ...scoped].sort((left, right) => left.offset - right.offset),
      currentText,
    );
    matchOriginals.set(adapter, new Map(matches.map((match) => [matchOccurrenceKey(match), currentText.slice(match.offset, match.offset + match.length)])));

    if (response.detectedLanguage?.code) {
      fieldLanguages.set(adapter, response.detectedLanguage.code);
    }

    if (isFieldFocused(adapter) || overlay.getActiveField() === adapter || activeAdapter === adapter) {
      if (isFieldFocused(adapter)) activeAdapter = adapter;
      overlay.render(adapter, matches);
      updateBadge(matches.length);
      syncPanel(currentText, matches);
    }
  } catch {
    // Extension context may be invalidated during reload.
  }
}

function scanForFields(root: ParentNode = document): void {
  if (!enabled) return;

  for (const field of getSiteEditableFields(root)) {
    attachField(field);
  }
  for(const host of root.querySelectorAll("*")) {
    const shadow=host.shadowRoot;
    if(!shadow) continue;
    scanForFields(shadow);
    if(!observedShadows.has(shadow)) {
      observer.observe(shadow,{childList:true,subtree:true});
      observedShadows.add(shadow);
    }
  }
}

document.addEventListener(
  "focusin",
  (event) => {
    if (!enabled) return;
    const target = event.composedPath()[0] ?? event.target;
    if (!(target instanceof Element)) return;

    const editable = resolveSiteField(target);
    if (editable) {
      suppressElementSpellcheck(editable);
      const adapter = attachField(editable);
      if (adapter) {
        activeAdapter = adapter;
        scheduleCheck(adapter);
      }
      return;
    }

    if (target instanceof HTMLElement && target.isContentEditable) {
      suppressElementSpellcheck(target);
    }
  },
  true,
);

let scanTimer: number | null = null;

function scheduleScanForFields(): void {
  if (!enabled) return;
  if (scanTimer !== null) window.clearTimeout(scanTimer);
  scanTimer = window.setTimeout(() => {
    scanTimer = null;
    for (const [element] of activeFields) {
      if (!element.isConnected) {
        if (activeAdapter?.element === element) { activeAdapter = null; overlay.clear(); syncPanel("", []); updateBadge(0); }
        detachField(element);
      }
    }
    scanForFields();
  }, 300);
}

const observedShadows=new WeakSet<ShadowRoot>();
const observer = new MutationObserver((mutations) => {
  if (!enabled) return;

  if (mutations.some(mutation => mutation.removedNodes.length > 0)) scheduleScanForFields();
  for (const mutation of mutations) {
    for (const node of mutation.addedNodes) {
      if (node instanceof HTMLElement) {
        scheduleScanForFields();
        return;
      }
    }
  }
});

observer.observe(document.documentElement, { childList: true, subtree: true });

document.addEventListener("visibilitychange", () => {
  if (!enabled || !activeAdapter) return;
  syncOverlayToCurrentText(activeAdapter);
  void checkField(activeAdapter);
});

window.addEventListener("scroll", () => {
  if (!enabled || !overlay.getActiveField()) return;
  syncOverlayToCurrentText(overlay.getActiveField()!);
}, true);

window.addEventListener("resize", () => {
  if (!enabled || !overlay.getActiveField()) return;
  syncOverlayToCurrentText(overlay.getActiveField()!);
});

if (getActiveSiteAdapter().id === "google-docs") {
  // Docs annotates the canvas asynchronously after load; poll briefly, then stop.
  let docsAttempts = 0;
  const docsPoll = window.setInterval(() => {
    if (!enabled) {
      window.clearInterval(docsPoll);
      return;
    }

    scanForFields();
    if (activeAdapter) {
      void checkField(activeAdapter);
      if (activeAdapter.getText().trim() || docsAttempts >= 15) {
        window.clearInterval(docsPoll);
      }
    }

    docsAttempts += 1;
    if (docsAttempts >= 15) {
      window.clearInterval(docsPoll);
    }
  }, 2000);

  document.addEventListener(
    "keyup",
    () => {
      if (!enabled || !activeAdapter) return;
      scheduleCheck(activeAdapter);
    },
    true,
  );
}
