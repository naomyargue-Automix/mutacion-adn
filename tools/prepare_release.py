"""Prepare an explicit, scanned public copy and minimal local Community Panel.
No upload, installation, network, dependency install, or source mutation.
"""
from pathlib import Path
import hashlib,json,re,shutil

ROOT=Path(__file__).resolve().parents[1]
VERSION=json.loads((ROOT/'spike'/'panel'/'panel.json').read_text())['version']
OUT=ROOT/'release'/('rc-'+VERSION)
RUNTIME=('app.js','core.mjs','dna-mark.svg','helix.svg','index.html','mcp.mjs','panel.json','presentation.mjs','style.css','units.mjs','workflow.mjs')
files=(ROOT/'PUBLIC_FILES.txt').read_text().splitlines()
assert len(files)==len(set(files)), 'Duplicate allowlist entry'
# Construct prefixes from components so this scanner does not match itself.
prefixes=('/'+'Users'+'/', '/'+'home'+'/', 'C:'+chr(92)+'Users'+chr(92))
patterns=[('personal path',re.compile(re.escape(s))) for s in prefixes]
patterns += [(label,re.compile(pattern)) for label,pattern in (
 ('private key',r'-----BEGIN (?:RSA |EC |OPENSSH )?PRIVATE KEY-----'),
 ('Git token',r'gh[pousr]_[A-Za-z0-9]{25,}'),
 ('API key',r'sk-[A-Za-z0-9_-]{24,}'),
 ('AWS key',r'AKIA[0-9A-Z]{16}'),
 ('credential assignment',r'(?i)(?:api_key|access_token|client_secret|password)\s*[:=]\s*[\"\'][A-Za-z0-9_+/-]{16,}[\"\']'),
)]
entries=[]
for name in files:
 p=Path(name)
 if p.is_absolute() or '..' in p.parts or not name or '\\' in name:raise SystemExit('Unsafe allowlist path')
 src=ROOT/p
 if any((ROOT/Path(*p.parts[:i])).is_symlink() for i in range(1,len(p.parts)+1)):raise SystemExit('Symlink rejected: '+name)
 if not src.is_file():raise SystemExit('Missing selected file: '+name)
 data=src.read_bytes()
 try:text=data.decode('utf-8-sig')
 except UnicodeDecodeError:raise SystemExit('Unexpected binary selected: '+name)
 for label,pattern in patterns:
  if pattern.search(text):raise SystemExit('Public scan failed ('+label+'): '+name)
 entries.append({'path':name,'bytes':len(data),'sha256':hashlib.sha256(data).hexdigest()})
for directory,selected in ((OUT/'repository',files),(OUT/'community-panel',list(RUNTIME))):
 if directory.exists():
  actual={str(p.relative_to(directory)) for p in directory.rglob('*') if p.is_file()}
  extras=actual-set(selected)
  if extras:raise SystemExit('Unselected files in existing output; choose a fresh release directory')
 directory.mkdir(parents=True,exist_ok=True)
 for name in selected:
  src=ROOT/name if directory.name=='repository' else ROOT/'spike'/'panel'/name
  dest=directory/name
  dest.parent.mkdir(parents=True,exist_ok=True)
  shutil.copyfile(src,dest)
manifest=json.loads((OUT/'community-panel'/'panel.json').read_text())
assert manifest['permissions']==['agent'] and len(manifest['agent']['actions'])==11
assert all((OUT/'community-panel'/p).is_file() for p in RUNTIME)
report={'version':manifest['version'],'publicFiles':entries,'runtimeFiles':list(RUNTIME),'scan':'Passed common personal-path and credential patterns; reviewed synthetic selection; not universal proof','published':False}
(OUT/'release-manifest.json').write_text(json.dumps(report,ensure_ascii=False,indent=2)+'\n')
print('Prepared '+str(OUT.relative_to(ROOT))+'/repository and community-panel; '+str(len(files))+' selected files; no publication.')
