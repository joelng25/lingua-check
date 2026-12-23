import {test,expect} from 'bun:test';
import {Window} from 'happy-dom';
import {LocalEngine} from '../src/engines/local';
import {checkBasicRules} from '../src/engines/rules';
import {NOUNS,ADJECTIVES,VERBS} from '../src/engines/morphology';
import {rankContext,keyboardPenalty} from '../src/engines/ranking';
import {FieldPauseState} from '../src/content/field-pause';
import {UI_COPY,t,setUiLanguage,translateDocument} from '../src/shared/i18n';
import {matchExplanation,matchMessage} from '../src/shared/match-copy';
import {getCategoryInfo} from '../src/shared/categories';
import {checkBudgets} from '../scripts/check-browser-budgets.mjs';
const engine=new LocalEngine();
test('morphology has explicit irregular plurals, common genders and invariant adjectives',()=>{
 expect(NOUNS.ca.size).toBeGreaterThan(150);expect(NOUNS.es.size).toBeGreaterThan(150);expect(NOUNS.en.size).toBeGreaterThan(100);
 expect(NOUNS.ca.get('mans')).toMatchObject({lemma:'mà',plural:true,gender:'f'});
 expect(NOUNS.es.get('problema')).toMatchObject({gender:'m'});
 expect(NOUNS.en.get('children')).toMatchObject({lemma:'child',plural:true});
 expect(NOUNS.en.get('women')?.gender).toBe('common');
 expect(NOUNS.ca.get('periodista')?.gender).toBe('common');
 expect(NOUNS.ca.get('alumnes')?.gender).toBe('common');
 expect(ADJECTIVES.ca.get('difícil')).toEqual(['difícil','difícil','difícils','difícils']);
 expect(VERBS.en.some(group=>group.persons.she==='has')).toBe(true);
});
test('shared plural gender and elided articles preserve correct Catalan and abstain on ambiguous gender',()=>{
 for(const text of ['Els alumnes són bons.','Les alumnes són bones.',"L'alumna és bonica.","L'alumne està cansat.","L'artista és bonica."]) expect(checkBasicRules(text,'ca').filter(match=>match.rule.id.endsWith('AGREEMENT'))).toEqual([]);
 const match=checkBasicRules("L'alumna són bonics",'ca').find(match=>match.rule.id.endsWith('AGREEMENT'))!;
 expect(match.replacements[0].value).toBe("L'alumna és bonica");
 expect(checkBasicRules('These women is good','en')[0].evidence?.gender).toBeUndefined();
});
test('fixed mode keeps chosen language, and multilingual mode requires contextual evidence',async()=>{
 const fixed=await engine.check('hello gràcies','ca',{suggestions:false,mode:'fixed'});
 expect(fixed.matches.some(match=>match.rule.id==='LOCAL_SPELLING')).toBe(true);
 expect((await engine.check('hello gràcies','ca',{suggestions:false,mode:'multilingual'})).matches).toEqual([]);
 for(const mode of ['fixed','multilingual'] as const) expect((await engine.check('casa','en',{suggestions:false,mode})).matches.some(match=>match.rule.id==='LOCAL_SPELLING')).toBe(true);
 expect((await engine.check('Hola casa','en',{suggestions:false,mode:'multilingual'})).matches).toEqual([]);
},20000);
test('multilingual sentence rules use local segment language, with correct deferred spelling language',async()=>{
 const result=await engine.check('La finestra estan obertes. These children is ready. Hello wrold.','ca',{suggestions:false,mode:'multilingual'});
 expect(result.matches.some(match=>match.rule.id==='LOCAL_CA_AGREEMENT')).toBe(true);
 expect(result.matches.some(match=>match.rule.id==='LOCAL_EN_AGREEMENT')).toBe(true);
 expect(result.matches.find(match=>match.rule.id==='LOCAL_SPELLING')?.language).toBe('en');
 expect(result.detectedLanguage?.code).toBe('ca');
},20000);
test('prose exclusion protects code and destinations but still checks a Markdown visible label',async()=>{
 const result=await engine.check('[zqxword](https://example.test/helo) `teh` person@helo.test','en',{suggestions:false,mode:'fixed'});
 expect(result.matches).toHaveLength(1);expect(result.matches[0].offset).toBe(1);expect(result.matches[0].length).toBe(7);
},20000);
test('usage, keyboard and context ranking remain local and context is not memoized into another sentence',async()=>{
 expect((await engine.suggestWord('helo','en'))[0]).toBe('hello');
 expect((await engine.suggestWord('helo','en'))[1]).toBe('help');
 expect(rankContext(['house','world'],'wrold','en','hello wrold')[0]).toBe('world');
 expect(rankContext(['house','world'],'wrold','en','this wrold')[0]).toBe('house');
 expect(keyboardPenalty('g','h')).toBeLessThan(keyboardPenalty('g','p'));
 expect((await engine.suggestWord('helo','en','helo world'))[0]).toBe('hello');
},20000);
test('joined-word suggestions avoid a two-edit scan and preserve the 5-result limit',async()=>{
 const start=performance.now();
 const joined=await engine.suggestWord('helloworld','en');expect(joined).toContain('hello world');expect(joined.length).toBeLessThanOrEqual(5);
 expect(await engine.suggestWord('alot','en')).toContain('a lot');
 expect(performance.now()-start).toBeLessThan(500);
},20000);
test('all UI copy has ca/en translations; messages, parameters and evidence are localized safely',()=>{
 expect(Object.keys(UI_COPY).length).toBeGreaterThan(80);
 for(const variants of Object.values(UI_COPY)) for(const copy of variants) expect(copy.trim().length).toBeGreaterThan(0);
 setUiLanguage('ca');expect(t('Guardar')).toBe('Desa');expect(getCategoryInfo('GRAMMAR').label).toBe('Gramàtica');
 const [match]=checkBasicRules('La finestra estan obertes','ca');
 expect(matchExplanation(match.evidence)).toContain('singular');expect(matchExplanation(match.evidence)).toContain('femení');
 expect(matchMessage(match)).toContain('concordança');
 setUiLanguage('en');expect(t('Guardar')).toBe('Save');expect(t('Aplicar: {word}',{word:'<b>word</b>'})).toBe('Apply: <b>word</b>');
 expect(matchExplanation(match.evidence)).toContain('feminine');setUiLanguage('es');
 setUiLanguage('en');expect(matchExplanation(checkBasicRules('You is ready','en')[0].evidence)).toBe('The verb form must agree with “You”.');setUiLanguage('es');
});
test('static document copy and placeholders can be changed twice without losing source labels',()=>{
 const window=new Window();const document=window.document;
 Object.assign(globalThis,{NodeFilter:window.NodeFilter});
 document.body.innerHTML='<h1>Opciones de LinguaCheck</h1><label>Idioma<select><option>Sistema</option></select></label><textarea placeholder="Una palabra por línea"></textarea>';
 setUiLanguage('ca');translateDocument(document as unknown as Document);expect(document.querySelector('h1')?.textContent).toBe('Opcions de LinguaCheck');
 setUiLanguage('en');translateDocument(document as unknown as Document);expect(document.querySelector('h1')?.textContent).toBe('LinguaCheck options');expect(document.querySelector('textarea')?.getAttribute('placeholder')).toBe('One word per line');expect(document.documentElement.lang).toBe('en');setUiLanguage('es');
});
test('field pause is independent, expires after 15 min and can resume early without persisting text',()=>{
 const state=new FieldPauseState();const first={},second={};state.pause(first,1000);
 expect(state.isPaused(first,1001)).toBe(true);expect(state.isPaused(second,1001)).toBe(false);expect(state.isPaused(first,901000)).toBe(false);
 state.pause(second,1000);state.resume(second);expect(state.isPaused(second,1001)).toBe(false);
});
test('browser budgets reject absent evidence, latency, memory and network regressions',()=>{
 const clean={timings:[{language:'ca',ms:200}],workerHeapAfterGC:{usedSize:30e6},warmSamples:['ca','es','en-US'].flatMap(language=>Array.from({length:20},()=>({language,ms:4}))),blockedNetworkRequests:[],pageErrors:[]};
 expect(checkBudgets(clean).failures).toEqual([]);
 expect(checkBudgets({}).failures.length).toBeGreaterThan(0);
 expect(checkBudgets({...clean,workerHeapAfterGC:{usedSize:200e6},blockedNetworkRequests:['https://example.test/?text=synthetic']}).failures).toHaveLength(2);
 expect(checkBudgets({...clean,warmSamples:clean.warmSamples.map(sample=>({...sample,ms:200}))}).failures).toHaveLength(3);
});
