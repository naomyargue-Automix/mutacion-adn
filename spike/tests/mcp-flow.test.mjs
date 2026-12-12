import test from 'node:test';import assert from 'node:assert/strict';
import {initialState,approveTeaching} from '../panel/workflow.mjs';import {unitTeaching} from '../panel/units.mjs';import {mcpAction} from '../panel/mcp.mjs';
test('MCP learning cannot approve or modify DNA and diagnosis exposes bounded actionable evidence',()=>{
 let s=approveTeaching(initialState(),unitTeaching());const dna=JSON.stringify(s.dna);
 s=mcpAction(s,'import_csv',{csv:'sku,qty,unit\nA,2,box'}).state;
 s=mcpAction(s,'run_current',{}).state;
 const result=mcpAction(s,'diagnose',{}).result;assert.equal(result.status,'FAILED');assert.equal(result.issues[0].expected,24);assert.equal(result.units.factors.box,12);
 assert.equal(JSON.stringify(s.dna),dna);assert.throws(()=>mcpAction(s,'approve_dna',{}));assert.equal(mcpAction(s,'get_results',{}).result.downloadAllowed,false);
});
test('read schemas satisfy installed Deska maximum string bound',async()=>{
 const {readFile}=await import('node:fs/promises');const m=JSON.parse(await readFile(new URL('../panel/panel.json',import.meta.url),'utf8'));
 for(const action of m.agent.actions)for(const value of Object.values(action.output?.properties??{}))if(value.type==='string')assert.ok(value.maxLength<=4000);
});
