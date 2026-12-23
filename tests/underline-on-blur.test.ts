import { expect, test } from 'bun:test';
import { Window } from 'happy-dom';
import { localMatch } from '../src/engines/rules';

const window = new Window({ url: 'https://www.onlinenotepad.io/' });
Object.assign(globalThis, { window, location: window.location });
for (const key of [
  'document', 'HTMLElement', 'HTMLInputElement', 'HTMLTextAreaElement', 'HTMLDivElement',
  'HTMLButtonElement', 'Element', 'Event', 'InputEvent', 'MouseEvent', 'FocusEvent', 'Node', 'NodeFilter',
  'Range', 'DOMRect', 'MutationObserver', 'getComputedStyle', 'requestAnimationFrame',
]) {
  Object.assign(globalThis, { [key]: key === 'getComputedStyle' || key === 'requestAnimationFrame'
    ? window[key].bind(window)
    : window[key] });
}

window.Range.prototype.getClientRects = function getClientRects() {
  return [new window.DOMRect(0, 0, 24, 12)] as unknown as DOMRectList;
};
window.Range.prototype.getBoundingClientRect = function getBoundingClientRect() {
  return new window.DOMRect(0, 0, 24, 12);
};

let checkDelayMs = 0;
let checkedTexts:string[]=[];
let deferredSuggestions=false;
let suggestDelayMs=0;
let runtimeListener:(message:any)=>void;

function installChrome() {
  const settings = {
    enabled: true,
    language: 'es',
    debounceMs: 400,
    disabledSites: [],
    personalDictionary: [],
    ignoredWordsBySite: {},
    ignoredRules: [],
    theme: 'system',
  };

  Object.assign(globalThis, {
    chrome: {
      runtime: {
        onMessage: { addListener(listener:(message:any)=>void) {runtimeListener=listener;} },
        sendMessage: async (message: { type?: string; payload?: { text?: string } }) => {
          if (message.type === 'CHECK_TEXT') {
            const text = message.payload?.text ?? '';
            checkedTexts.push(text);
            const respond = () => {
              const matches = [];
              const hoal = text.indexOf('Hoal');
              if (hoal >= 0) matches.push(localMatch(hoal, 4, 'LOCAL_SPELLING', 'Revisa l’ortografia.', 'TYPOS', deferredSuggestions?[]:['Hola']));
              return { ok: true, matches, detectedLanguage: { code: 'es', name: 'Spanish', confidence: 99 } };
            };
            if (checkDelayMs <= 0) return respond();
            return await new Promise((resolve) => {
              setTimeout(() => resolve(respond()), checkDelayMs);
            });
          }
          if (message.type === 'SUGGEST_WORD') {
            if(suggestDelayMs) await new Promise(resolve=>setTimeout(resolve,suggestDelayMs));
            return { ok: true, suggestions: ['Hola'] };
          }
          return { ok: true };
        },
      },
      storage: {
        local: {
          get: async () => ({ settings }),
          set: async () => {},
        },
        sync: {
          get: async () => ({}),
          remove: async () => {},
        },
        onChanged: { addListener() {} },
      },
    },
  });
}

installChrome();
await import('../src/content/index');
await new Promise((resolve) => setTimeout(resolve, 40));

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

async function waitFor(predicate: () => boolean, timeoutMs = 1500) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    if (predicate()) return;
    await new Promise((resolve) => setTimeout(resolve, 20));
  }
  throw new Error('timeout');
}

function hits() {
  return [...document.querySelectorAll('.lc-hit')] as HTMLElement[];
}

function staleCorrectedHit() {
  return hits().some((hit) => hit.dataset.offset === '0' && hit.dataset.length === '4');
}

async function openEditor(text = 'Hoal mundo') {
  checkDelayMs = 0;
  for (const node of [...document.body.querySelectorAll('[contenteditable], button')]) node.remove();
  const el = document.createElement('div');
  el.setAttribute('contenteditable', 'true');
  el.textContent = text;
  document.body.appendChild(el);
  installExecCommand(el);
  el.focus();
  el.dispatchEvent(new window.FocusEvent('focusin', { bubbles: true }));
  el.dispatchEvent(new window.FocusEvent('focus', { bubbles: true }));
  await waitFor(() => hits().length > 0);
  return el;
}

async function applyHola() {
  hits()[0]?.dispatchEvent(new window.MouseEvent('mouseenter', { bubbles: true }));
  await waitFor(() => Boolean(document.querySelector('.lc-tooltip-apply, .lc-tooltip-suggestion')));
  const button = document.querySelector('.lc-tooltip-apply, .lc-tooltip-suggestion') as HTMLButtonElement;
  button.dispatchEvent(new window.MouseEvent('mousedown', { bubbles: true, cancelable: true }));
  button.click();
}

function blurEditor(el: HTMLElement) {
  const outside = document.createElement('button');
  outside.textContent = 'fora';
  document.body.appendChild(outside);
  el.dispatchEvent(new window.FocusEvent('blur', { bubbles: false }));
  el.dispatchEvent(new window.FocusEvent('focusout', { bubbles: true }));
  outside.focus();
}

test('applying a suggestion then blurring must not keep the corrected underline', async () => {
  const el = await openEditor();
  await applyHola();
  expect(el.textContent).toContain('Hola');
  blurEditor(el);
  await new Promise((resolve) => setTimeout(resolve, 30));
  expect(el.textContent).toContain('Hola');
  expect(staleCorrectedHit()).toBe(false);
});

test('clicking outside before the recheck finishes still drops the corrected underline', async () => {
  const el = await openEditor();
  checkDelayMs = 250;
  await applyHola();
  blurEditor(el);
  expect(staleCorrectedHit()).toBe(false);
  await new Promise((resolve) => setTimeout(resolve, 320));
  expect(el.textContent).toContain('Hola');
  expect(staleCorrectedHit()).toBe(false);
});

test('a late editor text commit after apply cannot keep a stale underline on blur', async () => {
  const el = await openEditor();
  el.textContent = 'Hola mundo';
  blurEditor(el);
  await new Promise((resolve) => setTimeout(resolve, 40));
  expect(el.textContent).toBe('Hola mundo');
  expect(staleCorrectedHit()).toBe(false);
});

test('apply then switching tab, scrolling or resizing keeps overlay aligned with current text', async () => {
  const el = await openEditor();
  checkDelayMs = 200;
  await applyHola();
  blurEditor(el);

  Object.defineProperty(document, 'hidden', { configurable: true, get: () => true });
  document.dispatchEvent(new window.Event('visibilitychange'));
  expect(staleCorrectedHit()).toBe(false);

  Object.defineProperty(document, 'hidden', { configurable: true, get: () => false });
  document.dispatchEvent(new window.Event('visibilitychange'));
  window.dispatchEvent(new window.Event('scroll'));
  window.dispatchEvent(new window.Event('resize'));
  await new Promise((resolve) => setTimeout(resolve, 260));
  expect(el.textContent).toContain('Hola');
  expect(staleCorrectedHit()).toBe(false);
});

test('IME invalidates an in-flight check and suppresses checks/corrections until compositionend',async()=>{
 const el=await openEditor();
 checkDelayMs=150;
 el.dispatchEvent(new window.Event('input',{bubbles:true}));
 await new Promise(resolve=>setTimeout(resolve,420));
 const sent=checkedTexts.length;
 el.dispatchEvent(new window.CompositionEvent('compositionstart',{bubbles:true}));
 el.dispatchEvent(new window.InputEvent('input',{bubbles:true,isComposing:true,data:'Hoal'}));
 await new Promise(resolve=>setTimeout(resolve,520));
 expect(checkedTexts.length).toBe(sent);
 expect(hits()).toHaveLength(0);
 expect(el.textContent).toBe('Hoal mundo');
 checkDelayMs=0;
 el.dispatchEvent(new window.CompositionEvent('compositionend',{bubbles:true}));
 await waitFor(()=>hits().length>0);
 expect(checkedTexts.length).toBeGreaterThan(sent);
});

test('open Shadow DOM discovery handles retargeted focus and excludes private hosts',async()=>{
 const host=document.createElement('section');
 document.body.appendChild(host);
 const shadow=host.attachShadow({mode:'open'});
 const el=document.createElement('textarea'); el.value='Hoal mundo'; shadow.appendChild(el);
 await new Promise(resolve=>setTimeout(resolve,350));
 el.focus();
 el.dispatchEvent(new window.FocusEvent('focusin',{bubbles:true,composed:true}));
 el.dispatchEvent(new window.Event('input',{bubbles:true,composed:true}));
 await waitFor(()=>hits().length>0);
 const sent=checkedTexts.length;
 host.setAttribute('data-private','');
 el.value='Hoal private';
 el.dispatchEvent(new window.Event('input',{bubbles:true,composed:true}));
 await new Promise(resolve=>setTimeout(resolve,450));
 expect(checkedTexts.length).toBe(sent);
 expect(hits()).toHaveLength(0);
 host.remove();
});
test('a deferred suggestion cannot apply to another field after focus changes',async()=>{
 deferredSuggestions=true; suggestDelayMs=700;
 try {
  const first=await openEditor();
  runtimeListener({type:'APPLY_MATCH',payload:{offset:0,length:4,replacement:''}});
  const second=document.createElement('div'); second.contentEditable='true';second.textContent='Hoal mundo';
  document.body.appendChild(second);installExecCommand(second);second.focus();
  second.dispatchEvent(new window.FocusEvent('focusin',{bubbles:true}));
  second.dispatchEvent(new window.FocusEvent('focus',{bubbles:true}));
  await new Promise(resolve=>setTimeout(resolve,850));
  expect(first.textContent).toBe('Hoal mundo'); expect(second.textContent).toBe('Hoal mundo');
 } finally {deferredSuggestions=false;suggestDelayMs=0;}
});
