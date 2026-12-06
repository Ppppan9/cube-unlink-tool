#!/usr/bin/env python3
"""在框内按颜色找环：中心、半径、管宽。用法: ringfit.py img x0 y0 x1 y1 r g b [tol]"""
import sys, numpy as np
from PIL import Image
f=sys.argv[1]; x0,y0,x1,y1,r,g,b=map(int,sys.argv[2:9]); tol=int(sys.argv[9]) if len(sys.argv)>9 else 45
a=np.asarray(Image.open(f).convert('RGB').resize((720,1280))).astype(int)[y0:y1,x0:x1]
m=(np.abs(a[...,0]-r)+np.abs(a[...,1]-g)+np.abs(a[...,2]-b))<tol*2
ys,xs=np.nonzero(m)
if len(xs)<20: print('none'); sys.exit()
# 代数圆拟合
A=np.c_[2*xs,2*ys,np.ones(len(xs))]; bb=xs**2+ys**2; c=np.linalg.lstsq(A,bb,rcond=None)[0]
cx,cy=c[0],c[1]; R=np.sqrt(c[2]+cx**2+cy**2)
d=np.hypot(xs-cx,ys-cy); w=np.percentile(d,95)-np.percentile(d,5)
print(f"center=({cx+x0:.0f},{cy+y0:.0f}) R={np.median(d):.1f} tube~{w:.1f} px={len(xs)}")
