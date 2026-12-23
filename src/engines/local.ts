import Typo from "typo-js";
import {resolveLocalLanguage, languageEvidence} from "./detect-language";
import {restoreDictionary, decompressSnapshot, type DictionarySnapshot} from "./dictionary-snapshot";
import {checkBasicRules,localMatch} from "./rules";
import {suggestLocal} from "./suggest";
import type {CorrectionEngine,EngineResult,LocalLanguage} from "./types";
export interface DictionaryData {aff:string;dic:string}
export type DictionaryLoader=(lang:LocalLanguage)=>Promise<DictionaryData | {snapshot:DictionarySnapshot}>;
const loadBundled:DictionaryLoader=async lang=> {
 if(lang==="ca") return {snapshot:await decompressSnapshot((await import("../../generated/dictionaries/ca")).compressed)};
 if(lang==="es") return import("../../generated/dictionaries/es");
 return import("../../generated/dictionaries/en");
};
export class LocalEngine implements CorrectionEngine {
 private dictionaries=new Map<LocalLanguage,Promise<Typo>>();
 private known=new Map<string,boolean>();
 private suggestions=new Map<string,string[]>();
 private foreignKnown=new Map<string,boolean>();
 private lastLanguage:LocalLanguage="en";
 constructor(private load:DictionaryLoader=loadBundled) {}
 private dictionary(lang:LocalLanguage):Promise<Typo> {
  let pending=this.dictionaries.get(lang);
  if(!pending) {
   pending=this.load(lang).then(data=>"snapshot" in data ? restoreDictionary(data.snapshot) : new Typo(lang,data.aff,data.dic));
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
  if(normalized.length<2 || normalized.length>128) return [];
  if(language==="ca" && normalized.toLowerCase()==="gracies") return [normalized==="GRACIES"?"GRÀCIES":/^\p{Lu}/u.test(normalized)?"Gràcies":"gràcies"];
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
  // Unknown primary-language tokens are checked against exact foreign forms.
  // Load those dictionaries only on demand; correct monolingual checks stay cheap.
  let foreign:Promise<Typo[]>|undefined;
  const knownForeign=async(word:string):Promise<boolean>=>{
   const key=`${language}\0${word}`;
   const cached=this.foreignKnown.get(key);
   if(cached!==undefined) return cached;
   const evidence=languageEvidence(text);
   const alternatives=([...new Set([...evidence,"ca","es","en"])] as LocalLanguage[]).filter(other=>other!==language);
   foreign ??= Promise.all(alternatives.map(other=>this.dictionary(other)));
   // Foreign proper names must not hide a missing accent (Spanish Dias vs días).
   return this.remember(this.foreignKnown,key,(await foreign).some(dictionary=>dictionary.checkExact(word.toLowerCase())));
  };
  const withSuggestions=options?.suggestions!==false;
  const matches=checkBasicRules(text,language);
  const checked=new Map<string,string[]|null>(); let suggestionCount=0;
  for(const token of text.matchAll(/[\p{L}\p{M}]+(?:['\u2019\u00b7][\p{L}\p{M}]+)*/gu)) {
   const word=token[0]; if(word.length>128 || word.length<2) continue;
   const normalized=word.normalize("NFC").replaceAll("\u2019","'");
   let suggestions=checked.get(normalized);
   if(suggestions===undefined) {
    const accentThanks=language==="ca" && normalized.toLowerCase()==="gracies";
    if(!accentThanks && (this.isKnown(dictionary,language,normalized) || await knownForeign(normalized))) suggestions=null;
    else if(!withSuggestions) suggestions=[];
    else suggestions=suggestionCount++ < 8 ? await this.suggestWord(normalized,language) : [];
    checked.set(normalized,suggestions);
   }
   if(suggestions!==null) {
    matches.push(localMatch(token.index,word.length,"LOCAL_SPELLING",`Revisa la ortografía de: ${word}`,"TYPOS",suggestions));
   }
  }
  dictionary.memoized = Object.create(null);
  return {matches:matches.sort((a,b)=>a.offset-b.offset),detectedLanguage:{code:language,name:language==="en" ? "English (US)" : language==="ca" ? "Català" : "Español"}};
 }
}
