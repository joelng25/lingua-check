import { expect, test } from 'bun:test';
import manifest from '../src/manifest.json';
import {readdir,readFile} from 'node:fs/promises';
import {join} from 'node:path';

test('the local-only package requests no remote or optional server origins', () => {
  expect(manifest).not.toHaveProperty('host_permissions');
  expect(manifest).not.toHaveProperty('optional_host_permissions');
  expect(manifest.permissions).toEqual(['storage', 'sidePanel', 'activeTab', 'offscreen']);
});

test('extension pages cannot connect to external servers', () => {
  expect(manifest.content_security_policy.extension_pages).toContain("connect-src 'none'");
  expect(manifest.content_security_policy.extension_pages).toContain("script-src 'self'");
});
test('source has no HTTP transport for checked text, including site adapters and MAIN bridge',async()=>{
 async function sources(root:string):Promise<string[]> {
  const entries=await readdir(root,{withFileTypes:true});
  const children=await Promise.all(entries.map(entry=>entry.isDirectory()?sources(join(root,entry.name)):entry.name.endsWith('.ts')?[join(root,entry.name)]:[]));
  return children.flat();
 }
 const violations:string[]=[];
 for(const path of await sources('src')) {
  const text=await readFile(path,'utf8');
  if(/\bfetch\s*\(|\bXMLHttpRequest\b|\bWebSocket\b|\.sendBeacon\s*\(/u.test(text)) violations.push(path);
 }
 expect(violations).toEqual([]);
});
