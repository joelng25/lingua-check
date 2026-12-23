import { expect, test } from 'bun:test';
import { filterMatches } from '../src/shared/match-filters';
import { localMatch } from '../src/engines/rules';

test('personal and site-word filters normalize combining accents and apostrophe style', () => {
  const text = "cafe\u0301 l’ami";
  const matches = [localMatch(0, 5, 'LOCAL_SPELLING', '', 'TYPOS', []), localMatch(6, 5, 'LOCAL_SPELLING', '', 'TYPOS', [])];
  expect(filterMatches(matches, text, { personalDictionary: ['café', "l'ami"], ignoredRules: [], ignoredOccurrences: new Set() })).toEqual([]);
});
