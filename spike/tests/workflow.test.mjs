import test from 'node:test';
import assert from 'node:assert/strict';
import { inferTeaching, initialState, approveTeaching, importRows, runCurrent, validateCurrent, activateCurrent, proposeRepair, exportVerified } from '../panel/workflow.mjs';
const input=[{sku:' A-1 ',qty:'02'},{sku:' B-2 ',qty:'3'}];
const expected=[{sku:'A1',qty:'2'},{sku:'B2',qty:'3'}];
const taught=()=>approveTeaching(initialState(),inferTeaching(input,expected));
test('paired CSV learning discovers supported rules and reproduces unseen data',()=>{
 const s=importRows(taught(),[{sku:' C-3 ',qty:'04'}]);
 const result=runCurrent(s);
 assert.deepEqual(result.output,[{sku:'C3',qty:4}]);
 assert.equal(result.lastRun.status,'VERIFIED');
 assert.equal(exportVerified(result),'sku,qty\r\nC3,4');
});
test('teaching blocks unsupported changes, missing columns, empty data and unequal rows',()=>{
 assert.throws(()=>inferTeaching([{a:'x'}],[{a:'y'}]),/transformación/);
 assert.throws(()=>inferTeaching([{a:'x'}],[{b:'x'}]),/columnas/);
 assert.throws(()=>inferTeaching([],[]),/filas/);
 assert.throws(()=>inferTeaching(input,expected.slice(0,1)),/filas/);
});
test('verification and activation preserve DNA and invalidate evidence when input changes',()=>{
 let s=importRows(taught(),input);s=validateCurrent(s);
 const dna=JSON.stringify(s.dna);
 assert.equal(s.evidence.status,'VERIFIED');
 assert.throws(()=>activateCurrent(importRows(s,[{sku:'D',qty:'2'}])),/verifica/i);
 s=activateCurrent(s);
 assert.equal(s.candidate,null);assert.ok(s.active);assert.equal(JSON.stringify(s.dna),dna);
 assert.equal(s.generations.length,1);
 assert.throws(()=>exportVerified(importRows(s,input)),/verificado/);
});
test('failed run clears stale output and blocks download and activation',()=>{
 let s=activateCurrent(validateCurrent(importRows(taught(),input)));
 s=runCurrent(importRows(s,[{sku:'x',qty:'unknown'}]));
 assert.notEqual(s.lastRun.status,'VERIFIED');assert.deepEqual(s.output,[]);
 assert.throws(()=>exportVerified(s),/verificado/);
 assert.throws(()=>activateCurrent(s),/verifica/i);
});
test('repair uses approved examples without changing DNA and must pass validation',()=>{
 let s=activateCurrent(validateCurrent(importRows(taught(),input)));
 s.active={...s.active,recipe:[{op:'cast',column:'qty',type:'integer'}]};
 s=runCurrent(s);assert.equal(s.lastRun.status,'FAILED');
 const dna=JSON.stringify(s.dna);s=proposeRepair(s);
 assert.equal(JSON.stringify(s.dna),dna);assert.equal(s.evidence,null);
 assert.throws(()=>activateCurrent(s),/verifica/i);
 s=activateCurrent(validateCurrent(s));assert.equal(s.lastRun.status,'VERIFIED');
 assert.equal(s.generations.length,2);assert.equal(s.history.length,1);
});
test('candidate content changes invalidate verification even when its ID is reused',()=>{
 let s=validateCurrent(importRows(taught(),input));
 s.candidate.recipe=[];
 assert.throws(()=>activateCurrent(s),/verifica/i);
});

test('teaching refuses a normalization when examples fit conflicting transformations',()=>{
 assert.throws(()=>inferTeaching([{code:'a'}],[{code:'A'}]),/ambigu/i);
});
test('approving DNA again is blocked and an empty upload removes export eligibility',()=>{
 const s=taught();assert.throws(()=>approveTeaching(s,inferTeaching(input,expected)),/aprobado/);
 assert.throws(()=>exportVerified(importRows(runCurrent(importRows(s,input)),[])),/verificado/);
});
test('rollback verifies against current data and records the restored generation',async()=>{
 const {restorePrevious}=await import('../panel/workflow.mjs');
 let s=activateCurrent(validateCurrent(importRows(taught(),input)));
 s.lastRun={status:'FAILED',issues:[]};s.incident={issues:[]};s=activateCurrent(validateCurrent(proposeRepair(s)));
 const oldId=s.history[0].id;s=restorePrevious(s);
 assert.equal(s.active.id,oldId);assert.equal(s.history.length,0);assert.equal(s.lastRun.status,'VERIFIED');assert.equal(s.generations[2].origin,'rollback');
 assert.throws(()=>restorePrevious(s),/anterior/);
});

test('numeric source blanks never become a verified zero',()=>{
 for(const value of ['', '   ']){
  const result=runCurrent(importRows(taught(),[{sku:' C-3 ',qty:value}]));
  assert.equal(result.lastRun.status,'UNVERIFIED');
  assert.deepEqual(result.output,[]);
  assert.throws(()=>exportVerified(result),/verificado/);
 }
});
test('failed candidate validation identifies the blocked proposal for its visible lineage',()=>{
 let s=importRows(taught(),[{sku:'x',qty:'unknown'}]);const candidateId=s.candidate.id;
 s=validateCurrent(s);
 assert.equal(s.lastRun.versionId,candidateId);assert.equal(s.lastRun.status,'UNVERIFIED');
});
