from PIL import Image, ImageDraw
import json, sys
R='/workspace/snap/rc/'
pos={}
for line in open('/tmp/clippos.txt'):
  t,js=line.split(' ',1); pos[t]={k:(x,y) for k,x,y in json.loads(js)['out']}
want=[('0.5','blueO','blue>green'),('21.6','purpleO','purple>red'),('5.2','pinkC','pink>red'),('5.2','tealC','teal>pink'),('5.2','yellowC','yellow>teal'),('14','orangeO','orange>teal'),('14','blueO2','blue>purple'),
('25.7','redF','L29 red>blue'),('25.7','blueF','L29 blue>purple'),('25.7','purpleF','L29 purple>green'),('25.7','orangeT','L29 orangeT>red'),('25.7','orangeR','L29 iso R orange>teal'),('25.7','greenR','L29 iso R green>orange'),('25.7','tealR','L29 iso R teal>pink'),
('33.5','orangeR','L29 R orange>teal'),('33.5','greenR','L29 R green>orange'),('33.5','tealR','L29 R teal>pink'),('42','purpleT','L29 T purple>red'),('42','blueT','L29 T blue>pink'),('42','tealT','L29 T teal')]
H=int(sys.argv[2]) if len(sys.argv)>2 else 36; S=4; rows=[]
for t,pid,name in want:
  if pid not in pos.get(t,{}): continue
  c=pos[t][pid]; tf='42.0' if t=='42' else ('14.0' if t=='14' else t)
  ims=[]
  for fn in [R+f'tool_{tf}.png',R+f'ref_{tf}.png']:
    im=Image.open(fn).convert('RGB').crop((c[0]-H,c[1]-H,c[0]+H,c[1]+H)).resize((2*H*S,2*H*S),Image.NEAREST); d=ImageDraw.Draw(im)
    for k in range(0,2*H+1,5): col=(120,120,120) if k%10==0 else (215,215,215); d.line([(k*S,0),(k*S,2*H*S)],fill=col); d.line([(0,k*S),(2*H*S,k*S)],fill=col)
    ims.append(im)
  row=Image.new('RGB',(2*H*S*2+10,2*H*S+16),'white'); ImageDraw.Draw(row).text((4,2),f't{t} {name} @({c[0]},{c[1]})  TOOL | REF',fill=(0,0,0)); row.paste(ims[0],(0,16)); row.paste(ims[1],(2*H*S+10,16)); rows.append(row)
cols=2; per=(len(rows)+1)//cols; W=rows[0].width; Hh=rows[0].height
out=Image.new('RGB',(W*cols+20,Hh*per),'white')
for i,r in enumerate(rows): out.paste(r,((i//per)*(W+20),(i%per)*Hh))
out.save(sys.argv[1]); print(out.size, len(rows))
