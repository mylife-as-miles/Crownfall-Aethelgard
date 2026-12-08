"""Read selected members of a remote zip with HTTP Range requests (no full download)."""
import io, sys, os, zipfile, urllib.request

class RangeFile(io.RawIOBase):
    def __init__(self, url):
        # Follow the redirect once to the final URL, and learn the size.
        req = urllib.request.Request(url, method="HEAD")
        with urllib.request.urlopen(req) as r:
            self.url = r.geturl()
            self.size = int(r.headers["Content-Length"])
        self.pos = 0
        self.fetched = 0
    def seekable(self): return True
    def readable(self): return True
    def tell(self): return self.pos
    def seek(self, off, whence=0):
        self.pos = off if whence == 0 else self.pos + off if whence == 1 else self.size + off
        return self.pos
    def read(self, n=-1):
        if n is None or n < 0: n = self.size - self.pos
        if n == 0 or self.pos >= self.size: return b""
        end = min(self.size, self.pos + n) - 1
        req = urllib.request.Request(self.url, headers={"Range": f"bytes={self.pos}-{end}"})
        with urllib.request.urlopen(req) as r:
            if r.status != 206: raise IOError(f"server ignored Range: {r.status}")
            data = r.read()
        self.pos += len(data); self.fetched += len(data)
        return data
    def readinto(self, b):
        d = self.read(len(b)); b[:len(d)] = d; return len(d)

def main():
    url, out = sys.argv[1], sys.argv[2]
    pats = sys.argv[3:]
    raw = RangeFile(url)
    buf = io.BufferedReader(raw, buffer_size=1 << 20)
    z = zipfile.ZipFile(buf)
    names = z.namelist()
    if not pats:
        for i in z.infolist(): print(i.file_size, i.filename)
        print("fetched", raw.fetched, "of", raw.size); return
    for name in names:
        if any(p in name for p in pats) and not name.endswith("/"):
            dest = os.path.join(out, name)
            os.makedirs(os.path.dirname(dest), exist_ok=True)
            with z.open(name) as src, open(dest, "wb") as dst: dst.write(src.read())
            print("got", name)
    print("fetched", raw.fetched, "bytes of", raw.size)

main()
