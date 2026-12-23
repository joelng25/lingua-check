import { expect, test } from 'bun:test';
import { localMatch } from '../src/engines/rules';
import { matchesFittingCurrentText } from '../src/content/overlay-matches';

test('matches that no longer equal the original word are dropped from the overlay', () => {
  const hoal = localMatch(0, 4, 'LOCAL_SPELLING', 'Revisa l’ortografia.', 'TYPOS', ['Hola']);
  const originals = new Map([['0:4:LOCAL_SPELLING', 'Hoal']]);
  expect(matchesFittingCurrentText([hoal], 'Hola mundo', originals)).toEqual([]);
  expect(matchesFittingCurrentText([hoal], 'Hoal mundo', originals)).toEqual([hoal]);
});
