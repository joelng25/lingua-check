import { expect, test } from 'bun:test';
import { Window } from 'happy-dom';

const window = new Window();
Object.assign(globalThis, { window });
for (const key of ['document', 'HTMLElement', 'HTMLInputElement', 'HTMLTextAreaElement', 'Event', 'InputEvent', 'Node', 'NodeFilter', 'Range', 'DOMRect', 'MutationObserver']) {
  Object.assign(globalThis, { [key]: window[key] });
}
const { createFieldAdapter } = await import('../src/content/field-adapter');
const { getPlainText } = await import('../src/content/paragraph-scope');

function installExecCommand(root: HTMLElement) {
  document.execCommand = ((command: string, _ui?: boolean, value?: string) => {
    if (command !== 'insertText' || typeof value !== 'string') return false;
    const selection = window.getSelection();
    if (!selection || selection.rangeCount === 0) return false;
    const range = selection.getRangeAt(0);
    range.deleteContents();
    range.insertNode(document.createTextNode(value));
    root.dispatchEvent(new window.InputEvent('input', { bubbles: true, data: value, inputType: 'insertText' }));
    return true;
  }) as typeof document.execCommand;
}

function editor(html: string) {
  const el = document.createElement('div');
  el.setAttribute('contenteditable', 'true');
  el.innerHTML = html;
  document.body.replaceChildren(el);
  installExecCommand(el);
  const adapter = createFieldAdapter(el);
  expect(adapter).not.toBe(null);
  return { el, adapter: adapter! };
}

function applyWord(adapter: NonNullable<ReturnType<typeof createFieldAdapter>>, word: string, replacement: string) {
  const text = adapter.getText();
  const offset = text.indexOf(word);
  expect(offset).toBeGreaterThanOrEqual(0);
  adapter.applyReplacement(offset, word.length, replacement, word);
  return adapter.getText();
}

test('contenteditable offsets stay aligned across paragraphs, divs, br and split text nodes', () => {
  const { el, adapter } = editor(
    '<p><span>Hello</span> <span>world</span></p><div>Hoal<br>buenos dias</div><p>Final</p>',
  );
  const text = adapter.getText();
  expect(text).toBe(getPlainText(el));
  expect(text).toContain('Hoal');
  expect(adapter.getMatchText({ offset: text.indexOf('Hoal'), length: 4 } as never)).toBe('Hoal');
});

test('applying a suggestion in a five-paragraph editor keeps the rest of the text', () => {
  const { el, adapter } = editor(
    '<p>Hello world</p><p>Hoal buenos dias</p><p>Middle stays</p><p>Cafe paragraph</p><p>Last paragraph</p>',
  );
  const before = adapter.getText();
  applyWord(adapter, 'Hoal', 'Hola');
  expect(adapter.getText()).toBe(before.replace('Hoal', 'Hola'));
  expect(el.textContent).toContain('Hello world');
  expect(el.textContent).toContain('Middle stays');
  expect(el.textContent).toContain('Last paragraph');
});

test('corrections at the start, middle and end only replace the target word', () => {
  const { adapter } = editor('<p>Hoal uno</p><p>dos teh tres</p><p>cuatro dias</p>');
  applyWord(adapter, 'Hoal', 'Hola');
  applyWord(adapter, 'teh', 'the');
  applyWord(adapter, 'dias', 'días');
  expect(adapter.getText()).toBe('Hola uno\ndos the tres\ncuatro días');
});

test('line breaks, emoji and accents survive a replacement', () => {
  const { adapter } = editor('<p>😀 Hoal</p><div>cafe<br>tambien aquí</div>');
  const before = adapter.getText();
  applyWord(adapter, 'Hoal', 'Hola');
  applyWord(adapter, 'tambien', 'también');
  expect(adapter.getText()).toBe(before.replace('Hoal', 'Hola').replace('tambien', 'también'));
  expect(adapter.getText().startsWith('😀 ')).toBe(true);
});

test('several suggestions can be applied one after another', () => {
  const { adapter } = editor('<p>Hoal</p><p>buenos dias</p><p>como estas</p><p>todo bien</p><p>teh end</p>');
  applyWord(adapter, 'Hoal', 'Hola');
  applyWord(adapter, 'dias', 'días');
  applyWord(adapter, 'teh', 'the');
  expect(adapter.getText()).toBe('Hola\nbuenos días\ncomo estas\ntodo bien\nthe end');
});

test('a rich editor that rebuilds unmanaged DOM keeps surrounding paragraphs', () => {
  const html = '<p>Hello world</p><p>Hoal buenos dias</p><p>Middle stays</p><p>Cafe paragraph</p><p>Last paragraph</p>';
  const { el, adapter } = editor(html);
  let committed = el.innerHTML;
  el.addEventListener('input', (event) => {
    const native = (event as InputEvent).inputType === 'insertText';
    if (!native) {
      el.innerHTML = committed;
      const paragraph = el.querySelectorAll('p')[1];
      if (paragraph) paragraph.innerHTML = '<br>';
      return;
    }
    committed = el.innerHTML;
  });
  applyWord(adapter, 'Hoal', 'Hola');
  expect(adapter.getText()).toContain('Hello world');
  expect(adapter.getText()).toContain('Hola buenos dias');
  expect(adapter.getText()).toContain('Last paragraph');
});

test('a stale range leaves the original text unchanged', () => {
  const { adapter } = editor('<p>Hello world</p><p>Hoal stays</p><p>Last</p>');
  const before = adapter.getText();
  adapter.applyReplacement(before.indexOf('Hoal'), 4, 'Hola', 'Hoal');
  const afterFirst = adapter.getText();
  adapter.applyReplacement(before.indexOf('Hoal'), 4, 'Hola', 'Hoal');
  expect(adapter.getText()).toBe(afterFirst);
  adapter.applyReplacement(0, 4, 'Hola', 'Hoal');
  expect(adapter.getText()).toBe(afterFirst);
});
test('a cancelled beforeinput leaves rich editor content intact',()=>{
 const {el,adapter}=editor('<b>helo</b> world');
 el.addEventListener('beforeinput',event=>event.preventDefault());
 adapter.applyReplacement(0,4,'hello','helo');
 expect(el.innerHTML).toBe('<b>helo</b> world');
});
test('host changes made during beforeinput are preserved without replacing the editor HTML',()=>{
 const {el,adapter}=editor('<b>helo</b> world');
 el.addEventListener('beforeinput',()=>{el.innerHTML='<p>host-owned state</p>';});
 adapter.applyReplacement(0,4,'hello','helo');
 expect(el.innerHTML).toBe('<p>host-owned state</p>');
});
test('a native insertion that reports false but applies once cannot cause double replacement',()=>{
 const {el,adapter}=editor('helo world');
 const native=document.execCommand;
 document.execCommand=((...args:Parameters<typeof document.execCommand>)=>{native(...args);return false;}) as typeof native;
 adapter.applyReplacement(0,4,'hello','helo');
 expect(el.textContent).toBe('hello world');
});
