import type { GrammarMatch } from "../shared/types";
import type { LocalLanguage } from "./types";
export function localMatch(offset: number, length: number, id: string, message: string, category: string, suggestions: string[]): GrammarMatch {
 return {offset,length,message,shortMessage:"",replacements:suggestions.map(value=>({value})),rule:{id,description:message,category:{id:category,name:category}}};
}
/** Narrow, reviewable suggestions; quoted/proper-name contexts can be exceptions. */
export function checkBasicRules(text: string, lang: LocalLanguage): GrammarMatch[] {
 const out: GrammarMatch[]=[];
 const words=[...text.matchAll(/[\p{L}\p{M}]+/gu)];
 for(let i=1;i<words.length;i++) {
  const a=words[i-1],b=words[i]; const end=a.index+a[0].length;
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
 const contractions: Record<string,string> = lang==="ca" ? {"de el":"del","a el":"al","per el":"pel"} : lang==="es" ? {"de el":"del"} : {};
 for(const m of text.matchAll(/(?<![\p{L}\p{M}])(?:de|a|per) el(?![\p{L}\p{M}])/giu)) {
  const repl=contractions[m[0].toLowerCase()];
  if(!repl || m[0].endsWith("El") || m[0]===m[0].toUpperCase()) continue;
  const value=/^\p{Lu}/u.test(m[0]) ? repl[0].toUpperCase()+repl.slice(1) : repl;
  out.push(localMatch(m.index,m[0].length,`LOCAL_${lang.toUpperCase()}_CONTRACTION`,"Revisa la contracción de preposición y artículo.","GRAMMAR",[value]));
 }
 if(lang==="ca") for(const m of text.matchAll(/(?<![\p{L}\p{M}])(el|de) (amic|avi|home|arbre)(?![\p{L}\p{M}])/giu)) {
  const p=m[1].toLowerCase()==="el" ? "l" : "d";
  const start=/^\p{Lu}/u.test(m[1]) ? p.toUpperCase() : p;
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
