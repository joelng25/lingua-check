import Typo from "typo-js";
import {resolveLocalLanguage} from "./detect-language";
import {languageSegments,type LanguageMode} from './language-segments';
import {protectedRanges,overlapsProtected} from './prose';
import {rankContext} from './ranking';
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
 async suggestWord(word:string, lang:string,context=''):Promise<string[]> {
  const language=lang==="auto" || !lang ? this.lastLanguage : resolveLocalLanguage(word,lang);
  const normalized=word.normalize("NFC").replaceAll("\u2019","'");
  if(normalized.length<2 || normalized.length>128) return [];
  if(language==="ca" && normalized.toLowerCase()==="gracies") return [normalized==="GRACIES"?"GRÀCIES":/^\p{Lu}/u.test(normalized)?"Gràcies":"gràcies"];
  const key=`${language}\0${normalized}`;
  const cached=this.suggestions.get(key);
  if(cached) return rankContext(cached,normalized,language,context).slice(0,5);
  const dictionary=await this.dictionary(language);
  if(this.isKnown(dictionary,language,normalized)) return [];
  return rankContext(this.remember(this.suggestions,key,suggestLocal(dictionary,normalized,language,12)),normalized,language,context).slice(0,5);
 }
 async check(text:string,lang:string,options?:{suggestions?:boolean;mode?:LanguageMode}):Promise<EngineResult> {
  if(text.length>2500) throw new Error("Local limit: 2500 UTF-16 code units");
  const language=resolveLocalLanguage(text,lang);
  this.lastLanguage=language;
  if(!text.trim()) return {matches:[],detectedLanguage:{code:language,name:language}};
  const segments=languageSegments(text,language,options?.mode??'multilingual');
  const protectedText=protectedRanges(text);
  const withSuggestions=options?.suggestions!==false;
  const structural=new Set(['LOCAL_SENTENCE_CASE','LOCAL_DOUBLE_SPACE']);
  const basic=checkBasicRules(text,language);
  const monolingual=segments.length===1&&segments[0].start===0&&segments[0].end===text.length&&segments[0].language===language;
  const grammar=monolingual?basic:[...basic.filter(match=>structural.has(match.rule.id)),...segments.flatMap(segment=>checkBasicRules(text.slice(segment.start,segment.end),segment.language).filter(match=>!structural.has(match.rule.id)).map(match=>({...match,language:segment.language,offset:match.offset+segment.start})))];
  const matches=grammar.filter(match=>!overlapsProtected(protectedText,match.offset,match.length));
  const localDictionaries=new Map<LocalLanguage,Typo>();
  const checked=new Map<string,string[]|null>(); let suggestionCount=0;
  for(const token of text.matchAll(/[\p{L}\p{M}]+(?:['\u2019\u00b7][\p{L}\p{M}]+)*/gu)) {
   const word=token[0]; if(word.length>128 || word.length<2) continue;
   if(overlapsProtected(protectedText,token.index,word.length)) continue;
   const segment=segments.find(segment=>token.index>=segment.start&&token.index<segment.end);
   const tokenLanguage=segment?.language??language;
   let dictionary=localDictionaries.get(tokenLanguage);
   if(!dictionary) {dictionary=await this.dictionary(tokenLanguage);localDictionaries.set(tokenLanguage,dictionary);}
   const normalized=word.normalize("NFC").replaceAll("\u2019","'");
   const tokenKey=`${tokenLanguage}\0${(segment?.foreign??[]).join(',')}\0${normalized}`;
   let suggestions=checked.get(tokenKey);
   if(suggestions===undefined) {
    const accentThanks=tokenLanguage==="ca" && normalized.toLowerCase()==="gracies";
    let known=this.isKnown(dictionary,tokenLanguage,normalized);
    if(!known&&!accentThanks) for(const other of segment?.foreign??[]) {
     if(other===tokenLanguage) continue;
     const key=`${other}\0${normalized}`;let accepted=this.foreignKnown.get(key);
     if(accepted===undefined) accepted=this.remember(this.foreignKnown,key,(await this.dictionary(other)).checkExact(normalized.toLowerCase()));
     if(accepted) {known=true;break;}
    }
    if(!accentThanks && known) suggestions=null;
    else if(!withSuggestions) suggestions=[];
    else suggestions=suggestionCount++ < 8 ? await this.suggestWord(normalized,tokenLanguage,text.slice(Math.max(0,token.index-160),token.index+word.length+160)) : [];
    checked.set(tokenKey,suggestions);
   }
   if(suggestions!==null) {
    matches.push({...localMatch(token.index,word.length,"LOCAL_SPELLING",`Revisa la ortografía de: ${word}`,"TYPOS",suggestions),language:tokenLanguage,confidence:accentConfidence(tokenLanguage,normalized)});
   }
  }
  return {matches:matches.sort((a,b)=>a.offset-b.offset),detectedLanguage:{code:language,name:language==="en" ? "English (US)" : language==="ca" ? "Català" : "Español"}};
 }
}
function accentConfidence(lang:LocalLanguage,word:string):'high'|'review' {return lang==='ca'&&word.toLowerCase()==='gracies'?'high':'review';}
