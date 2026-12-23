import {test, expect} from 'bun:test';
import {setPanelStateForTab, clearPanelStateForTab, getPanelStateForTab, createPanelState} from '../src/shared/panel-state';
test('concurrent panel updates and removal preserve the other tab',async()=>{
 const previous=globalThis.chrome; let stored: Record<string,unknown>={};
 Object.assign(globalThis,{chrome:{storage:{session:{
  get:async()=>structuredClone(stored),
  set:async(data:Record<string,unknown>)=>{await new Promise(r=>setTimeout(r,1));stored=structuredClone(data);}
 }}}});
 try {
  await Promise.all([setPanelStateForTab(1,createPanelState(1,'one','first',[])),setPanelStateForTab(2,createPanelState(2,'two','second',[]))]);
  expect((await getPanelStateForTab(1))?.hostname).toBe('one');
  expect((await getPanelStateForTab(2))?.hostname).toBe('two');
  await Promise.all([clearPanelStateForTab(1),setPanelStateForTab(2,createPanelState(2,'two','updated',[]))]);
  expect(await getPanelStateForTab(1)).toBe(null); expect((await getPanelStateForTab(2))?.textPreview).toBe('updated');
 } finally {Object.assign(globalThis,{chrome:previous});}
});
