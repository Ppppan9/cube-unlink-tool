# Clip block + neck size from color mask in a ROI (neck axis vertical or horizontal).
import sys, json, numpy as np
from PIL import Image
sys.path.insert(0,'tools')
from ringmeas import masks
cmask=lambda a,c: masks(a)[c]
def meas(path,color,roi,axis):
    a=np.array(Image.open(path).convert('RGB')); x0,y0,x1,y1=roi
    m=cmask(a,color)[y0:y1,x0:x1]
    if axis=='h': m=m.T
    w=m.sum(1)  # width per row along neck axis
    rows=np.where(w>0)[0]
    if not len(rows): return None
    wl=w[rows]; mx=wl.max()
    blk=rows[w[rows]>=0.7*mx]
    # block = largest contiguous run of wide rows
    runs=np.split(blk,np.where(np.diff(blk)>1)[0]+1); br=max(runs,key=len)
    cols=np.where(m[br].any(0))[0]
    neck=[r for r in rows if 0<w[r]<=0.5*mx]
    nr=np.split(np.array(neck),np.where(np.diff(neck)>1)[0]+1) if neck else []
    nr=max(nr,key=len) if len(nr) else np.array([])
    return dict(block_across=int(cols.max()-cols.min()+1), block_along=int(len(br)),
                neck_w=float(np.median(w[nr])) if len(nr) else None, neck_len=int(len(nr)))
if __name__=='__main__':
    spec=json.loads(sys.argv[1]); out={}
    for name,(t,color,roi,axis) in spec.items():
        out[name]={k:meas(f'/workspace/snap/rc/{k}_{t}.png',color,roi,axis) for k in ('tool','ref')}
        print(name,out[name])
    json.dump(out,open(sys.argv[2],'w'),indent=1)
