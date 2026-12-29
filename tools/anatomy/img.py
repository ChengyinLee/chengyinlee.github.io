import numpy as np,json
from PIL import Image
from scipy import ndimage as ndi
from skimage import measure
T=np.load("torso.npy"); d=np.load("vol.npz"); ct=d["ct"][:,:,20:425].astype(np.float32); lab=d["lab"][:,:,20:425]; names=[str(n) for n in d["names"]]
X0,X1,Y0,Y1=4,292,51,251
C=dict(lungs="7cc4e8",airway="4aa3d0",heart="d8324a",arteries="e2443a",veins="3f6fd1",liver="f2694b",spleen="9b4f9e",kidneys="f0a52e",stomach="f28fa0",esophagus="d98aa8",pancreas="e8c33c",gallbladder="5fae5b",colon="35a79c",bowel="7ccbb8",bladder="2f9fd6",prostate="8a6fd1",adrenals="c77d2b",spine="d9cfb8",ribs="d9cfb8",hips="d9cfb8",shoulder="d9cfb8",femurs="d9cfb8")
json.dump(C,open("out/colors.json","w"))
win=lambda a:np.clip((a+130)/370,0,1)
disp=lambda a:np.flip(a.transpose(1,0),(0,1))
zs=range(0,405,5); tw,th=216,150; A=np.zeros((9*th,9*tw,4),np.uint8); L=np.zeros((9*th//2,9*tw//2,4),np.uint8)
pal=np.array([[0,0,0]]+[[int(C[n][i:i+2],16) for i in(0,2,4)] for n in names],np.float32)
for k,z in enumerate(zs):
    r,c=divmod(k,9); a=win(ndi.gaussian_filter(ct[X0:X1,Y0:Y1,z],.45)); m=ndi.gaussian_filter(T[X0:X1,Y0:Y1,z].astype(np.float32),.8)
    im=Image.fromarray(np.dstack([disp(a),disp(m)]).__mul__(255).astype("uint8"),"LA").resize((tw,th),Image.LANCZOS); g=np.asarray(im)
    A[r*th:(r+1)*th,c*tw:(c+1)*tw]=np.dstack([g[...,0]]*3+[g[...,1]])
    l=lab[X0:X1,Y0:Y1,z]*T[X0:X1,Y0:Y1,z]; q=disp(l); rgb=pal[q]; al=(q>0)*1.0
    pr=np.dstack([rgb*al[...,None],al*255]); pr=np.stack([np.asarray(Image.fromarray(pr[...,i].astype(np.float32)).resize((tw//2,th//2),Image.BOX)) for i in range(4)],-1)
    aa=np.maximum(pr[...,3:]/255,1e-3); L[r*th//2:(r+1)*th//2,c*tw//2:(c+1)*tw//2]=np.dstack([np.clip(pr[...,:3]/aa,0,255),pr[...,3]]).astype("uint8")
Image.fromarray(A,"RGBA").save("out/ct.webp",quality=58,method=6,alpha_quality=60); Image.fromarray(L,"RGBA").save("out/labels.webp",quality=60,method=6,alpha_quality=70)
# story slice
z=int(__import__("sys").argv[1]) if len(__import__("sys").argv)>1 else 215
a=win(ct[X0:X1,Y0:Y1,z]); m=ndi.gaussian_filter(T[X0:X1,Y0:Y1,z].astype(np.float32),1.0); F=5
up=lambda q,o=3:np.clip(ndi.zoom(disp(q),F,order=o),0,1)
u=up(a); u=np.clip(u+.55*(u-ndi.gaussian_filter(u,F*.9)),0,1); mm=np.clip((up(m,1)-.35)/.3,0,1)
Image.fromarray(np.dstack([u,u,u,mm]).__mul__(255).astype("uint8"),"RGBA").save("out/slice.webp",quality=80,method=6)
P=[]
for i,n in enumerate(names,1):
    q=disp((lab[X0:X1,Y0:Y1,z]==i).astype(np.float32)); 
    if q.sum()<12: continue
    f=ndi.gaussian_filter(ndi.zoom(np.pad(q,2),F,order=1),F*.62)
    for c in measure.find_contours(f,.5):
        area=.5*abs(np.dot(c[:-1,0],c[1:,1])-np.dot(c[1:,0],c[:-1,1]))
        if area<F*F*10: continue
        c=measure.approximate_polygon(c,.8); P.append(dict(n=n,a=round(area),p=np.round(np.c_[c[:-1,1],c[:-1,0]]-2*F,0).astype(int).ravel().tolist()))
json.dump(dict(w=u.shape[1],h=u.shape[0],z=z,parts=P),open("out/slice.json","w"),separators=(",",":")); print("slice",u.shape,[(p["n"],p["a"],len(p["p"])//2) for p in P])
bg=np.ones(u.shape+(3,))*np.array([.05,.07,.09]); v=bg*(1-mm[...,None])+u[...,None]*mm[...,None]; im=Image.fromarray((v*255).astype("uint8"))
from PIL import ImageDraw
D=ImageDraw.Draw(im)
for p in P: q=p["p"]; D.line([(q[i],q[i+1]) for i in range(0,len(q),2)]+[(q[0],q[1])],fill="#"+C[p["n"]],width=4)
im.save("slice_view.png")
