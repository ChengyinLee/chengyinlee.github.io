import sys,os,zlib,struct,time
from concurrent.futures import ThreadPoolExecutor
from http_zip import HttpFile,URL,opened
D=[(i.filename,i.header_offset,i.compress_size,i.file_size) for i in opened(URL)[1].infolist()]; f=HttpFile(URL)
def sub(s):
    E=[e for e in D if e[0].startswith(s+"/") and not e[0].endswith("/")]; a=min(e[1] for e in E); b=max(e[1]+e[2]+400 for e in E)
    t=time.time(); n=6; st=(b-a)//n+1
    with ThreadPoolExecutor(n) as ex: buf=b"".join(ex.map(lambda i:f.get(a+i*st,min(b,a+(i+1)*st)-1),range(n)))
    for name,o,c,u in E:
        o-=a; nl,xl=struct.unpack("<HH",buf[o+26:o+30]); m=struct.unpack("<H",buf[o+8:o+10])[0]; d=buf[o+30+nl+xl:o+30+nl+xl+c]
        d=zlib.decompress(d,-15) if m==8 else d; assert len(d)==u,(name,len(d),u)
        os.makedirs(os.path.dirname("sub/"+name),exist_ok=True); open("sub/"+name,"wb").write(d)
    print(s,len(E),"files",round((b-a)/1e6,1),"MB",round(time.time()-t),"s")
for s in sys.argv[1:]: sub(s)
