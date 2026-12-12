import test from 'node:test';import assert from 'node:assert/strict';
import {initialState,approveTeaching,importRows,runCurrent,saveCandidate,validateCurrent,activateCurrent,exportVerified} from '../panel/workflow.mjs';
import {unitTeaching} from '../panel/units.mjs';
const pieces=[{sku:'A',qty:'24',unit:'piece'}],boxes=[{sku:'A',qty:'2',unit:'box'}];
const old=()=>activateCurrent(validateCurrent(importRows(approveTeaching(initialState(),unitTeaching()),pieces)));
const repair=[{op:'cast',column:'qty',type:'integer'},{op:'lookup',column:'unit',mappingId:'units'},{op:'cast',column:'unit',type:'integer'},{op:'calculate',column:'qty',left:'qty',right:'unit',operator:'multiply'},{op:'cast',column:'unit',type:'string'},{op:'replace',column:'unit',pattern:'12',value:'piece'},{op:'replace',column:'unit',pattern:'1',value:'piece'}];
const mappings=[{id:'units',key:'piece',value:'1'},{id:'units',key:'box',value:'12'}];
test('silent piece to box change is detected, distinct MCP candidate repairs same input and preserves DNA',()=>{
 let s=old();const dna=JSON.stringify(s.dna),previous=JSON.stringify(s.active.recipe);s=runCurrent(importRows(s,boxes));assert.equal(s.lastRun.status,'FAILED');assert.equal(s.output[0].qty,2);
 s=saveCandidate(s,{id:'agent-box-repair',recipe:repair,mappings});assert.notEqual(JSON.stringify(s.candidate.recipe),previous);s=validateCurrent(s);assert.equal(s.lastRun.status,'VERIFIED');s=activateCurrent(s);s=runCurrent(s);assert.equal(s.output[0].qty,24);assert.equal(s.output[0].unit,'piece');assert.equal(JSON.stringify(s.dna),dna);assert.match(exportVerified(s),/A,24,piece/);
});
test('missing authorized equivalence blocks even a candidate that guesses a conversion',()=>{
 let s=runCurrent(importRows(old(),[{sku:'A',qty:'2',unit:'pallet'}]));assert.equal(s.lastRun.status,'UNVERIFIED');s=saveCandidate(s,{id:'guess',recipe:[{op:'cast',column:'qty',type:'integer'},{op:'convert',column:'qty',factor:12},{op:'replace',column:'unit',pattern:'pallet',value:'piece'}],mappings:[]});s=validateCurrent(s);assert.equal(s.evidence,null);assert.throws(()=>activateCurrent(s));assert.throws(()=>exportVerified(s));
});
