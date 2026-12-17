"""Local synthetic display only. Discard raw pixels immediately after comparison."""
import socket, struct, time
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
read(int.from_bytes(header[20:],"big"))
s.sendall(struct.pack(">BBHi",2,0,1,0))
previous=None
count=0
while True:
    s.sendall(struct.pack(">BBHHHH",3,0,0,0,w,h))
    kind,_,n=struct.unpack(">BBH",read(4))
    if kind or not 0<n<=256:
        raise ValueError()
    pixels=bytearray()
    for _ in range(n):
        x,y,a,b,encoding=struct.unpack(">HHHHi",read(12))
        if encoding or x+a>w or y+b>h or len(pixels)+4*a*b>4*w*h:
            raise ValueError()
        pixels.extend(read(4*a*b))
    if previous!=pixels:
        count+=1
        tmp=Path("/tmp/frames-next")
        tmp.write_text(str(count))
        tmp.replace("/tmp/cw-frames")
    previous=pixels
    time.sleep(.45)
