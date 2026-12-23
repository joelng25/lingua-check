import type {LocalLanguage} from './types';
import {detectLocalLanguage,languageEvidence} from './detect-language';
export type LanguageMode='fixed'|'multilingual';
export interface LanguageSegment {start:number;end:number;language:LocalLanguage;foreign:LocalLanguage[]}
/** Fixed mode never consults foreign dictionaries. Multilingual mode requires
 * positive language evidence in the same paragraph; a foreign dictionary hit
 * alone is not evidence that the author switched languages. */
export function languageSegments(text:string,primary:LocalLanguage,mode:LanguageMode):LanguageSegment[] {
 if(mode==='fixed') return [{start:0,end:text.length,language:primary,foreign:[]}];
 const segments:LanguageSegment[]=[];
 for(const paragraph of text.matchAll(/[^\n]+/g)) {
  const foreign=languageEvidence(paragraph[0]);
  for(const sentence of paragraph[0].matchAll(/[^.!?]+[.!?]*/g)) {
   const start=paragraph.index+sentence.index;
   segments.push({start,end:start+sentence[0].length,language:detectLocalLanguage(sentence[0],primary),foreign});
  }
 }
 return segments;
}
