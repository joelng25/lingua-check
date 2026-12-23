import type {EngineResult} from "../engines/types";
let worker:Worker|undefined;
let sequence=0;
const pending=new Map<number,{resolve:(value:unknown)=>void;timer:ReturnType<typeof setTimeout>}>();
function stop(error:string):void {
 worker?.terminate();worker=undefined;
 for(const {resolve,timer} of pending.values()) {clearTimeout(timer);resolve({ok:false,error});}
 pending.clear();
}
function getWorker():Worker {
 if(worker) return worker;
 worker=new Worker(new URL("../engines/local-worker.ts",import.meta.url),{type:"module"});
 worker.onmessage=(event:MessageEvent<{id:number;ok:boolean;result?:EngineResult;error?:string}>)=>{
  const item=pending.get(event.data.id);if(!item) return;
  clearTimeout(item.timer);pending.delete(event.data.id);item.resolve(event.data);
 };
 worker.onerror=()=>stop("Local worker failed; retry checking");
 return worker;
}
chrome.runtime.onMessage.addListener((message,sender,sendResponse)=>{
 if(message?.target!=="local-engine" || (message.type!=="LOCAL_ENGINE_CHECK" && message.type!=="LOCAL_ENGINE_SUGGEST")) return false;
 if(sender.id!==chrome.runtime.id || sender.tab) return false;
 const id=++sequence;
 const timer=setTimeout(()=>stop("Local worker timeout"),20000);
 pending.set(id,{resolve:sendResponse,timer});
 try {
  if(typeof message.lang!=="string") throw new Error("Invalid local request");
  if(message.type==="LOCAL_ENGINE_SUGGEST") {
   if(typeof message.word!=="string" || message.word.length>128) throw new Error("Invalid local request");
   getWorker().postMessage({id,kind:"suggest",word:message.word,lang:message.lang,context:typeof message.context==='string'?message.context.slice(0,500):''});
  } else {
   if(typeof message.text!=="string" || message.text.length>2500) throw new Error("Invalid local request");
   getWorker().postMessage({id,text:message.text,lang:message.lang,mode:message.mode==='fixed'?'fixed':'multilingual',suggestions:message.suggestions!==false});
  }
 } catch {
  clearTimeout(timer);pending.delete(id);sendResponse({ok:false,error:"Local worker unavailable"});
 }
 return true;
});
// Clear dictionary memory and pending work when the offscreen document is destroyed.
window.addEventListener("pagehide",()=>stop("Local engine closed"));
