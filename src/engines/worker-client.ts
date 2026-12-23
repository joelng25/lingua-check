import type {CorrectionEngine,EngineResult} from "./types";
import type {LanguageMode} from './language-segments';
let creating:Promise<void>|undefined;
async function ensureOffscreen():Promise<void> {
 if(creating) return creating;
 creating=(async()=>{
  const contexts=await chrome.runtime.getContexts({contextTypes:[chrome.runtime.ContextType.OFFSCREEN_DOCUMENT]});
  if(!contexts.length) await chrome.offscreen.createDocument({url:"src/offscreen/index.html",reasons:[chrome.offscreen.Reason.WORKERS],justification:"Run the offline spelling engine in a dedicated worker"});
 })();
 try {await creating;} finally {creating=undefined;}
}
export class WorkerEngine implements CorrectionEngine {
 async check(text:string,lang:string,options?:{mode?:LanguageMode}):Promise<EngineResult> {
  await ensureOffscreen();
  const response=await chrome.runtime.sendMessage({target:"local-engine",type:"LOCAL_ENGINE_CHECK",text,lang,mode:options?.mode??'multilingual',suggestions:false});
  if(!response?.ok) throw new Error(response?.error ?? "Local worker unavailable");
  return response.result;
 }
 async suggest(word:string,lang:string,context=''):Promise<string[]> {
  await ensureOffscreen();
  const response=await chrome.runtime.sendMessage({target:"local-engine",type:"LOCAL_ENGINE_SUGGEST",word,lang,context:context.slice(0,500)});
  if(!response?.ok) throw new Error(response?.error ?? "Local worker unavailable");
  return Array.isArray(response.result) ? response.result.filter((item:unknown)=>typeof item==="string") : [];
 }
}
