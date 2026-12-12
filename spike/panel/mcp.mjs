import {parseCsv,learnRecipe} from './core.mjs';
import {inferTeaching,importRows,runCurrent,saveCandidate} from './workflow.mjs';
export function mcpAction(state,action,input={}){
 let next=structuredClone(state),result;
 if(action==='teach_examples'){
  if(state.dna?.approved)throw Error('El ADN aprobado no se modifica por MCP.');
  if(input.original.length>4000||input.expected.length>4000)throw Error('Ejemplos demasiado grandes.');
  next.pendingTeaching=inferTeaching(parseCsv(input.original),parseCsv(input.expected));result={approvalRequired:true,rules:next.pendingTeaching.rules};
 }else if(action==='learn_candidate'){
  if(!state.teaching?.examples)throw Error('Faltan ejemplos aprobados.');
  next=saveCandidate(state,{id:crypto.randomUUID(),recipe:learnRecipe(state.teaching.examples,state.dna),mappings:[]});result={candidateId:next.candidate.id};
 }else if(action==='import_csv'){
  if(typeof input.csv!=='string'||input.csv.length>4000)throw Error('Importación MCP limitada a 4000 caracteres.');
  const rows=parseCsv(input.csv);if(!rows.length)throw Error('Faltan filas.');next=importRows(state,rows);next.fileName='Archivo recibido por MCP';result={rows:rows.length};
 }else if(action==='run_current'){
  next=runCurrent(state);result=next.lastRun;
 }else if(action==='diagnose'){
  result={status:state.lastRun?.status??'UNVERIFIED',issues:(state.lastRun?.issues??[]).slice(0,5),units:state.dna?.units??null,availableOperations:['convert_unit: conditional per-record conversion using protected DNA equivalences; no parameters or overrides'],activeRecipe:structuredClone(state.active?.recipe??null),candidateRecipe:structuredClone(state.candidate?.recipe??null),inputProfile:{rows:state.rows.length,columns:Object.keys(state.rows[0]??{}),units:[...new Set(state.rows.map(r=>r[state.dna?.units?.column]))].slice(0,5)}};
  // Keep the complete protected policy; shorten contextual samples, never the DNA.
  if(JSON.stringify(result).length>4000){result.contextTruncated=true;result.inputProfile.columnCount=result.inputProfile.columns.length;for(const list of [result.inputProfile.columns,result.issues,result.activeRecipe,result.candidateRecipe,result.inputProfile.units])while(list?.length&&JSON.stringify(result).length>4000)list.pop();}
 }else if(action==='get_results'){
  result={status:state.lastRun?.status??'UNVERIFIED',downloadAllowed:state.lastRun?.status==='VERIFIED'&&state.output.length>0,rowCount:state.output.length,preview:state.output.slice(0,5),generations:state.generations.slice(-5),activeId:state.active?.id??null};
  if(JSON.stringify(result).length>4000){result.previewTruncated=true;while(result.preview.length&&JSON.stringify(result).length>4000)result.preview.pop();}
  if(JSON.stringify(result).length>4000){result.generationsTruncated=true;result.generationCount=state.generations.length;while(result.generations.length&&JSON.stringify(result).length>4000)result.generations.shift();}
 }else throw Error('Acción no autorizada.');
 return{state:next,result};
}
