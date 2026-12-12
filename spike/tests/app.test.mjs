// Integration harness for the real UI adapter; the SDK transport is a test double,
// never evidence of a live Deska connection. No rendering assertions are made here.
import test from 'node:test';
import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
class Element {
 constructor(tag='div'){this.tagName=tag;this.children=[];this.listeners={};this.disabled=false;this.value='';this.textContent='';this.hidden=false;}
 append(...nodes){this.children.push(...nodes);}
 replaceChildren(...nodes){this.children=nodes;}
 setAttribute(k,v){this[k]=v;}
 removeAttribute(k){delete this[k];}
 addEventListener(k,fn){this.listeners[k]=fn;}
 click(){this.clicked=true;}
 remove(){}
}
const settle=()=>new Promise(resolve=>setImmediate(resolve));
async function mount(stored=null,{delay=false}={}){
 const html=await readFile(new URL('../panel/index.html',import.meta.url),'utf8');
 const elements=Object.fromEntries([...html.matchAll(/<([a-z]+)[^>]*\bid="([^"]+)"[^>]*>/g)].map(m=>[m[2],new Element(m[1])]));
 const views=['home','teach','run','evolution'].map(k=>{elements[k].id=k;return elements[k];});
 const links=views.map(v=>{const a=new Element('a');a.dataset={view:v.id};return a;});
 let saved=stored,releaseReady;const readyPromise=delay?new Promise(resolve=>releaseReady=resolve):Promise.resolve({});
 const sdk={ready:()=>readyPromise,storage:{get:async()=>structuredClone(saved),set:async(k,value)=>{saved=structuredClone(value);}},on:(name,fn)=>{sdk.events[name]=fn;},events:{},agent:{respond:async(callId,result)=>{sdk.responses.push({callId,result});return true;}},responses:[],files:{save:async(blob)=>{sdk.download=await blob.text();return true;}}};
 globalThis.document={getElementById:id=>elements[id],createElement:tag=>new Element(tag),querySelectorAll:selector=>selector==='.view'?views:links,body:new Element('body')};
 globalThis.window={deska:sdk,addEventListener(){}};globalThis.location={hash:''};
 await import(`../panel/app.js?test=${crypto.randomUUID()}`);
 if(!delay){for(let i=0;i<5;i++)await settle();}
 const upload=async(id,name,text)=>{await elements[id].listeners.change({target:{files:[{name,size:text.length,text:async()=>text}]}});};
 return{elements,sdk,upload,state:()=>saved,releaseReady};
}
test('real UI adapter completes Teach / Run / Evolution / download and blocks failed data',async()=>{
 const {elements:e,sdk,upload,state}=await mount();
 await upload('original','original.csv','sku,qty\n A-1 ,02\n B-2 ,3');
 await upload('expected','expected.csv','sku,qty\nA1,2\nB2,3');
 await e.learn.onclick();assert.equal(e.approveDna.disabled,false);
 await e.approveDna.onclick();assert.ok(state().dna.approved);
 await upload('file','new.csv','sku,qty\n C-3 ,04');
 await e.runData.onclick();assert.equal(e.export.disabled,false);assert.equal(e.resultStatus.textContent,'Verificado');
 await e.validate.onclick();assert.equal(e.activate.disabled,false);
 await e.activate.onclick();assert.equal(state().generations.length,1);
 await e.export.onclick();assert.equal(sdk.download,'sku,qty\r\nC3,4');
 await upload('file','bad.csv','sku,qty\n C-3 ,unknown');
 assert.equal(e.export.disabled,true);
 await e.runData.onclick();assert.equal(e.export.disabled,true);assert.notEqual(state().lastRun.status,'VERIFIED');
});
test('UI remains locked until Deska state loads and reads existing approved DNA',async()=>{
 const {elements:e,releaseReady,state}=await mount({dna:{approved:true,version:'existing',rules:{required:['sku'],preserveRowCount:true},equivalences:[{from:'sku',to:'sku',mode:'upper'}],calculations:[]}}, {delay:true});
 assert.equal(e.original.disabled,true);assert.equal(e.file.disabled,true);
 releaseReady({});for(let i=0;i<5;i++)await settle();
 assert.equal(e.file.disabled,false);assert.equal(state().dna.version,'existing');
});
test('Deska storage event refreshes the visible UI after an external action',async()=>{
 const {sdk,elements:e}=await mount();
 await sdk.storage.set('spikeState',{dna:{approved:true,rules:{required:['sku']}}});
 await sdk.events.storage({key:'spikeState'});
 assert.equal(e.globalDna.textContent,'ADN aprobado');
});
const textOf=el=>[el.textContent,...el.children.map(textOf)].join(' ');
test('existing approved DNA remains readable even when legacy storage lacks teaching examples',async()=>{
 const {elements:e}=await mount({dna:{approved:true,version:'existing',rules:{required:['sku'],preserveRowCount:true},equivalences:[{from:'sku',to:'sku',mode:'upper'}],calculations:[]}});
 assert.match(textOf(e.detectedRules),/mayúsculas/);
 assert.match(e.teachingState.textContent,/Aprobado/);
});
test('MCP read on empty state answers safely and never exposes file contents',async()=>{
 const {sdk}=await mount();await sdk.events['agent.action']({callId:'read-1',action:'read_state',input:{}});
 assert.deepEqual(sdk.responses.at(-1).result,{dnaVersion:'none',activeVersion:'none',candidateVersion:'none',rulesSummary:'Sin ADN aprobado',recipeSummary:'Sin receta activa',diagnosticSummary:'Sin ejecución'});
});
test('uploading an Excel BOM file and running a CSV without BOM use the same columns',async()=>{
 const {elements:e,upload,state}=await mount();
 await upload('original','excel.csv','\uFEFFsku,qty\n A-1 ,02\n B-2 ,3');
 await upload('expected','expected.csv','sku,qty\nA1,2\nB2,3');await e.learn.onclick();
 assert.equal(e.approveDna.disabled,false);await e.approveDna.onclick();
 await upload('file','new.csv','sku,qty\n C-3 ,04');await e.runData.onclick();
 assert.equal(state().lastRun.status,'VERIFIED');
});
test('shared storage refresh received while a UI action is busy is replayed after it finishes',async()=>{
 const {sdk,elements:e}=await mount();let releaseRead;
 const savedGet=sdk.storage.get;let delayed=true;
 sdk.storage.get=async()=>{if(delayed){delayed=false;await new Promise(resolve=>releaseRead=resolve);}return savedGet();};
 const pending=e.learn.onclick();await settle();
 await sdk.storage.set('spikeState',{dna:{approved:true,rules:{required:['sku']}}});
 await sdk.events.storage({key:'spikeState'});releaseRead();await pending;
 assert.equal(e.globalDna.textContent,'ADN aprobado');
});
test('after activation the verification panel describes active version instead of an absent proposal',async()=>{
 const {elements:e,upload}=await mount();
 await upload('original','original.csv','sku,qty\n A-1 ,02\n B-2 ,3');
 await upload('expected','expected.csv','sku,qty\nA1,2\nB2,3');
 await e.learn.onclick();await e.approveDna.onclick();
 await upload('file','new.csv','sku,qty\n C-3 ,04');
 await e.validate.onclick();await e.activate.onclick();
 assert.doesNotMatch(textOf(e.verification),/Propuesta comprobada/);
 assert.match(textOf(e.verification),/Archivo actual verificado/);
 assert.match(e.versionState.textContent,/Generación 1 activa/);
});
test('MCP import acknowledges writes without an undeclared result payload',async()=>{
 const {sdk,state}=await mount();await sdk.events['agent.action']({callId:'import-1',action:'import_csv',input:{csv:'sku,qty,unit\nA,2,box'}});
 assert.deepEqual(sdk.responses.at(-1).result,{ok:true});assert.equal(state().rows[0].unit,'box');
});
test('new business scenario starts empty and requires explicit DNA approval',async()=>{
 const {elements:e,state,upload}=await mount();await upload('file','previous.csv','sku,qty\nA,2');await e.unitDemo.onclick();
 assert.equal(state().dna,null);assert.equal(state().active,null);assert.deepEqual(state().rows,[]);assert.equal(e.approveDna.disabled,false);
 assert.equal(e.fileState.textContent,'Ningún archivo seleccionado');
 await e.approveDna.onclick();assert.ok(state().dna.approved);assert.equal(state().dna.units.factors.box,12);
});
test('real MCP response replaces the prepared-request wording with observed activity',async()=>{
 const {elements:e,sdk,upload}=await mount();await e.unitDemo.onclick();await e.approveDna.onclick();await upload('file','box.csv','sku,qty,unit\nA,2,box');await e.runData.onclick();
 sdk.agent.offer=async()=>true;await e.requestAgent.onclick();
 await sdk.events['agent.action']({callId:'diagnose-live',action:'diagnose',input:{}});
 assert.match(e.agentRequest.textContent,/acciones MCP reales/);assert.doesNotMatch(e.agentRequest.textContent,/Aún no se ha ejecutado/);
 assert.equal(e.agentState.textContent,'Acción MCP confirmada');
});
test('requesting agent intervention offers bounded incident context without claiming MCP activity',async()=>{
 const {elements:e,sdk,upload}=await mount();await e.unitDemo.onclick();await e.approveDna.onclick();await upload('file','box.csv','sku,qty,unit\nA,2,box');await e.runData.onclick();
 let offered;sdk.agent.offer=async value=>{offered=value;return true;};
 await e.requestAgent.onclick();assert.ok(offered.text.includes('diagnose'));assert.ok(offered.text.length<8000);assert.equal(e.agentState.textContent,'Sin acciones MCP observadas');assert.match(e.agentRequest.textContent,/Enviar a tarea/);
});
test('consumer Teach configures protected equivalences from an initial lot with mandatory review and approval',async()=>{
 const {elements:e,upload,state}=await mount();assert.ok(e.customUnits,'Teach needs a consumer entry point');await e.customUnits.onclick();
 await upload('unitSource','initial.csv','ref,amount,measure,note\nR1,24,pieza,no cambiar');
 e.quantityColumn.value='amount';e.unitColumn.value='measure';e.targetUnit.value='pieza';
 await e.addEquivalence.onclick();const row=e.equivalenceRows.children[0];row.children[0].value='caja';row.children[1].value='12';
 await e.reviewUnits.onclick();assert.equal(state().dna,null);assert.equal(e.approveDna.disabled,false);
 await e.approveDna.onclick();assert.equal(state().dna.units.factors.caja,12);assert.equal(state().dna.rules.required.length,4);assert.equal(e.targetUnit.disabled,true);
 await upload('file','later.csv','ref,amount,measure,note\nR1,2,caja,no cambiar');await e.runData.onclick();assert.equal(e.export.disabled,true);assert.equal(state().lastRun.status,'FAILED');
});
test('editing or removing a reviewed equivalence invalidates consumer approval eligibility',async()=>{
 const {elements:e,upload,state}=await mount();assert.ok(e.customUnits);await e.customUnits.onclick();await upload('unitSource','initial.csv','count,unit\n9,pieza');
 e.quantityColumn.value='count';e.unitColumn.value='unit';e.targetUnit.value='pieza';await e.addEquivalence.onclick();let row=e.equivalenceRows.children[0];row.children[0].value='caja';row.children[1].value='12';await e.reviewUnits.onclick();
 row.children[1].value='8';row.children[1].listeners.input();assert.equal(e.approveDna.disabled,true);assert.equal(state().dna,null);
 await e.reviewUnits.onclick();assert.equal(e.approveDna.disabled,false);row.children[2].onclick();assert.equal(e.equivalenceRows.children.length,0);assert.equal(e.approveDna.disabled,true);
});
