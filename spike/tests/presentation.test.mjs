import test from 'node:test';
import assert from 'node:assert/strict';
import {describeStep,recipeChanges} from '../panel/presentation.mjs';
test('repair comparison distinguishes text direction and exposes changed parameters in plain language',()=>{
 const active={recipe:[{op:'normalize',column:'sku',mode:'lower'}]};
 const candidate={recipe:[{op:'normalize',column:'sku',mode:'upper'}]};
 assert.deepEqual(recipeChanges(active,candidate),[{before:'sku: convertir a minúsculas',after:'sku: convertir a mayúsculas'}]);
 assert.equal(describeStep({op:'convert',column:'qty',factor:12}),'qty: multiplicar por 12');
 assert.equal(describeStep({op:'replace',column:'sku',pattern:'-',value:''}),'sku: sustituir «-» por «vacío»');
});
test('identical recipe reports no changes rather than inventing a repair',()=>{
 const version={recipe:[{op:'cast',column:'qty',type:'integer'}]};
 assert.deepEqual(recipeChanges(version,version),[]);
});
test('only latest activation of a restored recipe is marked current',async()=>{
 const {currentGeneration}=await import('../panel/presentation.mjs');
 assert.equal(currentGeneration([{number:1,id:'v1'},{number:2,id:'v2'},{number:3,id:'v1'}],'v1'),3);
});
