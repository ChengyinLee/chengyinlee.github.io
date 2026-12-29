import numpy as np,gzip,struct,json,fast_simplification as fs
from scipy import ndimage as ndi
from skimage import measure
from concurrent.futures import ProcessPoolExecutor
Z0,Z1=20,425
d=np.load("vol.npz"); ct=d["ct"][:,:,Z0:Z1]; lab=d["lab"][:,:,Z0:Z1]; names=[str(n) for n in d["names"]]
def torso():
    b=ct>-250; out=np.zeros_like(b)
    for z in range(b.shape[2]):
        m=ndi.binary_opening(b[:,:,z],iterations=3); l,n=ndi.label(m)
        if not n: continue
        sz=ndi.sum(m,l,range(1,n+1)); k=int(np.argmax(sz))+1; m=l==k
        out[:,:,z]=ndi.binary_fill_holes(ndi.binary_dilation(m,iterations=3)&(b[:,:,z]|m))
    # arms and table: keep only what stays close to the organs/bones of the trunk
    core=np.isin(lab,[i+1 for i,n in enumerate(names) if n not in("femurs","shoulder","arteries","veins")])
    near=ndi.distance_transform_edt(~ndi.binary_closing(core[::2,::2,::2],iterations=6))*3 < 50
    near=np.repeat(np.repeat(np.repeat(near,2,0),2,1),2,2)[:out.shape[0],:out.shape[1],:out.shape[2]]
    out&=near
    for z in range(out.shape[2]):
        m=ndi.binary_opening(out[:,:,z],iterations=5); l,n=ndi.label(m)
        if n: sz=ndi.sum(m,l,range(1,n+1)); out[:,:,z]=ndi.binary_fill_holes(l==int(np.argmax(sz))+1)
    out=ndi.binary_opening(np.pad(out,((0,0),(0,0),(9,9)),mode='edge'),structure=np.ones((1,1,13)))[:,:,9:-9]
    for z in range(out.shape[2]):
        l,n=ndi.label(out[:,:,z])
        if n: sz=ndi.sum(out[:,:,z],l,range(1,n+1)); out[:,:,z]=l==int(np.argmax(sz))+1
    return ndi.gaussian_filter(out.astype(np.float32),(3,3,5))>.5
BUD=dict(skin=7000,lungs=7000,airway=700,heart=3400,arteries=3600,veins=3600,liver=4600,spleen=1500,kidneys=2800,stomach=2200,esophagus=500,pancreas=1300,gallbladder=500,colon=6000,bowel=6500,bladder=1100,prostate=400,adrenals=400,spine=8000,ribs=11000,hips=5000,shoulder=3400,femurs=1400)
def one(a):
    n,m=a; sg=.8 if n in("ribs","adrenals","airway","arteries","veins","shoulder") else 1.15 if n!="skin" else 2.2
    f=ndi.gaussian_filter(np.pad(m,3).astype(np.float32),sg)
    lev=.42 if n in("ribs","arteries","veins") else .5
    v,t,_,_=measure.marching_cubes(f,lev); v=(v-3)*1.5
    r=max(0.,1-BUD[n]/len(t)); v,t=fs.simplify(v.astype(np.float32),t.astype(np.int32),target_reduction=r,agg=5 if n not in("ribs","spine","shoulder","bowel","skin") else 8)
    # drop crumbs
    import scipy.sparse as sp
    from scipy.sparse.csgraph import connected_components as cc
    g=sp.coo_matrix((np.ones(len(t)*2),(np.r_[t[:,0],t[:,1]],np.r_[t[:,1],t[:,2]])),shape=(len(v),)*2); k,c=cc(g,directed=False); cnt=np.bincount(c[t[:,0]],minlength=k); keep=cnt>=24
    t=t[keep[c[t[:,0]]]]; u,inv=np.unique(t,return_inverse=True); return n,v[u],inv.reshape(-1,3)
if __name__=="__main__":
    T=torso(); np.save("torso.npy",T); lab[~ndi.binary_dilation(T,iterations=3)]=0; BONES=("spine","ribs","hips","shoulder","femurs")  # left out for a softer look; they still shade the organs
    jobs=[("skin",T)]+[(n,lab==i) for i,n in enumerate(names,1) if n not in BONES]
    with ProcessPoolExecutor(5) as ex: R=list(ex.map(one,jobs))
    xs,ys,_=np.where(T); c=np.array([ (xs.min()+xs.max())/2*1.5,(ys.min()+ys.max())/2*1.5,T.shape[2]*.75]); print("center",c,"torso x",xs.min(),xs.max(),"y",ys.min(),ys.max())
    parts=[];V=[];I=[]
    for n,v,t in R:
        w=v-c; w=np.c_[-w[:,0],w[:,2],w[:,1]]/300.0   # patient left on the viewer's right, up = head, front = +z
        # orientation: make triangles face outward
        a,b,e=w[t[:,0]],w[t[:,1]],w[t[:,2]]; vol=np.einsum("ij,ij->i",a,np.cross(b,e)).sum()
        if vol<0: t=t[:,::-1]
        # vertex order by first use, so index deltas are small
        o=np.argsort(np.round(w[t].mean(1)[:,1],2)*1000+w[t].mean(1)[:,0]); t=t[o]; _,fi=np.unique(t.ravel(),return_index=True); seq=t.ravel()[np.sort(fi)]; mp=np.empty(len(w),int); mp[seq]=np.arange(len(seq)); w=w[seq]; t=mp[t]
        assert len(w)<65536; parts.append((n,len(w),len(t))); V.append(w); I.append(t); 
    print(parts, sum(p[2] for p in parts),"tris",sum(p[1] for p in parts),"verts")
    occ=((lab>0)&T).astype(np.float32); o1=ndi.gaussian_filter(occ,5); o2=ndi.gaussian_filter(occ,14); AO=[]
    for (n,_,_),w,t in zip(parts,V,I):
        fn=np.cross(w[t[:,1]]-w[t[:,0]],w[t[:,2]]-w[t[:,0]]); vn=np.zeros_like(w)
        for k in range(3): np.add.at(vn,t[:,k],fn)
        vn/=np.linalg.norm(vn,axis=1,keepdims=True)+1e-9
        def at(vol,off):
            p=(w+vn*off)*300; ijk=np.c_[-p[:,0]+c[0],p[:,2]+c[1],p[:,1]+c[2]]/1.5; return ndi.map_coordinates(vol,ijk.T,order=1,mode="nearest")
        a=1-np.clip(at(o1,.028)*1.15-.12,0,1)*.62-np.clip(at(o2,.06)*1.2-.1,0,1)*.38; AO.append(np.clip(a*255,20,255).astype(np.uint8))
    print("ao",[(p[0],int(a.mean())) for p,a in zip(parts,AO)])
    q=[np.clip(np.round(w*20000),-32767,32767).astype(np.int32) for w in V]; B=[]
    for w,t,ao in zip(q,I,AO):
        dv=np.diff(w,axis=0,prepend=0).astype(np.int16) if np.abs(np.diff(w,axis=0,prepend=0)).max()<32768 else None; assert dv is not None
        B.append(dv.T.astype("<i2").tobytes()); f=t.ravel(); B.append(np.diff(f,prepend=0).astype("<i4").astype("<i2").tobytes() if np.abs(np.diff(f,prepend=0)).max()<32768 else 1/0)
    for ao in AO: B.append(ao.tobytes())
    head=json.dumps(dict(scale=20000,parts=[dict(n=n,v=a,t=b) for n,a,b in parts])).encode(); head+=b" "*(-len(head)%4)
    raw=struct.pack("<I",len(head))+head+b"".join(B); open("out/organs.bin","wb").write(gzip.compress(raw,9)); print("raw",len(raw),"gz",len(gzip.compress(raw,9)))
    json.dump(dict(center=c.tolist()),open("out/center.json","w")); np.savez("mesh.npz",**{n+"_v":w for (n,_,_),w in zip(parts,V)},**{n+"_t":t for (n,_,_),t in zip(parts,I)})
