import {mkdir,mkdtemp,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url);
const {chromium}=require(process.env.PLAYWRIGHT_MODULE||'playwright');
await mkdir('.npm-cache',{recursive:true});
const profile=await mkdtemp(resolve('.npm-cache/live-editor-probe-'));
const context=await chromium.launchPersistentContext(profile,{executablePath:process.env.CHROME_PATH,headless:true,args:[`--disable-extensions-except=${resolve('dist')}`,`--load-extension=${resolve('dist')}`,'--disable-background-networking']});
// Read-only entry-point probes. No credentials, account/session import, user text,
// synthetic messages or form submissions. A login page is a blocked editor, not
// evidence that correction works on the authenticated application.
await context.route(/^https?:/,route=>route.request().method()==='GET'?route.continue():route.abort());
const observations=[];
try {
 for(const [service,url] of [['GitHub','https://github.com/joelng25/lingua-check/issues/new'],['Gmail','https://mail.google.com/mail/u/0/'],['Google Docs','https://docs.google.com/document/u/0/create']]) {
  const page=await context.newPage();
  try {
   await page.goto(url,{waitUntil:'domcontentloaded',timeout:20000});
   const title=await page.title();const finalUrl=new URL(page.url());
   const signIn=/accounts\.google\.|\/login|\/signin/.test(page.url())||await page.locator('input[type="password"]').count()>0;
   observations.push({service,requestedUrl:url,finalOrigin:finalUrl.origin,finalPath:finalUrl.pathname,title,status:signIn?'blocked-by-sign-in':'entry-page-only',editorCorrectionTested:false,reason:signIn?'No authenticated test account in the isolated profile':'Only read-only entry point observed; no text was entered'});
  } catch(error) {observations.push({service,requestedUrl:url,status:'navigation-failed',editorCorrectionTested:false,reason:String(error.message).split('\n')[0]});}
  await page.close();
 }
 const report={browser:context.browser().version(),observations,credentialsUsed:false,textEntered:false,formsSubmitted:false,scope:'Read-only live entry points; authenticated editor checks require a manual test session'};
 await mkdir('release',{recursive:true});await writeFile('release/live-editor-report.json',JSON.stringify(report,null,2));console.log(JSON.stringify(report,null,2));
} finally {await context.close();}
