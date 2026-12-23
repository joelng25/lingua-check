import {mkdir,mkdtemp,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE || 'playwright');
await mkdir('.npm-cache',{recursive:true});
const profile=await mkdtemp(resolve('.npm-cache/chrome-quality-'));
const dist=resolve('dist');
const context=await chromium.launchPersistentContext(profile,{
 executablePath:process.env.CHROME_PATH,headless:true,
 args:[`--disable-extensions-except=${dist}`,`--load-extension=${dist}`,'--disable-background-networking'],
});
context.setDefaultTimeout(10000);
const requests=[],unexpected=[],errors=[],checks=[];
const base='<!doctype html><meta charset="utf-8"><link rel="icon" href="data:,"><style>textarea,[contenteditable]{font:20px sans-serif;width:550px;min-height:100px;display:block;margin:20px}</style>';
const fixtures=new Map([
 ['https://linguacheck.test/quality',base+'<textarea id="editor"></textarea><div id="rich" contenteditable="true" role="textbox" aria-label="Rich editor"></div><section id="host"></section>'],
 ['https://mail.google.com/mail/u/0/',base+'<input name="subjectbox"><div id="editor" class="Am" contenteditable="true" g_editable="true" role="textbox" aria-label="Message body"></div>'],
 ['https://github.com/linguacheck/fixture/issues/new',base+'<textarea id="editor" name="issue[body]" aria-label="Issue body"></textarea>'],
 ['https://docs.google.com/document/d/fixture/edit',base+'<div class="kix-appview-editor"><div class="kix-wordview">helo world</div></div>'],
]);
await context.route(/^https?:/,route=>{
 const request=route.request();
 requests.push({url:request.url(),method:request.method(),body:request.postData()});
 const html=fixtures.get(request.url());
 if(html) return route.fulfill({contentType:'text/html',body:html});
 unexpected.push(request.url()); return route.abort();
});
context.on('page',page=>page.on('pageerror',error=>errors.push(error.message)));
const assert=(condition,message)=>{if(!condition) throw new Error(message);};
async function correction(page,selector='#editor') {
 const field=page.locator(selector);
 await field.fill('helo world');
 await page.locator('.lc-hit[data-offset="0"]').first().click();
 await page.getByRole('button',{name:'hello',exact:true}).click();
 await page.waitForFunction(selector=>{
  const field=document.querySelector(selector);
  return (field.value ?? field.innerText)==='hello world';
 },selector);
}
try {
 const sw=context.serviceWorkers()[0] || await context.waitForEvent('serviceworker');
 const id=new URL(sw.url()).host;
 const options=await context.newPage();
 await options.goto(`chrome-extension://${id}/src/options/index.html`);
 await options.waitForFunction(()=>document.querySelector('#debounce').value!=='');
 await options.evaluate(async()=>{
  const {settings}=await chrome.storage.local.get('settings');
  await chrome.storage.local.set({settings:{...settings,language:'en-US'}});
 });
 const page=await context.newPage();
 await page.goto('https://linguacheck.test/quality');
 await page.waitForFunction(()=>document.querySelector('#editor').spellcheck===false);
 await correction(page);
 await page.locator('#editor').press('Control+z');
 assert(await page.locator('#editor').inputValue()==='helo world','Textarea native undo');
 checks.push('textarea correction and native undo');
 await page.locator('#editor').fill('hello world');
 const rich=page.locator('#rich');
 await rich.evaluate(element=>{element.innerHTML='<b>helo</b><i> world</i>';element.focus();element.dispatchEvent(new InputEvent('input',{bubbles:true}));});
 await page.locator('.lc-hit[data-offset="0"]').first().click();
 await page.getByRole('button',{name:'hello',exact:true}).click();
 assert(await rich.innerText()==='hello world','Rich replacement');
 assert(await rich.locator('i').innerText()===' world','Rich formatting survived');
 await rich.press('Control+z');
 assert(await rich.innerText()==='helo world','Rich native undo');
 checks.push('contenteditable replacement, formatting and native undo');
 // Synthetically exercise IME events; this does not emulate an OS input method.
 await rich.dispatchEvent('compositionstart',{data:'h'});
 await rich.dispatchEvent('input',{isComposing:true,data:'h',inputType:'insertCompositionText'});
 await page.waitForTimeout(650);
 assert(await page.locator('.lc-hit').count()===0,'IME overlay must be paused');
 await rich.dispatchEvent('compositionend',{data:'helo'});
 await page.locator('.lc-hit[data-offset="0"]').first().waitFor();
 checks.push('synthetic IME composition pauses and resumes checks');
 // Keyboard and accessibility semantics in a real browser.
 const hit=page.locator('.lc-hit').first();
 await hit.focus(); await hit.press('Enter');
 await page.getByRole('dialog',{name:'Sugerencias de LinguaCheck'}).waitFor();
 const dialogTree=await page.getByRole('dialog').ariaSnapshot();
 assert(dialogTree.includes('button "hello"'),'Accessible suggestion name');
 await page.keyboard.press('Escape');
 assert(await rich.evaluate(element=>document.activeElement===element),'Keyboard focus returned');
 assert(await page.getByRole('status').count()===1,'Live status');
 checks.push('keyboard dialog, accessible names, live status and Escape focus');
 await rich.fill('hello world');
 await page.locator('#host').evaluate(host=>{
  const root=host.attachShadow({mode:'open'});
  root.innerHTML='<textarea id="shadow" style="font:20px sans-serif;width:500px;height:80px"></textarea>';
 });
 const shadow=page.locator('#host').locator('textarea');
 await shadow.fill('helo world');
 await page.locator('.lc-hit[data-offset="0"]').first().click();
 await page.getByRole('button',{name:'hello',exact:true}).click();
 assert(await shadow.inputValue()==='hello world','Open shadow correction');
 await page.locator('#host').evaluate(host=>host.setAttribute('data-private',''));
 await shadow.fill('helo secret'); await page.waitForTimeout(650);
 assert(await page.locator('.lc-hit').count()===0,'Private shadow host excluded');
 checks.push('open Shadow DOM discovery/correction and private-host exclusion');
 await page.evaluate(()=>{
  const iframe=document.createElement('iframe');iframe.id='frame';iframe.srcdoc='<textarea>helo world</textarea>';document.body.appendChild(iframe);
 });
 await page.waitForTimeout(650);
 assert(await page.frameLocator('#frame').locator('#lingua-check-overlay').count()===0,'Iframe must remain unsupported');
 checks.push('iframe exclusion (support not claimed)');
 for(const url of ['https://mail.google.com/mail/u/0/','https://github.com/linguacheck/fixture/issues/new']) {
  const fixture=await context.newPage(); await fixture.goto(url);
  await fixture.waitForFunction(()=>document.querySelector('#editor').spellcheck===false);
  await correction(fixture);
  checks.push(`${new URL(url).hostname}: local selector fixture correction (not the live service)`);
 }
 const docs=await context.newPage(); await docs.goto('https://docs.google.com/document/d/fixture/edit');
 await docs.locator('.lc-hit[data-offset="0"]').first().click();
 await docs.getByText('Google Docs: revisión sin sustitución automática. Edita el documento manualmente.').waitFor();
 assert(await docs.locator('.lc-tooltip-apply').count()===0,'No Docs automatic replacement');
 await docs.evaluate(()=>window.postMessage({source:'lingua-check',type:'replace',clientX:0,clientY:0,selectLength:100,replacement:'bad'},'*'));
 assert(await docs.locator('.kix-appview-editor').innerText()==='helo world','Forged Docs command ignored');
 checks.push('Docs annotation fixture, read-only review and ignored forged MAIN command');
 assert(unexpected.length===0,'Unexpected HTTP requests');
 assert(requests.every(request=>request.method==='GET' && request.body===null && fixtures.has(request.url)),'HTTP carried unexpected data');
 assert(errors.length===0,'Page errors');
 const report={browser:context.browser().version(),checks,requests,unexpected,errors,dialogTree,limitations:['Gmail/GitHub/Docs use intercepted local fixtures, not authenticated live services','IME events are synthetic; no OS IME or screen reader was operated','No closed Shadow DOM or general iframe support']};
 await mkdir('release',{recursive:true}); await writeFile('release/quality-browser.json',JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,2));
} catch(error) {
 console.error({checks,requests,unexpected,errors}); throw error;
} finally {await context.close();}
