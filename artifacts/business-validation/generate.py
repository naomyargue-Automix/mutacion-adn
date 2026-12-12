"""Deterministic synthetic inputs and independent Python oracle. No product imports."""
import csv, random, json, hashlib
from pathlib import Path
ROOT=Path(__file__).resolve().parent
D=ROOT/'data'; D.mkdir(exist_ok=True)
manifest=[]
def write(name,rows,expected=None,invalid=None):
 def save(path,records):
  with path.open('w',newline='',encoding='utf-8-sig') as f:
   w=csv.DictWriter(f,fieldnames=list(records[0]));w.writeheader();w.writerows(records)
 p=D/(name+'.csv');save(p,rows)
 ep=None
 if expected is not None:ep=D/(name+'.expected.csv');save(ep,expected)
 manifest.append(dict(name=name,rows=len(rows),input=str(p.relative_to(ROOT)),expected=str(ep.relative_to(ROOT)) if ep else None,bytes=p.stat().st_size,sha256=hashlib.sha256(p.read_bytes()).hexdigest(),invalid=invalid))
for n in (100,1000,5000,10000):
 rng=random.Random(20261211+n)
 base=[dict(order_id=f'PO-{i+1:07}',supplier=f'Proveedor {1+i%17:02}',sku=f'PRD-{rng.randrange(1,400):04}',product=['Tornillo M6','Tuerca, acero','Arandela "plana"','Soporte metálico'][i%4],qty=str(rng.randrange(1,151)),unit='piece',warehouse=f'ALM-{1+i%4}',date=f'2026-12-{1+i%28:02}') for i in range(n)]
 for case in ('pieces','boxes','mixed','format','blank','invalid','unknown-unit','unit-format'):
  rows=[dict(r) for r in base]
  for i,r in enumerate(rows):
   if case!='pieces':r['unit']='box' if case=='boxes' or i%3==0 else 'piece'
   if case=='format':r['qty']=' 00'+r['qty']+' '
  bad=[]
  if case in ('blank','invalid','unknown-unit','unit-format'):
   for i in range(0,n,97):
    if case=='blank':rows[i]['qty']=''
    if case=='invalid':rows[i]['qty']='desconocido'
    if case=='unknown-unit':rows[i]['unit']='pallet'
    if case=='unit-format':rows[i]['unit']='CAJA'
    bad.append(i+1)
  # Independent business oracle: integer arithmetic, explicitly authorized factors.
  expected=None if bad else [{**r,'qty':str(int(r['qty'])*(12 if r['unit']=='box' else 1)),'unit':'piece'} for r in rows]
  write(f'orders-{n}-{case}',rows,expected,{'rows':bad,'count':len(bad),'policy':'block entire export'} if bad else None)
# Different process: personnel request register cleanup, no unit conversion.
def admin(i):
 return dict(request=f' rq-{i+1:06} ',applicant=[' Ana López ','Luis pérez ',' MARÍA Sol '][i%3],email=f' Persona.{i+1}@Ejemplo.TEST ',department=[' Compras ','VENTAS ',' Logística '][i%3],attachments=f'{i%8:03}',note=['Alta','Revisión, documental','Caso "especial"'][i%3])
def admin_expected(r):
 return {**r,'request':r['request'].strip().replace('-','').upper(),'applicant':r['applicant'].strip(),'email':r['email'].strip().lower(),'department':r['department'].strip().lower(),'attachments':str(int(r['attachments']))}
for n in (100,1000,5000,10000):
 rows=[admin(i+20) for i in range(n)];write(f'admin-{n}',rows,[admin_expected(r) for r in rows])
rows=[admin(i) for i in range(6)];write('admin-teach',rows,[admin_expected(r) for r in rows])
write('orders-teach',[dict(sku='A',qty='024',unit='piece'),dict(sku='B',qty='036',unit='piece')],[dict(sku='A',qty='24',unit='piece'),dict(sku='B',qty='36',unit='piece')])
(ROOT/'manifest.json').write_text(json.dumps({'seed':20261211,'generator':'Python stdlib; independent expected CSVs','files':manifest},ensure_ascii=False,indent=2))
print(f'{len(manifest)} datasets generated')
