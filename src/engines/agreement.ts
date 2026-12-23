import type {GrammarMatch} from "../shared/types";
import type {LocalLanguage} from "./types";
import {localMatch} from "./rules";

type Gender = "m" | "f";
interface Form {gender: Gender; plural: boolean}
const nouns: Record<LocalLanguage, Map<string, Form>> = {ca:new Map(), es:new Map(), en:new Map()};
function family(lang: LocalLanguage, gender: Gender, pairs: string) {
 for(const pair of pairs.split(" ")) {
  const [singular,plural]=pair.split("/");
  nouns[lang].set(singular,{gender,plural:false});
  nouns[lang].set(plural,{gender,plural:true});
 }
}
family("es","f","casa/casas niña/niñas gata/gatas mesa/mesas puerta/puertas");
family("es","m","libro/libros niño/niños gato/gatos coche/coches perro/perros");
family("ca","f","casa/cases nena/nenes gata/gates taula/taules porta/portes");
family("ca","m","llibre/llibres nen/nens gat/gats cotxe/cotxes gos/gossos");
family("en","m","house/houses book/books cat/cats dog/dogs car/cars");
const adjectiveFamilies: Record<"ca"|"es",string[]> = {
 ca:["bonic bonica bonics boniques","petit petita petits petites","vermell vermella vermells vermelles","blanc blanca blancs blanques","bo bona bons bones","alt alta alts altes","nou nova nous noves"],
 es:["bonito bonita bonitos bonitas","pequeño pequeña pequeños pequeñas","rojo roja rojos rojas","blanco blanca blancos blancas","bueno buena buenos buenas","alto alta altos altas","nuevo nueva nuevos nuevas"],
};
function cased(original:string,value:string):string {
 if(original===original.toUpperCase()) return value.toUpperCase();
 return /^\p{Lu}/u.test(original) ? value[0].toUpperCase()+value.slice(1) : value;
}
/** Deliberately finite noun/adjective vocabulary; no gender guessed from suffixes. */
export function checkAgreement(text:string,lang:LocalLanguage):GrammarMatch[] {
 const words=[...text.matchAll(/[\p{L}\p{M}]+/gu)];
 const out:GrammarMatch[]=[];
 const adjacent=(a:number,b:number)=>!!words[b] && /^[ \t]+$/.test(text.slice(words[a].index+words[a][0].length,words[b].index));
 const emit=(start:number,end:number,replacement:string)=>out.push(localMatch(start,end-start,`LOCAL_${lang.toUpperCase()}_AGREEMENT`,"Revisa la concordancia de género o número.","GRAMMAR",[replacement]));
 for(let i=0;i<words.length-1;i++) {
  const d=words[i][0].toLowerCase();
  if(!adjacent(i,i+1)) continue;
  if(lang==="en" && /^(this|that|these|those)$/.test(d) && /^(is|are)$/i.test(words[i+1][0])) {
   const wanted=/^(this|that)$/.test(d)?"is":"are";
   if(words[i+1][0].toLowerCase()!==wanted) emit(words[i+1].index,words[i+1].index+words[i+1][0].length,cased(words[i+1][0],wanted));
   continue;
  }
  const determiners=lang==="en" ? ["this","that","these","those"] : lang==="ca" ? ["el","la","els","les","un","una","uns","unes"] : ["el","la","los","las","un","una","unos","unas"];
  if(!determiners.includes(d)) continue;
  const noun=nouns[lang].get(words[i+1][0].toLowerCase());
  if(!noun) continue;
  const index=(noun.plural?2:0)+(noun.gender==="f"?1:0);
  const forms=lang==="en" ? (/^(this|these)$/.test(d)?["this","this","these","these"]:["that","that","those","those"]) : d.startsWith("un") ? (lang==="ca"?["un","una","uns","unes"]:["un","una","unos","unas"]) : (lang==="ca"?["el","la","els","les"]:["el","la","los","las"]);
  let end=i+1;
  const changes=new Map<number,string>();
  if(d!==forms[index]) changes.set(i,cased(words[i][0],forms[index]));
  if(adjacent(end,end+1)) {
   const next=words[end+1][0].toLowerCase();
   const copulas=lang==="en"?["is","are"]:lang==="ca"?["és","són"]:["es","son"];
   // A noun inside a PP/coordination is not necessarily the subject:
   // "El color de la casa es bonito", "La casa i el cotxe són bonics".
   const subjectStart=i===0 || /[.!?;:\n]/.test(text.slice(words[i-1].index+words[i-1][0].length,words[i].index));
   const knownPredicate=lang==="en" || (adjacent(end+1,end+2) && adjectiveFamilies[lang].some(row=>row.split(" ").includes(words[end+2][0].toLowerCase())));
   if(copulas.includes(next) && subjectStart && knownPredicate) {
    end++;
    const wanted=copulas[noun.plural?1:0];
    if(next!==wanted) changes.set(end,cased(words[end][0],wanted));
   }
   if(lang!=="en" && adjacent(end,end+1)) {
    const adjective=words[end+1][0].toLowerCase();
    const family=adjectiveFamilies[lang].map(row=>row.split(" ")).find(row=>row.includes(adjective));
    if(family) {
     end++;
     if(adjective!==family[index]) changes.set(end,cased(words[end][0],family[index]));
    }
   }
  }
  if(changes.size) {
   const start=words[i].index,finish=words[end].index+words[end][0].length;
   let replacement=text.slice(start,finish);
   for(const [w,value] of [...changes].sort((a,b)=>b[0]-a[0])) {
    const offset=words[w].index-start;
    replacement=replacement.slice(0,offset)+value+replacement.slice(offset+words[w][0].length);
   }
   emit(start,finish,replacement);
  }
 }
 return out;
}
