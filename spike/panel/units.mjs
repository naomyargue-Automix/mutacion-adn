import {verifyOutput} from './core.mjs';
// Consumer proposals only. Approval still goes through approveTeaching in the UI.
export function customUnitTeaching(rows,config){
 if(!Array.isArray(rows)||!rows.length)throw Error('Carga un lote inicial con filas.');
 const columns=Object.keys(rows[0]),{quantity,column,canonical,equivalences}=config??{};
 if(!columns.includes(quantity)||!columns.includes(column)||quantity===column)throw Error('Selecciona columnas distintas de cantidad y unidad.');
 const validName=n=>typeof n==='string'&&n.length>0&&n.length<=64&&n===n.trim()&&!/[\u0000-\u001f\u007f]/u.test(n);
 if(!validName(canonical))throw Error('Indica una unidad de destino válida, de hasta 64 caracteres y sin espacios exteriores.');
 if(!Array.isArray(equivalences)||equivalences.length>32)throw Error('Configura hasta 32 equivalencias.');
 const entries=[],seen=new Set(),key=n=>n.normalize('NFC').toLowerCase();
 for(const e of equivalences){
  if(!validName(e.unit))throw Error('Cada equivalencia necesita una unidad válida, sin espacios exteriores.');
  if(seen.has(key(e.unit)))throw Error('Hay unidades duplicadas o ambiguas. Usa un solo nombre exacto por unidad.');
  seen.add(key(e.unit));
  if(!['number','string'].includes(typeof e.factor)||String(e.factor).trim()===''||!Number.isSafeInteger(Number(e.factor))||Number(e.factor)<=0)throw Error('Cada factor debe ser un entero positivo dentro del rango seguro.');
  if(key(e.unit)===key(canonical)&&(e.unit!==canonical||Number(e.factor)!==1))throw Error('La unidad de destino debe coincidir exactamente y tener factor 1.');
  entries.push([e.unit,Number(e.factor)]);
 }
 if(!seen.has(key(canonical)))entries.unshift([canonical,1]);
 const factors=Object.fromEntries(entries);
 if(JSON.stringify({quantity,column,canonical,factors}).length>3000)throw Error('Las equivalencias superan el tamaño consultable por el agente. Reduce su número o longitud antes de aprobar.');
 for(const [i,r] of rows.entries()){
  if(columns.length!==Object.keys(r).length||columns.some(c=>!Object.hasOwn(r,c)))throw Error('Las filas deben conservar las mismas columnas.');
  if(r[column]!==canonical)throw Error(`El lote inicial debe estar en la unidad de destino «${canonical}». Usa los lotes con otras unidades después, en Run (fila ${i+1}).`);
  const value=r[quantity],n=Number(value);if(value==null||String(value).trim()===''||!Number.isSafeInteger(n)||n<0)throw Error(`Cantidad inicial desconocida o inválida en la fila ${i+1}.`);
 }
 const dna={version:`adn-${crypto.randomUUID()}`,rules:{required:columns,preserveRowCount:true},equivalences:columns.map(c=>({from:c,to:c,...(c===quantity?{type:'integer'}:{})})),calculations:[],units:{quantity,column,canonical,factors}};
 return {dna,examples:rows.map(r=>({input:{...r},output:{...r,[quantity]:Number(r[quantity])}})),rules:[{column:quantity,label:'Cantidad entera no negativa, obligatoria'},{column:column,label:`Destino: ${canonical}. Unidades desconocidas bloqueadas; los nombres deben coincidir exactamente.`},...entries.map(([unit,factor])=>({column:unit,label:`1 ${unit} = ${factor} ${canonical}`})),{column:'Otras columnas',label:`Conservar ${columns.length-2} columnas sin transformarlas`}],count:rows.length};
}
// Protected verifier extension. It never reads candidate operations or candidate mappings.
export function unitTeaching(){
 const dna={version:`adn-${crypto.randomUUID()}`,rules:{required:['sku','qty','unit'],preserveRowCount:true},equivalences:[{from:'sku',to:'sku'},{from:'qty',to:'qty',type:'integer'},{from:'unit',to:'unit'}],calculations:[],units:{quantity:'qty',column:'unit',canonical:'piece',factors:{piece:1,box:12}}};
 const input={sku:'A',qty:'24',unit:'piece'};
 return {dna,examples:[{input,output:{sku:'A',qty:24,unit:'piece'}}],rules:[{column:'qty',label:'Cantidad entera, no vacía, en piezas'},{column:'unit',label:'Equivalencias a aprobar: 1 pieza = 1; 1 caja = 12 piezas. Otras unidades bloqueadas.'}],count:1};
}
export function verifyUnits(input,output,dna){
 const u=dna.units;if(!u)return verifyOutput(input,output,dna);
 const base=verifyOutput(input,output,{...dna,rules:{...dna.rules,required:dna.rules.required.filter(c=>![u.quantity,u.column].includes(c))}});
 if(base.status!=='VERIFIED')return base;
 const issues=[];
 for(let i=0;i<input.length;i++){
  const row=input[i],factor=Object.hasOwn(u.factors,row[u.column])?u.factors[row[u.column]]:null;
  const qty=Number(row[u.quantity]);
  if(!Number.isSafeInteger(factor)||factor<=0||String(row[u.quantity]??'').trim()===''||!Number.isSafeInteger(qty)||qty<0||!Number.isSafeInteger(qty*factor))return{status:'UNVERIFIED',issues:[{kind:'unauthorized_unit',row:i+1,column:u.column,unit:row[u.column]}]};
  for(const [column,expected] of [[u.quantity,qty*factor],[u.column,u.canonical]])if(!Object.is(output[i]?.[column],expected))issues.push({kind:'value_mismatch',row:i+1,column,expected,actual:output[i]?.[column]});
 }
 return {status:issues.length?'FAILED':'VERIFIED',issues};
}
