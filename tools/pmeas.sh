#!/bin/bash
# 绿色碎块质心/扩散度量：tools/pmeas.sh stripdir t0 step
python3 - "$@" <<'PY'
import sys; from PIL import Image; import numpy as np, glob
d,t0,st=sys.argv[1],float(sys.argv[2]),float(sys.argv[3]); n=len(glob.glob(d+'/tool_*.png'))
for i in range(n):
 out=[]
 for k in ['tool','ref']:
  a=np.asarray(Image.open(f'{d}/{k}_{i}.png').convert('RGB')).astype(int); r,g,b=a[...,0],a[...,1],a[...,2]
  m=(g>170)&(r<190)&(r>60)&(b<120)&(g-b>80); m[:380]=False; m[900:]=False; m[:,330:]=False
  ys,xs=np.nonzero(m)
  out.append('%s px=%5d c=(%d,%d) s=(%d,%d)'%(k,m.sum(),xs.mean(),ys.mean(),xs.std(),ys.std()) if m.sum() else k+' 0')
 print(round(t0+i*st,3), ' | '.join(out))
PY
