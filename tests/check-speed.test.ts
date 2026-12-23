import { expect, test } from 'bun:test';
import { LocalEngine } from '../src/engines/local';
import { extractParagraphScope } from '../src/content/paragraph-scope';

function words(count: number) {
  const base = ['hola', 'mundo', 'casa', 'libro', 'tiempo', 'amigo', 'ciudad', 'trabajo'];
  return Array.from({ length: count }, (_, i) => (i % 17 === 0 ? 'hoal' : base[i % base.length])).join(' ');
}

test('warm checks of a normal paragraph underline without waiting for suggestions', async () => {
  const engine = new LocalEngine();
  await engine.check('hola mundo', 'es');
  const text = 'Hoal buenos dias, como va todo? '.repeat(8).slice(0, 400);
  const start = performance.now();
  const result = await engine.check(text, 'es', { suggestions: false });
  const elapsed = performance.now() - start;
  expect(result.matches.some(match => match.rule.id === 'LOCAL_SPELLING')).toBe(true);
  expect(result.matches.filter(match => match.rule.id === 'LOCAL_SPELLING').every(match => match.replacements.length === 0)).toBe(true);
  expect(elapsed).toBeLessThan(300);
}, 20000);

test('a 5000-word document is scoped and checked in under 1 s when dictionaries are warm', async () => {
  const engine = new LocalEngine();
  await engine.check('hola mundo', 'es');
  const full = words(5000);
  const start = performance.now();
  const scope = extractParagraphScope(full, Math.min(full.length, 400));
  const clipped = scope.text.slice(0, 2500);
  const result = await engine.check(clipped, 'es', { suggestions: false });
  const suggestions = await engine.suggestWord('hoal', 'es');
  const elapsed = performance.now() - start;
  expect(full.length).toBeGreaterThan(2500);
  expect(clipped.length).toBeLessThanOrEqual(2500);
  expect(result.matches.length).toBeGreaterThan(0);
  expect(suggestions[0]).toBe('hola');
  expect(elapsed).toBeLessThan(1000);
}, 20000);

test('cached words stay known across checks and suggestions load on demand', async () => {
  const engine = new LocalEngine();
  const first = await engine.check('Hoal buenos dias', 'es', { suggestions: false });
  const spelling = first.matches.find(match => match.rule.id === 'LOCAL_SPELLING')!;
  expect(spelling.replacements).toEqual([]);
  expect((await engine.suggestWord('Hoal', 'es'))[0]).toBe('Hola');
  const second = await engine.check('Hoal buenos dias', 'es', { suggestions: false });
  expect(second.matches.map(match => match.offset)).toEqual(first.matches.map(match => match.offset));
}, 20000);
