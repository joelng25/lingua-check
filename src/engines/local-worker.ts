import {LocalEngine} from "./local";
const engine=new LocalEngine();
// A worker handles one scope at a time; it never fetches dictionary data or user text.
self.onmessage=async(event:MessageEvent)=>{
 const {id,text,lang}=event.data ?? {};
 try {
  if(typeof text!=="string" || text.length>2500 || typeof lang!=="string") throw new Error("Invalid local request");
  const result=await engine.check(text,lang);
  self.postMessage({id,ok:true,result});
 } catch(error) {self.postMessage({id,ok:false,error:error instanceof Error ? error.message : "Local engine error"});}
};
