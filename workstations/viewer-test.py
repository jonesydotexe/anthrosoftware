"""One-shot mTLS viewer rehearsal. No public socket or client-selected target."""
import concurrent.futures, re, socket, ssl, struct, subprocess, sys, tempfile
from pathlib import Path

cid = sys.argv[1]
if not re.fullmatch("[a-f0-9]{64}",cid):
    raise ValueError("Full container ID required")

def identity(name):
    key, cert = root/(name+".key"), root/(name+".pem")
    subprocess.run(["openssl","req","-x509","-newkey","rsa:2048","-nodes","-days","1",
                    "-subj","/CN="+name,"-addext","subjectAltName=DNS:"+name,
                    "-keyout",key,"-out",cert],check=True,stderr=subprocess.DEVNULL)
    return cert,key

def serve():
    raw,_ = listener.accept()
    with raw:
        raw.settimeout(8)
        try:
            tls = server.wrap_socket(raw,server_side=True)
        except ssl.SSLError:
            return False
        with tls:
            if tls.getpeercert(binary_form=True)!=pin:
                return False
            data=subprocess.check_output(["podman","exec",cid,"python3","/opt/frames.py","--stream"],
                                         stdin=subprocess.DEVNULL,timeout=15)
            tls.sendall(data)
            return True

def attempt(identity_pair):
    client=ssl.create_default_context(cafile=str(host[0]))
    if identity_pair:
        client.load_cert_chain(*identity_pair)
    job=pool.submit(serve)
    received=False
    try:
        with socket.create_connection(listener.getsockname(),10) as raw:
            raw.settimeout(20)
            with client.wrap_socket(raw,server_hostname="localhost") as conn, conn.makefile("rb") as stream:
                frames=[]
                for _ in range(2):
                    header=stream.read(4)
                    if header:
                        received=True
                    if not header:
                        break
                    w,h=struct.unpack(">HH",header)
                    if not (0<w<=1920 and 0<h<=1200):
                        raise ValueError()
                    pixels=stream.read(4*w*h)
                    if len(pixels)!=4*w*h:
                        raise EOFError()
                    frames.append(pixels)
    except ssl.SSLError:
        if received or identity_pair==viewer:
            raise
    accepted=job.result(timeout=25)
    if identity_pair==viewer:
        if not accepted or len(frames)!=2 or frames[0]==frames[1]:
            raise RuntimeError("Expected two distinct full frames")
    elif received or accepted:
        raise RuntimeError("Unexpected viewer access")

with tempfile.TemporaryDirectory() as directory, socket.socket() as listener, concurrent.futures.ThreadPoolExecutor(1) as pool:
    root=Path(directory)
    host,viewer,other=map(identity,["localhost","viewer","other"])
    pin=ssl.PEM_cert_to_DER_cert(viewer[0].read_text())
    server=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    server.minimum_version=ssl.TLSVersion.TLSv1_3
    server.load_cert_chain(*host)
    server.verify_mode=ssl.CERT_REQUIRED
    server.load_verify_locations(cafile=str(viewer[0]))
    listener.bind(("127.0.0.1",0))
    listener.listen(1)
    listener.settimeout(10)
    for pair in (None,other,viewer):
        attempt(pair)
    print("PASS mTLS missing and unrelated identities denied, pinned viewer received two changing frames")
