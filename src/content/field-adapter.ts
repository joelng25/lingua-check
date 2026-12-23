import type { GrammarMatch } from "../shared/types";
import {
  getContentEditableCheckScope,
  getInputCheckScope,
  getPlainText,
  type CheckScope,
} from "./paragraph-scope";

export type FieldKind = "input" | "contenteditable" | "googledocs";

export interface FieldAdapter {
  element: HTMLElement;
  kind: FieldKind;
  getText(): string;
  getCheckScope(): CheckScope;
  applyReplacement(offset: number, length: number, replacement: string): void;
  getMatchRects(match: GrammarMatch): DOMRect[];
  getMatchText(match: GrammarMatch): string;
}

interface TextSegment {
  node: Text;
  start: number;
  end: number;
}

const INPUT_SELECTOR =
  "input[type='text'], input[type='search'], input[type='email'], input[type='url'], input:not([type]), textarea";
const CONTENTEDITABLE_SELECTOR =
  "[contenteditable='true'], [contenteditable=''], [contenteditable='plaintext-only']";

function isInputField(element: Element): element is HTMLInputElement | HTMLTextAreaElement {
  if (element instanceof HTMLTextAreaElement) return true;
  if (!(element instanceof HTMLInputElement)) return false;

  const type = element.type.toLowerCase();
  return type === "text" || type === "search" || type === "email" || type === "url" || type === "";
}

function isInsideContentEditable(element: Element): boolean {
  return Boolean(element.closest(CONTENTEDITABLE_SELECTOR));
}

function isTopLevelContentEditable(element: Element): element is HTMLElement {
  return (
    element instanceof HTMLElement &&
    element.isContentEditable &&
    !element.parentElement?.closest(CONTENTEDITABLE_SELECTOR)
  );
}

export function isSafeToCheck(element: HTMLElement): boolean {
  if (element.closest('[data-lingua-check-ignore], [data-sensitive], [data-private], [aria-hidden="true"]')) return false;
  if (element.querySelector('[data-lingua-check-ignore], [data-sensitive], [data-private], input[type="password"], [autocomplete^="cc-"]')) return false;
  if ((element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement) && (element.disabled || element.readOnly)) return false;
  for (const child of element.querySelectorAll("[autocomplete]")) {
    if (/password|(?:^|\s)cc-|(?:^|\s)one-time-code(?:\s|$)/i.test(child.getAttribute("autocomplete") || "")) return false;
  }
  const identity = `${element.id} ${element.getAttribute("name") || ""}`;
  if (/password|passwd|credit.?card|card.?number|cvc|cvv|iban|bank.?account|routing.?number|one.?time.?code/i.test(identity)) return false;
  const autocomplete = (element.getAttribute('autocomplete') || '').toLowerCase().split(/\s+/);
  if (autocomplete.some(value => /password|^cc-|^one-time-code$/.test(value))) return false;
  if (element instanceof HTMLInputElement && !['text', ''].includes(element.type.toLowerCase())) return false;
  return true;
}

export function isEditableField(element: Element | null): element is HTMLElement {
  if (!element || !(element instanceof HTMLElement) || !isSafeToCheck(element)) return false;
  if (isInputField(element)) return !isInsideContentEditable(element);
  return isTopLevelContentEditable(element);
}

export function getEditableFields(root: ParentNode = document): HTMLElement[] {
  const fields = new Set<HTMLElement>();

  for (const element of root.querySelectorAll(INPUT_SELECTOR)) {
    if (element instanceof HTMLElement && isSafeToCheck(element) && isInputField(element) && !isInsideContentEditable(element)) {
      fields.add(element);
    }
  }

  for (const element of root.querySelectorAll(CONTENTEDITABLE_SELECTOR)) {
    if (element instanceof HTMLElement && isSafeToCheck(element) && isTopLevelContentEditable(element)) {
      fields.add(element);
    }
  }

  return Array.from(fields);
}

export function createFieldAdapter(element: HTMLElement): FieldAdapter | null {
  if (!isSafeToCheck(element)) return null;
  if (isInputField(element)) {
    return createInputAdapter(element);
  }

  if (element instanceof HTMLElement && isSafeToCheck(element) && isTopLevelContentEditable(element)) {
    return createContentEditableAdapter(element);
  }

  return null;
}

function createInputAdapter(element: HTMLInputElement | HTMLTextAreaElement): FieldAdapter {
  return {
    element,
    kind: "input",
    getText: () => element.value,
    getCheckScope: () => getInputCheckScope(element),
    applyReplacement: (offset, length, replacement) => {
      const value = element.value;
      if (!validRange(value, offset, length) || !isSafeToCheck(element)) return;
      const nextValue = value.slice(0, offset) + replacement + value.slice(offset + length);
      const cursor = offset + replacement.length;

      element.focus();
      element.value = nextValue;
      element.setSelectionRange(cursor, cursor);
      element.dispatchEvent(new Event("input", { bubbles: true }));
      element.dispatchEvent(new Event("change", { bubbles: true }));
    },
    getMatchRects: (match) => getInputMatchRects(element, match),
    getMatchText: (match) => element.value.slice(match.offset, match.offset + match.length),
  };
}

function createContentEditableAdapter(element: HTMLElement): FieldAdapter {
  return {
    element,
    kind: "contenteditable",
    getText: () => getPlainText(element),
    getCheckScope: () => getContentEditableCheckScope(element),
    applyReplacement: (offset, length, replacement) => {
      applyContentEditableReplacement(element, offset, length, replacement);
    },
    getMatchRects: (match) => {
      const range = createDomRange(element, match.offset, match.length);
      if (!range) return [];
      return Array.from(range.getClientRects());
    },
    getMatchText: (match) =>
      getPlainText(element).slice(match.offset, match.offset + match.length),
  };
}

/**
 * Replaces text at an exact offset. Avoids execCommand('insertText'), which in
 * Gmail often inserts at the caret instead of the selected range.
 */
function applyContentEditableReplacement(
  element: HTMLElement,
  offset: number,
  length: number,
  replacement: string,
): void {
  if (!isSafeToCheck(element) || !validRange(getPlainText(element), offset, length)) return;
  element.focus();

  const { text, segments } = collectTextSegments(element);
  const expected = text.slice(offset, offset + length);

  let range = createDomRangeFromSegments(segments, offset, length);

  if (range && expected && range.toString() !== expected) {
    range = findRangeByText(segments, text, expected, offset) ?? range;
  }

  if (!range && expected) {
    range = findRangeByText(segments, text, expected, offset);
  }

  if (!range) return;

  const selection = window.getSelection();
  selection?.removeAllRanges();
  selection?.addRange(range);

  // Prefer direct DOM mutation so Gmail cannot ignore our selection.
  range.deleteContents();
  const node = document.createTextNode(replacement);
  range.insertNode(node);

  // Place the caret after the replacement.
  // Keep the inserted Text attached until the caret has been positioned.
  const after = document.createRange();
  after.setStart(node, node.data.length);
  after.collapse(true);
  selection?.removeAllRanges();
  selection?.addRange(after);

  element.dispatchEvent(
    new InputEvent("input", {
      bubbles: true,
      cancelable: true,
      inputType: "insertReplacementText",
      data: replacement,
    }),
  );
}

function collectTextSegments(root: HTMLElement): { text: string; segments: TextSegment[] } {
  const segments: TextSegment[] = [];
  let text = "";

  const walker = document.createTreeWalker(root, NodeFilter.SHOW_ELEMENT | NodeFilter.SHOW_TEXT);

  let node = walker.nextNode();
  while (node) {
    if (node.nodeType === Node.TEXT_NODE) {
      const content = node.textContent ?? "";
      if (content.length > 0) {
        segments.push({
          node: node as Text,
          start: text.length,
          end: text.length + content.length,
        });
        text += content;
      }
    } else if (node instanceof HTMLElement) {
      const tag = node.tagName;
      if (tag === "BR") {
        text += "\n";
      } else if (
        (tag === "DIV" || tag === "P" || tag === "LI" || tag === "BLOCKQUOTE") &&
        text.length > 0 &&
        !text.endsWith("\n") &&
        node !== root
      ) {
        // Block boundaries in Gmail-like editors act as newlines.
        const previous = node.previousSibling;
        if (previous) {
          text += "\n";
        }
      }
    }

    node = walker.nextNode();
  }

  return { text, segments };
}

function resolveTextPosition(
  segments: TextSegment[],
  offset: number,
): { node: Text; nodeOffset: number } | null {
  if (segments.length === 0) return null;

  for (const segment of segments) {
    if (offset >= segment.start && offset < segment.end) {
      return { node: segment.node, nodeOffset: offset - segment.start };
    }
    if (offset === segment.end) {
      return { node: segment.node, nodeOffset: segment.node.textContent?.length ?? 0 };
    }
  }

  if (offset <= segments[0].start) {
    return { node: segments[0].node, nodeOffset: 0 };
  }

  const last = segments[segments.length - 1];
  return { node: last.node, nodeOffset: last.node.textContent?.length ?? 0 };
}

function createDomRangeFromSegments(
  segments: TextSegment[],
  offset: number,
  length: number,
): Range | null {
  const start = resolveTextPosition(segments, offset);
  const end = resolveTextPosition(segments, offset + length);
  if (!start || !end) return null;

  try {
    const range = document.createRange();
    range.setStart(start.node, start.nodeOffset);
    range.setEnd(end.node, end.nodeOffset);
    return range;
  } catch {
    return null;
  }
}

function createDomRange(root: HTMLElement, offset: number, length: number): Range | null {
  const { segments } = collectTextSegments(root);
  return createDomRangeFromSegments(segments, offset, length);
}

function findRangeByText(
  segments: TextSegment[],
  fullText: string,
  needle: string,
  preferredOffset: number,
): Range | null {
  if (!needle || segments.length === 0) return null;

  const occurrences: number[] = [];
  let from = 0;

  while (from <= fullText.length) {
    const index = fullText.indexOf(needle, from);
    if (index === -1) break;
    occurrences.push(index);
    from = index + Math.max(1, needle.length);
  }

  if (occurrences.length === 0) return null;

  let best = occurrences[0];
  let bestDistance = Math.abs(best - preferredOffset);
  for (const index of occurrences) {
    const distance = Math.abs(index - preferredOffset);
    if (distance < bestDistance) {
      best = index;
      bestDistance = distance;
    }
  }

  return createDomRangeFromSegments(segments, best, needle.length);
}

export interface FieldSelection {
  offset: number;
  length: number;
  rect: DOMRect;
}

export function getFieldSelection(adapter: FieldAdapter): FieldSelection | null {
  const { element, kind } = adapter;

  if (kind === "input" && (element instanceof HTMLInputElement || element instanceof HTMLTextAreaElement)) {
    const start = element.selectionStart;
    const end = element.selectionEnd;
    if (start === null || end === null || start === end) return null;

    const rects = getInputMatchRects(element, {
      offset: start,
      length: end - start,
    } as GrammarMatch);
    const rect = rects[0];
    if (!rect) return null;

    return { offset: start, length: end - start, rect };
  }

  const selection = window.getSelection();
  if (!selection || selection.isCollapsed || selection.rangeCount === 0) return null;

  const anchor = selection.anchorNode;
  if (!anchor || !element.contains(anchor)) return null;

  try {
    const range = selection.getRangeAt(0);
    const text = range.toString();
    if (!text.trim()) return null;

    const preRange = range.cloneRange();
    preRange.selectNodeContents(element);
    preRange.setEnd(range.startContainer, range.startOffset);
    const offset = preRange.toString().length;
    const length = text.length;

    const rects = Array.from(range.getClientRects());
    const rect = rects[0] ?? range.getBoundingClientRect();
    if (rect.width === 0 && rect.height === 0) return null;

    return { offset, length, rect };
  } catch {
    return null;
  }
}

function getInputMatchRects(
  element: HTMLInputElement | HTMLTextAreaElement,
  match: GrammarMatch,
): DOMRect[] {
  const mirror = document.createElement("div");
  mirror.textContent = element.value || " ";

  const style = window.getComputedStyle(element);
  const rect = element.getBoundingClientRect();

  Object.assign(mirror.style, {
    position: "fixed",
    top: `${rect.top}px`,
    left: `${rect.left}px`,
    width: `${rect.width}px`,
    height: `${rect.height}px`,
    font: style.font,
    letterSpacing: style.letterSpacing,
    lineHeight: style.lineHeight,
    padding: style.padding,
    border: style.border,
    boxSizing: style.boxSizing,
    whiteSpace: element instanceof HTMLTextAreaElement ? "pre-wrap" : "pre",
    wordWrap: "break-word",
    overflow: "hidden",
    visibility: "hidden",
    pointerEvents: "none",
    zIndex: "-1",
  });

  document.body.appendChild(mirror);

  const range = document.createRange();
  const textNode = mirror.firstChild;

  if (!textNode || textNode.nodeType !== Node.TEXT_NODE) {
    mirror.remove();
    return [];
  }

  const end = Math.min(match.offset + match.length, textNode.textContent?.length ?? 0);
  range.setStart(textNode, match.offset);
  range.setEnd(textNode, end);

  mirror.scrollTop = element.scrollTop;
  mirror.scrollLeft = element.scrollLeft;
  const rects = Array.from(range.getClientRects());
  mirror.remove();
  return rects;
}

function validRange(text: string, offset: number, length: number): boolean {
  return Number.isSafeInteger(offset) && Number.isSafeInteger(length) && offset >= 0 && length >= 0 && offset + length <= text.length;
}
