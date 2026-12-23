import {CORPUS,type CorpusCase} from '../tests/fixtures/corpus';
import {LocalEngine} from '../src/engines/local';
import {mkdir,writeFile} from 'node:fs/promises';
export async function evaluateCorpus(cases:CorpusCase[]=CORPUS) {
 const engine=new LocalEngine();const failures:unknown[]=[];
 const groups:Record<string,{cases:number;tp:number;fp:number;fn:number;tn:number;precision:number|null;recall:number|null}>={};
 const observations:{sample:CorpusCase;rules:string[];detected:boolean}[]=[];
 const start=performance.now();
 for(const sample of cases) {
  const result=await engine.check(sample.text,sample.lang,{suggestions:false,mode:sample.mode??'fixed'});
  const found=result.matches.filter(match=>sample.rule?match.rule.id===sample.rule:true);
  const expected=!!sample.rule;
  let detected=found.length>0;
  if(expected&&sample.correction&&detected) {
   const match=found[0];
   const suggestions=match.replacements.length?match.replacements.map(item=>item.value):await engine.suggestWord(sample.text.slice(match.offset,match.offset+match.length),match.language??sample.lang,sample.text);
   detected=suggestions.some(value=>sample.text.slice(0,match.offset)+value+sample.text.slice(match.offset+match.length)===sample.correction);
  }
  const unrelated=sample.rule?result.matches.filter(match=>match.rule.id!==sample.rule):[];
  observations.push({sample,rules:result.matches.map(match=>match.rule.id),detected});
  const outcome=expected?(detected?'tp':'fn'):(detected?'fp':'tn');
  for(const key of [sample.lang]) {
   const group=groups[key]??={cases:0,tp:0,fp:0,fn:0,tn:0,precision:null,recall:null};group.cases++;group[outcome]++;
   // Unrelated alerts on a labelled one-error case are false positives too.
   group.fp+=unrelated.length;
  }
  if(outcome==='fp'||outcome==='fn'||unrelated.length) failures.push({id:sample.id,text:sample.text,rule:sample.rule,expected:sample.correction,outcome,matches:result.matches});
 }
 // Every rule's negative examples include all cases in that language, rather
 // than putting negatives in a separate group that would inflate precision.
 for(const lang of ['ca','es','en']) {
  const cases=observations.filter(item=>item.sample.lang===lang);
  const ruleIds=new Set(cases.flatMap(item=>[...item.rules,...(item.sample.rule?[item.sample.rule]:[])]));
  for(const rule of ruleIds) {
   const group=groups[`${lang}:${rule}`]={cases:cases.length,tp:0,fp:0,fn:0,tn:0,precision:null,recall:null};
   for(const item of cases) {
    const expected=item.sample.rule===rule;const found=item.rules.includes(rule)&&(expected?item.detected:true);
    group[expected?(found?'tp':'fn'):(found?'fp':'tn')]++;
   }
  }
 }
 for(const group of Object.values(groups)) {group.precision=group.tp+group.fp?group.tp/(group.tp+group.fp):null;group.recall=group.tp+group.fn?group.tp/(group.tp+group.fn):null;}
 return {provenance:'Original synthetic controlled examples; not a representative or human-validated corpus',cases:cases.length,elapsedMs:performance.now()-start,groups,failures};
}
if(import.meta.main) {
 const report=await evaluateCorpus();await mkdir('release',{recursive:true});await writeFile('release/corpus-report.json',JSON.stringify(report,null,2));
 console.log(JSON.stringify({cases:report.cases,elapsedMs:report.elapsedMs,groups:report.groups,failures:report.failures},null,2));
 if(report.failures.length) process.exitCode=1;
}
