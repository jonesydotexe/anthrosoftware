"""Single-user local demo for a disposable synthetic worker."""
import http.client, http.server, secrets, struct, threading, time, zlib
from capture import capture

PAGE = b"""<!doctype html><meta name=viewport content="width=device-width,initial-scale=1">
<title>CommonWorks | Private preview</title>
<style>body{background:#f5f5f7;color:#202125;font:16px system-ui;margin:4% auto;width:min(92%,1080px)}
header{display:flex;justify-content:space-between;align-items:center;flex-wrap:wrap}small{color:#254abe}
img{width:100%;border-radius:12px}p{font-variant-numeric:tabular-nums}</style>
<header><h2>CommonWorks</h2><small>WS-01 &middot; XFCE &middot; Read only</small></header>
<p id=status role=status>Connecting to private desktop...</p><img hidden alt="Live synthetic desktop">
<script>
const key=location.hash.slice(1),image=document.querySelector('img'),label=document.querySelector('p')
history.replaceState(null,'','/')
async function refresh(){
 try{
 const r=await fetch('/frame',{headers:{Authorization:'Bearer '+key},signal:AbortSignal.timeout(20000)})
 if(!r.ok)throw Error()
 const url=URL.createObjectURL(await r.blob())
 URL.revokeObjectURL(image.src);image.src=url;await image.decode();image.hidden=false
 label.textContent='CPU '+r.headers.get('CPU')+' cores   /   RAM '+r.headers.get('RAM')+' MB   /   Updated '+new Date().toLocaleTimeString()
 setTimeout(refresh,1000)
 }catch{image.hidden=true;label.textContent='Session unavailable. Reopen the private link.'}
}
refresh()
</script>"""

def png(data):
    w,h=struct.unpack_from(">HH",data)
    raw=bytearray()
    for y in range(h):
        start=4+y*w*4
        row=data[start:start+w*4]
        rgb=bytearray(w*3)
        for i in range(3):
            rgb[i::3]=row[2-i::4]
        raw.append(0)
        raw.extend(rgb)
    def chunk(tag,body):
        return struct.pack(">I",len(body))+tag+body+struct.pack(">I",zlib.crc32(tag+body))
    return (b"\x89PNG\r\n\x1a\n"+chunk(b"IHDR",struct.pack(">IIBBBBB",w,h,8,2,0,0,0))
            +chunk(b"IDAT",zlib.compress(raw,1))+chunk(b"IEND",b""))

def demo(cid, sample, interactive):
    if interactive:
        import sys
        if not sys.stdout.isatty():
            raise RuntimeError("Private terminal required")
    token=secrets.token_urlsafe(32)
    class Handler(http.server.BaseHTTPRequestHandler):
        def log_message(self,*args): pass
        def setup(self):
            self.request.settimeout(3)
            super().setup()
        def do_GET(self):
            if self.headers.get("Host")!=host or time.monotonic()>=expiry:
                return self.send_error(403)
            headers={}
            if self.path=="/":
                body,mime=PAGE,"text/html"
            elif self.path=="/frame" and secrets.compare_digest(
                    self.headers.get("Authorization","").encode(),"Bearer ".encode()+token.encode()):
                start=time.monotonic()
                before,_=sample()
                body,mime=png(capture(cid)),"image/png"
                after,ram=sample()
                headers=dict(CPU=str(round((after-before)/1e6/max(1e-6,time.monotonic()-start),3)),
                             RAM=str(round(ram/1e6,1)))
            else:
                return self.send_error(403)
            if time.monotonic()>=expiry:
                return self.send_error(403)
            self.send_response(200)
            self.send_header("Cache-Control","no-store")
            self.send_header("Content-Security-Policy","default-src 'none'; connect-src 'self'; img-src blob:; script-src 'unsafe-inline'; style-src 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'")
            self.send_header("Content-Type",mime)
            self.send_header("Content-Length",str(len(body)))
            for k,v in headers.items(): self.send_header(k,v)
            self.end_headers()
            self.wfile.write(body)
    with http.server.HTTPServer(("127.0.0.1",0),Handler) as server:
        host="127.0.0.1:"+str(server.server_port)
        expiry=time.monotonic()+120
        thread=threading.Thread(target=server.serve_forever,daemon=True)
        thread.start()
        try:
            for path,key,status in [("/",None,200),("/frame",None,403),("/frame","invalid",403),("/frame",token,200)]:
                conn=http.client.HTTPConnection(host,timeout=25)
                conn.request("GET",path,headers={"Authorization":"Bearer "+key} if key else {})
                response=conn.getresponse()
                body=response.read()
                conn.close()
                if response.status!=status or (key==token and
                    (not body.startswith(b"\x89PNG") or float(response.getheader("RAM"))<=0 or float(response.getheader("CPU"))<0)):
                    raise RuntimeError("Private viewer verification failed")
            print("PASS private viewer authentication, PNG and live CPU/RAM",flush=True)
            if interactive:
                print("Private loopback only, expires within two minutes. http://"+host+"/#"+token,flush=True)
                time.sleep(max(0,expiry-time.monotonic()))
        finally:
            server.shutdown()
            thread.join()
