import type { GrammarMatch } from "../shared/types";

export function sameMatch(left: GrammarMatch, right: GrammarMatch): boolean {
  return left.offset === right.offset && left.length === right.length && left.rule.id === right.rule.id;
}

function overlaps(match: GrammarMatch, start: number, end: number): boolean {
  return match.offset < end && match.offset + match.length > start;
}

export function matchesAfterApply(
  matches: GrammarMatch[],
  applied: GrammarMatch,
  replacementLength: number,
): GrammarMatch[] {
  const delta = replacementLength - applied.length;
  const start = applied.offset;
  const end = applied.offset + applied.length;
  const next: GrammarMatch[] = [];

  for (const match of matches) {
    if (sameMatch(match, applied) || overlaps(match, start, end)) continue;
    if (match.offset >= end) next.push({ ...match, offset: match.offset + delta });
    else next.push(match);
  }

  return next;
}

export function matchesAfterIgnoreOccurrence(matches: GrammarMatch[], ignored: GrammarMatch): GrammarMatch[] {
  return matches.filter((match) => !sameMatch(match, ignored));
}

function normalizeWord(word: string): string {
  return word.normalize("NFC").replaceAll("\u2019", "'").toLowerCase();
}

export function matchesAfterDroppingWord(matches: GrammarMatch[], text: string, word: string): GrammarMatch[] {
  const target = normalizeWord(word.trim());
  if (!target) return matches;
  return matches.filter((match) => normalizeWord(text.slice(match.offset, match.offset + match.length)) !== target);
}

export function matchesAfterDroppingRule(matches: GrammarMatch[], ruleId: string): GrammarMatch[] {
  return matches.filter((match) => match.rule.id !== ruleId);
}

export function matchesFittingCurrentText(
  matches: GrammarMatch[],
  text: string,
  originals?: Map<string, string>,
): GrammarMatch[] {
  return matches.filter((match) => {
    if (match.offset < 0 || match.length < 0 || match.offset + match.length > text.length) return false;
    const slice = text.slice(match.offset, match.offset + match.length);
    const original = originals?.get(`${match.offset}:${match.length}:${match.rule.id}`);
    return original === undefined ? slice.length === match.length : slice === original;
  });
}
