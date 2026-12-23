import {test,expect} from 'bun:test';
import {evaluateCorpus} from '../scripts/evaluate-corpus';
test('labelled independent corpus has no precision/recall regressions in controlled cases',async()=>{
 const report=await evaluateCorpus();
 expect(report.cases).toBeGreaterThanOrEqual(300);
 expect(report.failures).toEqual([]);
 for(const lang of ['ca','es','en']) {expect(report.groups[lang].precision).toBe(1);expect(report.groups[lang].recall).toBe(1);}
},30000);
test('corpus gate counts unexpected rules as false positives, including per-rule negatives',async()=>{
 const result=await evaluateCorpus([{id:'negative',lang:'en',text:'This are good',kind:'prose'},{id:'missing',lang:'en',text:'This is good',kind:'agreement',rule:'LOCAL_EN_AGREEMENT',correction:'This are good'}]);
 expect(result.failures).toHaveLength(2);expect(result.groups['en:LOCAL_EN_AGREEMENT'].fp).toBe(1);expect(result.groups['en:LOCAL_EN_AGREEMENT'].fn).toBe(1);
});
