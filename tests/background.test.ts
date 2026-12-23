import {test, expect} from 'bun:test';
let listener: (message: unknown,sender: unknown,respond: (response: any)=>void)=>boolean;
let storageListener: (changes: unknown,area: string)=>void;
let enabled=true; let calls=0;
const previousChrome=globalThis.chrome;
const previousFetch=globalThis.fetch;
Object.assign(globalThis,{chrome:{
 runtime:{onInstalled:{addListener:()=>{}},onMessage:{addListener:(fn:typeof listener)=>{listener=fn;}}},
 storage:{sync:{get:async()=>({enabled,language:'es',disabledSites:['private.example']})},onChanged:{addListener:(fn:typeof storageListener)=>{storageListener=fn;}}},
 commands:{onCommand:{addListener:()=>{}}},tabs:{onActivated:{addListener:()=>{}},onUpdated:{addListener:()=>{}},onRemoved:{addListener:()=>{}}}
}});
await import('../src/background/service-worker');
async function request(host='example.org',text='hello') {
 return new Promise<any>(resolve=>listener({type:'CHECK_TEXT',payload:{text}},{url:`https://${host}/`},resolve));
}
test('worker refuses disabled sites, global disable and oversized requests before fetch',async()=>{
 globalThis.fetch=(async()=>{calls++;return Response.json({matches:[]});}) as typeof fetch;
 try {
  expect((await request('private.example')).ok).toBe(false);
  enabled=false; expect((await request()).ok).toBe(false); enabled=true;
  expect((await request('example.org','a'.repeat(2501))).ok).toBe(false); expect(calls).toBe(0);
  expect((await request()).ok).toBe(true); expect(calls).toBe(1);
  storageListener({},'session'); expect((await request()).ok).toBe(true); expect(calls).toBe(1);
  storageListener({},'sync'); expect((await request()).ok).toBe(true); expect(calls).toBe(2);
 } finally { globalThis.fetch=previousFetch; Object.assign(globalThis,{chrome:previousChrome}); }
});
