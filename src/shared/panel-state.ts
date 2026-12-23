import { getCategoryInfo } from "../shared/categories";
import type { GrammarMatch, PanelMatchItem, PanelState } from "./types";

export const PANEL_STATE_KEY = "panelStateByTab";

export function toPanelMatchItems(text: string, matches: GrammarMatch[]): PanelMatchItem[] {
  return matches.map((match) => {
    const category = getCategoryInfo(match.rule.category?.id, match.rule.category?.name);
    return {
      offset: match.offset,
      confidence:match.confidence,
      evidence:match.evidence,
      length: match.length,
      message: match.message,
      snippet: text.slice(match.offset, match.offset + match.length),
      suggestion: match.replacements[0]?.value ?? "",
      ruleId: match.rule.id,
      ruleDescription: match.rule.description || match.shortMessage || "",
      categoryId: category.id,
      categoryName: category.label,
    };
  });
}

export function createPanelState(
  tabId: number,
  hostname: string,
  text: string,
  matches: GrammarMatch[],
): PanelState {
  return {
    tabId,
    hostname,
    matchCount: matches.length,
    textPreview: text.slice(0, 240),
    matches: toPanelMatchItems(text, matches),
    updatedAt: Date.now(),
  };
}

export async function getPanelStateForTab(tabId: number): Promise<PanelState | null> {
  const data = await chrome.storage.session.get(PANEL_STATE_KEY);
  const map = data[PANEL_STATE_KEY] as Record<number, PanelState> | undefined;
  return map?.[tabId] ?? null;
}

// The worker is the sole writer; serialize read/modify/write across tabs.
let pendingUpdate: Promise<void> = Promise.resolve();
function updatePanelMap(update: (map: Record<number, PanelState>) => void): Promise<void> {
  const operation = pendingUpdate.then(async () => {
    const data = await chrome.storage.session.get(PANEL_STATE_KEY);
    const map = (data[PANEL_STATE_KEY] as Record<number, PanelState> | undefined) ?? {};
    update(map);
    await chrome.storage.session.set({ [PANEL_STATE_KEY]: map });
  });
  pendingUpdate = operation.catch(() => {});
  return operation;
}

export function setPanelStateForTab(tabId: number, state: PanelState): Promise<void> {
  return updatePanelMap(map => { map[tabId] = state; });
}

export function clearPanelStateForTab(tabId: number): Promise<void> {
  return updatePanelMap(map => { delete map[tabId]; });
}
