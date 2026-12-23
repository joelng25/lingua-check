import type Typo from "typo-js";
import type {LocalLanguage} from "./types";

const MAX_SUGGESTIONS = 5;
const LETTERS: Record<LocalLanguage, readonly string[]> = {
 en: [..."abcdefghijklmnopqrstuvwxyz"],
 es: [..."abcdefghijklmnñopqrstuvwxyzáéíóúü"],
 ca: [..."abcdefghijklmnopqrstuvwxyzàèéíïòóúüç·'"],
};

interface Candidate {word: string; distance: number; accent: boolean; bag: number}

function fold(value: string): string {
 return value.normalize("NFD").replace(/\p{M}+/gu, "").normalize("NFC").toLowerCase();
}

function bagDistance(a: string, b: string): number {
 const counts = new Map<string, number>();
 for (const ch of a) counts.set(ch, (counts.get(ch) ?? 0) + 1);
 for (const ch of b) counts.set(ch, (counts.get(ch) ?? 0) - 1);
 let distance = 0;
 for (const value of counts.values()) distance += Math.abs(value);
 return distance;
}

function applyCase(original: string, suggestion: string): string {
 const letters = [...original].filter(ch => /\p{L}/u.test(ch)).join("");
 if (letters.length > 1 && letters === letters.toUpperCase() && letters !== letters.toLowerCase()) return suggestion.toUpperCase();
 if (/^\p{Lu}/u.test(original)) return suggestion.charAt(0).toUpperCase() + suggestion.slice(1);
 return suggestion;
}

function edits1(word: string, letters: readonly string[]): string[] {
 const chars = [...word];
 const n = chars.length;
 const out: string[] = [];
 for (let i = 0; i < n; i++) {
  out.push(chars.slice(0, i).concat(chars.slice(i + 1)).join(""));
  if (i < n - 1 && chars[i] !== chars[i + 1]) {
   const swapped = chars.slice();
   swapped[i] = chars[i + 1];
   swapped[i + 1] = chars[i];
   out.push(swapped.join(""));
  }
  for (const letter of letters) if (letter !== chars[i]) {
   const replaced = chars.slice();
   replaced[i] = letter;
   out.push(replaced.join(""));
  }
 }
 for (let i = 0; i <= n; i++) for (const letter of letters) out.push(chars.slice(0, i).concat(letter, chars.slice(i)).join(""));
 return out;
}

function compare(a: Candidate, b: Candidate, size: number): number {
 return Number(b.accent) - Number(a.accent) || a.distance - b.distance || a.bag - b.bag || Math.abs(a.word.length - size) - Math.abs(b.word.length - size) || a.word.localeCompare(b.word);
}

/** Local spelling suggestions: ED1, then cheap ED2, dictionary filter, max 5. */
export function suggestLocal(dictionary: Typo, original: string, language: LocalLanguage, limit = MAX_SUGGESTIONS): string[] {
 const normalized = original.normalize("NFC");
 const word = normalized.toLowerCase();
 const letters = LETTERS[language];
 const knownCache = new Map<string, boolean>();
 const isKnown = (candidate: string): boolean => {
  if (!candidate || candidate === word) return false;
  const cached = knownCache.get(candidate);
  if (cached !== undefined) return cached;
  const capped = candidate.charAt(0).toUpperCase() + candidate.slice(1);
  let known = dictionary.check(candidate);
  if (!known && capped !== candidate && /^\p{Lu}/u.test(normalized)) known = dictionary.check(capped);
  if (known && (dictionary.hasFlag(candidate, "NOSUGGEST") || dictionary.hasFlag(capped, "NOSUGGEST"))) known = false;
  knownCache.set(candidate, known);
  return known;
 };
 const describe = (candidate: string, distance: number): Candidate => ({
  word: candidate,
  distance,
  accent: fold(candidate) === fold(word),
  bag: bagDistance(fold(candidate), fold(word)),
 });

 const ed1 = [...new Set(edits1(word, letters))];
 const seen = new Set<string>([word, ...ed1]);
 const found1: Candidate[] = [];
 for (const candidate of ed1) if (isKnown(candidate)) found1.push(describe(candidate, 1));

 const found2: Candidate[] = [];
 const consider2 = (candidate: string) => {
  if (!candidate || seen.has(candidate)) return;
  seen.add(candidate);
  if (isKnown(candidate)) found2.push(describe(candidate, 2));
 };
 // ED2 via accepted ED1 forms keeps ordenaro → ordenador without a full 2-edit scan.
 const confident = found1.some(candidate => candidate.accent || candidate.bag === 0);
 if (!confident && word.length<=24) for (const mid of found1) for (const candidate of edits1(mid.word, letters)) consider2(candidate);
 if (found1.length === 0 && found2.length < limit && word.length <= 10) {
  for (const mid of ed1) for (const candidate of edits1(mid, letters)) consider2(candidate);
 }

 found1.sort((a, b) => compare(a, b, word.length));
 found2.sort((a, b) => compare(a, b, word.length));
 const picked: string[] = [];
 const push = (candidate: Candidate | undefined) => {
  if (!candidate || picked.includes(candidate.word) || picked.length >= limit) return;
  picked.push(candidate.word);
 };
 for (const candidate of found1) if (candidate.accent) push(candidate);
 for (const candidate of found2) if (candidate.accent) push(candidate);
 const reserve = found2.length > 0 && found1.filter(candidate => !candidate.accent).length >= limit ? 1 : 0;
 for (const candidate of found1) {
  if (picked.length >= limit - reserve) break;
  push(candidate);
 }
 for (const candidate of found2) push(candidate);
 for (const candidate of found1) push(candidate);
 return picked.map(candidate => applyCase(normalized, candidate).normalize("NFC"));
}
