import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {parseCsv} from '../panel/core.mjs';
import {inferTeaching,approveTeaching,initialState} from '../panel/workflow.mjs';

// Exercise the declared input contract against an actual learned recipe.
// This is local contract validation, not a live MCP call or proof of Deska behavior.
function contractErrors(value,schema,path='input'){
 const errors=[];
 if(schema.enum&&!schema.enum.includes(value))errors.push(`${path}: value not allowed`);
 if(schema.type==='object'){
  if(!value||typeof value!=='object'||Array.isArray(value))return [`${path}: object required`];
  for(const key of schema.required??[])if(!Object.hasOwn(value,key))errors.push(`${path}.${key}: required`);
  for(const [key,item]of Object.entries(value)){
   if(schema.properties?.[key])errors.push(...contractErrors(item,schema.properties[key],`${path}.${key}`));
   else if(schema.additionalProperties===false)errors.push(`${path}.${key}: unknown property`);
  }
 }else if(schema.type==='array'){
  if(!Array.isArray(value))return [`${path}: array required`];
  if(value.length>schema.maxItems)errors.push(`${path}: too many items`);
  for(const [index,item]of value.entries())errors.push(...contractErrors(item,schema.items,`${path}[${index}]`));
 }else if(schema.type==='string'){
  if(typeof value!=='string')errors.push(`${path}: string required`);
  else if(value.length>schema.maxLength)errors.push(`${path}: string too long`);
 }else if(schema.type==='number'){
  if(typeof value!=='number'||!Number.isFinite(value)||value<schema.minimum||value>schema.maximum)errors.push(`${path}: number outside contract`);
 }
 return errors;
}

test('save_candidate contract accepts the recipe learned from the paired synthetic CSVs',async()=>{
 const load=async name=>parseCsv(await readFile(new URL(`../fixtures/${name}`,import.meta.url),'utf8'));
 const input=await load('teach-original.csv'),expected=await load('teach-expected.csv');
 const state=approveTeaching(initialState(),inferTeaching(input,expected));
 const manifest=JSON.parse(await readFile(new URL('../panel/panel.json',import.meta.url),'utf8'));
 const schema=manifest.agent.actions.find(a=>a.name==='save_candidate').input;
 const {id,recipe,mappings}=state.candidate;
 assert.deepEqual(contractErrors({id,recipe,mappings},schema),[]);
 assert.ok(contractErrors({id,recipe:[{op:'eval',code:'run arbitrary code'}]},schema).length>0);
 assert.ok(contractErrors({id,recipe:[{op:'replace',column:'sku',pattern:'-'.repeat(129),value:''}]},schema).length>0);
});
