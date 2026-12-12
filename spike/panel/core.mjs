const OPS = new Set(['select','rename','reorder','cast','normalize','lookup','convert','calculate','replace','convert_unit']);

export function parseCsv(text) {
  const rows=[]; let row=[], cell='', quoted=false;
  for(let i=0;i<text.length;i++){
    const c=text[i];
    if(quoted){ if(c==='"'&&text[i+1]==='"'){cell+='"';i++;} else if(c==='"') quoted=false; else cell+=c; }
    else if(c==='"'&&cell==='') quoted=true;
    else if(c===','){row.push(cell);cell='';}
    else if(c==='\n'||c==='\r'){if(c==='\r'&&text[i+1]==='\n')i++;row.push(cell);cell='';if(row.some(v=>v!==''))rows.push(row);row=[];}
    else cell+=c;
  }
  if(quoted) throw new Error('Malformed CSV: unclosed quote');
  row.push(cell); if(row.some(v=>v!=='')) rows.push(row);
  if(!rows.length) return [];
  const [headers,...body]=rows;
  if(new Set(headers).size!==headers.length||headers.some(h=>!h)) throw new Error('Malformed CSV: invalid headers');
  return body.map((r)=>{if(r.length!==headers.length) throw new Error('Malformed CSV: column count');return Object.fromEntries(headers.map((h,i)=>[h,r[i]]));});
}

export function stringifyCsv(rows){
  if(!rows.length)return '';
  const headers=Object.keys(rows[0]);
  const q=(v)=>{const s=String(v??'');return /[",\r\n]/.test(s)?`"${s.replaceAll('"','""')}"`:s;};
  return [headers,...rows.map(r=>headers.map(h=>r[h]))].map(r=>r.map(q).join(',')).join('\r\n');
}

export function validateRecipe(steps, mappings=[]){
  if(!Array.isArray(steps))throw new Error('operation list required');
  for(const s of steps){
    if(!s||!OPS.has(s.op))throw new Error('unknown operation');
    if(s.op==='convert_unit'&&Object.keys(s).some(k=>k!=='op'))throw new Error('protected unit conversion accepts no overrides');
    if(s.op==='rename'&&(typeof s.from!=='string'||!s.from||typeof s.to!=='string'||!s.to))throw new Error('invalid parameter');
    if(s.op==='select'&&(!Array.isArray(s.columns)||!s.columns.length||s.columns.some(x=>typeof x!=='string')))throw new Error('invalid parameter');
    if(s.op==='reorder'&&(!Array.isArray(s.columns)||!s.columns.length))throw new Error('invalid parameter');
    if(s.op==='cast'&&(!s.column||!['string','number','integer','boolean'].includes(s.type)))throw new Error('invalid parameter');
    if(s.op==='normalize'&&(!s.column||!['trim','lower','upper','trim-lower'].includes(s.mode)))throw new Error('invalid parameter');
    if(s.op==='replace'&&(!s.column||typeof s.pattern!=='string'||typeof s.value!=='string'))throw new Error('invalid parameter');
    if(s.op==='lookup'&&(!s.column||!s.mappingId||typeof s.mappingId!=='string'))throw new Error('invalid parameter');
    if(s.op==='convert'&&(!s.column||!Number.isFinite(s.factor)))throw new Error('invalid parameter');
    if(s.op==='calculate'&&(!s.column||!s.left||!s.right||!['add','multiply'].includes(s.operator)))throw new Error('invalid parameter');
  }
  if(!Array.isArray(mappings))throw new Error('invalid mappings');
  for(const m of mappings){if(!m||typeof m.id!=='string'||typeof m.key!=='string'||typeof m.value!=='string')throw new Error('invalid mapping row');}
  const ids=new Set(mappings.map(m=>m.id));
  if(ids.size>100)throw new Error('too many mapping rows');
  for(const step of steps)if(step.op==='lookup'&&!ids.has(step.mappingId))throw new Error(`lookup table missing: ${step.mappingId}`);
  return true;
}

export function executeRecipe(input,recipe,mappings=[],dna=null){
  validateRecipe(recipe,mappings);
  let rows=input.map(row=>({...row}));
  for(const step of recipe){
    if(step.op==='convert_unit'){
      const u=dna?.approved&&dna.units;
      if(!u||typeof u.quantity!=='string'||typeof u.column!=='string'||!u.factors||typeof u.canonical!=='string')throw Error('approved unit equivalences required');
      rows=rows.map(r=>{const value=r[u.quantity],unit=r[u.column];if(!Object.hasOwn(u.factors,unit))throw Error('unauthorized unit');const factor=u.factors[unit],qty=Number(value),converted=qty*factor;if(value==null||String(value).trim()===''||!Number.isSafeInteger(qty)||qty<0||!Number.isSafeInteger(factor)||factor<=0||!Number.isSafeInteger(converted))throw Error('unknown or unsafe quantity');return {...r,[u.quantity]:converted,[u.column]:u.canonical};});
    }

    if(step.op==='select') rows=rows.map(r=>Object.fromEntries(step.columns.map(c=>{if(!(c in r))throw new Error(`missing column: ${c}`);return[c,r[c]];})));
    if(step.op==='rename') rows=rows.map(r=>{if(!(step.from in r))throw new Error(`missing column: ${step.from}`);const n={...r,[step.to]:r[step.from]};if(step.to!==step.from)delete n[step.from];return n;});
    if(step.op==='reorder') rows=rows.map(r=>{if(step.columns.some(c=>!(c in r)))throw new Error('missing column');return Object.fromEntries([...step.columns,...Object.keys(r).filter(c=>!step.columns.includes(c))].map(c=>[c,r[c]]));});
    if(step.op==='cast') rows=rows.map(r=>{const v=r[step.column];let x;if(step.type==='string')x=String(v);if(step.type==='number')x=Number(v);if(step.type==='integer')x=Number(v);if(step.type==='boolean')x=v===true||v==='true'||v===1||v==='1';if((step.type==='number'||step.type==='integer')&&(!Number.isFinite(x)||(step.type==='integer'&&!Number.isInteger(x))))throw new Error(`invalid cast: ${step.column}`);return{...r,[step.column]:x};});
    if(step.op==='normalize') rows=rows.map(r=>{let v=String(r[step.column]??'');if(step.mode==='trim'||step.mode==='trim-lower')v=v.trim();if(step.mode==='lower'||step.mode==='trim-lower')v=v.toLowerCase();if(step.mode==='upper')v=v.toUpperCase();return{...r,[step.column]:v};});
    if(step.op==='replace') rows=rows.map(r=>({...r,[step.column]:String(r[step.column]??'').replaceAll(step.pattern,step.value)}));
    if(step.op==='lookup') {const table=Object.fromEntries(mappings.filter(m=>m.id===step.mappingId).map(m=>[m.key,m.value]));rows=rows.map(r=>{const k=String(r[step.column]);if(!(k in table))throw new Error(`lookup missing: ${k}`);return{...r,[step.column]:table[k]};});}
    if(step.op==='convert') rows=rows.map(r=>{const n=Number(r[step.column])*step.factor;if(!Number.isFinite(n))throw new Error(`invalid conversion: ${step.column}`);return{...r,[step.column]:n};});
    if(step.op==='calculate') rows=rows.map(r=>{const a=Number(r[step.left]),b=Number(r[step.right]);if(!Number.isFinite(a)||!Number.isFinite(b))throw new Error('invalid calculation input');return{...r,[step.column]:step.operator==='add'?a+b:a*b};});
  }
  return rows;
}

export function verifyOutput(input,output,dna){
  const required=dna?.rules?.required;
  if(!Array.isArray(required))return{status:'UNVERIFIED',issues:['protected requirements unavailable']};
  if(!Array.isArray(input)||!Array.isArray(output)||input.length===0||output.length===0)return{status:'UNVERIFIED',issues:[{kind:'empty_dataset'}]};
  const missing=output.flatMap((r,i)=>required.filter(c=>!(c in r)).map(c=>({row:i+1,column:c})));
  if(missing.length)return{status:'UNVERIFIED',issues:missing};
  if(dna.rules.preserveRowCount&&input.length!==output.length)return{status:'FAILED',issues:[{kind:'row_count',expected:input.length,actual:output.length}]};
  if(!Array.isArray(dna.equivalences)||!Array.isArray(dna.calculations))return{status:'UNVERIFIED',issues:[{kind:'protected_expectations_unavailable'}]};
  try{const expected=deriveExpected(input,dna);const mismatches=[];for(let i=0;i<expected.length;i++)for(const c of required)if(!Object.is(expected[i][c],output[i][c]))mismatches.push({kind:'value_mismatch',row:i+1,column:c,expected:expected[i][c],actual:output[i][c]});if(mismatches.length)return{status:'FAILED',issues:mismatches};}catch(e){return{status:'UNVERIFIED',issues:[{kind:'expectation_unavailable',message:e.message}]};}
  return{status:'VERIFIED',issues:[]};
}

function deriveExpected(input,dna){const rows=input.map(r=>({...r}));for(const e of dna.equivalences){if(!(e.from in (rows[0]??{})))throw Error(`missing source ${e.from}`);for(const r of rows){let v=r[e.from];if(e.mode==='trim-lower'){v=String(v).trim().toLowerCase();}else if(e.mode==='trim-remove-hyphen-upper'){v=String(v).trim().replaceAll('-','').toUpperCase();}else if(e.mode==='trim')v=String(v).trim();else if(e.mode==='upper')v=String(v).toUpperCase();else if(e.mode==='lower')v=String(v).toLowerCase();if(e.type==='integer'||e.type==='number'){v=Number(v);if(!Number.isFinite(v)||(e.type==='integer'&&!Number.isInteger(v)))throw Error(`invalid ${e.type} ${e.from}`);}r[e.to]=v;}}for(const c of dna.calculations){for(const r of rows){const a=Number(r[c.left]),b=Number(r[c.right]);if(!Number.isFinite(a)||!Number.isFinite(b))throw Error('invalid calculation input');r[c.column]=c.operator==='add'?a+b:a*b;}}return rows;}

export function learnRecipe(examples,dna){if(!dna?.approved||!Array.isArray(examples)||!examples.length)throw Error('approved ADN and examples required');const steps=[];for(const e of dna.equivalences??[]){if(e.mode==='trim-remove-hyphen-upper')steps.push({op:'normalize',column:e.from,mode:'trim'},{op:'replace',column:e.from,pattern:'-',value:''},{op:'normalize',column:e.from,mode:'upper'});else if(e.mode)steps.push({op:'normalize',column:e.from,mode:e.mode});if(e.from!==e.to)steps.push({op:'rename',from:e.from,to:e.to});if(e.type)steps.push({op:'cast',column:e.to,type:e.type});}for(const c of dna.calculations??[])steps.push({op:'calculate',...c});validateRecipe(steps);for(const e of examples){const out=executeRecipe([e.input],steps)[0];for(const [k,v]of Object.entries(e.output))if(!Object.is(out[k],v))throw Error(`example mismatch ${k}`);}return steps;}

export function createEvidence({candidateId,dnaVersion,dnaDigest,testVersion,dataDigest,status}){
  return{candidateId,dnaVersion,dnaDigest,testVersion,dataDigest,status};
}

export function rollbackVersion(history){
  if(!Array.isArray(history)||history.length===0)return null;
  const active=history[history.length-1];
  return{active,history:history.slice(0,-1)};
}

export function activateCandidate(active,candidate,dna,evidence,dataDigest){
  if(!candidate||evidence?.status!=='VERIFIED'||!evidence.testVersion||!evidence.dataDigest||evidence.dataDigest!==dataDigest||evidence.dnaVersion!==dna.version||evidence.dnaDigest!==dna.digest||evidence.candidateId!==candidate.id)return null;
  try{validateRecipe(candidate.recipe,candidate.mappings??[]);}catch{return null;}
  return candidate;
}
