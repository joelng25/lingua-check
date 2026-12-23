import { expect, test } from 'bun:test';
import { checkBasicRules } from '../src/engines/rules';
import { detectLocalLanguage, resolveLocalLanguage } from '../src/engines/detect-language';
import { LocalEngine } from '../src/engines/local';

const rule = (text: string, lang: 'ca' | 'es' | 'en', id: string) => checkBasicRules(text, lang).filter(m => m.rule.id === id);

test('repeated words respect punctuation, lines and UTF-16 offsets', () => {
  const [match] = rule('😀 el el', 'ca', 'LOCAL_REPEATED_WORD');
  expect([match.offset, match.length, match.replacements[0].value]).toEqual([3, 5, 'el']);
  expect(rule('El el', 'ca', 'LOCAL_REPEATED_WORD')).toHaveLength(1);
  expect(rule('el, el\nel', 'ca', 'LOCAL_REPEATED_WORD')).toEqual([]);
});
test('double spaces preserve indentation', () => {
  const [match] = rule('  hello  world\n  hello', 'en', 'LOCAL_DOUBLE_SPACE');
  expect(match.offset).toBe(7);
  expect(match.length).toBe(2);
  expect(match.replacements[0].value).toBe(' ');
});
test('sentence capitalization is a narrow suggestion; common abbreviations are excluded', () => {
  const [match] = rule('Hola. avui', 'ca', 'LOCAL_SENTENCE_CASE');
  expect(match.offset).toBe(6);
  expect(match.replacements[0].value).toBe('A');
  expect(rule('Dr. smith. Hello', 'en', 'LOCAL_SENTENCE_CASE')).toEqual([]);
});
test('Spanish opening punctuation uses an insertion range, with positive and negative examples', () => {
  for (const [text, replacement] of [['Hola?', '¿'], ['Hola!', '¡']]) {
    const [match] = rule(text, 'es', 'LOCAL_ES_OPENING_SIGN');
    expect([match.offset, match.length, match.replacements[0].value]).toEqual([0, 0, replacement]);
  }
  expect(rule('¿Hola? ¡Hola!', 'es', 'LOCAL_ES_OPENING_SIGN')).toEqual([]);
  expect(rule('Hello?', 'en', 'LOCAL_ES_OPENING_SIGN')).toEqual([]);
});
test('Catalan contractions preserve initial case and avoid proper-name El', () => {
  const matches = rule('De el carrer, a el parc, per el camí', 'ca', 'LOCAL_CA_CONTRACTION');
  expect(matches.map(m => m.replacements[0].value)).toEqual(['Del', 'al', 'pel']);
  expect(rule('de El Salvador', 'ca', 'LOCAL_CA_CONTRACTION')).toEqual([]);
});
test('Spanish contractions include a el and preserve proper-name exceptions', () => {
  expect(rule('de el libro', 'es', 'LOCAL_ES_CONTRACTION')[0].replacements[0].value).toBe('del');
  expect(rule('a el libro', 'es', 'LOCAL_ES_CONTRACTION')[0].replacements[0].value).toBe('al');
  expect(rule('de él, de El Salvador, a El Salvador', 'es', 'LOCAL_ES_CONTRACTION')).toEqual([]);
});
test('Catalan apostrophes retain the original masculine nouns and exceptions', () => {
  expect(rule('el amic, de avi, El home, de arbre', 'ca', 'LOCAL_CA_APOSTROPHE').map(m => m.replacements[0].value))
    .toEqual(["l'amic", "d'avi", "L'home", "d'arbre"]);
  expect(rule('la universitat, el llibre', 'ca', 'LOCAL_CA_APOSTROPHE')).toEqual([]);
});
test('local language heuristics and explicit selection have deterministic fallback', () => {
  expect(detectLocalLanguage('aquest llibre amb els amics')).toBe('ca');
  expect(detectLocalLanguage('hola con los amigos')).toBe('es');
  expect(detectLocalLanguage('this is the book')).toBe('en');
  expect(detectLocalLanguage('xyz')).toBe('en');
  expect(resolveLocalLanguage('hola', 'en-US')).toBe('en');
  expect(() => resolveLocalLanguage('bonjour', 'fr')).toThrow();
});
test('dictionaries are lazy, reused, and retried after failure', async () => {
  let calls = 0;
  const engine = new LocalEngine(async () => {
    if (++calls === 1) throw new Error('load failed');
    return { aff: 'SET UTF-8\n', dic: '1\nhello\n' };
  });
  expect((await engine.check(' ', 'en')).matches).toEqual([]);
  expect(calls).toBe(0);
  await expect(engine.check('hello', 'en')).rejects.toThrow('load failed');
  expect((await engine.check('hello', 'en')).matches).toEqual([]);
  expect((await engine.check('hello', 'en')).matches).toEqual([]);
  expect(calls).toBe(2);
  await expect(engine.check('a'.repeat(2501), 'en')).rejects.toThrow('2500');
});
test('real bundled dictionaries check ca/es/en and preserve emoji and combining-mark offsets', async () => {
  const engine = new LocalEngine();
  for (const [lang, text] of [['ca', 'aquest llibre'], ['es', 'hola mundo'], ['en', 'hello world']]) {
    expect((await engine.check(text, lang)).matches).toEqual([]);
  }
  const result = await engine.check('😀 helo', 'en');
  const spelling = result.matches.find(m => m.rule.id === 'LOCAL_SPELLING')!;
  expect([spelling.offset, spelling.length]).toEqual([3, 4]);
  expect(spelling.replacements.map(r => r.value)).toContain('hello');
  expect((await engine.check('cafe\u0301', 'es')).matches).toEqual([]);
}, 20000);
