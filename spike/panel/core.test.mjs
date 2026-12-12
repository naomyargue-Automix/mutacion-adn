import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import { parseCsv, stringifyCsv, validateRecipe, activateCandidate, executeRecipe, verifyOutput, createEvidence, rollbackVersion, learnRecipe } from './core.mjs';

test('round trips quoted CSV values and commas', () => {
  const rows = parseCsv('sku,name,qty\nA1,"Bolt, large",2\nB2,"He said ""yes""",3');
  assert.deepEqual(rows, [{sku:'A1',name:'Bolt, large',qty:'2'},{sku:'B2',name:'He said "yes"',qty:'3'}]);
  assert.deepEqual(parseCsv(stringifyCsv(rows)), rows);
});

test('synthetic learning and evaluation fixtures cover normal, silent failure and negative inputs', async()=>{
  const load=async name=>parseCsv(await readFile(new URL(`../fixtures/${name}`,import.meta.url),'utf8'));
  const learning=await load('learning.csv'), normal=await load('normal.csv'), silent=await load('silent-failure.csv'), negative=await load('negative.csv');
  const recipe=[{op:'normalize',column:'sku',mode:'trim-lower'},{op:'cast',column:'qty',type:'integer'}];
  assert.deepEqual(executeRecipe(learning,recipe),[{sku:'a1',qty:2},{sku:'b2',qty:3}]);
  const dna={rules:{required:['sku','qty'],preserveRowCount:true},equivalences:[{from:'sku',to:'sku',mode:'trim-lower'},{from:'qty',to:'qty',type:'integer'}],calculations:[]};
  const normalOut=executeRecipe(normal,recipe); assert.equal(verifyOutput(normal,normalOut,dna).status,'VERIFIED');
  const silentOut=executeRecipe(silent,[{op:'cast',column:'qty',type:'integer'}]); assert.equal(verifyOutput(normal,silentOut,dna).status,'FAILED');
  assert.throws(()=>executeRecipe(negative,recipe),/invalid cast/);
});

test('rejects malformed recipe operations and parameters', () => {
  assert.throws(() => validateRecipe([{op:'eval', code:'1+1'}]), /operation/);
  assert.throws(() => validateRecipe([{op:'rename', from:'x', to:''}]), /parameter/);
});

test('activation keeps DNA binding and refuses invalid candidate', () => {
  const dna = {version:'dna-1', digest:'protected'};
  const active = {id:'v1', recipe:[{op:'select', columns:['sku']}]};
  const candidate={id:'v2',recipe:[{op:'select',columns:['sku']}]};
  const evidence={dnaVersion:'dna-1',dnaDigest:'protected',candidateId:'v2',testVersion:'t1',dataDigest:'data',status:'VERIFIED'};
  assert.equal(activateCandidate(active,candidate,dna,{...evidence,dnaVersion:'dna-0'}),null);
  assert.equal(activateCandidate(active,candidate,dna,evidence,'data'),candidate);
  assert.equal(activateCandidate(active,candidate,dna,evidence,'changed'),null);
});

test('executes authorized typed operations deterministically',()=>{
  const rows=[{sku:' A1 ',qty:'2',price:'3'},{sku:'b2',qty:'4',price:'5'}];
  const recipe=[{op:'normalize',column:'sku',mode:'trim'},{op:'cast',column:'qty',type:'integer'},{op:'calculate',column:'amount',left:'qty',right:'price',operator:'multiply'}];
  assert.deepEqual(executeRecipe(rows,recipe),[{sku:'A1',qty:2,price:'3',amount:6},{sku:'b2',qty:4,price:'5',amount:20}]);
  assert.deepEqual(executeRecipe(rows,recipe),executeRecipe(rows,recipe));
});

test('verifies output against protected rules independently of recipe',()=>{
  const dna={rules:{required:['sku','qty'],preserveRowCount:true},equivalences:[{from:'sku',to:'sku'},{from:'qty',to:'qty',type:'number'}],calculations:[]};
  assert.equal(verifyOutput([{sku:'A',qty:2}],[{sku:'A',qty:2}],dna).status,'VERIFIED');
  assert.equal(verifyOutput([{sku:'A',qty:2}],[{sku:'A',qty:1}],dna).status,'FAILED');
  assert.equal(verifyOutput([{sku:'A',qty:2}],[{sku:'A'}],dna).status,'UNVERIFIED');
  assert.equal(verifyOutput([],[],dna).status,'UNVERIFIED');
  assert.equal(verifyOutput([{sku:'A',qty:2}],[],dna).status,'UNVERIFIED');
  const pair=[{sku:'A',qty:2},{sku:'B',qty:8}];
  const wrongButSameTotal=[{sku:'A',qty:8},{sku:'B',qty:2}];
  const result=verifyOutput(pair,wrongButSameTotal,dna);
  assert.equal(result.status,'FAILED'); assert.equal(result.issues.length,2);
  assert.equal(verifyOutput([{sku:'A',qty:'unknown'}],[{sku:'A',qty:0}],dna).status,'UNVERIFIED');
});

test('learns declarative recipe from examples and verifies current rows against ADN equivalences',()=>{
  const examples=[{input:{sku:' a-1 ',qty:'2',unit:'3'},output:{sku:'A1',quantity:2,amount:6}}];
  const dna={version:'d1',approved:true,rules:{required:['sku','quantity','amount'],preserveRowCount:true},equivalences:[{from:'sku',to:'sku',mode:'trim-remove-hyphen-upper'},{from:'qty',to:'quantity',type:'integer'},{from:'unit',to:'unit',type:'number'}],calculations:[{column:'amount',left:'quantity',right:'unit',operator:'multiply'}]};
  const recipe=learnRecipe(examples,dna);
  assert.ok(Array.isArray(recipe));
  const input=[{sku:'b-2',qty:'4',unit:'2'}];
  const expected=[{sku:'B2',quantity:4,unit:2,amount:8}];
  const actual=executeRecipe(input,recipe);
  assert.equal(verifyOutput(input,actual,dna).status,'VERIFIED');
  assert.equal(verifyOutput(input,[{...actual[0],amount:7}],dna).status,'FAILED');
});

test('verification evidence binds exact candidate, DNA and test versions',()=>{
  const evidence=createEvidence({candidateId:'c1',dnaVersion:'d1',dnaDigest:'hash',testVersion:'t1',dataDigest:'data',status:'VERIFIED'});
  assert.equal(activateCandidate({}, {id:'c1',recipe:[{op:'select',columns:['sku']}]}, {version:'d1',digest:'hash'}, evidence,'data')?.id,'c1');
  assert.equal(activateCandidate({}, {id:'c1',recipe:[{op:'select',columns:['sku']}]}, {version:'d2',digest:'hash'}, evidence,'data'),null);
});

test('rollback restores last active recipe and rejects missing history',()=>{
  const history=[{id:'v1',recipe:[{op:'select',columns:['sku']}]}];
  assert.deepEqual(rollbackVersion(history),{active:history[0],history:[]});
  assert.equal(rollbackVersion([]),null);
});

test('rollback restores active version with its lookup mappings',()=>{
  const old={id:'v1',recipe:[{op:'lookup',column:'sku',mappingId:'m'}],mappings:[{id:'m',key:'A',value:'A1'}]};
  const restored=rollbackVersion([old]);
  assert.deepEqual(restored.active.mappings,old.mappings);
  assert.deepEqual(executeRecipe([{sku:'A'}],restored.active.recipe,restored.active.mappings),[{sku:'A1'}]);
});

test('executes lookup from bounded, separately supplied mapping rows',()=>{
  const input=[{sku:'A'}], recipe=[{op:'lookup',column:'sku',mappingId:'sku-map'}];
  const mappings=[{id:'sku-map',key:'A',value:'A-01'}];
  assert.deepEqual(executeRecipe(input,recipe,mappings),[{sku:'A-01'}]);
  assert.throws(()=>executeRecipe(input,recipe,[]),/table missing/);
});

test('MCP manifest stays within Deska schema depth and size limits',async()=>{
  const manifest=JSON.parse(await readFile(new URL('./panel.json',import.meta.url),'utf8'));
  assert.ok(JSON.stringify(manifest.agent.actions).length<8192);
  const visit=(schema,depth=1)=>{
    assert.ok(depth<=4,`schema exceeds depth four`);
    if(schema.properties)for(const child of Object.values(schema.properties))visit(child,depth+1);
    if(schema.items)visit(schema.items,depth+1);
    if(schema.additionalProperties&&typeof schema.additionalProperties==='object')visit(schema.additionalProperties,depth+1);
  };
  for(const action of manifest.agent.actions){visit(action.input);if(action.output)visit(action.output);}
});
