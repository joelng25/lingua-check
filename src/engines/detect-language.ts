import type { LocalLanguage } from "./types";
const clues: Record<LocalLanguage, Set<string>> = {
 ca: new Set("aquest aquesta amb els les tamb\u00e9 perqu\u00e8 per\u00f2 avui nosaltres meu seva molt llibre carrer aix\u00f2 s\u00f3c bon dia".split(" ")),
 es: new Set("esto esta este con los las tambi\u00e9n porque pero hoy nosotros mi su muy libro calle hola mundo soy buenos d\u00edas".split(" ")),
 en: new Set("this that with the a an is are also because but today we my their very book street house".split(" ")),
};
/** Ambiguous or short text falls back to English; manual selection is available. */
export function detectLocalLanguage(text: string, fallback: LocalLanguage = "en"): LocalLanguage {
 const words = text.toLowerCase().match(/[\p{L}\p{M}]+/gu) ?? [];
 const scores = {ca:0,es:0,en:0};
 for (const word of words) for (const lang of ["ca","es","en"] as const) if(clues[lang].has(word)) scores[lang]++;
 if (/[\u00e0\u00e8\u00f2\u00e7\u00b7]|\b(?:l|d)['\u2019]/iu.test(text)) scores.ca += 2;
 if (/[\u00f1\u00bf\u00a1]/u.test(text)) scores.es += 2;
 const ranking = (Object.keys(scores) as LocalLanguage[]).sort((a,b)=>scores[b]-scores[a]);
 return scores[ranking[0]] > scores[ranking[1]] ? ranking[0] : fallback;
}
export function resolveLocalLanguage(text: string, lang: string): LocalLanguage {
 const base = lang.toLowerCase().split(/[-_]/)[0];
 if(base === "ca" || base === "es" || base === "en") return base;
 if(lang && lang !== "auto") throw new Error("Local: select ca, es or en (US)");
 return detectLocalLanguage(text);
}
