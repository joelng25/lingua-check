import type { GrammarMatch } from "../shared/types";
import type { LocalLanguage } from "./types";
import {checkAgreement} from "./agreement";

// Lexical exceptions prevent vowel/stress guesses (la universitat, la història).
const apostropheNouns = new Set("amic amiga amics amigues avi àvia home arbre arbres aigua aire amor animal any anys aeroport alumne alumna escola església estrella esperança eina eines illa illes índia ungla ungles ull ulls ou ous hort hospital hotel hivern estiu ordinador ordinadors oficina obra obres hora hores història idea indústria universitat humitat humanitat euro euros àngel examen exemple error equip entrada informació opinió oportunitat energia elefant octubre abril agost origen honor oli arròs esmorzar estació accident autobús ascensor avió ocell objecte orella espai estudi estudiant estudiants univers ullera ulleres iogurt ioga iode hiena".split(" "));
const masculineNouns = new Set("amic avi home arbre aire amor animal any aeroport alumne ull ou hort hospital hotel hivern estiu ordinador euro àngel examen exemple error equip elefant octubre abril agost origen honor oli arròs esmorzar accident autobús ascensor avió ocell objecte espai estudi estudiant univers".split(" "));
const noArticleApostrophe = new Set("història idea indústria universitat humitat humanitat iogurt ioga iode hiena".split(" "));
export function localMatch(offset: number, length: number, id: string, message: string, category: string, suggestions: string[]): GrammarMatch {
 return {offset,length,message,shortMessage:"",confidence:/AGREEMENT|APOSTROPHE|CONTRACTION|DOUBLE_SPACE/.test(id)?'high':'review',replacements:suggestions.map(value=>({value})),rule:{id,description:message,category:{id:category,name:category}}};
}
/** Narrow, reviewable suggestions; quoted/proper-name contexts can be exceptions. */
export function checkBasicRules(text: string, lang: LocalLanguage): GrammarMatch[] {
 const out: GrammarMatch[]=checkAgreement(text,lang);
 const words=[...text.matchAll(/[\p{L}\p{M}]+/gu)];
 for(let i=1;i<words.length;i++) {
  const a=words[i-1],b=words[i]; const end=a.index+a[0].length;
  const repeated=a[0].toLowerCase();
  // can + lexical can; complementizer + relative que. These are ambiguous,
  // so abstain instead of telling the writer to delete a grammatical word.
  if((lang==="en" && /^(can|had|that)$/.test(repeated)) || (lang!=="en" && repeated==="que")) continue;
  if(a[0].toLowerCase()===b[0].toLowerCase() && /^[ \t]+$/.test(text.slice(end,b.index)))
   out.push(localMatch(a.index,b.index+b[0].length-a.index,"LOCAL_REPEATED_WORD","Posible palabra repetida.","GRAMMAR",[a[0]]));
 }
 for(const m of text.matchAll(/ {2,}/g)) {
  if(m.index===0 || text[m.index-1]==="\n") continue;
  out.push(localMatch(m.index,m[0].length,"LOCAL_DOUBLE_SPACE","Posible espacio duplicado.","TYPOGRAPHY",[" "]));
 }
 for(const m of text.matchAll(/([.!?])[ \t]+([\p{Ll}])/gu)) {
  if(m[1]==="." && /(?:\b(?:sr|sra|dr|dra|mr|mrs|ms|etc|p\.ej)|\b\p{L})\.$/iu.test(text.slice(0,m.index+1))) continue;
  const offset=m.index+m[0].length-m[2].length;
  out.push(localMatch(offset,m[2].length,"LOCAL_SENTENCE_CASE","Revisa la mayúscula después de un signo final.","CASING",[m[2].toUpperCase()]));
 }
 const contractions: Record<string,string> = lang==="ca" ? {"de el":"del","a el":"al","per el":"pel","de els":"dels","a els":"als","per els":"pels","ca el":"cal","ca en":"can"} : lang==="es" ? {"de el":"del","a el":"al"} : {};
 for(const m of text.matchAll(/(?<![\p{L}\p{M}])(?:de|a|per|ca) (?:els|el|en)(?![\p{L}\p{M}])/giu)) {
  const repl=contractions[m[0].toLowerCase()];
  if(!repl || / (?:El|Els|En)$/.test(m[0]) || m[0]===m[0].toUpperCase()) continue;
  const after=text.slice(m.index+m[0].length).match(/^ ([\p{L}\p{M}]+)/u)?.[1]?.toLowerCase();
  if(lang==="ca" && m[0].toLowerCase().endsWith(" el") && after && masculineNouns.has(after)) continue;
  const value=/^\p{Lu}/u.test(m[0]) ? repl[0].toUpperCase()+repl.slice(1) : repl;
  out.push(localMatch(m.index,m[0].length,`LOCAL_${lang.toUpperCase()}_CONTRACTION`,"Revisa la contracción de preposición y artículo.","GRAMMAR",[value]));
 }
 if(lang==="ca") for(const m of text.matchAll(/(?<![\p{L}\p{M}])(a el|de el|per el|el|la|de) ([\p{L}\p{M}]+)(?![\p{L}\p{M}])/giu)) {
  const noun=m[2].toLowerCase(), article=m[1].toLowerCase();
  if(!apostropheNouns.has(noun) || /^\p{Lu}/u.test(m[2])) continue;
  if(["iogurt","ioga","iode","hiena"].includes(noun)) continue;
  if(article==="la" && noArticleApostrophe.has(noun)) continue;
  if(article!=="de" && article!=="la" && !masculineNouns.has(noun)) continue;
  if(article==="el" && !masculineNouns.has(noun)) continue;
  const p=article==="de" ? "d" : article.endsWith(" el") ? article.slice(0,-2)+"l" : "l";
  const start=/^\p{Lu}/u.test(m[1]) ? p[0].toUpperCase()+p.slice(1) : p;
  out.push(localMatch(m.index,m[0].length,"LOCAL_CA_APOSTROPHE","Revisa el apóstrofo ante este nombre.","GRAMMAR",[`${start}'${m[2]}`]));
 }
 if(lang==="es") for(const m of text.matchAll(/[^\n.!?]+[?!]/gu)) {
  const open=m[0].endsWith("?") ? "\u00bf" : "\u00a1";
  if(m[0].includes(open) || !/\p{L}/u.test(m[0])) continue;
  const offset=m.index+(m[0].match(/^\s*/u)?.[0].length ?? 0);
  out.push(localMatch(offset,0,"LOCAL_ES_OPENING_SIGN","Revisa el signo de apertura.","PUNCTUATION",[open]));
 }
 return out.sort((a,b)=>a.offset-b.offset);
}
