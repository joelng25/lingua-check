import {expect,test} from 'bun:test';
import Typo from 'typo-js';
import {readFile} from 'node:fs/promises';
import {checkBasicRules} from '../src/engines/rules';
import {LocalEngine} from '../src/engines/local';
import {detectLocalLanguage,resolveLocalLanguage} from '../src/engines/detect-language';
import {restoreDictionary,decompressSnapshot} from '../src/engines/dictionary-snapshot';
import {compressed} from '../generated/dictionaries/ca';

const engine=new LocalEngine();
const agreement=(text:string,lang:'ca'|'es'|'en')=>checkBasicRules(text,lang).filter(m=>m.rule.id.endsWith('_AGREEMENT'));
test('agreement corrects the requested sentences with UTF-16 ranges',()=>{
 for(const [lang,text,wanted] of [
  ['es','La casa son bonitas','La casa es bonita'],
  ['ca','La casa són boniques','La casa és bonica'],
  ['en','This are good','This is good'],
  ['es','Los casas es bonito','Las casas son bonitas'],
  ['ca','Els cases és bonic','Les cases són boniques'],
  ['es','Un libro roja','Un libro rojo'],
  ['ca','Una taula vermell','Una taula vermella'],
  ['en','These house is good','This house is good'],
 ] as const) {
  const input='😀 '+text;
  const matches=agreement(input,lang);
  expect(matches).toHaveLength(1);
  const m=matches[0];
  expect(input.slice(0,m.offset)+m.replacements[0].value+input.slice(m.offset+m.length)).toBe('😀 '+wanted);
 }
});
test('agreement abstains on correct phrases, unknown nouns, invariant adjectives and separated clauses',()=>{
 for(const [lang,text] of [
  ['es','La casa es bonita. Las casas son bonitas. El libro es rojo. Un coche nuevo.'],
  ['ca','La casa és bonica. Les cases són boniques. El llibre és vermell. Un cotxe nou.'],
  ['en','This is good. These are good. Those books are good. That house is good.'],
  ['es','La mano es bonita. El día es bueno. La casa grande. La casa, son bonitas las flores.'],
  ['ca','El problema és petit. La mà és bonica. La casa gran. La casa, són boniques les flors.'],
  ['ca','La casa i el cotxe són bonics. El color de la casa és bonic.'],
  ['es','La casa y el libro son bonitos. El color de la casa es bonito. La casa son cuatro paredes.'],
  ['en','This book and that house are good. The color of these books is good.'],
 ] as const) expect(agreement(text,lang)).toEqual([]);
});
test('expanded apostrophes and contractions avoid stress and consonantal i exceptions',()=>{
 const matches=checkBasicRules('el ordinador, la escola, la illa, de universitat, de història, de els llibres, a els parcs, per els camins, ca el metge, ca en Joan, de el amic','ca');
 expect(matches.map(m=>m.replacements[0].value)).toEqual(["l'ordinador","l'escola","l'illa","d'universitat","d'història","dels","als","pels","cal","can","de l'amic"]);
 expect(checkBasicRules('De el amic','ca')[0].replacements[0].value).toBe("De l'amic");
 for(const text of ["la universitat, la història, la idea, el iogurt, de ioga, la hiena", "l'escola, l'home, d'aigua, dels amics, al parc",'de El Salvador, la UNESCO, el aeroportuari']) {
  expect(checkBasicRules(text,'ca').filter(m=>/APOSTROPHE|CONTRACTION/.test(m.rule.id))).toEqual([]);
 }
});
test('gracies has a stable accent suggestion, including deferred and capitalized suggestions',async()=>{
 for(const [word,suggestion] of [['gracies','gràcies'],['Gracies','Gràcies'],['GRACIES','GRÀCIES']]) {
  const matches=(await engine.check(word,'ca',{suggestions:false})).matches;
  expect(matches.filter(m=>m.rule.id==='LOCAL_SPELLING')).toHaveLength(1);
  expect((await engine.suggestWord(word,'ca'))[0]).toBe(suggestion);
 }
 expect((await engine.check('gràcies','ca')).matches).toEqual([]);
},20000);
test('short and mixed language evidence respects ambiguity and manual selection',()=>{
 expect(detectLocalLanguage('hello','ca')).toBe('en');
 expect(detectLocalLanguage('gràcies','en')).toBe('ca');
 expect(detectLocalLanguage('gracies','en')).toBe('ca');
 expect(detectLocalLanguage('hola','ca')).toBe('es');
 for(const text of ['casa','a','the','hello gràcies','book llibre','the the the']) expect(detectLocalLanguage(text,'ca')).toBe('ca');
 expect(resolveLocalLanguage('hello world','ca')).toBe('ca');
 expect(resolveLocalLanguage('hola mundo','en-US')).toBe('en');
});
test('evidence-backed foreign words are accepted without changing the selected language',async()=>{
 for(const [text,lang] of [['hello gràcies','ca'],['hola world','es'],['aquest llibre hello world','ca'],['Hola casa','en'],['This book és bonic','en'],['Hoy hello gracias','es'],['I can can food','ca']] as const) {
  const result=await engine.check(text,lang,{suggestions:false});
  expect(result.detectedLanguage?.code).toBe(lang);
  expect(result.matches.filter(m=>m.rule.id==='LOCAL_SPELLING')).toEqual([]);
 }
 expect((await engine.check('helo zqxword','en',{suggestions:false})).matches.filter(m=>m.rule.id==='LOCAL_SPELLING')).toHaveLength(2);
},20000);
test('ambiguous grammatical repetition is preserved but unambiguous duplicate words are marked',()=>{
 for(const [lang,text] of [['en','I can can food'],['en','They had had lunch'],['en','I know that that works'],['es','Dijo que que vinieras era importante'],['ca','Crec que que vinguis és important']] as const) {
  expect(checkBasicRules(text,lang).filter(m=>m.rule.id==='LOCAL_REPEATED_WORD')).toEqual([]);
 }
 expect(checkBasicRules('I like like food','en').filter(m=>m.rule.id==='LOCAL_REPEATED_WORD')).toHaveLength(1);
});
test('long words get useful ED1 suggestions; >30 unknown occurrences are all marked in bounded time',async()=>{
 const word='electroencephalographically';
 const synthetic=new LocalEngine(async()=>({aff:'SET UTF-8\n',dic:`2\n${word}\nhello\n`}));
 const typo=word.slice(0,-1)+'x';
 expect(typo.length).toBeGreaterThan(24);
 const start=performance.now();
 const result=await synthetic.check(typo,'en');
 expect(result.matches[0].replacements.map(r=>r.value)).toContain(word);
 expect(await synthetic.suggestWord(typo,'en')).toContain(word);
 const text=Array.from({length:80},(_,i)=>'zqx'+String.fromCharCode(97+Math.floor(i/26),97+i%26)).join(' ');
 const all=await synthetic.check(text,'en');
 expect(all.matches.filter(m=>m.rule.id==='LOCAL_SPELLING')).toHaveLength(80);
 expect((await synthetic.check('hello','en')).matches).toEqual([]);
 expect(performance.now()-start).toBeLessThan(1000);
});
test('real Catalan dictionary suggests a correction beyond the former 24-character cutoff',async()=>{
 const word='electroencefalogràficament';
 expect(word.length).toBeGreaterThan(24);
 expect(await engine.suggestWord(word.slice(0,-1)+'x','ca')).toContain(word);
 expect((await engine.check(word,'ca')).matches).toEqual([]);
},20000);
test('compressed Catalan snapshot preserves all stems and sampled affix/rejection behavior',async()=>{
 const [aff,dic]=await Promise.all(['aff','dic'].map(ext=>readFile(`node_modules/dictionary-ca/index.${ext}`,'utf8')));
 const reference=new Typo('ca',aff,dic);
 const restored=restoreDictionary(await decompressSnapshot(compressed));
 expect(restored.dictionaryTable.size).toBe(reference.dictionaryTable.size);
 let mismatch:string[]=[];
 let i=0;
 for(const [word,flags] of reference.dictionaryTable) {
  if(JSON.stringify(restored.dictionaryTable.get(word))!==JSON.stringify(flags)) mismatch.push(word);
  if(i++%113===0) for(const candidate of [word,word+'s',word+'es','in'+word,word.toUpperCase(),word+'qzx']) {
   if(restored.check(candidate)!==reference.check(candidate)) mismatch.push(candidate);
  }
 }
 expect(mismatch).toEqual([]);
 expect(()=>restoreDictionary({groups:[],state:null,format:'bad'} as any)).toThrow('Unsupported');
},20000);
