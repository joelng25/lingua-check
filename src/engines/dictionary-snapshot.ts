import Typo from "typo-js";

/** Build-time snapshot of the pinned Typo.js 2.0.0 parser, never user data.
 * Every object is tagged so Hunspell rule/flag names cannot collide with tags.
 * RegExp, Map, Set and byte indexes retain their runtime types.
 */
function decodeState(value:any):any {
 if(!Array.isArray(value)) return value;
 const [tag,data,flags]=value;
 if(tag==="regex") return new RegExp(data,flags);
 if(tag==="bytes") return new Uint8Array(data);
 if(tag==="map") return new Map(data.map(([key,item]:[string,unknown])=>[key,decodeState(item)]));
 if(tag==="set") return new Set(data);
 if(tag==="array") return data.map(decodeState);
 if(tag==="object") return Object.fromEntries(data.map(([key,item]:[string,unknown])=>[key,decodeState(item)]));
 throw new Error("Invalid bundled dictionary snapshot");
}
export interface DictionarySnapshot {
 format:"typo-js@2.0.0/v1";
 state:unknown;
 groups:[string[]|null,string][];
}
export async function decompressSnapshot(base64:string):Promise<DictionarySnapshot> {
 const binary=atob(base64);
 // Avoid Array.from's iterable staging allocation for the megabyte-sized blob.
 const bytes=new Uint8Array(binary.length);
 for(let i=0;i<binary.length;i++) bytes[i]=binary.charCodeAt(i);
 const stream=new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
 // Response consumes a local stream; it never fetches a URL.
 return new Response(stream).json();
}
export function restoreDictionary(snapshot:DictionarySnapshot):Typo {
 if(snapshot.format!=="typo-js@2.0.0/v1") throw new Error("Unsupported bundled dictionary snapshot");
 const dictionary=Object.assign(new Typo(),decodeState(snapshot.state));
 for(const [flags,words] of snapshot.groups) for(const word of words.split("\n")) dictionary.dictionaryTable.set(word,flags);
 return dictionary;
}
