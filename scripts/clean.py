import cv2,numpy as np
cap=cv2.VideoCapture('in.mp4');cap.set(cv2.CAP_PROP_POS_MSEC,25000);ok,F=cap.read()
cv2.imwrite('F25.png',F)
g=F.astype(np.int16)
bg=cv2.medianBlur(F,61).astype(np.int16)
d=np.abs(g-bg).sum(2)
m=(d>28).astype(np.uint8)
roi=np.zeros_like(m);roi[330:975,120:600]=1
roi[600:700,320:418]=0
roi[330:400,:200]=0; roi[330:400,530:]=0
m=m*roi
m=cv2.dilate(m,np.ones((7,7),np.uint8))
cv2.imwrite('mask.png',m*255)
C=cv2.inpaint(F,m,9,cv2.INPAINT_TELEA)
# smooth inpainted areas further to remove streaks
bl=cv2.GaussianBlur(C,(0,0),12)
mm=cv2.GaussianBlur(m.astype(np.float32),(0,0),4)[...,None]
C=(C*(1-mm)+bl*mm).astype(np.uint8)
cv2.imwrite('C.png',C)
