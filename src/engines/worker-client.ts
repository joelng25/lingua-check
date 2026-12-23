import type {CorrectionEngine,EngineResult} from "./types";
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
 async check(text:string,lang:string):Promise<EngineResult> {
  await ensureOffscreen();
  const response=await chrome.runtime.sendMessage({target:"local-engine",type:"LOCAL_ENGINE_CHECK",text,lang});
  if(!response?.ok) throw new Error(response?.error ?? "Local worker unavailable");
  return response.result;
 }
}
