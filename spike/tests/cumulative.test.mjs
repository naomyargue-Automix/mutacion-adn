import test from 'node:test';import assert from 'node:assert/strict';
import {executeRecipe,validateRecipe} from '../panel/core.mjs';
import {unitTeaching} from '../panel/units.mjs';
import {initialState,approveTeaching,importRows,runCurrent,saveCandidate,validateCurrent,activateCurrent,exportVerified} from '../panel/workflow.mjs';
const approved=()=>approveTeaching(initialState(),unitTeaching());
const candidate=s=>saveCandidate(s,{id:'cumulative',recipe:[{op:'convert_unit'}],mappings:[]});
test('protected unit conversion handles pieces boxes and mixed rows without changing DNA',()=>{
 let s=approved();const dna=JSON.stringify(s.dna);
 for(const rows of [[{sku:'X',qty:'19',unit:'piece'}],[{sku:'Y',qty:'7',unit:'box'}],[{sku:'X',qty:'19',unit:'piece'},{sku:'Y',qty:'7',unit:'box'}]]){
  let n=activateCurrent(validateCurrent(candidate(importRows(s,rows))));assert.equal(n.lastRun.status,'VERIFIED');assert.equal(n.output[0].qty,rows[0].unit==='piece'?19:84);if(rows.length===2)assert.equal(n.output[1].qty,84);assert.equal(JSON.stringify(n.dna),dna);
 }
});
test('unknown blank noninteger negative and unsafe quantities or units block activation and download',()=>{
 for(const [qty,unit] of [['unknown','box'],['','piece'],[' ','piece'],['1.5','box'],['-1','piece'],['9007199254740991','box'],['3','pallet']]){
  const s=validateCurrent(candidate(importRows(approved(),[{sku:'Z',qty,unit}])));assert.notEqual(s.lastRun.status,'VERIFIED');assert.equal(s.evidence,null);assert.throws(()=>activateCurrent(s));assert.throws(()=>exportVerified(s));
 }
});
test('candidate cannot override the protected factors and needs approved DNA',()=>{
 assert.throws(()=>validateRecipe([{op:'convert_unit',factor:99}]));
 assert.throws(()=>executeRecipe([{sku:'Z',qty:'2',unit:'box'}],[{op:'convert_unit'}],[]));
});
test('unit candidate validation preserves approved learning examples',()=>{
 let s=importRows(approved(),[{sku:'X',qty:'2',unit:'box'}]);
 s=saveCandidate(s,{id:'boxes-only',recipe:[{op:'convert',column:'qty',factor:12},{op:'replace',column:'unit',pattern:'box',value:'piece'}],mappings:[]});s=validateCurrent(s);
 assert.equal(s.evidence,null);assert.notEqual(s.lastRun.status,'VERIFIED');
});
test('incident stays pending when data changes and resolves only on verified repair of same data',()=>{
 let s=activateCurrent(validateCurrent(importRows(approved(),[{sku:'A',qty:'24',unit:'piece'}])));
 s=runCurrent(importRows(s,[{sku:'A',qty:'2',unit:'box'}]));assert.equal(s.incident.resolution,'pending');
 const different=runCurrent(importRows(s,[{sku:'B',qty:'8',unit:'piece'}]));assert.equal(different.incident.resolution,'pending');
 s=activateCurrent(validateCurrent(candidate(s)));assert.equal(s.incident.resolution,'resolved');assert.equal(s.incident.beforeOutput[0].qty,2);assert.equal(s.incident.afterOutput[0].qty,24);assert.equal(s.generations.at(-1).changes[0].after,'Usar equivalencias protegidas por unidad');
});
test('evidence from the previous unit verifier cannot activate a cumulative candidate',()=>{
 let s=validateCurrent(candidate(importRows(approved(),[{sku:'A',qty:'2',unit:'box'}])));s.evidence.testVersion='protected-rules-1';assert.throws(()=>activateCurrent(s));
});
test('running an unactivated candidate cannot bypass mandatory cumulative regression checks',()=>{
 let s=importRows(approved(),[{sku:'A',qty:'2',unit:'box'}]);
 s=saveCandidate(s,{id:'boxes-only',recipe:[{op:'convert',column:'qty',factor:12},{op:'replace',column:'unit',pattern:'box',value:'piece'}]});
 s=validateCurrent(s);
 s=runCurrent(s);assert.equal(s.lastRun.status,'FAILED');assert.equal(s.incident?.resolution,'pending');assert.equal(s.evidence,null);assert.throws(()=>exportVerified(s));
});
test('incident repair compares recipe contents even when candidate ID is reused',()=>{
 let s=activateCurrent(validateCurrent(importRows(approved(),[{sku:'A',qty:'24',unit:'piece'}])));
 s=runCurrent(importRows(s,[{sku:'A',qty:'2',unit:'box'}]));const incidentId=s.incident.version;
 s=activateCurrent(validateCurrent(saveCandidate(s,{id:incidentId,recipe:[{op:'convert_unit'}]})));
 assert.equal(s.incident.resolution,'resolved');assert.equal(s.output[0].qty,24);
});
