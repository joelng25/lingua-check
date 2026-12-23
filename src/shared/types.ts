export interface Replacement {
  value: string;
}

export interface MatchCategory {
  id: string;
  name: string;
}

export interface MatchRule {
  id: string;
  description: string;
  category: MatchCategory;
}

export interface GrammarMatch {
  language?: 'ca'|'es'|'en';
  confidence?: 'high' | 'review';
  evidence?: {subject:string;plural:boolean;gender?:'m'|'f'|'common';kind?:'noun'|'person'};
  message: string;
  shortMessage: string;
  offset: number;
  length: number;
  replacements: Replacement[];
  rule: MatchRule;
}

export interface CheckResult {
  matches: GrammarMatch[];
  language?: {
    code?: string;
    name?: string;
    detectedLanguage?: {
      code?: string;
      name?: string;
      confidence?: number;
    };
  };
}

export interface CheckRequest {
  text: string;
  /** Wider sample for language detection (full field text). */
  contextText?: string;
  /** Last reliable language detected in this field. */
  stickyLanguage?: string | null;
}

export interface CheckResponse {
  ok: boolean;
  matches?: GrammarMatch[];
  detectedLanguage?: {
    code: string;
    name: string;
    confidence?: number;
  };
  error?: string;
}

export interface PanelMatchItem {
  canApply?:boolean;
  confidence?: GrammarMatch['confidence'];
  evidence?: GrammarMatch['evidence'];
  offset: number;
  length: number;
  message: string;
  snippet: string;
  suggestion: string;
  ruleId: string;
  ruleDescription: string;
  categoryId: string;
  categoryName: string;
}

export interface PanelState {
  tabId: number;
  hostname: string;
  matchCount: number;
  textPreview: string;
  matches: PanelMatchItem[];
  updatedAt: number;
}

import { AUTO_LANGUAGE } from "./language";

export interface Settings {
  uiLanguage: 'system'|'ca'|'es'|'en';
  languageMode: 'fixed'|'multilingual';
  enabled: boolean;
  /** `auto` = local heuristic; otherwise ca, es or en-US. */
  language: string;
  debounceMs: number;
  disabledSites: string[];
  personalDictionary: string[];
  ignoredWordsBySite: Record<string,string[]>;
  ignoredRules: string[];
  theme: "system" | "light" | "dark";
}

export const DEFAULT_SETTINGS: Settings = {
  uiLanguage: 'system',
  languageMode: 'multilingual',
  enabled: true,
  language: AUTO_LANGUAGE,
  debounceMs: 400,
  disabledSites: [],
  personalDictionary: [],
  ignoredWordsBySite: {},
  ignoredRules: [],
  theme: "system",
};
