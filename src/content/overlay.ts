import type { GrammarMatch } from "../shared/types";
import { getCategoryInfo } from "../shared/categories";
import type { FieldAdapter } from "./field-adapter";
import { mergeUnderlineRects } from "./merge-rects";
import {t} from '../shared/i18n';
import {matchMessage,matchExplanation} from '../shared/match-copy';

const HIT_CLASS = "lc-hit";
const UNDERLINE_CLASS = "lc-underline";
const UNDERLINE_ACTIVE_CLASS = "lc-underline-active";

type ApplyHandler = (match: GrammarMatch, replacement: string) => void;
type SuggestHandler = (match: GrammarMatch) => Promise<string[]>;
type DictionaryHandler = (match: GrammarMatch, word: string) => void;
type IgnoreOccurrenceHandler = (match: GrammarMatch) => void;
type IgnoreRuleHandler = (match: GrammarMatch) => void;

export class OverlayManager {
  private container: HTMLDivElement | null = null;
  private tooltip: HTMLDivElement | null = null;
  private status: HTMLDivElement | null = null;
  private activeField: FieldAdapter | null = null;
  private matches: GrammarMatch[] = [];
  private hideTimer: number | null = null;
  private repositionFrame: number | null = null;
  private activeMatch: GrammarMatch | null = null;
  private suggestions: string[] = [];
  private suggestionIndex = 0;
  private onApply: ApplyHandler | null = null;
  private onSuggest: SuggestHandler | null = null;
  private suggestToken = 0;
  private loadedSuggestions=new WeakSet<GrammarMatch>();
  private onAddToDictionary: DictionaryHandler | null = null;
  private onIgnoreOccurrence: IgnoreOccurrenceHandler | null = null;
  private onIgnoreSiteWord: DictionaryHandler | null = null;
  private onIgnoreRule: IgnoreRuleHandler | null = null;
  private onPause:((field:FieldAdapter)=>void)|null=null;
  setPauseHandler(handler:(field:FieldAdapter)=>void):void {this.onPause=handler;}

  mount(): void {
    if (this.container) return;

    this.container = document.createElement("div");
    this.container.id = "lingua-check-overlay";
    document.body.appendChild(this.container);

    this.tooltip = document.createElement("div");
    this.tooltip.id = "lc-tooltip";
    this.tooltip.className = "lc-tooltip";
    this.tooltip.hidden = true;
    this.tooltip.setAttribute("role","dialog");
    this.tooltip.setAttribute("aria-label",t("Sugerencias de LinguaCheck"));
    document.body.appendChild(this.tooltip);
    this.status=document.createElement("div");
    this.status.className="lc-sr-only";
    this.status.setAttribute("role","status");
    this.status.setAttribute("aria-live","polite");
    document.body.appendChild(this.status);
    this.tooltip.addEventListener("keydown",event=>{
      if(event.key==="Escape") { event.preventDefault(); this.hideTooltip(); }
    });

    this.tooltip.addEventListener("mouseenter", () => this.cancelHide());
    this.tooltip.addEventListener("mouseleave", () => this.scheduleHide());
    // Keep focus in the editor when interacting with the tooltip (critical for Gmail).
    this.tooltip.addEventListener("mousedown", (event) => {
      event.preventDefault();
      event.stopPropagation();
    });

    window.addEventListener("scroll", () => this.reposition(), true);
    window.addEventListener("resize", () => this.reposition());
  }

  setApplyHandler(handler: ApplyHandler): void {
    this.onApply = handler;
  }

  setSuggestHandler(handler: SuggestHandler): void {
    this.onSuggest = handler;
  }

  setDictionaryHandler(handler: DictionaryHandler): void {
    this.onAddToDictionary = handler;
  }

  setIgnoreOccurrenceHandler(handler: IgnoreOccurrenceHandler): void {
    this.onIgnoreOccurrence = handler;
  }

  setIgnoreSiteWordHandler(handler: DictionaryHandler): void { this.onIgnoreSiteWord = handler; }

  setIgnoreRuleHandler(handler: IgnoreRuleHandler): void {
    this.onIgnoreRule = handler;
  }

  getMatches(): GrammarMatch[] {
    return this.matches;
  }

  getActiveField(): FieldAdapter | null {
    return this.activeField;
  }

  isTooltipOpen(): boolean {
    return Boolean(this.tooltip && !this.tooltip.hidden);
  }
  hasInteractiveFocus():boolean {
    return Boolean(this.tooltip?.contains(document.activeElement) || this.container?.contains(document.activeElement));
  }

  closeTooltip(): void {
    this.hideTooltip();
  }

  cycleSuggestion(delta: number): void {
    if (!this.isTooltipOpen() || this.suggestions.length === 0) return;
    this.suggestionIndex =
      (this.suggestionIndex + delta + this.suggestions.length) % this.suggestions.length;
    this.updateSuggestionHighlight();
  }

  applySelectedSuggestion(): boolean {
    if (!this.isTooltipOpen() || !this.activeMatch || this.activeField?.canApply===false) return false;
    const suggestion = this.suggestions[this.suggestionIndex];
    if (!suggestion) return false;
    this.onApply?.(this.activeMatch, suggestion);
    this.hideTooltip();
    return true;
  }

  async loadSuggestions(match: GrammarMatch): Promise<string[]> {
    if (match.replacements.length > 0) return match.replacements.map((item) => item.value);
    if (!this.onSuggest) return [];
    const suggestions = await this.onSuggest(match);
    match.replacements = suggestions.map((value) => ({ value }));
    return suggestions;
  }

  highlightMatch(offset: number, length: number): void {
    if (!this.container) return;

    const hits = this.container.querySelectorAll<HTMLElement>(`.${HIT_CLASS}`);
    let target: HTMLElement | null = null;

    for (const hit of hits) {
      hit.classList.remove(UNDERLINE_ACTIVE_CLASS);
      if (
        hit.dataset.offset === String(offset) &&
        hit.dataset.length === String(length)
      ) {
        target = hit;
      }
    }

    if (!target) return;

    target.classList.add(UNDERLINE_ACTIVE_CLASS);
    target.scrollIntoView({ behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center", inline: "nearest" });

    const match = this.matches.find(
      (item) => item.offset === offset && item.length === length,
    );
    if (match) {
      const rect = target.getBoundingClientRect();
      this.showTooltip(match, rect);
    }

    window.setTimeout(() => {
      target?.classList.remove(UNDERLINE_ACTIVE_CLASS);
    }, 1800);
  }

  showTooltipForSelection(offset: number, length: number, rect: DOMRect): boolean {
    const match = this.findMatchForRange(offset, length);
    if (!match) return false;
    this.cancelHide();
    this.showTooltip(match, rect);
    return true;
  }

  hasSelectionOverlap(offset: number, length: number): boolean {
    return this.findMatchForRange(offset, length) !== null;
  }

  render(field: FieldAdapter, matches: GrammarMatch[]): void {
    this.mount();
    this.activeField = field;
    this.matches = matches;
    const announcement=t('LinguaCheck: {count} sugerencias. Usa Tab para revisarlas.',{count:matches.length});
    if(this.status && this.status.textContent!==announcement) this.status.textContent=announcement;

    if (!this.container) return;

    this.container.replaceChildren();

    if (matches.length === 0) {
      this.hideTooltip();
      return;
    }

    const useFixed = field.kind === "googledocs";

    for (const match of matches) {
      const rects = mergeUnderlineRects(field.getMatchRects(match));
      for (const rect of rects) {
        this.container.appendChild(this.createHitArea(match, rect, useFixed));
      }
    }
  }

  clear(): void {
    this.matches = [];
    this.activeField = null;
    this.container?.replaceChildren();
    if(this.status) this.status.textContent="";
    this.hideTooltip();
  }

  private createHitArea(
    match: GrammarMatch,
    rect: DOMRect,
    useFixed = false,
  ): HTMLSpanElement {
    const hit = document.createElement("span");
    hit.className = HIT_CLASS;
    hit.dataset.offset = String(match.offset);
    hit.dataset.length = String(match.length);
    hit.tabIndex=0;
    hit.setAttribute("role","button");
    hit.setAttribute("aria-haspopup","dialog");
    hit.setAttribute("aria-controls","lc-tooltip");
    hit.setAttribute("aria-label",`${this.activeField?.getMatchText(match) ?? ""}: ${matchMessage(match)}`);
    hit.addEventListener("keydown",event=>{
      if(event.key!=="Enter" && event.key!==" ") return;
      event.preventDefault(); event.stopPropagation(); this.cancelHide();
      this.showTooltip(match,rect);
      this.tooltip?.querySelector<HTMLButtonElement>("button")?.focus();
    });
    // Keep the editor focused: blur otherwise clears this match before a
    // suggestion can be clicked, and rich editors can lose their selection.
    hit.addEventListener("mousedown", (event) => {
      event.preventDefault();
      event.stopPropagation();
    });

    const paddingY = 2;
    const top = useFixed
      ? rect.top - paddingY
      : rect.top + window.scrollY - paddingY;
    const left = useFixed ? rect.left : rect.left + window.scrollX;

    Object.assign(hit.style, {
      position: useFixed ? "fixed" : "absolute",
      top: `${top}px`,
      left: `${left}px`,
      width: `${Math.max(rect.width, 4)}px`,
      height: `${Math.max(rect.height + paddingY * 2, 14)}px`,
    });

    const underline = document.createElement("span");
    underline.className = UNDERLINE_CLASS;
    const category = getCategoryInfo(match.rule.category?.id, match.rule.category?.name);
    underline.style.setProperty("--lc-underline-color", category.color);
    underline.dataset.tone = category.tone;
    hit.appendChild(underline);

    hit.addEventListener("mouseenter", () => {
      this.cancelHide();
      this.showTooltip(match, rect);
    });

    hit.addEventListener("mouseleave", () => this.scheduleHide());

    hit.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.cancelHide();
      this.showTooltip(match, rect);
    });

    return hit;
  }

  private showTooltip(match: GrammarMatch, rect: DOMRect): void {
    if (!this.tooltip || !this.activeField) return;

    this.activeMatch = match;
    this.suggestions = Array.from(
      new Set(
        match.replacements
          .map((item) => item.value)
          .filter((value) => Boolean(value?.trim())),
      ),
    ).slice(0, 5);
    this.suggestionIndex = 0;
    if (this.suggestions.length === 0 && match.rule.id === "LOCAL_SPELLING" && this.onSuggest && !this.loadedSuggestions.has(match)) {
      this.loadedSuggestions.add(match);
      const token = ++this.suggestToken;
      void this.onSuggest(match).then((suggestions) => {
        if (token !== this.suggestToken || this.activeMatch !== match) return;
        const hadFocus=this.tooltip?.contains(document.activeElement);
        match.replacements = suggestions.map((value) => ({ value }));
        this.showTooltip(match, rect);
        if(hadFocus) this.tooltip?.querySelector<HTMLButtonElement>("button")?.focus();
      });
    }

    const word = this.activeField.getMatchText(match);
    this.tooltip.replaceChildren();

    const category = getCategoryInfo(match.rule.category?.id, match.rule.category?.name);
    const categoryBadge = document.createElement("div");
    categoryBadge.className = "lc-tooltip-category";
    const categoryDot = document.createElement("span");
    categoryDot.className = "lc-tooltip-dot";
    categoryDot.style.background = category.color;
    const categoryLabel = document.createElement("span");
    categoryLabel.textContent = category.label;
    categoryBadge.append(categoryDot, categoryLabel);
    this.tooltip.appendChild(categoryBadge);

    const message = document.createElement("p");
    message.className = "lc-tooltip-message";
    message.textContent = matchMessage(match);
    this.tooltip.appendChild(message);
    const confidence=document.createElement('p');confidence.className='lc-tooltip-confidence';
    confidence.textContent=t(match.confidence==='high'?'Alta confianza':'Revisar contexto');this.tooltip.appendChild(confidence);
    const explanation=matchExplanation(match.evidence);
    if(explanation) {const detail=document.createElement('p');detail.textContent=explanation;this.tooltip.appendChild(detail);}

    if (match.rule.description && match.rule.description!==match.message) {
      const rule = document.createElement("p");
      rule.className = "lc-tooltip-rule";
      rule.textContent = t(match.rule.description);
      this.tooltip.appendChild(rule);
    }

    if (this.suggestions.length > 0 && this.activeField.canApply!==false) {
      const suggestionsRow = document.createElement("div");
      suggestionsRow.className = "lc-tooltip-suggestions";

      for (const [index, suggestion] of this.suggestions.entries()) {
        const applyButton = document.createElement("button");
        applyButton.type = "button";
        applyButton.dataset.suggestionIndex = String(index);
        applyButton.className =
          index === this.suggestionIndex ? "lc-tooltip-apply" : "lc-tooltip-suggestion";
        applyButton.textContent = suggestion;
        applyButton.title = t('Aplicar: {word}',{word:suggestion});
        applyButton.addEventListener("click", (event) => {
          event.preventDefault();
          event.stopPropagation();
          this.suggestionIndex = index;
          this.onApply?.(match, suggestion);
          this.hideTooltip();
        });
        suggestionsRow.appendChild(applyButton);
      }

      this.tooltip.appendChild(suggestionsRow);

      const hint = document.createElement("p");
      hint.className = "lc-tooltip-hint";
      hint.textContent = t("← → elegir · Enter aplicar · Esc cerrar");
      this.tooltip.appendChild(hint);
    }

    const actions = document.createElement("div");
    actions.className = "lc-tooltip-actions";
    if(this.onPause) {
      const pause=document.createElement('button');pause.type='button';pause.textContent=t('Pausar este campo 15 minutos');
      pause.addEventListener('click',()=>{const field=this.activeField;this.hideTooltip();if(field)this.onPause?.(field);});actions.appendChild(pause);
    }

    if (word.trim()) {
      const dictionaryButton = document.createElement("button");
      dictionaryButton.type = "button";
      dictionaryButton.className = "lc-tooltip-dictionary";
      dictionaryButton.textContent = t("Añadir al diccionario");
      dictionaryButton.addEventListener("click", (event) => {
        event.preventDefault();
        event.stopPropagation();
        this.onAddToDictionary?.(match, word);
        this.hideTooltip();
      });
      actions.appendChild(dictionaryButton);
      const siteIgnore = document.createElement("button");
      siteIgnore.type = "button";
      siteIgnore.className = "lc-tooltip-ignore";
      siteIgnore.textContent = t("Ignorar palabra en este sitio");
      siteIgnore.addEventListener("click", () => {this.onIgnoreSiteWord?.(match,word);this.hideTooltip();});
      actions.appendChild(siteIgnore);
    }

    const ignoreButton = document.createElement("button");
    ignoreButton.type = "button";
    ignoreButton.className = "lc-tooltip-ignore";
    ignoreButton.textContent = t("Ignorar");
    ignoreButton.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.onIgnoreOccurrence?.(match);
      this.hideTooltip();
    });
    actions.appendChild(ignoreButton);

    const ignoreRuleButton = document.createElement("button");
    ignoreRuleButton.type = "button";
    ignoreRuleButton.className = "lc-tooltip-ignore-rule";
    ignoreRuleButton.textContent = t("Ignorar regla");
    ignoreRuleButton.addEventListener("click", (event) => {
      event.preventDefault();
      event.stopPropagation();
      this.onIgnoreRule?.(match);
      this.hideTooltip();
    });
    actions.appendChild(ignoreRuleButton);

    this.tooltip.appendChild(actions);
    if(this.activeField.canApply===false) {
      const notice=document.createElement("p");
      notice.textContent=t("Google Docs: revisión sin sustitución automática. Edita el documento manualmente.");
      this.tooltip.appendChild(notice);
    }
    this.tooltip.hidden = false;
    this.tooltip.style.top = `${rect.bottom + window.scrollY + 6}px`;
    this.tooltip.style.left = `${rect.left + window.scrollX}px`;
  }

  private updateSuggestionHighlight(): void {
    if (!this.tooltip) return;
    const buttons = this.tooltip.querySelectorAll<HTMLButtonElement>(
      ".lc-tooltip-suggestions button",
    );
    for (const button of buttons) {
      const index = Number(button.dataset.suggestionIndex ?? -1);
      button.className =
        index === this.suggestionIndex ? "lc-tooltip-apply" : "lc-tooltip-suggestion";
    }
  }

  private scheduleHide(): void {
    this.cancelHide();
    this.hideTimer = window.setTimeout(() => {
      if (this.tooltip?.matches(":hover") || this.tooltip?.contains(document.activeElement)) return;
      if (this.hasTextSelection()) return;
      this.hideTooltip();
    }, 180);
  }

  private hasTextSelection(): boolean {
    if (this.activeField?.kind === "input") {
      const element = this.activeField.element;
      if (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) {
        const start = element.selectionStart;
        const end = element.selectionEnd;
        if (start !== null && end !== null && start !== end) return true;
      }
    }

    const selection = window.getSelection();
    return Boolean(selection && !selection.isCollapsed && selection.toString().trim());
  }

  private findMatchForRange(offset: number, length: number): GrammarMatch | null {
    if (this.matches.length === 0 || length === 0) return null;

    const selectionEnd = offset + length;

    const exact = this.matches.find(
      (match) => match.offset === offset && match.length === length,
    );
    if (exact) return exact;

    const overlapping = this.matches.filter((match) => {
      const matchEnd = match.offset + match.length;
      return match.offset < selectionEnd && matchEnd > offset;
    });

    if (overlapping.length === 0) return null;

    return overlapping.sort((a, b) => {
      const overlapA =
        Math.min(a.offset + a.length, selectionEnd) - Math.max(a.offset, offset);
      const overlapB =
        Math.min(b.offset + b.length, selectionEnd) - Math.max(b.offset, offset);
      return overlapB - overlapA;
    })[0];
  }

  private cancelHide(): void {
    if (this.hideTimer !== null) {
      window.clearTimeout(this.hideTimer);
      this.hideTimer = null;
    }
  }

  private hideTooltip(): void {
    this.suggestToken++;
    this.cancelHide();
    this.activeMatch = null;
    this.suggestions = [];
    this.suggestionIndex = 0;
    if (!this.tooltip) return;
    if(this.tooltip.contains(document.activeElement)) this.activeField?.element.focus();
    this.tooltip.hidden = true;
    this.tooltip.replaceChildren();
  }

  private reposition(): void {
    if (this.repositionFrame !== null) return;
    this.repositionFrame = window.requestAnimationFrame(() => {
      this.repositionFrame = null;
      if (!this.activeField || this.matches.length === 0) return;
      this.render(this.activeField, this.matches);
    });
  }
}
