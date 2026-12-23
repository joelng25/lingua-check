import {expect,test} from 'bun:test';
import {readFile} from 'node:fs/promises';
import {Window} from 'happy-dom';
import manifest from '../src/manifest.json';

const window=new Window({url:'https://docs.google.com/document/test'});
Object.assign(globalThis,{window,location:window.location});
for(const key of ['document','HTMLElement','HTMLInputElement','HTMLTextAreaElement','Element','Event','InputEvent','Node','NodeFilter','Range','DOMRect','MutationObserver']) Object.assign(globalThis,{[key]:window[key]});
const {createFieldAdapter,isSafeToCheck}=await import('../src/content/field-adapter');
const {createGoogleDocsAdapter}=await import('../src/content/google-docs-adapter');
const {OverlayManager}=await import('../src/content/overlay');
const {localMatch}=await import('../src/engines/rules');
const {setFieldComposing}=await import('../src/content/composition');

test('Docs exposes annotations for review, rechecks privacy, and never sends replacement commands',()=>{
 document.body.innerHTML='<div class="kix-appview-editor"><div class="kix-wordview">helo</div></div>';
 const editor=document.querySelector<HTMLElement>('.kix-appview-editor')!;
 const adapter=createGoogleDocsAdapter(editor);
 expect(adapter.getText()).toBe('helo');
 expect(adapter.canApply).toBe(false);
 const messages:unknown[]=[];
 const post=window.postMessage;
 window.postMessage=((...args:any[])=>{messages.push(args);}) as any;
 adapter.applyReplacement(0,4,'hello','helo');
 expect(editor.textContent).toBe('helo'); expect(messages).toEqual([]);
 editor.setAttribute('data-private','');
 expect(adapter.getText()).toBe(''); expect(adapter.getCheckScope().text).toBe('');
 window.postMessage=post;
});
test('MAIN bridge only enables annotations and cannot accept page-forged commands or change activation',async()=>{
 await import('../src/content/gdocs-bootstrap');
 const source=await readFile('src/content/gdocs-bootstrap.ts','utf8');
 expect((window as any)._docs_annotate_canvas_by_ext).toBeTruthy();
 for(const forbidden of ['addEventListener','postMessage','userActivation','execCommand','KeyboardEvent']) expect(source).not.toContain(forbidden);
});
test('iframe support remains explicitly top-frame-only until routing and permissions are supported',()=>{
 expect(manifest.content_scripts.every(script=>script.all_frames===false)).toBe(true);
});
test('IME and sensitive shadow hosts reject direct adapter application',()=>{
 const host=document.createElement('div'); document.body.replaceChildren(host);
 const root=host.attachShadow({mode:'open'});
 const editor=document.createElement('textarea'); editor.value='helo'; root.appendChild(editor);
 const adapter=createFieldAdapter(editor)!;
 expect(adapter).not.toBe(null);
 setFieldComposing(editor,true); adapter.applyReplacement(0,4,'hello');
 expect(editor.value).toBe('helo'); expect(isSafeToCheck(editor)).toBe(false);
 setFieldComposing(editor,false);
 host.setAttribute('data-sensitive','');
 expect(isSafeToCheck(editor)).toBe(false);
 adapter.applyReplacement(0,4,'hello'); expect(editor.value).toBe('helo');
});
test('underlines are keyboard controls, suggestions form a labelled dialog, and status is announced',()=>{
 const editor=document.createElement('textarea'); editor.value='helo'; document.body.replaceChildren(editor);
 const adapter=createFieldAdapter(editor)!;
 adapter.getMatchRects=()=>[new window.DOMRect(0,0,20,20) as DOMRect];
 const overlay=new OverlayManager();
 overlay.render(adapter,[localMatch(0,4,'LOCAL_SPELLING','Revisa helo','TYPOS',['hello'])]);
 expect(document.querySelector('[role="status"]')?.textContent).toContain('1');
 const hit=document.querySelector<HTMLElement>('.lc-hit')!;
 expect(hit.tabIndex).toBe(0); expect(hit.getAttribute('role')).toBe('button');
 hit.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}));
 const dialog=document.querySelector<HTMLElement>('#lc-tooltip')!;
 expect(dialog.getAttribute('role')).toBe('dialog'); expect(dialog.getAttribute('aria-label')).toBeTruthy();
 expect(dialog.contains(document.activeElement)).toBe(true);
 dialog.dispatchEvent(new window.KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true}));
 expect(dialog.hidden).toBe(true); expect(document.activeElement).toBe(editor);
 overlay.clear();
});
test('Docs dialog explains manual editing and never offers automatic apply',()=>{
 document.body.innerHTML='<div class="kix-appview-editor"><div class="kix-wordview">helo</div></div>';
 const adapter=createGoogleDocsAdapter(document.querySelector<HTMLElement>('.kix-appview-editor')!);
 adapter.getMatchRects=()=>[];
 const overlay=new OverlayManager();
 overlay.render(adapter,[localMatch(0,4,'LOCAL_SPELLING','Revisa helo','TYPOS',['hello'])]);
 overlay.showTooltipForSelection(0,4,new window.DOMRect(0,0,20,20) as DOMRect);
 expect(document.querySelector('#lc-tooltip')?.textContent).toContain('manualmente');
 expect(document.querySelector('.lc-tooltip-apply')).toBe(null);
 expect(overlay.applySelectedSuggestion()).toBe(false); overlay.clear();
});
test('empty deferred suggestions are not requested in a recursive loop',async()=>{
 const editor=document.createElement('textarea'); editor.value='zzqx'; document.body.replaceChildren(editor);
 const adapter=createFieldAdapter(editor)!; adapter.getMatchRects=()=>[];
 const overlay=new OverlayManager(); let calls=0;
 overlay.setSuggestHandler(async()=>{calls++;return [];});
 overlay.render(adapter,[localMatch(0,4,'LOCAL_SPELLING','Unknown','TYPOS',[])]);
 overlay.showTooltipForSelection(0,4,new window.DOMRect(0,0,20,20) as DOMRect);
 await new Promise(resolve=>setTimeout(resolve,10));
 expect(calls).toBe(1); overlay.clear();
});
test('asynchronously loaded suggestions retain dialog keyboard focus',async()=>{
 const editor=document.createElement('textarea'); editor.value='helo'; document.body.replaceChildren(editor);
 const adapter=createFieldAdapter(editor)!; adapter.getMatchRects=()=>[];
 const overlay=new OverlayManager();
 let respond!:(suggestions:string[])=>void;
 overlay.setSuggestHandler(()=>new Promise(resolve=>{respond=resolve;}));
 overlay.render(adapter,[localMatch(0,4,'LOCAL_SPELLING','Unknown','TYPOS',[])]);
 overlay.showTooltipForSelection(0,4,new window.DOMRect(0,0,20,20) as DOMRect);
 document.querySelector<HTMLButtonElement>('#lc-tooltip button')?.focus();
 respond(['hello']); await new Promise(resolve=>setTimeout(resolve,10));
 expect(document.activeElement?.textContent).toBe('hello'); overlay.clear();
});
