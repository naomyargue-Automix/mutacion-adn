import {recipeChanges} from './presentation.mjs';
import {verifyUnits} from './units.mjs';
import {learnRecipe,executeRecipe,verifyOutput,createEvidence,activateCandidate,stringifyCsv,rollbackVersion,validateRecipe} from './core.mjs';
export const initialState=()=>({dna:null,active:null,candidate:null,history:[],generations:[],rows:[],output:[],lastRun:null,evidence:null,teaching:null,incident:null,events:[]});
const copy=s=>structuredClone(s);
const stamp=()=>new Date().toISOString();
const id=()=>globalThis.crypto.randomUUID();
const binding=c=>JSON.stringify(c);
const recipeBinding=c=>JSON.stringify({recipe:c.recipe,mappings:c.mappings??[]});
function recordIncident(s,c){s.incident={at:stamp(),version:c.id,recipeDigest:recipeBinding(c),issues:copy(s.lastRun.issues),status:s.lastRun.status,resolution:'pending',dataDigest:JSON.stringify(s.rows),beforeOutput:copy(s.output.slice(0,5))};}
const modes=[['trim',s=>s.trim(),'Quitar espacios exteriores'],['lower',s=>s.toLowerCase(),'Convertir a minúsculas'],['upper',s=>s.toUpperCase(),'Convertir a mayúsculas'],['trim-lower',s=>s.trim().toLowerCase(),'Quitar espacios y usar minúsculas'],['trim-remove-hyphen-upper',s=>s.trim().replaceAll('-','').toUpperCase(),'Quitar espacios y guiones; usar mayúsculas']];
export function inferTeaching(input,expected){
 if(!input.length||input.length!==expected.length)throw Error('Los archivos deben tener filas alineadas y la misma cantidad de filas, sin estar vacíos.');
 const cols=Object.keys(input[0]);
 if(cols.length!==Object.keys(expected[0]).length||cols.some(c=>!Object.hasOwn(expected[0],c)))throw Error('Esta versión requiere las mismas columnas en ambos archivos. Los renombres y cálculos requieren reglas adicionales.');
 const rules=[],equivalences=[];
 for(const c of cols){
  const values=input.map(r=>String(r[c])),out=expected.map(r=>String(r[c]));let e={from:c,to:c},label='Conservar valores';
  if(!values.every((v,i)=>v===out[i])){
   const matches=modes.filter(([,fn])=>values.every((v,i)=>fn(v)===out[i]));
   if(matches.length>1)throw Error(`La transformación de «${c}» es ambigua. Añade ejemplos con espacios, guiones y distintas mayúsculas para distinguir la regla deseada.`);
   const match=matches[0];
   if(match){e.mode=match[0];label=match[2];}
   else if(values.every((v,i)=>v.trim()!==''&&Number.isSafeInteger(Number(v))&&String(Number(v))===out[i])){e.type='integer';label='Convertir a números enteros';}
   else throw Error(`No se puede explicar la transformación de «${c}» con las operaciones disponibles. No se aprobaron reglas.`);
  }
  equivalences.push(e);rules.push({column:c,label});
 }
 const dna={version:`adn-${id()}`,rules:{required:cols,preserveRowCount:true},equivalences,calculations:[]};
 const examples=input.map((r,i)=>({input:r,output:Object.fromEntries(cols.map(c=>[c,equivalences.find(e=>e.to===c).type?Number(expected[i][c]):expected[i][c]]))}));
 learnRecipe(examples,{...dna,approved:true});
 return{dna,examples,rules,count:input.length};
}
export function approveTeaching(state,teaching){
 if(state.dna?.approved)throw Error('El ADN ya está aprobado. La reparación no puede modificarlo.');
 const s=copy(state);s.dna={...copy(teaching.dna),approved:true};s.dna.digest=JSON.stringify(s.dna);s.teaching=copy(teaching);
 s.candidate={id:id(),recipe:learnRecipe(teaching.examples,s.dna),mappings:[],origin:'teach'};s.evidence=null;return s;
}
export function importRows(state,rows){const s=copy(state);s.rows=rows;s.output=[];s.lastRun=null;s.evidence=null;return s;}
function execute(s,c){
 if(!s.dna?.approved||!c||!s.rows.length)throw Error('Aprueba el ADN, crea una versión y carga un archivo con filas.');
 s.output=[];s.evidence=null;
 try{for(const e of s.dna.equivalences??[]){if(['integer','number'].includes(e.type)){const row=s.rows.findIndex(r=>r[e.from]==null||String(r[e.from]).trim()==='');if(row!==-1){s.lastRun={versionId:c.id,status:'UNVERIFIED',issues:[{kind:'missing_numeric_source',row:row+1,column:e.from}]};recordIncident(s,c);return s;}}}s.output=executeRecipe(s.rows,c.recipe,c.mappings??[],s.dna);s.lastRun=verifyUnits(s.rows,s.output,s.dna);}
 catch(e){s.lastRun={status:'UNVERIFIED',issues:[{kind:'execution',message:e.message}]};}
 s.lastRun.versionId=c.id;
 if(s.lastRun.status!=='VERIFIED')recordIncident(s,c);
 return s;
}
export function runCurrent(state){if(!state.active&&state.candidate&&state.dna?.units)return validateCurrent(state);const s=copy(state);return execute(s,s.active??s.candidate);}
export function validateCurrent(state){const s=copy(state);if(!s.candidate)throw Error('No hay propuesta para verificar.');execute(s,s.candidate);
 if(s.lastRun.status==='VERIFIED'&&s.dna.units){
  try{const examples=s.teaching?.examples;if(!examples?.length)throw Error('No approved examples');const rows=examples.map(e=>e.input),out=executeRecipe(rows,s.candidate.recipe,s.candidate.mappings??[],s.dna);if(verifyUnits(rows,out,s.dna).status!=='VERIFIED')throw Error('Regression failed');}
  catch{s.lastRun={status:'FAILED',versionId:s.candidate.id,issues:[{kind:'regression',message:'La candidata rompe los ejemplos aprobados; no conserva la capacidad anterior.'}]};s.output=[];recordIncident(s,s.candidate);}
 }
 if(s.lastRun.status==='VERIFIED'){s.evidence={...createEvidence({candidateId:s.candidate.id,dnaVersion:s.dna.version,dnaDigest:s.dna.digest,testVersion:s.dna.units?'protected-rules-2-cumulative':'protected-rules-1',dataDigest:JSON.stringify(s.rows),status:'VERIFIED'}),candidateDigest:binding(s.candidate)};}
 return s;
}
export function activateCurrent(state){
 const s=copy(state);
 if(s.dna?.units&&s.evidence?.testVersion!=='protected-rules-2-cumulative')throw Error('Verifica otra vez: cambió la versión de las comprobaciones.');
 if(!s.evidence||s.evidence.candidateDigest!==binding(s.candidate))throw Error('Primero verifica la propuesta con los datos actuales.');
 const next=activateCandidate(s.active,s.candidate,s.dna,s.evidence,JSON.stringify(s.rows));
 if(!next)throw Error('Primero verifica la propuesta: la evidencia ha cambiado.');
 execute(s,next);if(s.lastRun.status!=='VERIFIED')throw Error('La verificación final bloqueó la activación.');
 const changes=recipeChanges(s.active,next);if(s.active)s.history.push(s.active);s.active=next;s.candidate=null;s.evidence=null;
 if(s.incident?.dataDigest===JSON.stringify(s.rows)&&(s.incident.recipeDigest?s.incident.recipeDigest!==recipeBinding(next):s.incident.version!==next.id))s.incident={...s.incident,resolution:'resolved',resolvedAt:stamp(),resolvedBy:next.id,afterOutput:copy(s.output.slice(0,5))};
 s.generations.push({changes,recipe:copy(next.recipe),number:s.generations.length+1,id:next.id,at:stamp(),origin:next.origin??'agent',steps:next.recipe.length,dnaVersion:s.dna.version});return s;
}
export function proposeRepair(state){const s=copy(state);if(!s.incident||!s.lastRun||s.lastRun.status==='VERIFIED')throw Error('No hay un incidente pendiente.');if(!s.teaching?.examples)throw Error('Faltan ejemplos aprobados para fundamentar una reparación.');s.candidate={id:id(),recipe:learnRecipe(s.teaching.examples,s.dna),mappings:[],origin:'repair'};s.evidence=null;return s;}
export function saveCandidate(state,candidate){validateRecipe(candidate.recipe,candidate.mappings??[]);if(!state.dna?.approved)throw Error('Aprueba el ADN antes de recibir propuestas.');const s=copy(state);s.candidate={...copy(candidate),origin:'agent'};s.evidence=null;return s;}
export function restorePrevious(state){const s=copy(state),old=rollbackVersion(s.history);if(!old)throw Error('No hay una generación anterior.');execute(s,old.active);if(s.lastRun.status!=='VERIFIED')throw Error('La versión anterior no supera las reglas con este archivo.');s.active=old.active;s.history=old.history;s.candidate=null;s.generations.push({number:s.generations.length+1,id:s.active.id,at:stamp(),origin:'rollback',steps:s.active.recipe.length,dnaVersion:s.dna.version});return s;}
export function exportVerified(s){if(s.lastRun?.status!=='VERIFIED'||!s.output.length)throw Error('Solo se puede descargar un resultado verificado.');return stringifyCsv(s.output);}
