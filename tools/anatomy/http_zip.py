import io,urllib.request,zipfile
class HttpFile(io.RawIOBase):
    def __init__(s,url,block=1<<20):
        s.url=url; r=urllib.request.Request(url,headers={"Range":"bytes=0-0","User-Agent":"python-urllib"})
        with urllib.request.urlopen(r,timeout=30) as f: s.size=int(f.headers["Content-Range"].split("/")[1])
        s.pos=0; s.cache={}; s.block=block; s.n=0
    def seekable(s): return True
    def readable(s): return True
    def seek(s,o,w=0): s.pos=o if w==0 else s.pos+o if w==1 else s.size+o; return s.pos
    def tell(s): return s.pos
    def get(s,a,b):
        for t in range(4):
            try:
                r=urllib.request.Request(s.url,headers={"Range":f"bytes={a}-{b}","User-Agent":"python-urllib"})
                with urllib.request.urlopen(r,timeout=60) as f: s.n+=b-a+1; return f.read()
            except Exception as e: err=e
        raise err
    def readinto(s,buf):
        n=min(len(buf),s.size-s.pos)
        if n<=0: return 0
        i=s.pos//s.block
        if i not in s.cache:
            if len(s.cache)>64: s.cache.pop(next(iter(s.cache)))
            s.cache[i]=s.get(i*s.block,min(s.size,(i+1)*s.block)-1)
        o=s.pos-i*s.block; d=s.cache[i][o:o+n]; buf[:len(d)]=d; s.pos+=len(d); return len(d)
def opened(url,block=1<<20):
    f=HttpFile(url,block); return f,zipfile.ZipFile(io.BufferedReader(f,1<<16))
URL="https://zenodo.org/api/records/10047263/files/Totalsegmentator_dataset_small_v201.zip/content"
