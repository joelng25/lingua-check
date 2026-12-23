import { expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import type { GrammarMatch } from '../src/shared/types';
import { localMatch } from '../src/engines/rules';
import { isCurrentCheck } from '../src/shared/check-version';

const window = new Window();
Object.assign(globalThis, { window });
for (const key of ['document', 'HTMLElement', 'HTMLInputElement', 'HTMLTextAreaElement', 'Event', 'InputEvent', 'Node', 'NodeFilter', 'Range', 'DOMRect']) {
  Object.assign(globalThis, { [key]: window[key] });
}

const { createFieldAdapter } = await import('../src/content/field-adapter');
const { OverlayManager } = await import('../src/content/overlay');
const {
  matchesAfterApply,
  matchesAfterIgnoreOccurrence,
  matchesAfterDroppingWord,
  matchesAfterDroppingRule,
} = await import('../src/content/overlay-matches');
const { FieldCheckGate } = await import('../src/content/check-gate');

function spelling(offset: number, length: number, suggestion: string): GrammarMatch {
  return localMatch(offset, length, 'LOCAL_SPELLING', 'Revisa l’ortografia.', 'TYPOS', [suggestion]);
}

function hitOffsets(): number[] {
  return [...document.querySelectorAll('.lc-hit')].map((hit) => Number((hit as HTMLElement).dataset.offset));
}

function editor(value: string) {
  const el = document.createElement('textarea');
  el.value = value;
  document.body.replaceChildren(el);
  const adapter = createFieldAdapter(el)!;
  adapter.getMatchRects = (match) => [new window.DOMRect(match.offset * 8, 0, match.length * 8, 12)];
  const overlay = new OverlayManager();
  return { el, adapter, overlay };
}

test('applying a suggestion removes that underline and shifts later ranges by the length change', () => {
  const { el, adapter, overlay } = editor('Hoalxx dias');
  const hoal = spelling(0, 4, 'Hello');
  const dias = spelling(7, 4, 'días');
  overlay.render(adapter, [hoal, dias]);
  expect(hitOffsets()).toEqual([0, 7]);

  adapter.applyReplacement(0, 4, 'Hello', 'Hoal');
  expect(el.value).toBe('Helloxx dias');

  const remaining = matchesAfterApply(overlay.getMatches(), hoal, 'Hello'.length);
  overlay.render(adapter, remaining);

  expect(overlay.getMatches().map((match) => ({ offset: match.offset, length: match.length }))).toEqual([
    { offset: 8, length: 4 },
  ]);
  expect(hitOffsets()).toEqual([8]);
  expect(hitOffsets()).not.toContain(0);
  overlay.clear();
});

test('same-length correction still drops the applied underline at once', () => {
  const { adapter, overlay } = editor('Hoal món');
  const hoal = spelling(0, 4, 'Hola');
  overlay.render(adapter, [hoal]);
  adapter.applyReplacement(0, 4, 'Hola', 'Hoal');
  overlay.render(adapter, matchesAfterApply(overlay.getMatches(), hoal, 4));
  expect(overlay.getMatches()).toEqual([]);
  expect(document.querySelectorAll('.lc-hit')).toHaveLength(0);
  overlay.clear();
});

test('ignore, dictionary and ignore-rule drop the underline immediately', () => {
  const { adapter, overlay } = editor('Hoal xx dias');
  const first = spelling(0, 4, 'Hola');
  const second = { ...spelling(8, 4, 'días'), rule: { id: 'OTHER', description: '', category: { id: 'TYPOS', name: 'TYPOS' } } };
  overlay.render(adapter, [first, second]);

  overlay.render(adapter, matchesAfterIgnoreOccurrence(overlay.getMatches(), first));
  expect(hitOffsets()).toEqual([8]);

  overlay.render(adapter, [first, second]);
  overlay.render(adapter, matchesAfterDroppingWord(overlay.getMatches(), adapter.getText(), 'Hoal'));
  expect(overlay.getMatches()).toEqual([second]);
  expect(hitOffsets()).toEqual([8]);

  overlay.render(adapter, [first, second]);
  overlay.render(adapter, matchesAfterDroppingRule(overlay.getMatches(), 'LOCAL_SPELLING'));
  expect(overlay.getMatches().map((match) => match.rule.id)).toEqual(['OTHER']);
  expect(hitOffsets()).toEqual([8]);
  overlay.clear();
});

test('a pending check is cancelled and an obsolete result cannot paint after apply', () => {
  const gate = new FieldCheckGate();
  const adapter = { id: 'field' };
  let pending = 0;
  const timers = {
    setTimeout: (fn: () => void, ms: number) => {
      pending = 1;
      expect(ms).toBe(400);
      return 7 as unknown as number;
    },
    clearTimeout: (id: number) => {
      expect(id).toBe(7);
      pending = 0;
    },
  };

  const scheduled = gate.schedule(adapter, 400, () => {}, timers);
  expect(scheduled).toBe(1);
  expect(pending).toBe(1);

  const afterApply = gate.beginImmediate(adapter, timers);
  expect(pending).toBe(0);
  expect(afterApply).toBe(2);
  expect(gate.isCurrent(adapter, scheduled, 'Hoal', 'Hola')).toBe(false);
  expect(isCurrentCheck(scheduled, gate.version(adapter), 'Hoal', 'Hola')).toBe(false);
  expect(gate.isCurrent(adapter, afterApply, 'Hola', 'Hola')).toBe(true);
});

test('long field recheck stays on the edited paragraph', async () => {
  const { getInputCheckScope } = await import('../src/content/paragraph-scope');
  const el = document.createElement('textarea');
  el.value = `${'hola mundo '.repeat(40)}\nHoal en aquest paragraf que es prou llarg per quedar-se aqui.\n${'adeu mon '.repeat(40)}`;
  document.body.replaceChildren(el);
  const adapter = createFieldAdapter(el)!;
  const offset = adapter.getText().indexOf('Hoal');
  adapter.applyReplacement(offset, 4, 'Hola', 'Hoal');
  const scope = getInputCheckScope(el);
  expect(adapter.getText().length).toBeGreaterThan(500);
  expect(scope.text).toContain('Hola en aquest paragraf');
  expect(scope.text).not.toContain('adeu mon');
  expect(scope.baseOffset).toBeGreaterThan(0);
});

test('immediate recheck uses the edited paragraph, not the 400 ms debounce', () => {
  const gate = new FieldCheckGate();
  const adapter = {};
  const delays: number[] = [];
  const timers = {
    setTimeout: (_fn: () => void, ms: number) => {
      delays.push(ms);
      return 1 as unknown as number;
    },
    clearTimeout: () => {},
  };
  gate.schedule(adapter, 400, () => {}, timers);
  gate.beginImmediate(adapter, timers);
  expect(delays).toEqual([400]);
});
