import re, struct, subprocess
def capture(cid):
    if not re.fullmatch("[a-f0-9]{64}",cid):
        raise ValueError("Invalid worker")
    # Bound untrusted stdout before allocating on the host. Never forward diagnostics.
    limit=2*(4+1920*1200*4)
    import selectors, time
    with subprocess.Popen(["podman","exec",cid,"python3","/opt/frames.py","--stream"],
                          stdin=subprocess.DEVNULL,stdout=subprocess.PIPE,
                          stderr=subprocess.DEVNULL,bufsize=0) as worker, selectors.DefaultSelector() as sel:
        sel.register(worker.stdout,selectors.EVENT_READ)
        deadline=time.monotonic()+15
        data=bytearray()
        try:
            while True:
                left=deadline-time.monotonic()
                if left<=0 or not sel.select(left):
                    raise TimeoutError("Frame capture timeout")
                chunk=worker.stdout.read(min(65536,limit+1-len(data)))
                if not chunk:
                    break
                data.extend(chunk)
                if len(data)>limit:
                    raise ValueError("Oversized capture")
            if worker.wait(timeout=2):
                raise RuntimeError("Capture failed")
        finally:
            if worker.poll() is None:
                worker.kill()
    offset=0
    for _ in range(2):
        w,h=struct.unpack_from(">HH",data,offset)
        if not (0<w<=1920 and 0<h<=1200):
            raise ValueError("Invalid dimensions")
        offset+=4+4*w*h
    if offset!=len(data):
        raise ValueError("Invalid capture length")
    return data

