import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
// Optional source root allows the same benchmark to be run against main.
const root=resolve(process.argv[2] || '.');
const {LocalEngine}=await import(pathToFileURL(resolve(root,'src/engines/local.ts')).href);
const engine=new LocalEngine(async(lang:string)=>({
 aff:await readFile(`node_modules/dictionary-${lang}/index.aff`,'utf8'),
 dic:await readFile(`node_modules/dictionary-${lang}/index.dic`,'utf8'),
}));
for(const [lang,text] of [['ca','aquest llibre'],['es','hola mundo'],['en','hello world']]) await engine.check(text,lang,{suggestions:false});
const median=(values:number[])=>[...values].sort((a,b)=>a-b)[Math.floor(values.length/2)];
const measure=async(text:string,suggestions:boolean)=>{
 const durations:number[]=[];
 let matches=0;
 for(let i=0;i<11;i++) {
  const start=performance.now();
  const result=await engine.check(text,'es',{suggestions});
  durations.push(performance.now()-start);
  matches=result.matches.filter((m:any)=>m.rule.id==='LOCAL_SPELLING').length;
 }
 return {medianMs:median(durations),maxMs:Math.max(...durations),matches,utf16:text.length};
};
const paragraph='Hoal buenos dias, como va todo? '.repeat(8);
const unknown=Array.from({length:80},(_,i)=>'zqx'+String.fromCharCode(97+Math.floor(i/26),97+i%26)).join(' ');
const long='electroencefalogràficamenx';
const start=performance.now();
const suggestions=await engine.suggestWord(long,'ca');
const longMs=performance.now()-start;
const report={runtime:process.versions.bun,sourceRoot:root,iterations:11,warmParagraph:await measure(paragraph,false),unknownWithoutSuggestions:await measure(unknown,false),unknownWithSuggestions:await measure(unknown,true),longSuggestion:{word:long,ms:longMs,suggestions}};
await mkdir('release',{recursive:true});
await writeFile(process.argv[3] || 'release/quality-benchmark.json',JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
