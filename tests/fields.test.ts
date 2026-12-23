import { test, expect } from 'bun:test';
import { Window } from 'happy-dom';
const window = new Window();
Object.assign(globalThis,{window});
for (const key of ['document','HTMLElement','HTMLInputElement','HTMLTextAreaElement','Event','InputEvent','Node','NodeFilter','Range','DOMRect']) Object.assign(globalThis,{[key]:window[key]});
const { isSafeToCheck, createFieldAdapter, getEditableFields } = await import('../src/content/field-adapter');
test('sensitive inputs are not checked',()=>{
 for(const type of ['password','email','url','search']) {const el=document.createElement('input');el.type=type;expect(isSafeToCheck(el)).toBe(false);expect(createFieldAdapter(el)).toBe(null);}
});
test('private custom editor is excluded',()=>{const el=document.createElement('div');el.setAttribute('contenteditable','true');el.setAttribute('data-private','');expect(isSafeToCheck(el)).toBe(false);});
test('payment and codes excluded',()=>{for(const value of ['cc-number','current-password','one-time-code']){const el=document.createElement('input');el.setAttribute('autocomplete',value);expect(isSafeToCheck(el)).toBe(false);}});
test('normal textarea replacement',()=>{const el=document.createElement('textarea');el.value='helo world';const adapter=createFieldAdapter(el);adapter?.applyReplacement(0,4,'hello');expect(el.value).toBe('hello world');});
test('discovery filters sensitive fields',()=>{document.body.innerHTML='<input type="password"><input type="text"><textarea data-sensitive></textarea><textarea></textarea>';expect(getEditableFields().length).toBe(2);});


test('bank and readonly fields are excluded', () => {
 for (const name of ['iban','bank_account','card_number','cvv']) {
  const el=document.createElement('input'); el.name=name; expect(isSafeToCheck(el)).toBe(false);
 }
 const el=document.createElement('textarea'); el.readOnly=true; expect(createFieldAdapter(el)).toBe(null);
});
test('private descendants exclude the whole rich editor', () => {
 const el=document.createElement('div'); el.innerHTML='<span data-private>secret</span>';
 expect(isSafeToCheck(el)).toBe(false);
});
test('invalid replacement ranges leave text intact', () => {
 const el=document.createElement('textarea'); el.value='hello';
 for (const [offset,length] of [[-1,2],[0,20],[1.5,2],[0,-1]]) createFieldAdapter(el)?.applyReplacement(offset,length,'X');
 expect(el.value).toBe('hello');
});
test('replacement sets cursor and sends input', () => {
 const el=document.createElement('textarea'); el.value='helo world'; let inputs=0;
 el.addEventListener('input',()=>inputs++); createFieldAdapter(el)?.applyReplacement(0,4,'hello');
 expect(el.selectionStart).toBe(5); expect(inputs).toBe(1);
});
test('custom adapter discovery rejects private editors', async () => {
 const {queryFields}=await import('../src/content/sites/types');
 const root=document.createElement('div'); root.innerHTML='<div role="textbox" data-private></div><div role="textbox"></div>';
 expect(queryFields(root,['[role="textbox"]'],[])).toHaveLength(1);
});

test('rich editor correction keeps caret in the live document', () => {
 const el=document.createElement('div'); el.contentEditable='true'; el.innerHTML='prefix <b>helo</b> suffix'; document.body.replaceChildren(el);
 const adapter=createFieldAdapter(el); expect(adapter).not.toBe(null);
 adapter?.applyReplacement(7,4,'hello'); expect(el.textContent).toBe('prefix hello suffix');
 expect(el.contains(window.getSelection()?.anchorNode ?? null)).toBe(true);
});
test('tooltip renders unknown category as text, never markup', async () => {
 const {OverlayManager}=await import('../src/content/overlay');
 const el=document.createElement('textarea'); el.value='word'; document.body.replaceChildren(el);
 const adapter=createFieldAdapter(el)!; adapter.getMatchRects=()=>[];
 const overlay=new OverlayManager(); overlay.render(adapter,[{offset:0,length:4,message:'test',shortMessage:'',replacements:[],rule:{id:'TEST',description:'',category:{id:'UNTRUSTED',name:'<img src=x onerror=alert(1)>'}}}]);
 overlay.showTooltipForSelection(0,4,new window.DOMRect(0,0,10,10));
 expect(document.querySelector('#lc-tooltip img')).toBe(null);
 expect(document.querySelector('#lc-tooltip')?.textContent).toContain('<img'); overlay.clear();
});

test('underline mouse interaction preserves editor focus and the correction stays available', async () => {
 const {OverlayManager}=await import('../src/content/overlay');
 const el=document.createElement('textarea'); el.value='helo'; document.body.replaceChildren(el);
 const adapter=createFieldAdapter(el)!; adapter.getMatchRects=()=>[new window.DOMRect(0,0,20,12)];
 const overlay=new OverlayManager(); overlay.render(adapter,[{offset:0,length:4,message:'test',shortMessage:'',replacements:[{value:'hello'}],rule:{id:'LOCAL_SPELLING',description:'',category:{id:'TYPOS',name:'Spelling'}}}]);
 const event=new window.MouseEvent('mousedown',{cancelable:true,bubbles:true});
 document.querySelector('.lc-hit')!.dispatchEvent(event);
 expect(event.defaultPrevented).toBe(true);
 expect(overlay.getMatches()).toHaveLength(1);
 overlay.clear();
});

test('zero-length punctuation corrections insert at UTF-16 boundaries', () => {
 const el=document.createElement('textarea');el.value='Hola?';
 createFieldAdapter(el)?.applyReplacement(0,0,'¿');
 expect(el.value).toBe('¿Hola?');
});
