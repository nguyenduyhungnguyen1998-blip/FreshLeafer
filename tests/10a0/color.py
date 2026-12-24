"""Digital sRGB, IEC transfer, 2 degree D65 reference, CIEDE2000 kL=kC=kH=1."""
from math import sqrt, atan2, degrees, radians, cos, sin, exp
import json
from pathlib import Path

def lab(rgb):
    def linear(u):
        u/=255
        return u/12.92 if u<=.04045 else ((u+.055)/1.055)**2.4
    r,g,b=map(linear,rgb)
    def f(x):return x**(1/3) if x>(6/29)**3 else x/(3*(6/29)**2)+4/29
    x=f((.4124564*r+.3575761*g+.1804375*b)/.95047)
    y=f(.2126729*r+.7151522*g+.072175*b)
    z=f((.0193339*r+.119192*g+.9503041*b)/1.08883)
    return 116*y-16,500*(x-y),200*(y-z)

def de(a,b):
    l1,x1,y1=a
    l2,x2,y2=b
    def ratio(c):return sqrt(c**7/(c**7+25**7))
    g=.5*(1-ratio((sqrt(x1*x1+y1*y1)+sqrt(x2*x2+y2*y2))/2))
    def polar(x,y):
        x*=1+g
        return sqrt(x*x+y*y),degrees(atan2(y,x))%360
    c1,h1=polar(x1,y1)
    c2,h2=polar(x2,y2)
    l=(l1+l2)/2
    c=(c1+c2)/2
    dh=h2-h1
    h=(h1+h2)/2
    if not c1*c2:dh,h=0,h1+h2
    elif abs(dh)>180+1e-12:
        dh+=360 if dh<0 else -360
        h+=180 if h<180 else -180
    def cs(t):return cos(radians(t))
    t=1-.17*cs(h-30)+.24*cs(2*h)+.32*cs(3*h+6)-.20*cs(4*h-63)
    rt=-2*ratio(c)*sin(radians(60*exp(-((h-275)/25)**2)))
    L=(l2-l1)/(1+.015*(l-50)**2/sqrt(20+(l-50)**2))
    C=(c2-c1)/(1+.045*c)
    H=2*sqrt(c1*c2)*sin(radians(dh/2))/(1+.015*c*t)
    return sqrt(L*L+C*C+H*H+rt*C*H)

def verify():
    # Sharma, Wu, Dalal supplementary numerical test pairs, Rochester
    vectors=json.loads(Path(__file__).with_name('vectors.json').read_text())
    err=max(abs(de(v[:3],v[3:6])-v[6]) for v in vectors)
    assert len(vectors)==34 and err<=.0001,err
    for rgb,target in [([255]*3,[100,0,0]),([0]*3,[0]*3),([255,0,0],[53.2408,80.0925,67.2032])]:
        assert max(abs(u-v) for u,v in zip(lab(rgb),target))<.001
    return err
