"""Private loopback-only demo runner; not a production or public service."""
import argparse, json, secrets, subprocess, sys, threading, webbrowser
from pathlib import Path
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
ROOT = Path(__file__).resolve().parents[1]
DEMO = ROOT / "demos"
TAXONOMY = json.loads((ROOT / "core/taxonomy.json").read_text(encoding="utf-8"))
COMMANDS = {(c["name"], op) for d in TAXONOMY["domains"] for c in d["categories"] for op in c["operations"]}
TOKEN = secrets.token_urlsafe(24)
RUN_LOCK = threading.Lock()
FILES = {"/demos/": (DEMO / "index.html", "text/html; charset=utf-8"), "/demos/style.css": (DEMO / "style.css", "text/css"), "/demos/app.js": (DEMO / "app.js", "text/javascript"), "/core/taxonomy.json": (ROOT / "core/taxonomy.json", "application/json")}
FILES["/demos/play.js"] = (DEMO / "play.js", "text/javascript")
FILES["/demos/missions.js"] = (DEMO / "missions.js", "text/javascript")
FILES["/demos/journey.js"] = (DEMO / "journey.js", "text/javascript")
FILES["/demos/showcase.js"] = (DEMO / "showcase.js", "text/javascript")
# Serve only the reviewed static Think frontend; never expose arbitrary repository paths.
THINK = ROOT / "apps/think"
for route, filename, mime in (
    ("/apps/think/", "index.html", "text/html; charset=utf-8"),
    ("/apps/think/sw.js", "sw.js", "text/javascript"),
    ("/apps/think/offline.mjs", "offline.mjs", "text/javascript"),
    ("/apps/think/manifest.webmanifest", "manifest.webmanifest", "application/manifest+json"),
    ("/apps/think/think-192.png", "think-192.png", "image/png"),
    ("/apps/think/think-512.png", "think-512.png", "image/png"),
    ("/apps/think/style.css", "style.css", "text/css; charset=utf-8"),
    ("/apps/think/app.mjs", "app.mjs", "text/javascript"),
    ("/apps/think/notes.mjs", "notes.mjs", "text/javascript"),
    ("/apps/think/discovery.mjs", "discovery.mjs", "text/javascript"),
    ("/apps/think/core/rose/index.mjs", "core/rose/index.mjs", "text/javascript"),
    ("/apps/think/core/rose/rcca.mjs", "core/rose/rcca.mjs", "text/javascript"),
    ("/apps/think/core/rose/vocabulary.json", "core/rose/vocabulary.json", "application/json"),
    ("/apps/think/core/complete/index.mjs", "core/complete/index.mjs", "text/javascript"),
    ("/apps/think/core/complete/context.mjs", "core/complete/context.mjs", "text/javascript"),
):
    FILES[route] = (THINK / filename, mime)

def invoke(app, operation, record):
    if not isinstance(app,str) or not isinstance(operation,str) or (app,operation) not in COMMANDS or not isinstance(record,dict):
        raise ValueError("Invalid registered operation or input object")
    p = subprocess.run([sys.executable,"-B",str(ROOT/"anthro"),app,operation], input=(json.dumps(record,allow_nan=False)+"\n").encode(), capture_output=True, timeout=5, cwd=ROOT)
    if p.returncode: raise ValueError(p.stderr.decode("utf-8",errors="replace").strip()[:400] or "Engine rejected input")
    return json.loads(p.stdout)
class Handler(BaseHTTPRequestHandler):
    def send_bytes(self,status,body,mime):
        self.send_response(status)
        self.send_header("Content-Type",mime)
        self.send_header("Content-Length",str(len(body)))
        self.send_header("Cache-Control","no-store")
        self.send_header("X-Content-Type-Options","nosniff")
        self.send_header("Referrer-Policy","no-referrer")
        extra = "; manifest-src 'self'; worker-src 'self'" if self.path == "/apps/think/" else ""
        self.send_header("Content-Security-Policy","default-src 'none'; script-src 'self'; style-src 'self'; connect-src 'self'; img-src 'self'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'" + extra)
        self.end_headers(); self.wfile.write(body)
    def send_json(self,status,obj):
        self.send_bytes(status,json.dumps(obj).encode(),"application/json")
    def valid_host(self):
        return self.headers.get("Host")==f"127.0.0.1:{self.server.server_port}"
    def do_GET(self):
        if not self.valid_host(): return self.send_json(403,{"error":"Loopback host required"})
        if self.path=="/demos/session": return self.send_json(200,{"token":TOKEN})
        if self.path=="/demos/fixtures.jsonl": return self.send_bytes(200, self.server.fixtures, "text/plain; charset=utf-8")
        if self.path=="/":
            self.send_response(302); self.send_header("Location","/demos/"); self.send_header("Content-Length","0"); self.end_headers(); return
        if self.path not in FILES or not FILES[self.path][0].is_file(): return self.send_json(404,{"error":"Not found"})
        path,mime=FILES[self.path]; body=path.read_bytes()
        if self.path=="/demos/":
            body = body.replace(b'data-mode="browser"', b'data-mode="local"', 1)
            body = body.replace(b' <a href="runtime-notices.md">Runtime notices</a>', b" Private runner")
        self.send_bytes(200,body,mime)
    def do_POST(self):
        if self.path!="/demos/run": return self.send_json(404,{"error":"Not found"})
        if not self.valid_host() or self.headers.get("Origin")!=f"http://127.0.0.1:{self.server.server_port}" or not secrets.compare_digest(self.headers.get("X-Demo-Token",""),TOKEN):
            return self.send_json(403,{"error":"Local session required"})
        try:
            length=int(self.headers.get("Content-Length","0"))
            if not 0<length<=32768 or self.headers.get("Content-Type")!="application/json": raise ValueError("JSON body must be 1–32768 bytes")
            body=json.loads(self.rfile.read(length))
            if not isinstance(body,dict) or set(body)!={"app","operation","input"}: raise ValueError("Invalid request")
            if not RUN_LOCK.acquire(blocking=False): return self.send_json(429,{"error":"Engine busy; retry"})
            try: result=invoke(body["app"],body["operation"],body["input"])
            finally: RUN_LOCK.release()
            return self.send_json(200,{"result":result,"engine":"original Python CLI"})
        except (ValueError,TypeError,RecursionError) as exc: return self.send_json(400,{"error":str(exc)[:400]})
        except subprocess.TimeoutExpired: return self.send_json(504,{"error":"Engine exceeded time limit"})
    def log_message(self,*args): pass
def make_server(port):
    fixtures = subprocess.check_output([sys.executable, "-B", str(ROOT/"tests/portfolio.py"), "--examples"], cwd=ROOT, timeout=15)
    server = ThreadingHTTPServer(("127.0.0.1", port), Handler)
    server.fixtures = fixtures
    return server

if __name__=="__main__":
    p=argparse.ArgumentParser(); p.add_argument("--port",type=int,default=8174); p.add_argument("--no-browser",action="store_true"); a=p.parse_args()
    server=make_server(a.port)
    url=f"http://127.0.0.1:{server.server_port}/demos/"; print("Private demo: "+url,flush=True)
    if not a.no_browser: threading.Timer(.4,lambda:webbrowser.open(url)).start()
    try: server.serve_forever()
    except KeyboardInterrupt: pass
    finally: server.server_close()
