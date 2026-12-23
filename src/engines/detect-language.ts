import type { LocalLanguage } from "./types";
const clues: Record<LocalLanguage, Set<string>> = {
 ca: new Set("aquest aquesta amb els les tamb\u00e9 perqu\u00e8 per\u00f2 avui nosaltres meu seva molt llibre carrer aix\u00f2 s\u00f3c bon dia gràcies boniques són és bonic".split(" ")),
 es: new Set("esto esta este con los las tambi\u00e9n porque pero hoy nosotros mi su muy libro calle hola mundo soy buenos d\u00edas gracias bonitas".split(" ")),
 en: new Set("this that these those with the an is are was were have has he she it you they can food also because but today we my their very book street house hello world thanks children".split(" ")),
};
const languages=["ca","es","en"] as const;
function scoreLanguages(text:string):Record<LocalLanguage,number> {
 const words = text.toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? [];
 const scores = {ca:0,es:0,en:0};
 // Repeating a single ambiguous clue must not manufacture confidence.
 for (const word of new Set(words)) for (const lang of languages) if(clues[lang].has(word)) scores[lang]++;
 for(const word of new Set(words)) {
  if(["gràcies","gracies","adéu"].includes(word)) scores.ca+=2;
  if(["hola","gracias","adiós"].includes(word)) scores.es+=2;
  if(["hello","thanks","world"].includes(word)) scores.en+=2;
 }
 if (/[\u00e0\u00e8\u00f2\u00e7\u00b7]|\b(?:l|d)['\u2019]/iu.test(text)) scores.ca += 2;
 if (/[\u00f1\u00bf\u00a1]/u.test(text)) scores.es += 2;
 return scores;
}
/** Evidence for code switching, including a short greeting. No network/model. */
export function languageEvidence(text:string):LocalLanguage[] {
 const scores=scoreLanguages(text);
 return languages.filter(lang=>scores[lang]>=2);
}
/** Short/contested text retains the field fallback, never a global last language. */
export function detectLocalLanguage(text: string, fallback: LocalLanguage = "en"): LocalLanguage {
 const scores=scoreLanguages(text);
 const ranking = [...languages].sort((a,b)=>scores[b]-scores[a]);
 return scores[ranking[0]]>=2 && scores[ranking[0]]-scores[ranking[1]]>=2 ? ranking[0] : fallback;
}
export function resolveLocalLanguage(text: string, lang: string, fallback:LocalLanguage="en"): LocalLanguage {
 const base = lang.toLowerCase().split(/[-_]/)[0];
 if(base === "ca" || base === "es" || base === "en") return base;
 if(lang && lang !== "auto") throw new Error("Local: select ca, es or en (US)");
 return detectLocalLanguage(text,fallback);
}
