import { getFirstApplicableMatch } from "../shared/match-filters";
import type { GrammarMatch } from "../shared/types";
import type { FieldAdapter } from "./field-adapter";
import type { OverlayManager } from "./overlay";
import {isFieldComposing} from "./composition";

interface ShortcutContext {
  getActiveAdapter: () => FieldAdapter | null;
  getOverlay: () => OverlayManager;
  applyMatch: (match: GrammarMatch, replacement: string) => void;
  applyRawMatch: (offset: number, length: number, replacement: string) => void;
  highlightMatch: (offset: number, length: number) => void;
}

async function applyFirst(context: ShortcutContext, match: GrammarMatch): Promise<void> {
  let replacement = match.replacements[0]?.value;
  if (!replacement && match.rule.id === "LOCAL_SPELLING") {
    const overlay = context.getOverlay();
    replacement = (await overlay.loadSuggestions(match))[0];
  }
  if (replacement) context.applyMatch(match, replacement);
}

export function registerShortcuts(context: ShortcutContext): void {
  document.addEventListener(
    "keydown",
    (event) => {
      if(event.isComposing || (context.getActiveAdapter() && isFieldComposing(context.getActiveAdapter()!.element))) return;
      if(event.target instanceof Element && event.target.closest("#lc-tooltip")) return;
      const overlay = context.getOverlay();

      if (overlay.isTooltipOpen()) {
        if (event.key === "Escape") {
          event.preventDefault();
          event.stopPropagation();
          overlay.closeTooltip();
          return;
        }

        if (event.key === "ArrowRight" || event.key === "ArrowDown") {
          event.preventDefault();
          event.stopPropagation();
          overlay.cycleSuggestion(1);
          return;
        }

        if (event.key === "ArrowLeft" || event.key === "ArrowUp") {
          event.preventDefault();
          event.stopPropagation();
          overlay.cycleSuggestion(-1);
          return;
        }

        if (event.key === "Enter") {
          event.preventDefault();
          event.stopPropagation();
          overlay.applySelectedSuggestion();
          return;
        }
      }

      const isShortcut = (event.ctrlKey || event.metaKey) && event.key === ".";
      if (!isShortcut) return;

      const adapter = context.getActiveAdapter();
      if (!adapter) return;

      const match = getFirstApplicableMatch(overlay.getMatches());
      if (!match) return;

      event.preventDefault();
      event.stopPropagation();
      void applyFirst(context, match);
    },
    true,
  );

  chrome.runtime.onMessage.addListener((message) => {
    if (message.type === "APPLY_FIRST_SUGGESTION") {
      const adapter = context.getActiveAdapter();
      if (!adapter) return;

      const match = getFirstApplicableMatch(context.getOverlay().getMatches());
      if (!match) return;
      void applyFirst(context, match);
      return;
    }

    if (message.type === "APPLY_MATCH") {
      const adapter = context.getActiveAdapter();
      if (!adapter) return;

      const { offset, length, replacement } = message.payload as {
        offset: number;
        length: number;
        replacement: string;
      };

      if (typeof offset !== "number" || typeof length !== "number") return;

      context.applyRawMatch(offset, length, replacement || "");
      return;
    }

    if (message.type === "HIGHLIGHT_MATCH") {
      const { offset, length } = message.payload as { offset: number; length: number };
      if (typeof offset !== "number" || typeof length !== "number") return;

      context.highlightMatch(offset, length);
    }
  });
}
