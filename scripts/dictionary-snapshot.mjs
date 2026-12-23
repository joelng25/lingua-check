/** Encode trusted build-time state of pinned Typo.js, never checked text. */
function encodeState(value) {
 if(value instanceof RegExp) return ["regex",value.source,value.flags];
 if(value instanceof Uint8Array) return ["bytes",Array.from(value)];
 if(value instanceof Map) return ["map",[...value].map(([key,item])=>[key,encodeState(item)])];
 if(value instanceof Set) return ["set",[...value]];
 if(Array.isArray(value)) return ["array",value.map(encodeState)];
 if(value && typeof value==="object") return ["object",Object.entries(value).map(([key,item])=>[key,encodeState(item)])];
 return value;
}
export function snapshotDictionary(dictionary) {
 const groups=new Map();
 for(const [word,flags] of dictionary.dictionaryTable) {
  const key=JSON.stringify(flags);
  const group=groups.get(key);
  if(group) group.push(word); else groups.set(key,[word]);
 }
 const state=Object.fromEntries(Object.entries(dictionary).filter(([key])=>!["dictionaryTable","collator","memoized"].includes(key)));
 return {format:"typo-js@2.0.0/v1",state:encodeState(state),groups:[...groups].map(([flags,words])=>[JSON.parse(flags),words.join("\n")])};
}
