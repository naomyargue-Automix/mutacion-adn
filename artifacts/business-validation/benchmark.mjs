import {readFile,writeFile} from 'node:fs/promises';
import {performance} from 'node:perf_hooks';
import os from 'node:os';
import {parseCsv,executeRecipe} from '../../spike/panel/core.mjs';
import {verifyUnits,unitTeaching} from '../../spike/panel/units.mjs';
import {initialState,inferTeaching,approveTeaching,importRows,runCurrent,saveCandidate,validateCurrent,activateCurrent,exportVerified} from '../../spike/panel/workflow.mjs';
const root=new URL('./',import.meta.url),load=async p=>(await readFile(new URL(p,root),'utf8')).replace(/^\uFEFF/,'');
const manifest=JSON.parse(await load('manifest.json'));
const measure=fn=>{let t=performance.now();try{return {value:fn(),ms:performance.now()-t};}catch(e){return {error:e.message,ms:performance.now()-t};}};
const stats=a=>({samples:a,median:[...a].sort((a,b)=>a-b)[Math.floor(a.length/2)],min:Math.min(...a),max:Math.max(...a)});
const teaching=unitTeaching(),base=approveTeaching(initialState(),teaching),dnaSnapshot=JSON.stringify(base.dna);
const adminInput=parseCsv(await load('data/admin-teach.csv')),adminExpected=parseCsv(await load('data/admin-teach.expected.csv'));
const learned=measure(()=>inferTeaching(adminInput,adminExpected));if(learned.error)throw Error(learned.error);
const adminBase=approveTeaching(initialState(),learned.value);
const report={at:new Date().toISOString(),node:process.version,platform:os.platform(),arch:os.arch(),cpu:os.cpus()[0].model,repetitions:5,clock:'performance.now milliseconds; same host, sequential warm runs; no SDK/render/model included',learning:{ordersRecipe:base.candidate.recipe,ordersExamples:teaching.examples.length,adminMs:learned.ms,adminExamples:adminInput.length,adminRecipe:adminBase.candidate.recipe},cases:[]};
for(const f of manifest.files.filter(f=>!f.name.includes('teach'))){
 const text=await load(f.input),p=measure(()=>parseCsv(text)),rows=p.value,admin=f.name.startsWith('admin'),s=admin?adminBase:base;
 const recipe=admin?s.candidate.recipe:[...s.candidate.recipe,{op:'convert_unit'}];
 const old=measure(()=>executeRecipe(rows,s.candidate.recipe,[],s.dna));
 const before=old.error?null:measure(()=>verifyUnits(rows,old.value,s.dna));
 const times={processing:[],verification:[]};let after;
 for(let i=0;i<5;i++){
  const x=measure(()=>executeRecipe(rows,recipe,[],s.dna));times.processing.push(x.ms);
  const v=x.error?null:measure(()=>verifyUnits(rows,x.value,s.dna));if(v)times.verification.push(v.ms);after={x,v};
 }
 let wf=importRows(s,rows);wf=saveCandidate(wf,{id:'benchmark-declarative',recipe});
 const validation=measure(()=>validateCurrent(wf));if(validation.error)throw Error(validation.error);
 const validated=validation.value;let exportMs=null,activationMs=null,outputBytes=0;
 if(f.expected){
  if(after.v?.value.status!=='VERIFIED'||!validated.evidence)throw Error('Expected valid '+f.name);
  const a=measure(()=>activateCurrent(validated));if(a.error)throw Error(a.error);activationMs=a.ms;
  const ex=measure(()=>exportVerified(a.value));exportMs=ex.ms;outputBytes=Buffer.byteLength(ex.value);
  await writeFile(new URL('results/'+f.name+'.csv',root),ex.value);
  const expected=parseCsv(await load(f.expected));let mismatches=0;
  for(let i=0;i<expected.length;i++)for(const k of Object.keys(expected[i]))if(String(after.x.value[i][k])!==expected[i][k])mismatches++;
  if(mismatches||after.x.value.length!==expected.length)throw Error('Independent mismatch '+f.name);
 }else{
  if(validated.evidence||validated.lastRun.status==='VERIFIED')throw Error('Unsafe verified '+f.name);
  try{exportVerified(validated);throw Error('Unsafe export '+f.name);}catch(e){if(e.message.startsWith('Unsafe export'))throw e;}
 }
 const entry={name:f.name,rows:rows.length,inputBytes:f.bytes,outputBytes,parseMs:p.ms,baselineProcessingMs:old.ms,baselineError:old.error??null,baselineVerificationMs:before?.ms??null,baselineStatus:before?.value.status??'UNVERIFIED',detectedDiscrepancies:before?.value.issues.length??null,discrepantRows:before?new Set(before.value.issues.map(i=>i.row)).size:null,injectedInvalidRows:f.invalid?.count??0,processingMs:stats(times.processing),verificationMs:times.verification.length?stats(times.verification):null,result:validated.lastRun.status,validationWorkflowMs:validation.ms,activationWorkflowMs:activationMs,exportMs,exactMatch:f.expected?true:null,blocked:!f.expected,agentRepairMs:null};
 report.cases.push(entry);console.log(f.name,entry.result,entry.processingMs.median.toFixed(2),entry.verificationMs?.median.toFixed(2)??'not executed');
 if(!admin&&JSON.stringify(s.dna)!==dnaSnapshot)throw Error('DNA changed');
}
await writeFile(new URL('benchmark.json',root),JSON.stringify(report,null,2)+'\n');
