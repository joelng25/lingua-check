export interface ProtectedRange {start:number;end:number}
/** Prose checks must not rewrite URLs, mail addresses or explicitly marked code. */
export function protectedRanges(text:string):ProtectedRange[] {
 const ranges:ProtectedRange[]=[];
 for(const pattern of [/```[\s\S]*?(?:```|$)/g,/~~~[\s\S]*?(?:~~~|$)/g,/`[^`\n]+`/g,/\b(?:https?:\/\/|www\.)[^\s<>]+/g,/\b[\w.+-]+@[\w.-]+\.[a-z]{2,}\b/gi,/\]\(([^)\n]+)\)/g]) {
  for(const match of text.matchAll(pattern)) ranges.push({start:match.index,end:match.index+match[0].length});
 }
 return ranges.sort((a,b)=>a.start-b.start);
}
export function overlapsProtected(ranges:ProtectedRange[],offset:number,length:number):boolean {
 return ranges.some(range=>offset<range.end&&offset+Math.max(1,length)>range.start);
}
