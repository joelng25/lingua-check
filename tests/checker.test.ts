import {test, expect, afterEach} from 'bun:test';
import {parseMatches, checkText} from '../src/shared/checker';
import {resolveApiUrl} from '../src/shared/constants';
const fetchOriginal=globalThis.fetch;
afterEach(()=>{globalThis.fetch=fetchOriginal;});
const match={offset:2,length:2,message:'message',replacements:[{value:'ok'}],rule:{id:'TEST'}};
test('parse validates UTF-16 ranges and normalizes optional data',()=>{
 const parsed=parseMatches({matches:[match]},'??xx'); expect(parsed[0].offset).toBe(2); expect(parsed[0].rule.category.id).toBe('UNKNOWN');
});
test('reject malformed payload and invalid ranges',()=>{
 expect(()=>parseMatches({},'text')).toThrow();
 expect(parseMatches({matches:[null,{}, {...match,offset:-1},{...match,length:99},{...match,offset:NaN}]},'text')).toEqual([]);
});
test('filter malformed replacements',()=>{
 expect(parseMatches({matches:[{...match,replacements:[null,{value:3},{value:'ok'}]}]},'text')[0].replacements).toEqual([{value:'ok'}]);
});
test('network options omit credentials, refuse redirects; dictionary and rule filters work',async()=>{
 globalThis.fetch=(async (_url, init)=>{
  expect(init?.credentials).toBe('omit'); expect(init?.redirect).toBe('error');
  expect(init?.signal).toBeDefined();
  return Response.json({matches:[match]});
 }) as typeof fetch;
 expect((await checkText('text','ca',['xt'],[],'https://checker.example')).matches).toEqual([]);
 expect((await checkText('text','es',[],['TEST'],'https://checker.example')).matches).toEqual([]);
});
test('empty text does not use network; HTTP errors reject',async()=>{
 globalThis.fetch=(async()=>{throw new Error('network');}) as typeof fetch;
 expect(await checkText(' ','en-US')).toEqual({matches:[]});
 globalThis.fetch=(async()=>new Response('',{status:429})) as typeof fetch;
 await expect(checkText('text','en-US',[],[],'https://checker.example')).rejects.toThrow('429');
});
test('endpoint validation allows HTTPS and loopback HTTP only',()=>{
 expect(resolveApiUrl('https://checker.example')).toBe('https://checker.example/v2/check');
 expect(resolveApiUrl('http://localhost:8081/v2')).toBe('http://localhost:8081/v2/check');
 for(const url of ['', 'https://api.languagetool.org', 'https://api.languagetool.org./v2/check', 'http://example.org','https://user:pass@example.org','https://example.org/?token=secret','javascript:alert(1)']) expect(()=>resolveApiUrl(url)).toThrow();
});
