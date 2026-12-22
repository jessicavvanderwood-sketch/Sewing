"""Pack MPFB CC0 targets from a directory containing base.obj and extracted *.target.gz files."""
import sys,gzip,json,base64,struct
from pathlib import Path
root=Path(sys.argv[1])
used=set()
group=''
for line in (root/'base.obj').read_text().splitlines():
 if line.startswith('g '): group=line.split()[1]
 if group=='body' and line.startswith('f '):
  used.update(int(v.split('/')[0])-1 for v in line.split()[1:])
indices={v:i for i,v in enumerate(sorted(used))}
assert len(indices)==13380
packed={}
for name in 'head-oval head-round head-square head-diamond head-age-incr chin-width-decr chin-width-incr nose-scale-horiz-incr nose-scale-horiz-decr mouth-scale-horiz-incr mouth-scale-horiz-decr'.split():
 data=bytearray()
 for line in gzip.open(root/(name+'.target.gz'),'rt'):
  parts=line.split()
  if len(parts)==4 and parts[0].isdigit() and int(parts[0]) in indices:
   delta=[round(float(n)*1000) for n in parts[1:]]
   if any(delta): data.extend(struct.pack('<Hhhh',indices[int(parts[0])],*delta))
 packed[name]=base64.b64encode(data).decode()
Path('dist/portraits.js').write_text('// MPFB CC0. Generated with scripts/pack-portraits.py\nconst portraitTargets='+json.dumps(packed)+';\n')
