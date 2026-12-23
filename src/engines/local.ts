import Typo from "typo-js";
import {resolveLocalLanguage} from "./detect-language";
import {checkBasicRules,localMatch} from "./rules";
import {suggestLocal} from "./suggest";
import type {CorrectionEngine,EngineResult,LocalLanguage} from "./types";
export interface DictionaryData {aff:string;dic:string}
export type DictionaryLoader=(lang:LocalLanguage)=>Promise<DictionaryData>;
const loadBundled:DictionaryLoader=async lang=> {
 if(lang==="ca") return import("../../generated/dictionaries/ca");
 if(lang==="es") return import("../../generated/dictionaries/es");
 return import("../../generated/dictionaries/en");
};
export class LocalEngine implements CorrectionEngine {
 private dictionaries=new Map<LocalLanguage,Promise<Typo>>();
 constructor(private load:DictionaryLoader=loadBundled) {}
 private dictionary(lang:LocalLanguage):Promise<Typo> {
  let pending=this.dictionaries.get(lang);
  if(!pending) {
   pending=this.load(lang).then(({aff,dic})=>new Typo(lang,aff,dic));
   this.dictionaries.set(lang,pending);
   void pending.catch(()=>this.dictionaries.delete(lang));
  }
  return pending;
 }
 async check(text:string,lang:string):Promise<EngineResult> {
  if(text.length>2500) throw new Error("Local limit: 2500 UTF-16 code units");
  const language=resolveLocalLanguage(text,lang);
  if(!text.trim()) return {matches:[],detectedLanguage:{code:language,name:language}};
  const dictionary=await this.dictionary(language);
  const matches=checkBasicRules(text,language);
  const checked=new Map<string,string[]|null>(); let count=0;
  for(const token of text.matchAll(/[\p{L}\p{M}]+(?:['\u2019\u00b7][\p{L}\p{M}]+)*/gu)) {
   const word=token[0]; if(word.length>40 || word.length<2) continue;
   const normalized=word.normalize("NFC").replaceAll("\u2019","'");
   let suggestions=checked.get(normalized);
   if(suggestions===undefined) {
    // Very long unknown tokens can make edit-distance suggestions expensive.
    suggestions=dictionary.check(normalized) ? null : normalized.length <= 24 ? suggestLocal(dictionary,normalized,language) : [];
    checked.set(normalized,suggestions);
   }
   if(suggestions!==null) {
    matches.push(localMatch(token.index,word.length,"LOCAL_SPELLING",`Revisa la ortografía de: ${word}`,"TYPOS",suggestions));
    if(++count>=30) break;
   }
  }
  // Typo memoizes suggestions; do not retain words from every visited page.
  dictionary.memoized = Object.create(null);
  return {matches:matches.sort((a,b)=>a.offset-b.offset),detectedLanguage:{code:language,name:language==="en" ? "English (US)" : language==="ca" ? "Català" : "Español"}};
 }
}
