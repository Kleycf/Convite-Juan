import cv2,numpy as np,subprocess,sys
from PIL import Image,ImageDraw,ImageFont
FD='fonts/'  # pastas Pacifico/ e Quicksand/ (Google Fonts)
ADDR='Av. Moinho Fabrini, nº 339'
ADDR2='Condomínio Gran Village · Salão de Festas'
ADDR3='São Bernardo do Campo/SP'
F25=cv2.imread('F25.png'); C=cv2.imread('C.png')
m=cv2.imread('mask.png',0).astype(np.float32)/255
R=np.zeros((1280,720),np.float32); R[335:985,125:595]=1
M=cv2.GaussianBlur(R,(0,0),6)[...,None]
BR=(152,101,65); BL=(130,175,210); TAN=(206,162,117)
def qs(sz,w=700):
    f=ImageFont.truetype(FD+'Quicksand/Quicksand-VariableFont_wght.ttf',sz); f.set_variation_by_axes([w]); return f
def pac(sz): return ImageFont.truetype(FD+'Pacifico/Pacifico-Regular.ttf',sz)
lines=[ # text, font, color, cx, cy
 ('Chá de Bebê do',pac(38),BR,360,360),
 ('Juan',pac(84),BL,360,432),
 ('Venha comemorar conosco',pac(24),BR,360,515),
 ('esse dia especial!',pac(24),BR,360,546),
 ('10',qs(58),TAN,250,622),
 ('15h',qs(58),TAN,494,622),
 ('Janeiro',pac(32),BR,250,684),
 ('em diante',pac(30),BR,494,684),
 ('Local:',pac(32),BR,360,752),
 (ADDR,qs(26,600),BR,360,796),
 (ADDR2,qs(20,500),BR,360,826),
 (ADDR3,qs(20,500),BR,360,852),
 ('Sugestão de presente:',pac(30),BR,360,900),
 ('1 pacote de fraldas',qs(26,500),BR,360,940),
 ('(o tamanho aparece ao confirmar presença)',qs(16,500),BR,360,967),
]
layers=[]
for t,f,c,cx,cy in lines:
    L=Image.new('RGBA',(720,1280),(0,0,0,0)); d=ImageDraw.Draw(L)
    d.text((cx,cy),t,font=f,fill=c+(255,),anchor='mm')
    a=np.array(L).astype(np.float32)
    bb=L.getbbox(); layers.append((a,bb))
def textlayer(t):
    out=np.zeros((1280,720,4),np.float32); n=len(layers)
    for i,(a,(x0,y0,x1,y1)) in enumerate(layers):
        # reveal: sequential wipes 20.0 -> 22.9 ; groups in same row reveal together
        order=[0,1,2,3,4,4,5,5,6,7,7,7,8,9,10][i]; no=11
        s=20.0+order*(2.9/no); p=np.clip((t-s)/(2.9/no*1.4),0,1)
        e=26.85+order*(0.55/no); q=1-np.clip((t-e)/0.15,0,1)
        if p<=0 or q<=0: continue
        xs=np.arange(720); w=np.clip((x0+(x1-x0+30)*p-xs)/30,0,1)[None,:]
        aa=a.copy(); aa[...,3]*=w*q
        A=aa[...,3:]/255; out[...,:3]=out[...,:3]*(1-A)+aa[...,:3]*A; out[...,3:]=out[...,3:]+(255-out[...,3:])*A
    return out
cap=cv2.VideoCapture('in.mp4'); fps=30
frames=[]
while True:
    ok,f=cap.read()
    if not ok: break
    frames.append(f)
N=len(frames); fi=lambda t:int(round(t*fps))
Bin=frames[fi(19.25)].astype(np.float32); Bout=frames[fi(27.8)].astype(np.float32)
side=np.zeros((1280,720),bool); side[:,:60]=1; side[:,660:]=1
Cf=C.astype(np.float32); Ff=F25.astype(np.float32)
def est_b(f,B):
    x=(B-Ff)[side].ravel(); y=(f-Ff)[side].ravel(); return float(np.clip((x*y).sum()/(x*x).sum(),0,1))
p=subprocess.Popen(['ffmpeg','-v','error','-y','-f','rawvideo','-pix_fmt','bgr24','-s','720x1280','-r','30','-i','-','-i','in.mp4','-map','0:v','-map','1:a','-c:v','libx264','-preset','veryfast','-crf','18','-pix_fmt','yuv420p','-c:a','copy','-movflags','+faststart','convite_juan.mp4'],stdin=subprocess.PIPE)
for k,f in enumerate(frames):
    t=k/fps
    if fi(19.25)<k<fi(20.2):
        b=est_b(f.astype(np.float32),Bin); base=(1-b)*Cf+b*Bin; vis=1-b
    elif fi(20.2)<=k<=fi(26.85):
        base=f*(1-M)+Cf*M; vis=1
    elif fi(26.85)<k<fi(27.8):
        b=est_b(f.astype(np.float32),Bout); base=(1-b)*Cf+b*Bout; vis=1-b
    else:
        p.stdin.write(f.tobytes()); continue
    if t>=19.9:
        T=textlayer(t); A=T[...,3:]/255*vis; base=base*(1-A)+T[...,:3][...,::-1]*A
    p.stdin.write(np.clip(base,0,255).astype(np.uint8).tobytes())
p.stdin.close(); p.wait()
