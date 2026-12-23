import {readFile,writeFile} from 'node:fs/promises';
import {resolve} from 'node:path';
import {pathToFileURL} from 'node:url';
export const BUDGETS={coldMs:2000,warmP95Ms:100,retainedHeapBytes:80*1024*1024};
export function checkBudgets(report,budgets=BUDGETS) {
 const failures=[];const p95={};
 if(!report.timings?.length||!report.workerHeapAfterGC?.usedSize) failures.push('Missing cold/heap evidence');
 for(const sample of report.timings??[]) if(!Number.isFinite(sample.ms)||sample.ms>budgets.coldMs) failures.push(`Cold ${sample.language}: ${sample.ms}`);
 for(const language of ['ca','es','en-US']) {
  const samples=(report.warmSamples??[]).filter(sample=>sample.language===language).map(sample=>sample.ms).sort((a,b)=>a-b);
  if(samples.length<20||samples.some(ms=>!Number.isFinite(ms))) {failures.push(`Missing warm samples: ${language}`);continue;}
  p95[language]=samples[Math.ceil(samples.length*0.95)-1];
  if(p95[language]>budgets.warmP95Ms) failures.push(`Warm p95 ${language}: ${p95[language]}`);
 }
 if(report.workerHeapAfterGC?.usedSize>budgets.retainedHeapBytes) failures.push('Retained worker heap exceeds budget');
 if(!Array.isArray(report.blockedNetworkRequests)||report.blockedNetworkRequests.length) failures.push('HTTP requests observed or missing evidence');
 if(!Array.isArray(report.pageErrors)||report.pageErrors.length) failures.push('Page errors observed or missing evidence');
 return {budgets,p95,retainedHeapBytes:report.workerHeapAfterGC?.usedSize,failures};
}
if(process.argv[1]&&pathToFileURL(resolve(process.argv[1])).href===import.meta.url) {
 const report=JSON.parse(await readFile(process.argv[2]??'release/local-browser-smoke.json','utf8'));
 const result=checkBudgets(report);await writeFile('release/browser-budget-report.json',JSON.stringify(result,null,2));
 console.log(JSON.stringify(result,null,2));if(result.failures.length) process.exitCode=1;
}
