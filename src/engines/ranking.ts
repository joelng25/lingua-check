import type {LocalLanguage} from './types';
// Original hand-curated usage tiers, not frequencies measured from user text.
const common:Record<LocalLanguage,string>={
 ca:'gràcies informació perquè català també aquesta aquest avui demà casa cases llibre llibres persona persones feina treball escola ciutat carrer família amic amiga amics amigues nosaltres vosaltres problema problemes projecte projectes missatge missatges ordinador ordinadors hora hores dies dia bona bones bonic bonica hola salutació',
 es:'hola días también ordenador gracias información porque español esta este hoy mañana casa casas libro libros persona personas trabajo escuela ciudad calle familia amigo amiga amigos amigas nosotros vosotros problema problemas proyecto proyectos mensaje mensajes hora horas día buena buenas bonito bonita buenos cómo estás',
 en:'the hello help held home how here there welcome people time one other house world this that with because thanks information language today tomorrow book books person people work school city street family friend friends we they problem problems project projects message messages computer time good food can food together a lot',
};
const tiers=Object.fromEntries(Object.entries(common).map(([lang,words])=>[lang,new Set(words.split(' '))])) as Record<LocalLanguage,Set<string>>;
const bigrams:Record<LocalLanguage,Set<string>>={
 ca:new Set(['moltes gràcies','bon dia','bona tarda','bona nit','aquest llibre','la informació','perquè no','si us']),
 es:new Set(['muchas gracias','buenos días','buenas tardes','buenas noches','este libro','la información','por favor','a ver']),
 en:new Set(['hello world','good morning','thank you','a lot','this house','the book','can food','ice cream','in the']),
};
export function usageWeight(lang:LocalLanguage,word:string):number {return tiers[lang].has(word.toLowerCase())?1:0;}
export function isCollocation(lang:LocalLanguage,left:string,right:string):boolean {return bigrams[lang].has(`${left} ${right}`);}
export function contextWeight(lang:LocalLanguage,candidate:string,context:string,original:string):number {
 if(!context) return 0;
 const words=context.toLowerCase().match(/[\p{L}\p{M}]+/gu)??[];
 let weight=0;
 for(let i=0;i<words.length;i++) if(words[i]===original.toLowerCase()) {
  if(i&&bigrams[lang].has(`${words[i-1]} ${candidate.toLowerCase()}`)) weight++;
  if(bigrams[lang].has(`${candidate.toLowerCase()} ${words[i+1]??''}`)) weight++;
 }
 return weight;
}
export function keyboardPenalty(original:string,candidate:string):number {
 if(original.length!==candidate.length) return 1;
 const rows=['qwertyuiop','asdfghjkl','zxcvbnm'];
 let penalty=0;
 for(let i=0;i<original.length;i++) if(original[i]!==candidate[i]) {
  const row=rows.find(row=>row.includes(original[i])&&row.includes(candidate[i]));
  penalty+=row&&Math.abs(row.indexOf(original[i])-row.indexOf(candidate[i]))===1?0.25:1;
 }
 return penalty;
}
export function rankContext(suggestions:string[],word:string,lang:LocalLanguage,context=''):string[] {
 return suggestions.map((value,index)=>({value,index,weight:contextWeight(lang,value,context,word)})).sort((a,b)=>b.weight-a.weight||a.index-b.index).map(item=>item.value);
}
