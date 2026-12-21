"""Render Greg's original ribbed studio sculpture. Requires Pillow."""
from pathlib import Path
import math
import sys
from PIL import Image, ImageDraw

out = Path(sys.argv[1]) if len(sys.argv) > 1 else Path('media')
out.mkdir(parents=True, exist_ok=True)
S, W, H = 2, 720, 560
image = Image.new('RGBA', (W*S, H*S))
draw = ImageDraw.Draw(image)

def add(a, b): return tuple(x+y for x, y in zip(a, b))
def mul(a, k): return tuple(x*k for x in a)
def sub(a, b): return tuple(x-y for x, y in zip(a, b))
def dot(a, b): return sum(x*y for x, y in zip(a, b))
def cross(a, b): return (a[1]*b[2]-a[2]*b[1], a[2]*b[0]-a[0]*b[2], a[0]*b[1]-a[1]*b[0])
def unit(a): return mul(a, 1/max(1e-9, math.sqrt(dot(a, a))))

def rotate(p):
    x,y,z = p
    a=.73; y,z=y*math.cos(a)-z*math.sin(a),y*math.sin(a)+z*math.cos(a)
    a=-.38; x,z=x*math.cos(a)+z*math.sin(a),-x*math.sin(a)+z*math.cos(a)
    a=-.28; x,y=x*math.cos(a)-y*math.sin(a),x*math.sin(a)+y*math.cos(a)
    return x,y,z

def center(t):
    r=2.08+.81*math.cos(3*t)
    return (r*math.cos(2*t),r*math.sin(2*t),.81*math.sin(3*t))

N,M=600,96
vertices=[]; normals=[]
for i in range(N):
    t=2*math.pi*i/N; c=center(t)
    tangent=unit(sub(center(t+.001),center(t-.001)))
    u=unit(cross(tangent,(0,0,1))); v=unit(cross(tangent,u))
    row=[]; nr=[]
    for j in range(M):
        a=2*math.pi*j/M
        radial=add(mul(u,math.cos(a)),mul(v,math.sin(a)))
        around=add(mul(u,-math.sin(a)),mul(v,math.cos(a)))
        groove=46*a+4*t
        r=.43*(1+.075*math.cos(3*t))*(1+.006*math.cos(groove))
        normal=unit(add(radial,mul(around,.12*math.sin(groove))))
        x,y,z=rotate(add(c,mul(radial,r))); normal=rotate(normal)
        perspective=7.5/(7.5-.13*z)
        row.append(((W*.5+x*77*perspective)*S,(H*.5-y*77*perspective)*S,z))
        nr.append(normal)
    vertices.append(row); normals.append(nr)

palette=[(39,58,136),(85,121,222),(159,197,250),(225,189,249),(255,203,170),(164,144,235),(39,58,136)]
light=unit((-.55,.7,1)); half=unit(add(light,(0,0,1)))
faces=[]
for i in range(N):
    for j in range(M):
        corners=[(i,j),((i+1)%N,j),((i+1)%N,(j+1)%M),(i,(j+1)%M)]
        n=unit(tuple(sum(normals[a][b][k] for a,b in corners) for k in range(3)))
        if n[2] < -.12: continue
        pts=[vertices[a][b] for a,b in corners]; z=sum(p[2] for p in pts)/4
        phase=(i/N*1.65+.10*math.sin(j/M*2*math.pi)+.12*n[2])%1
        q=phase*(len(palette)-1); h=int(q); f=q-h
        base=[palette[h][k]*(1-f)+palette[min(h+1,len(palette)-1)][k]*f for k in range(3)]
        diffuse=.40+.65*max(0,dot(n,light))
        spec=.65*max(0,dot(n,half))**36+.22*max(0,dot(n,half))**100
        rim=.16*(1-max(0,n[2]))**3
        rgb=tuple(max(0,min(255,int(c*diffuse+(255-c)*spec+rim*160))) for c in base)
        faces.append((z,[(p[0],p[1]) for p in pts],rgb))
for _,pts,rgb in sorted(faces,key=lambda face:face[0]):
    draw.polygon(pts,fill=rgb+(255,),outline=rgb+(255,),width=1)
image.resize((1080,840),Image.Resampling.LANCZOS).save(out/'greg-iridescent-form.webp','WEBP',quality=93,method=6)
