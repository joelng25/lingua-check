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
 private known=new Map<string,boolean>();
 private suggestions=new Map<string,string[]>();
 private lastLanguage:LocalLanguage="en";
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
 private remember<T>(cache:Map<string,T>, key:string, value:T):T {
  cache.set(key,value);
  if(cache.size>4000) cache.delete(cache.keys().next().value as string);
  return value;
 }
 private isKnown(dictionary:Typo, language:LocalLanguage, word:string):boolean {
  const key=`${language}\0${word}`;
  const cached=this.known.get(key);
  if(cached!==undefined) return cached;
  return this.remember(this.known,key,dictionary.check(word));
 }
 async suggestWord(word:string, lang:string):Promise<string[]> {
  const language=lang==="auto" || !lang ? this.lastLanguage : resolveLocalLanguage(word,lang);
  const normalized=word.normalize("NFC").replaceAll("\u2019","'");
  if(normalized.length<2 || normalized.length>24) return [];
  const key=`${language}\0${normalized}`;
  const cached=this.suggestions.get(key);
  if(cached) return cached.slice();
  const dictionary=await this.dictionary(language);
  if(this.isKnown(dictionary,language,normalized)) return [];
  return this.remember(this.suggestions,key,suggestLocal(dictionary,normalized,language)).slice();
 }
 async check(text:string,lang:string,options?:{suggestions?:boolean}):Promise<EngineResult> {
  if(text.length>2500) throw new Error("Local limit: 2500 UTF-16 code units");
  const language=resolveLocalLanguage(text,lang);
  this.lastLanguage=language;
  if(!text.trim()) return {matches:[],detectedLanguage:{code:language,name:language}};
  const dictionary=await this.dictionary(language);
  const withSuggestions=options?.suggestions!==false;
  const matches=checkBasicRules(text,language);
  const checked=new Map<string,string[]|null>(); let count=0;
  for(const token of text.matchAll(/[\p{L}\p{M}]+(?:['\u2019\u00b7][\p{L}\p{M}]+)*/gu)) {
   const word=token[0]; if(word.length>40 || word.length<2) continue;
   const normalized=word.normalize("NFC").replaceAll("\u2019","'");
   let suggestions=checked.get(normalized);
   if(suggestions===undefined) {
    if(this.isKnown(dictionary,language,normalized)) suggestions=null;
    else if(!withSuggestions) suggestions=[];
    else suggestions=normalized.length <= 24 ? await this.suggestWord(normalized,language) : [];
    checked.set(normalized,suggestions);
   }
   if(suggestions!==null) {
    matches.push(localMatch(token.index,word.length,"LOCAL_SPELLING",`Revisa la ortografía de: ${word}`,"TYPOS",suggestions));
    if(++count>=30) break;
   }
  }
  dictionary.memoized = Object.create(null);
  return {matches:matches.sort((a,b)=>a.offset-b.offset),detectedLanguage:{code:language,name:language==="en" ? "English (US)" : language==="ca" ? "Català" : "Español"}};
 }
}
