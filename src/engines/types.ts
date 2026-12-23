import type { GrammarMatch } from "../shared/types";
import type { DetectedLanguage } from "../shared/language";
export interface EngineResult { matches: GrammarMatch[]; detectedLanguage?: DetectedLanguage }
/** Ranges use UTF-16 offsets, like textarea values and DOM text. */
export interface CorrectionEngine { check(text: string, lang: string): Promise<EngineResult> }
export type LocalLanguage = "ca" | "es" | "en";
