import {readFile,mkdir,writeFile,copyFile} from "node:fs/promises";
import {fileURLToPath} from "node:url";
import path from "node:path";
const root=path.resolve(path.dirname(fileURLToPath(import.meta.url)),"..");
await mkdir(path.join(root,"generated/dictionaries"),{recursive:true});
for(const lang of ["ca","es","en"]) {
 const source=path.join(root,"node_modules",`dictionary-${lang}`);
 const aff=await readFile(path.join(source,"index.aff"),"utf8");
 const dic=await readFile(path.join(source,"index.dic"),"utf8");
 await writeFile(path.join(root,`generated/dictionaries/${lang}.ts`),`// Generated from dictionary-${lang}; see dictionary-sources for source and license.\nexport const aff=${JSON.stringify(aff)};\nexport const dic=${JSON.stringify(dic)};\n`);
 const target=path.join(root,"public/dictionary-sources",lang);
 await mkdir(target,{recursive:true});
 for(const file of ["index.aff","index.dic","license","readme.md","package.json"]) await copyFile(path.join(source,file),path.join(target,file));
}
await mkdir(path.join(root,"public/licenses"),{recursive:true});
for(const file of ["NOTICE","licenses/LGPL-2.1.txt","licenses/MPL-1.1.txt","licenses/typo-js-BSD.txt","licenses/dictionaries-MIT.txt"]) {
 await copyFile(path.join(root,file),path.join(root,"public/licenses",path.basename(file)));
}
console.log("Prepared local dictionaries and redistribution notices (no runtime downloads)");
