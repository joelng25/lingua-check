import {readFile,mkdir,writeFile,copyFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import path from "node:path";
import Typo from "typo-js";
import {gzipSync} from "node:zlib";
import {snapshotDictionary} from "./dictionary-snapshot.mjs";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
const typoPackage=JSON.parse(await readFile(path.join(root,"node_modules/typo-js/package.json"),"utf8"));
if(typoPackage.version!=="2.0.0") throw new Error("Review snapshot compatibility before upgrading Typo.js");
await mkdir(path.join(root,"generated/dictionaries"),{recursive:true});
for(const lang of ["ca","es","en"]) {
 const source=path.join(root,"node_modules",`dictionary-${lang}`);
 const aff=await readFile(path.join(source,"index.aff"),"utf8");
 const dic=await readFile(path.join(source,"index.dic"),"utf8");
 const data=lang==="ca" ? `export const compressed=${JSON.stringify(gzipSync(JSON.stringify(snapshotDictionary(new Typo(lang,aff,dic)))).toString("base64"))};\n` : `export const aff=${JSON.stringify(aff)};\nexport const dic=${JSON.stringify(dic)};\n`;
 await writeFile(path.join(root,`generated/dictionaries/${lang}.ts`),`// Generated from dictionary-${lang}; see dictionary-sources for source and license.\n${data}`);
 const target=path.join(root,"public/dictionary-sources",lang);
 await mkdir(target,{recursive:true});
 for(const file of ["index.aff","index.dic","license","readme.md","package.json"]) await copyFile(path.join(source,file),path.join(target,file));
}
await mkdir(path.join(root,"public/licenses"),{recursive:true});
for(const file of ["NOTICE","licenses/LGPL-2.1.txt","licenses/MPL-1.1.txt","licenses/typo-js-BSD.txt","licenses/dictionaries-MIT.txt"]) {
 await copyFile(path.join(root,file),path.join(root,"public/licenses",path.basename(file)));
}
console.log("Prepared local dictionaries and redistribution notices (no runtime downloads)");
