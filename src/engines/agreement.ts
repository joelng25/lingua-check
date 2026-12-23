import type {GrammarMatch} from '../shared/types';
import type {LocalLanguage} from './types';
import {localMatch} from './rules';
import {NOUNS,ADJECTIVES,VERBS} from './morphology';
const determiners={
 ca:[['el','la','els','les'],['un','una','uns','unes'],['aquest','aquesta','aquests','aquestes'],['aquell','aquella','aquells','aquelles']],
 es:[['el','la','los','las'],['un','una','unos','unas'],['este','esta','estos','estas'],['ese','esa','esos','esas'],['aquel','aquella','aquellos','aquellas']],
 en:[['this','this','these','these'],['that','that','those','those'],['the','the','the','the']],
};
function cased(original:string,value:string):string {
 if(original===original.toUpperCase()) return value.toUpperCase();
 return /^\p{Lu}/u.test(original)?value[0].toUpperCase()+value.slice(1):value;
}
export function checkAgreement(text:string,lang:LocalLanguage):GrammarMatch[] {
 const words=[...text.matchAll(/[\p{L}\p{M}]+(?:·[\p{L}\p{M}]+)*/gu)];
 const out:GrammarMatch[]=[];
 const adjacent=(a:number,b:number)=>!!words[a]&&!!words[b]&&/^[ \t]+$/.test(text.slice(words[a].index+words[a][0].length,words[b].index));
 const emit=(start:number,end:number,replacement:string,evidence?:GrammarMatch['evidence'])=>{
  const match=localMatch(start,end-start,`LOCAL_${lang.toUpperCase()}_AGREEMENT`,'Revisa la concordancia de género o número.','GRAMMAR',[replacement]);
  match.confidence='high';match.evidence=evidence;out.push(match);
 };
 for(let i=0;i<words.length-1;i++) {
  const d=words[i][0].toLowerCase();
  const elided=lang==='ca'&&d==='l'&&/^['’]$/.test(text.slice(words[i].index+words[i][0].length,words[i+1].index));
  if(!adjacent(i,i+1)&&!elided) continue;
  const startOfClause=i===0||/[.!?;:\n]/.test(text.slice(words[i-1].index+words[i-1][0].length,words[i].index));
  const afterComplement=i>0&&['que','that'].includes(words[i-1][0].toLowerCase())&&adjacent(i-1,i);
  const verb=words[i+1][0].toLowerCase();
  // Conditional were is grammatical for every person (If I were..., I wish I were...).
  const hypothetical=/\b(?:if|wish|suppose)\b/i.test(text.slice(Math.max(0,words[i].index-80),words[i].index));
  if(startOfClause||afterComplement) for(const group of VERBS[lang]) {
   const wanted=group.persons[d];
   if(!wanted||!group.forms.includes(verb)||wanted===verb||(group.subjunctivePast&&hypothetical)) continue;
   emit(words[i+1].index,words[i+1].index+words[i+1][0].length,cased(words[i+1][0],wanted),{subject:words[i][0],kind:'person',plural:['we','they','nosaltres','vosaltres','ells','elles','nosotros','nosotras','vosotros','vosotras','ellos','ellas','ustedes'].includes(d)});
  }
  if(lang==='en'&&/^(this|that|these|those)$/.test(d)&&/^(is|are|was|were)$/.test(verb)) {
   const pair=['was','were'].includes(verb)?['was','were']:['is','are'];
   const plural=/^(these|those)$/.test(d);const wanted=pair[plural?1:0];
   if(verb!==wanted) emit(words[i+1].index,words[i+1].index+words[i+1][0].length,cased(words[i+1][0],wanted),{subject:words[i][0],plural});
   continue;
  }
  const forms=elided?['l','l','els','les']:determiners[lang].find(row=>row.includes(d));if(!forms) continue;
  // A capitalized noun after an article may be a title/name, not this lexeme.
  if(/^\p{Lu}/u.test(words[i+1][0])) continue;
  const noun=NOUNS[lang].get(words[i+1][0].toLowerCase());if(!noun) continue;
  if(elided&&(noun.plural||noun.gender==='common')) continue;
  const feminine=noun.gender==='f'||(noun.gender==='common'&&[forms[1],forms[3]].includes(d));
  const index=(noun.plural?2:0)+(feminine?1:0);
  let end=i+1;const changes=new Map<number,string>();
  if(d!==forms[index]) changes.set(i,cased(words[i][0],forms[index]));
  if(adjacent(end,end+1)) {
   const next=words[end+1][0].toLowerCase();
   const pairs=lang==='en'?[['is','are'],['was','were'],['has','have']]:lang==='ca'?[['és','són'],['està','estan'],['era','eren']]:[['es','son'],['está','están'],['era','eran']];
   const pair=pairs.find(row=>row.includes(next));
   const predicate=lang==='en'||(adjacent(end+1,end+2)&&ADJECTIVES[lang].has(words[end+2][0].toLowerCase()));
   if(pair&&(startOfClause||afterComplement)&&predicate) {
    end++;const wanted=pair[noun.plural?1:0];if(next!==wanted) changes.set(end,cased(words[end][0],wanted));
   }
   if(lang!=='en'&&adjacent(end,end+1)) {
    const adjective=words[end+1][0].toLowerCase();const family=ADJECTIVES[lang].get(adjective);
    if(family) {end++;if(adjective!==family[index]) changes.set(end,cased(words[end][0],family[index]));}
   }
  }
  if(changes.size) {
   const start=words[i].index,finish=words[end].index+words[end][0].length;
   let replacement=text.slice(start,finish);
   for(const [w,value] of [...changes].sort((a,b)=>b[0]-a[0])) {const offset=words[w].index-start;replacement=replacement.slice(0,offset)+value+replacement.slice(offset+words[w][0].length);}
   emit(start,finish,replacement,{subject:words[i+1][0],plural:noun.plural,gender:lang==='en'?undefined:noun.gender});
  }
 }
 return out;
}
