import { expect, test } from 'bun:test';
import { LocalEngine } from '../src/engines/local';

const engine = new LocalEngine();

async function spelling(text: string, lang: 'ca' | 'es' | 'en') {
  const result = await engine.check(text, lang);
  return result.matches.filter(match => match.rule.id === 'LOCAL_SPELLING');
}

async function suggestionsFor(word: string, lang: 'ca' | 'es' | 'en') {
  const matches = await spelling(word, lang);
  expect(matches).toHaveLength(1);
  expect(matches[0].offset).toBe(0);
  expect(matches[0].length).toBe(word.length);
  expect(matches[0].replacements.length).toBeLessThanOrEqual(5);
  return matches[0].replacements.map(item => item.value);
}

test('Spanish Hoal/hoal suggest Hola/hola first and keep original capitalization', async () => {
  expect((await suggestionsFor('hoal', 'es'))[0]).toBe('hola');
  expect((await suggestionsFor('Hoal', 'es'))[0]).toBe('Hola');
  expect((await suggestionsFor('HOAL', 'es'))[0]).toBe('HOLA');
}, 20000);

test('Spanish accent errors put the accented dictionary form first', async () => {
  expect((await suggestionsFor('dias', 'es'))[0]).toBe('días');
  expect((await suggestionsFor('tambien', 'es'))[0]).toBe('también');
}, 20000);

test('English transposition teh suggests the first', async () => {
  expect((await suggestionsFor('teh', 'en'))[0]).toBe('the');
}, 20000);

test('Catalan missing accents are suggested first when the dictionary rejects the typed form', async () => {
  expect((await suggestionsFor('informacio', 'ca'))[0]).toBe('informació');
  expect((await suggestionsFor('catala', 'ca'))[0]).toBe('català');
  expect((await suggestionsFor('perque', 'ca'))[0]).toBe('perquè');
}, 20000);

test('Catalan gracies suggests gràcies even though Hunspell admits a rare verb form', async () => {
  expect((await suggestionsFor('gracies', 'ca'))[0]).toBe('gràcies');
  expect(await spelling('gràcies', 'ca')).toEqual([]);
}, 20000);

test('edit distance 2 still suggests ordenador for ordenaro', async () => {
  expect(await suggestionsFor('ordenaro', 'es')).toContain('ordenador');
}, 20000);

test('correct words in ca/es/en are not marked', async () => {
  for (const [lang, text] of [
    ['es', 'Hola buenos días, cómo va todo?'],
    ['es', 'hola también ordenador'],
    ['ca', 'hola gràcies informació català'],
    ['en', 'the hello world'],
  ] as const) {
    expect(await spelling(text, lang)).toEqual([]);
  }
}, 20000);

test('the reported Spanish sentence marks Hoal and dias with useful first suggestions', async () => {
  const text = 'Hoal buenos dias, como va todo?';
  const matches = await spelling(text, 'es');
  const byWord = Object.fromEntries(matches.map(match => [text.slice(match.offset, match.offset + match.length), match.replacements.map(item => item.value)]));
  expect(byWord.Hoal?.[0]).toBe('Hola');
  expect(byWord.dias?.[0]).toBe('días');
  expect(Object.keys(byWord).sort()).toEqual(['Hoal', 'dias']);
}, 20000);

test('NFD accents still match NFC dictionary forms and suggestions stay NFC', async () => {
  expect(await spelling('cafe\u0301', 'es')).toEqual([]);
  expect(await spelling('di\u0301as', 'es')).toEqual([]);
  const mixed = await spelling('tambien', 'es');
  expect(mixed[0].replacements[0].value).toBe('también');
  expect(mixed[0].replacements[0].value).toBe(mixed[0].replacements[0].value.normalize('NFC'));
}, 20000);

test('fifty misspelled words are suggested in under 200 ms after dictionaries are warm', async () => {
  await engine.check('hola también', 'es');
  const typos = ['hoal', 'dias', 'tambien', 'Hoal', 'Dias', 'Tambien', 'ordenadorr', 'españoll', 'mucjos', 'qeu'];
  const start = performance.now();
  let marked = 0;
  for (let i = 0; i < 50; i++) {
    const result = await engine.check(typos[i % typos.length], 'es');
    marked += result.matches.filter(match => match.rule.id === 'LOCAL_SPELLING').length;
  }
  const elapsed = performance.now() - start;
  expect(marked).toBe(50);
  expect(elapsed).toBeLessThan(200);
}, 20000);
