"""Local synthetic display only. Discard raw pixels immediately after comparison."""
import sys, socket, struct, time
from pathlib import Path

for _ in range(50):
    try:
        s = socket.create_connection(("127.0.0.1",5900),5)
        break
    except ConnectionRefusedError:
        time.sleep(.1)
else:
    raise TimeoutError()
f = s.makefile("rb")
def read(n):
    data = f.read(n)
    if len(data)!=n:
        raise EOFError()
    return data

if not read(12).startswith(b"RFB "):
    raise ValueError()
s.sendall(b"RFB 003.008\n")
if 1 not in read(read(1)[0]):
    raise ValueError()
s.sendall(b"\x01")
if read(4)!=bytes(4):
    raise ValueError()
s.sendall(b"\x01")
header=read(24)
w,h=struct.unpack(">HH",header[:4])
if not (0<w<=1920 and 0<h<=1200 and header[4]==32):
    raise ValueError()
size=int.from_bytes(header[20:],"big")
if size>4096:
    raise ValueError()
read(size)
s.sendall(struct.pack(">BBHi",2,0,1,0))
previous=None
count=0
while True:
    s.sendall(struct.pack(">BBHHHH",3,0,0,0,w,h))
    kind,_,n=struct.unpack(">BBH",read(4))
    if kind or not 0<n<=256:
        raise ValueError()
    pixels=bytearray(w*h*4)
    area=0
    for _ in range(n):
        x,y,a,b,encoding=struct.unpack(">HHHHi",read(12))
        if encoding or x+a>w or y+b>h or not a*b or area+a*b>w*h:
            raise ValueError()
        area+=a*b
        for row in range(y,y+b):
            offset=4*(row*w+x)
            pixels[offset:offset+4*a]=read(4*a)
    if area!=w*h:
        raise ValueError()
    if previous!=pixels:
        count+=1
        if sys.argv[1:]==["--stream"]:
            sys.stdout.buffer.write(struct.pack(">HH",w,h)+pixels)
            sys.stdout.buffer.flush()
            if count==2:
                break
            previous=pixels
            time.sleep(.5)
            continue
        tmp=Path("/tmp/frames-next")
        tmp.write_text(str(count))
        tmp.replace("/tmp/cw-frames")
    previous=pixels
    time.sleep(.45)
