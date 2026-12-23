import { LocalEngine } from '../src/engines/local';
import { mkdir, writeFile } from 'node:fs/promises';
const engine = new LocalEngine();
const samples = [
 ['ca','aquest llibre'], ['ca','el el llibre'], ['ca','de el carrer'], ['ca','el amic'],
 ['ca','Hola. avui'], ['es','hola mundo'], ['es','de el libro'], ['es','Hola?'],
 ['en','hello world'], ['en','helo world'], ['en','hello  world'],
 ['en','This are good.'], ['es','La casa son bonitas.'], ['ca','La casa són boniques.'],
 ['en','I can can food.'],
] as const;
const report = [];
for(const [lang,text] of samples) {
 const start=performance.now();
 const result=await engine.check(text,lang);
 report.push({lang,text,ms:performance.now()-start,matches:result.matches.map(m=>({rule:m.rule.id,fragment:text.slice(m.offset,m.offset+m.length),suggestions:m.replacements.map(r=>r.value)}))});
}
await mkdir('release',{recursive:true});
await writeFile('release/local-samples.json',JSON.stringify(report,null,2));
console.log(JSON.stringify(report,null,2));
