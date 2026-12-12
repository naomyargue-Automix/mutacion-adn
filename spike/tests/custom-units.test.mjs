import test from 'node:test';import assert from 'node:assert/strict';
import * as units from '../panel/units.mjs';
import {initialState,approveTeaching,importRows,runCurrent,saveCandidate,validateCurrent,activateCurrent,exportVerified} from '../panel/workflow.mjs';
import {mcpAction} from '../panel/mcp.mjs';
const rows=[{referencia:'SKU-001',cantidad:'24',medida:'pieza',...Object.fromEntries(Array.from({length:26},(_,i)=>['campo'+i,'dato '+i]))}];
const config={quantity:'cantidad',column:'medida',canonical:'pieza',equivalences:[{unit:'pieza',factor:1},{unit:'caja',factor:12},{unit:'paquete',factor:5},{unit:'docena',factor:12}]};
function teach(input=rows,c=config){assert.equal(typeof units.customUnitTeaching,'function','consumer configuration must build teaching without fixture presets');return units.customUnitTeaching(input,c);}
test('consumer unit configuration protects all 29 columns and repairs Spanish mixed units cumulatively',()=>{
 let s=approveTeaching(initialState(),teach());const dna=JSON.stringify(s.dna);assert.equal(s.dna.rules.required.length,29);
 s=activateCurrent(validateCurrent(importRows(s,rows)));
 const mixed=[{...rows[0],cantidad:'7',medida:'caja'},{...rows[0],referencia:'SKU-002',cantidad:'11',medida:'pieza'},{...rows[0],cantidad:'3',medida:'paquete'}];
 s=runCurrent(importRows(s,mixed));assert.equal(s.lastRun.status,'FAILED');assert.equal(s.output[0].cantidad,7);
 s=activateCurrent(validateCurrent(saveCandidate(s,{id:'agent-custom',recipe:[{op:'convert_unit'}]})));
 assert.deepEqual(s.output.map(r=>r.cantidad),[84,11,15]);assert.ok(s.output.every(r=>r.medida==='pieza'));assert.equal(JSON.stringify(s.dna),dna);assert.equal(s.output[0].campo25,'dato 25');assert.equal(s.incident.resolution,'resolved');assert.ok(exportVerified(s));
 s=runCurrent(importRows(s,[{...rows[0],medida:'desconocida'}]));assert.equal(s.lastRun.status,'UNVERIFIED');assert.throws(()=>exportVerified(s));
});
test('consumer factors and names are generic; canonical factor is one and configuration is immutable after approval',()=>{
 const input=[{amount:'13',measure:'unidad Ω',memo:'conservar'}];
 const c={quantity:'amount',column:'measure',canonical:'unidad Ω',equivalences:[{unit:'envase XL',factor:7},{unit:'bulto',factor:3}]};
 let s=approveTeaching(initialState(),teach(input,c));c.equivalences[0].factor=99;
 s=activateCurrent(validateCurrent(saveCandidate(importRows(s,[{amount:'8',measure:'envase XL',memo:'conservar'}]),{id:'generic',recipe:[{op:'convert_unit'}]})));
 assert.equal(s.output[0].amount,56);assert.equal(s.output[0].measure,'unidad Ω');assert.equal(s.output[0].memo,'conservar');assert.equal(s.dna.units.factors['unidad Ω'],1);assert.throws(()=>approveTeaching(s,teach(input,{...c,equivalences:[]})));
});
test('invalid or ambiguous custom policies cannot create approved teaching',()=>{
 for(const equivalences of [[{unit:'caja',factor:0}],[{unit:'caja',factor:-2}],[{unit:'caja',factor:1.5}],[{unit:'caja',factor:Infinity}],[{unit:'caja',factor:'12x'}],[{unit:'caja',factor:''}],[{unit:'',factor:2}],[{unit:'caja\n',factor:2}],[{unit:'caja',factor:12},{unit:' CAJA ',factor:6}],[{unit:'pieza',factor:2}]])assert.throws(()=>teach(rows,{...config,equivalences}));
 for(const patch of [{quantity:'missing'},{column:'missing'},{quantity:'medida'},{canonical:''},{canonical:'pieza\n'}])assert.throws(()=>teach(rows,{...config,...patch}));
 for(const cantidad of ['','desconocido','-1','1.5','9007199254740992'])assert.throws(()=>teach([{...rows[0],cantidad}]));
 assert.throws(()=>teach([{...rows[0],medida:'caja'}]),/destino/);
});
test('MCP results stay within real Deska read limit with 29-column records and generation evidence',()=>{
 let s=approveTeaching(initialState(),teach());s=activateCurrent(validateCurrent(importRows(s,rows)));
 s=runCurrent(importRows(s,Array.from({length:8},()=>({...rows[0],cantidad:'2',medida:'caja',campo25:'texto '.repeat(90)}))));
 s=activateCurrent(validateCurrent(saveCandidate(s,{id:'wide-record',recipe:[{op:'convert_unit'}]})));
 const result=mcpAction(s,'get_results').result;assert.ok(JSON.stringify(result).length<=4000);assert.equal(result.rowCount,8);assert.equal(result.status,'VERIFIED');assert.equal(result.downloadAllowed,true);assert.ok(result.preview.length<5);assert.equal(result.preview[0]?.cantidad,24);
 assert.equal(mcpAction(s,'diagnose').result.units.factors.caja,12);
});
test('diagnose always exposes the complete approved policy within Deska read bounds for large configurations',()=>{
 const source=[{quantity:'8',unit:'destino',...Object.fromEntries(Array.from({length:27},(_,i)=>['column_'+i+'x'.repeat(60),'v']))}];
 const equivalences=Array.from({length:32},(_,i)=>({unit:('unidad '+i+' ').padEnd(64,'x'),factor:1000000000000000}));
 let s=approveTeaching(initialState(),teach(source,{quantity:'quantity',column:'unit',canonical:'destino',equivalences}));
 s=importRows(s,[{...source[0],unit:equivalences[0].unit}]);s=runCurrent(s);
 s=saveCandidate(s,{id:'long-preview',recipe:Array.from({length:20},()=>({op:'replace',column:'quantity',pattern:'a'.repeat(128),value:'b'.repeat(128)}))});const snapshot=JSON.stringify(s);
 const d=mcpAction(s,'diagnose').result;assert.ok(JSON.stringify(d).length<=4000);assert.equal(Object.keys(d.units.factors).length,33);assert.equal(d.units.factors[equivalences[31].unit],1000000000000000);assert.equal(d.inputProfile.rows,1);assert.equal(d.status,'FAILED');
 assert.equal(JSON.stringify(s),snapshot,'bounded reads must not mutate stored recipes');
});
