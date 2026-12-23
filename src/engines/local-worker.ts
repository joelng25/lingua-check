import {LocalEngine} from "./local";
const engine=new LocalEngine();
let latestCheck=0;
// A worker handles one scope at a time; it never fetches dictionary data or user text.
self.onmessage=async(event:MessageEvent)=>{
 const {id,text,lang,word,suggestions,kind,mode,context}=event.data ?? {};
 try {
  if(typeof lang!=="string") throw new Error("Invalid local request");
  if(kind==="suggest") {
   if(typeof word!=="string" || word.length>128) throw new Error("Invalid local request");
   const result=await engine.suggestWord(word,lang,typeof context==='string'?context.slice(0,500):'');
   self.postMessage({id,ok:true,result});
   return;
  }
  if(typeof text!=="string" || text.length>2500) throw new Error("Invalid local request");
  const generation=++latestCheck;
  const result=await engine.check(text,lang,{suggestions:suggestions!==false,mode:mode==='fixed'?'fixed':'multilingual'});
  if(generation!==latestCheck) {
   self.postMessage({id,ok:false,error:"Stale local check"});
   return;
  }
  self.postMessage({id,ok:true,result});
 } catch(error) {self.postMessage({id,ok:false,error:error instanceof Error ? error.message : "Local engine error"});}
};
