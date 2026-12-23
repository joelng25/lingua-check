import { getCategoryInfo } from "../shared/categories";
import { getPanelStateForTab, PANEL_STATE_KEY } from "../shared/panel-state";
import { getSettings } from "../shared/storage";
import { applyTheme } from "../shared/theme";
import type { PanelMatchItem, PanelState } from "../shared/types";
import {t,setUiLanguage,translateDocument} from '../shared/i18n';
import {matchMessage,matchExplanation} from '../shared/match-copy';

const metaEl = document.getElementById("meta")!;
const emptyEl = document.getElementById("empty")!;
const statsEl = document.getElementById("stats")!;
const matchesEl = document.getElementById("matches")!;

let activeTabId: number | null = null;

async function getActiveTabId(): Promise<number | null> {
  const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
  return tab?.id ?? null;
}

function renderStats(matches: PanelMatchItem[]): void {
  const counts = new Map<string, { label: string; count: number; color: string }>();

  for (const match of matches) {
    const info = getCategoryInfo(match.categoryId, match.categoryName);
    const current = counts.get(info.id) ?? { label: info.label, count: 0, color: info.color };
    current.count += 1;
    counts.set(info.id, current);
  }

  statsEl.replaceChildren();

  if (counts.size === 0) {
    statsEl.hidden = true;
    return;
  }

  statsEl.hidden = false;

  for (const { label, count, color } of counts.values()) {
    const chip = document.createElement("span");
    chip.className = "stat-chip";
    const dot = document.createElement("span");
    dot.className = "stat-dot";
    dot.style.background = color;
    chip.append(dot, document.createTextNode(`${label}: ${count}`));
    statsEl.appendChild(chip);
  }
}

function render(state: PanelState | null): void {
  matchesEl.replaceChildren();

  if (!state || state.matchCount === 0) {
    emptyEl.hidden = false;
    statsEl.hidden = true;
    metaEl.textContent = state
      ? t('{host} — sin errores en el campo activo',{host:state.hostname})
      : t("Escribe en un campo de texto para ver sugerencias.");
    return;
  }

  emptyEl.hidden = true;
  metaEl.textContent = t('{host} — {count} avisos',{host:state.hostname,count:state.matchCount});
  renderStats(state.matches);

  for (const match of state.matches) {
    matchesEl.appendChild(createMatchCard(match));
  }
}

function highlightMatch(match: PanelMatchItem): void {
  if (activeTabId === null) return;

  void chrome.tabs.sendMessage(activeTabId, {
    type: "HIGHLIGHT_MATCH",
    payload: {
      offset: match.offset,
      length: match.length,
    },
  });
}

function createMatchCard(match: PanelMatchItem): HTMLLIElement {
  const item = document.createElement("li");
  item.className = "match-card";
  item.tabIndex = 0;

  const category = getCategoryInfo(match.categoryId, match.categoryName);
  item.style.setProperty("--match-accent", category.color);

  item.addEventListener("click", () => highlightMatch(match));
  item.addEventListener("keydown", (event) => {
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      highlightMatch(match);
    }
  });

  const header = document.createElement("div");
  header.className = "match-header";

  const dot = document.createElement("span");
  dot.className = "match-dot";
  dot.style.background = category.color;
  header.appendChild(dot);

  const title = document.createElement("p");
  title.className = "match-snippet";
  const snippet = document.createElement("strong");
  snippet.textContent = `«${match.snippet}»`;
  const categoryLabel = document.createElement("span");
  categoryLabel.className = "match-cat";
  categoryLabel.textContent = ` · ${category.label}`;
  title.append(snippet, categoryLabel);
  header.appendChild(title);
  item.appendChild(header);

  const message = document.createElement("p");
  message.className = "match-message";
  message.textContent = matchMessage({message:match.message,rule:{id:match.ruleId,description:match.ruleDescription,category:{id:match.categoryId,name:match.categoryName}}});
  item.appendChild(message);
  const certainty=document.createElement('p');certainty.textContent=t(match.confidence==='high'?'Alta confianza':'Revisar contexto');item.appendChild(certainty);
  const explanation=matchExplanation(match.evidence);if(explanation){const detail=document.createElement('p');detail.textContent=explanation;item.appendChild(detail);}

  if (match.ruleDescription && match.ruleDescription!==match.message) {
    const rule = document.createElement("p");
    rule.className = "match-rule";
    rule.textContent = t(match.ruleDescription);
    item.appendChild(rule);
  }

  const actions = document.createElement("div");
  actions.className = "match-actions";

  const highlightButton = document.createElement("button");
  highlightButton.type = "button";
  highlightButton.className = "highlight";
  highlightButton.textContent = t("Ver en texto");
  highlightButton.addEventListener("click", (event) => {
    event.stopPropagation();
    highlightMatch(match);
  });
  actions.appendChild(highlightButton);

  const applyButton = document.createElement("button");
  applyButton.type = "button";
  applyButton.className = "apply";
  applyButton.textContent = match.suggestion ? t('Aplicar: {word}',{word:match.suggestion}) : t(match.ruleId==='LOCAL_SPELLING'?'Buscar sugerencia':'Sin sugerencia');
  applyButton.disabled = match.canApply===false || (!match.suggestion&&match.ruleId!=='LOCAL_SPELLING');
  applyButton.addEventListener("click", (event) => {
    event.stopPropagation();
    if (applyButton.disabled || activeTabId === null) return;

    void chrome.tabs.sendMessage(activeTabId, {
      type: "APPLY_MATCH",
      payload: {
        offset: match.offset,
        length: match.length,
        replacement: match.suggestion,
      },
    });
  });
  actions.appendChild(applyButton);

  item.appendChild(actions);
  return item;
}

async function refresh(): Promise<void> {
  activeTabId = await getActiveTabId();
  if (activeTabId === null) {
    render(null);
    return;
  }

  const state = await getPanelStateForTab(activeTabId);
  render(state);
}

chrome.storage.onChanged.addListener((changes, areaName) => {
  if(areaName==='local'&&changes.settings) {void getSettings().then(settings=>{setUiLanguage(settings.uiLanguage);translateDocument();return refresh();});return;}
  if (areaName !== "session" || !changes[PANEL_STATE_KEY]) return;
  void refresh();
});

chrome.tabs.onActivated.addListener(() => {
  void refresh();
});

chrome.tabs.onUpdated.addListener((tabId, changeInfo) => {
  if (changeInfo.status === "complete" && tabId === activeTabId) {
    void refresh();
  }
});

void (async () => {
  const settings = await getSettings();
  setUiLanguage(settings.uiLanguage);translateDocument();
  applyTheme(settings.theme);
  await refresh();
})();
