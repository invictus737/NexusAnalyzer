#!/usr/bin/env python3
"""Restore the exact ETSI reference codec and apply the preserved upstream patches."""
from pathlib import Path
import urllib.request,zipfile,io,hashlib,subprocess
root=Path(__file__).resolve().parents[1];target=root/'vendor/etsi'
if target.exists():raise SystemExit('vendor/etsi already exists; refusing to overwrite it.')
url='https://www.etsi.org/deliver/etsi_en/300300_300399/30039502/01.03.01_60/en_30039502v010301p0.zip'
data=urllib.request.urlopen(urllib.request.Request(url,headers={'User-Agent':'Mozilla/5.0'}),timeout=60).read()
assert hashlib.sha256(data).hexdigest()=='1fe18c4773c8ccb52ef23ca5b4a0b0841b38d54ddd5d9c7d86eb8b060f132f39'
with zipfile.ZipFile(io.BytesIO(data)) as z:
 for name in z.namelist():
  if name.endswith('/'):continue
  parts=Path(name.replace('\\','/').lower()).parts
  if '..' in parts or name.startswith('/'):raise ValueError('Unsafe archive path')
  p=target.joinpath(*parts);p.parent.mkdir(parents=True,exist_ok=True);p.write_bytes(z.read(name))
patches=root/'vendor/etsi-patches'
for name in (patches/'series').read_text().splitlines():
 if name.strip():subprocess.run(['patch','-p1','--batch','--forward','-i',str(patches/name)],cwd=target,check=True)
