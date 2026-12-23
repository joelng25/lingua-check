import {test,expect} from 'bun:test';
import {extractParagraphScope} from '../src/content/paragraph-scope';
import {mapLocaleToVariant,resolveAutoLanguage} from '../src/shared/language';
test('long paragraph scope contains the caret and remains bounded',()=>{
 const text='a'.repeat(8000); const scope=extractParagraphScope(text,7000);
 expect(scope.text.length).toBeLessThanOrEqual(2500); expect(scope.baseOffset).toBeLessThanOrEqual(7000);
 expect(scope.baseOffset+scope.text.length).toBeGreaterThanOrEqual(7000);
});
test('paragraph offsets map back to original text',()=>{
 const text='first\n'+'second '.repeat(100)+'\nlast'; const scope=extractParagraphScope(text,150);
 expect(text.slice(scope.baseOffset,scope.baseOffset+scope.text.length)).toBe(scope.text);
 expect(scope.baseOffset).toBe(6);
});
test('manual locale variants and reliable Catalan detection',()=>{
 expect(mapLocaleToVariant('ca-ES')).toBe('ca'); expect(mapLocaleToVariant('es-ES')).toBe('es');
 expect(mapLocaleToVariant('en-GB')).toBe('en-GB');
 expect(resolveAutoLanguage({code:'ca',percentage:99,reliable:true,source:'cld'},null).language).toBe('ca');
});
