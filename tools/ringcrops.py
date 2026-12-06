# Zoomed tool(top)/ref(bottom) crops of rendered frames -> docs/compare/rings/
import sys
from PIL import Image, ImageDraw
D='/workspace/snap/rc'; O='docs/compare/rings'
items=[('01_Oring_clip_F_t21.6','21.6',(400,480,600,800),2),('02_Chook_yellow_redrod_R_t5.2','5.2',(40,560,330,790),2),('03_Chook_teal_R_t5.2','5.2',(250,470,480,700),2),
 ('04_Ltube_sleeve_R_t5.2','5.2',(100,440,270,670),2.4),('05_bead_redO_pinkC_R_t5.2','5.2',(330,450,560,820),1.8),('06_Tface_t14.0','14.0',(100,380,612,895),1),
 ('07_L29_Rface_t33.5','33.5',(100,380,610,880),1),('08_L29_Tface_t42.0','42.0',(80,360,610,900),1),('09_iso_L28_t0.5','0.5',(40,330,640,950),1),('10_iso_L29_t25.7','25.7',(0,330,640,1000),1),
 ('11_Oring_knob_green_iso_t0.5','0.5',(60,520,280,740),2.2)]
for n,t,b,s in items:
    ims=[Image.open(f'{D}/{k}_{t}.png').convert('RGB').crop(b) for k in ('tool','ref')]
    ims=[i.resize((int(i.width*s),int(i.height*s)),Image.LANCZOS) for i in ims]
    w,h=ims[0].size; c=Image.new('RGB',(w+40,2*h+30),'white'); d=ImageDraw.Draw(c)
    for k,(im,lab) in enumerate(zip(ims,('TOOL','REF'))):
        y=k*(h+30)+(0 if k==0 else 0); c.paste(im,(40,k*(h+30))); d.text((4,k*(h+30)+4),lab,fill='black')
    c.save(f'{O}/{n}.png')
T=['0.5','5.2','14.0','21.6','25.7','33.5','42.0']; c=Image.new('RGB',(240*7,427*2+20),'white'); d=ImageDraw.Draw(c)
for i,t in enumerate(T):
    for k,kk in enumerate(('tool','ref')):
        c.paste(Image.open(f'{D}/{kk}_{t}.png').convert('RGB').resize((240,427)),(240*i,k*(427+20)))
    d.text((240*i+4,429),f'{kk} t{t} (top=TOOL)',fill='black')
c.save(f'{O}/12_full_cube_stills.png'); print('ok')
