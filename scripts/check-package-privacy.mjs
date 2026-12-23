import {readFile,mkdir,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
export function validateLocalManifest(manifest) {
 const failures=[];
 if(manifest.host_permissions?.length||manifest.optional_host_permissions?.length) failures.push('Server host permissions');
 if(JSON.stringify([...(manifest.permissions??[])].sort())!==JSON.stringify(['activeTab','offscreen','sidePanel','storage'].sort())) failures.push('Unexpected permissions');
 const directives=(manifest.content_security_policy?.extension_pages??'').split(';').map(d=>d.trim().split(/\s+/));
 for(const name of ['connect-src','script-src','worker-src']) {
  const found=directives.filter(d=>d[0]===name);
  const expected=name==='connect-src'?"'none'":"'self'";
  if(found.length!==1||found[0].length!==2||found[0][1]!==expected) failures.push(`Unsafe ${name}`);
 }
 return failures;
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
 const [manifest,source,pkg]=await Promise.all(['dist/manifest.json','src/manifest.json','package.json'].map(async file=>JSON.parse(await readFile(file,'utf8'))));
 const failures=[...validateLocalManifest(manifest),...validateLocalManifest(source)];
 if(manifest.version!==pkg.version||source.version!==pkg.version) failures.push('Version mismatch');
 const report={manifestVersion:manifest.version,csp:manifest.content_security_policy,permissions:manifest.permissions,failures};
 await mkdir('release',{recursive:true});await writeFile('release/privacy-report.json',JSON.stringify(report,null,2));
 console.log(JSON.stringify(report,null,2));if(failures.length) process.exitCode=1;
}
