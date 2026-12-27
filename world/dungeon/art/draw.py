# Draws the dungeon and writes its layers: python3 draw.py broken, then python3 draw.py, then rename layers3.json to ../layers.json. Needs numpy, Pillow, and dungeon-small.png (the first still) beside it.
import numpy as np,sys
BROKEN='broken' in sys.argv
from PIL import Image
W,H=384,216; B=122; R=np.random.RandomState(7)
yy,xx=np.mgrid[0:H,0:W].astype(float)
def sm(a,b,x): t=np.clip((x-a)/(b-a),0,1); return t*t*(3-2*t)
def noise(sc,seed,oct=3):
    r=np.random.RandomState(seed); out=np.zeros((H,W)); amp=1;tot=0
    for o in range(oct):
        s=max(1.,sc/2**o); gh,gw=int(H/s)+3,int(W/s)+3; g=r.rand(gh,gw)
        X=xx/s;Y=yy/s;i=X.astype(int);j=Y.astype(int);u=sm(0,1,X-i);v=sm(0,1,Y-j)
        out+=amp*((g[j,i]*(1-u)+g[j,i+1]*u)*(1-v)+(g[j+1,i]*(1-u)+g[j+1,i+1]*u)*v); tot+=amp; amp*=.55
    return out/tot
def norm(n):
    n=np.asarray(n,float); return n/np.sqrt((n**2).sum(-1,keepdims=True)+1e-9)
alb=np.zeros((H,W,3)); N=np.zeros((H,W,3)); P=np.zeros((H,W,3)); spec=np.zeros((H,W)); emi=np.zeros((H,W,3)); occ=np.ones((H,W)); ids=np.zeros((H,W),int); nid=[1]
def relief(h,floor=False):
    gy,gx=np.gradient(h)
    n=np.stack([-gx,gy,np.ones_like(h)],-1)
    if floor: n=np.stack([-gx,np.ones_like(h),-gy],-1)
    return norm(n)
def put(m,a,n,p,s=0,e=None,o=1.0,outline=True):
    a=np.broadcast_to(np.asarray(a,float),(H,W,3)); alb[m]=a[m]
    N[m]=np.broadcast_to(n,(H,W,3))[m]; P[m]=np.broadcast_to(p,(H,W,3))[m]
    spec[m]=s; emi[m]=0 if e is None else np.broadcast_to(np.asarray(e,float),(H,W,3))[m]
    occ[m]=np.broadcast_to(o,(H,W))[m]
    if outline: nid[0]+=1; ids[m]=nid[0]
STONE=np.array([.43,.45,.56])
# --- back wall
sid=np.zeros((H,W),int); sn=[0]
h=np.zeros((H,W)); tint=np.ones((H,W)); warm=np.zeros((H,W)); y=-5
while y<B:
    rh=R.randint(12,18); rh=B-y if B-(y+rh)<9 else rh; x=-R.randint(0,20)
    while x<W:
        w=R.randint(17,35); d=np.minimum.reduce([xx-x,x+w-1-xx,yy-y,y+rh-1-yy]); c=np.minimum(xx-x,x+w-1-xx)+np.minimum(yy-y,y+rh-1-yy)
        d=np.where(c<3,np.minimum(d,c-2),d); m=(xx>=x)&(xx<x+w)&(yy>=y)&(yy<y+rh)
        h[m]=np.clip(d,0,3)[m]/3*1.5; sn[0]+=1; sid[m]=sn[0]; tint[m]=R.uniform(.74,1.12); warm[m]=R.uniform(-.04,.05)
        if R.rand()<.12: h[m]*=.4
        x+=w
    y+=rh
n1=noise(5,1); n2=noise(38,2)
h+=n1*1.9
mort=h-n1*1.9<.3
a=STONE*(tint*(.72+.5*n1)*(.72+.55*n2))[...,None]; a[...,0]+=warm; a=np.where(mort[...,None],a*.42,a)
moss=(noise(16,3)>.60)&(yy>70)&((noise(3,4,1)>.42))
a=np.where(moss[...,None],np.array([.17,.27,.15])*(.7+.6*n1)[...,None],a)
wall=yy<B
Pw=np.stack([xx,B-yy,np.zeros((H,W))],-1)
put(wall,a,relief(h),Pw,.06,o=np.clip(.55+.45*sm(-6,62,yy),0,1)*np.clip(.55+.45*sm(0,14,B-yy),0,1),outline=False)
# --- floor in perspective
hor=-12; s=(yy-hor)/(B-hor); s=np.maximum(s,.5); Z=(1-1/s)*330; U=(xx-192)/s
Pf=np.stack([192+U,np.zeros((H,W)),Z],-1)
row=np.floor(Z/23); off=(row%2)*17; T=34
col=np.floor((U+off+1000)/T); fu=((U+off+1000)/T-col)*T; fv=(Z/23-row)*23
ed=np.minimum.reduce([fu,T-fu,fv*.8,(23-fv)*.8]); hs=((col*73+row*151)%17)/17
fh=np.clip(ed,0,2)*.7+n1*1.3
fa=np.array([.40,.42,.51])*((.74+.36*hs)*(.70+.55*n1)*(.75+.5*n2))[...,None]
fa=np.where((ed<1.0)[...,None],fa*.36,fa)
r=np.hypot((xx-192)/112,(yy-183)/29)
for lo,hi in((.955,1.0),(.86,.88)):
    m=(r>lo)&(r<hi); fa[m]=np.array([.62,.44,.20])*(.6+.6*n1[m])[:,None]
floor=yy>=B
fk=(row*40+col).astype(int); u_,inv=np.unique(fk[floor],return_inverse=True); sid[floor]=sn[0]+1+inv; sid[floor&(ed<1)]=0; sid[wall&mort]=0
put(floor,fa,relief(fh,True),Pf,.10,o=np.clip(.45+.55*sm(0,12,yy-B),0,1),outline=False)
# --- puddle
pd=np.hypot((xx-292)/34,(yy-176)/7)+.35*(noise(12,9)-.5); pudd=pd<-9
# --- skirting
m=(yy>=B-5)&(yy<B); put(m,np.array([.40,.38,.45])*(.8+.4*n1)[...,None],norm(np.dstack([xx*0,np.where(yy<B-3,1.,.1),xx*0+.8])),Pw+[0,0,5],outline=False)
def arch(cx,cy,ri): return ((np.hypot(xx-cx,yy-cy)<ri)&(yy<=cy))|((abs(xx-cx)<ri)&(yy>cy)&(yy<B))
# --- doorway left, and the thing inside
dm=arch(62,82,25)
rim=arch(62,82,33)&~dm; ang=np.arctan2(82-yy,xx-62)
seg=np.where(yy<=82,np.floor(ang/np.pi*7),20+np.floor((yy-82)/13)+100*(xx>62)); f=np.where(yy<=82,(ang/np.pi*7)%1*13,(yy-82)%13)
ha=np.clip(np.minimum(f,13-f),0,2)*.9+n1
put(rim,np.array([.52,.49,.56])*((.78+.3*((seg*37)%7)/7)*(.7+.5*n1))[...,None]*np.where((np.minimum(f,13-f)<.7)[...,None],.45,1),relief(ha),Pw+[0,0,6],.1)
put(dm,[.10,.09,.15],[0,0,1],Pw+[0,0,-60],outline=True,o=.5)
for k in range(5):   # steps down into the dark
    mm=dm&(yy>B-3*(k+1))&(yy<=B-3*k)&(abs(xx-62)<24-k*2); put(mm,np.array([.42,.40,.48])*(.75-.14*k),[0,.8,.5],Pw+[0,0,-6-8*k],outline=False)
# --- the bell arch
cx,cy,ri,ro=192,66,41,61
inn=arch(cx,cy,ri); ring=arch(cx,cy,ro)&~inn
put(inn,a*.8,relief(h),Pw+[0,0,-34],.05,o=.62,outline=False)
sh=np.clip(1-(ri-np.minimum(ri,np.where(yy<=cy,np.hypot(xx-cx,yy-cy),abs(xx-cx))))/11,0,1); occ[inn]*=(1-.72*sh)[inn]
ang=np.arctan2(cy-yy,xx-cx)/np.pi*8; top=yy<=cy
f=np.where(top,(ang%1)*19,(yy-cy)%19); g=np.where(top,np.hypot(xx-cx,yy-cy)-ri,abs(xx-cx)-ri); g2=ro-ri-g
e=np.minimum.reduce([f,19-f,g,g2]); seg=np.where(top,np.floor(ang),9+np.floor((yy-cy)/19)+5*(xx>cx))
ha=np.clip(e,0,3)*1.0+n1*1.5
aa=np.array([.42,.44,.54])*((.82+.25*((seg*5)%8)/8)*(.68+.55*n1))[...,None]; aa=np.where((e<1)[...,None],aa*.35,aa)
put(ring,aa,relief(ha),Pw+[0,0,9],.12)
G_=G=["..#..|.#.#.|#...#|.#.#.|..#..|..#..|.###.","#...#|#...#|.#.#.|..#..|..#..|#.#.#|.###.","#####|..#..|..##.|..#.#|..##.|..#..|..#..","..#..|.###.|#.#.#|..#..|#.#.#|.###.|..#..",
   "#..#.|#.#..|##...|#.#..|#..#.|....#|.####","..#..|.#.#.|#.#.#|..#..|.#.#.|#...#|..#..","###..|#..#.|#..#.|###..|#.#..|#..#.|#...#",".###.|#...#|..#..|.###.|..#..|#...#|.###."]
bright=[.30,.30,.30,.45,.72,1.2,.30,.30]; RP=[]
for i in range(8):
    t=np.pi*(1-(i+.5)/8); gx=cx+np.cos(t)*51; gy=cy-np.sin(t)*51; rows=G[i].split("|"); RP.append((gx,gy,bright[i]))
    for r_,rw in enumerate(rows):
        pass
# beam and chain
m=inn&(yy>30)&(yy<37); wd=np.array([.36,.23,.14])*(.7+.6*noise(2,11,1))[...,None]
put(m,wd,norm(np.dstack([xx*0,(33.5-yy)/3.5,xx*0+.8])),Pw+[0,0,-14],.05)
# --- the bell, at any angle
prof=np.interp(np.arange(H),[37,39,42,47,56,68,80,87,91,95],[3,8,13,16.5,18.5,20.5,23.5,27.5,31,31.5],left=0,right=0); slo=np.gradient(prof)
n4=noise(4,12); n9=noise(9,13); PY=34.
def bell(th):
    G=dict(alb=alb.copy(),N=N.copy(),P=P.copy(),spec=spec.copy(),emi=emi.copy(),occ=occ.copy(),ids=ids.copy())
    def at(t):
        c_,s_=np.cos(t),np.sin(t); X=(xx-cx)*c_-(yy-PY)*s_; Y=(xx-cx)*s_+(yy-PY)*c_+PY; return X,Y,c_,s_
    def pt(m,a,n,p,s,i):
        m=m&inn; G['alb'][m]=a[m]; G['N'][m]=norm(n)[m]; G['P'][m]=p[m]; G['spec'][m]=s; G['emi'][m]=0; G['occ'][m]=1; G['ids'][m]=i
    X,Y,c_,s_=at(th*.35); m=((abs(X)<1.1)&(Y>90)&(Y<97))|(np.hypot(X,Y-99)<4.6)
    pt(m,np.broadcast_to([.45,.30,.15],(H,W,3)),np.dstack([X/4.6,(99-Y)/4.6,xx*0+.6]),Pw+0,.6,9001)
    X,Y,c_,s_=at(th); yi=np.clip(np.rint(Y),0,H-1).astype(int); xi=np.clip(np.rint(X+cx),0,W-1).astype(int)
    pf=np.interp(Y,np.arange(H),prof); sl=slo[yi]; m=(abs(X)<pf)&(Y>=37)&(Y<=95.5)
    nx=np.clip(X/np.maximum(pf,1),-1,1); nn=np.dstack([nx,np.clip(sl,-.3,1.4)*.8+.05,np.sqrt(1-nx**2)+.05])
    nn=np.dstack([nn[...,0]*c_-nn[...,1]*s_,nn[...,1]*c_+nn[...,0]*s_,nn[...,2]])
    ba=np.array([.70,.45,.20])*(.78+.4*n4[yi,xi])[...,None]
    band=((yi>=49)&(yi<51))|((yi>=83)&(yi<85))|(yi==88); ba=np.where(band[...,None],ba*.5,ba)
    ba=np.where((n9[yi,xi]>.60)[...,None],ba*.55+np.array([.08,.22,.20])*.7,ba)
    ba=np.where(((abs(X)<30)&(yi>=94))[...,None],ba*.45,ba)
    pt(m,ba,nn,Pw+np.dstack([xx*0,xx*0,np.sqrt(np.maximum(pf**2-X**2,0))-8]),.75,9002)
    return G,m&inn
dx=xx-cx
# --- steps under the arch
for k,(hw,y0,y1) in enumerate(((48,115,119),(56,119,124),(64,124,130))):
    m=(abs(dx)<hw)&(yy>=y0)&(yy<y1); topf=yy<y0+2; ja=((xx+k*9)%21<1)
    put(m,np.array([.52,.49,.55])*(.7+.55*n1)[...,None]*np.where(ja[...,None],.5,1),np.where(topf[...,None],np.array([0,1.,.1]),np.array([0,.05,1.])),np.dstack([xx,(y1-yy),xx*0+6+k*7.]),.08)
# --- the cracked wall
pts=[(312,30),(318,41),(311,52),(319,62),(314,72),(322,82),(315,93),(320,104),(313,B-5)]
br=[[(311,52),(300,58),(295,67)],[(319,62),(330,58),(337,47)],[(322,82),(333,87),(338,98)],[(315,93),(303,97),(297,106)],[(318,41),(326,33)],[(330,58),(338,64)]]
def line(p,w0,w1,seed):
    m=np.zeros((H,W)); n=len(p)-1; r=np.random.RandomState(seed)
    for i in range(n):
        (x0,y0),(x1,y1)=p[i],p[i+1]; L=int(np.hypot(x1-x0,y1-y0)*2)
        for k in range(L):
            t=k/L; w=w0+(w1-w0)*(i+t)/n; X=x0+(x1-x0)*t+r.uniform(-.6,.6); Y=y0+(y1-y0)*t
            m=np.maximum(m,np.clip(w-np.hypot(xx-X,yy-Y)+.5,0,1))
    return m>.5
core=line(pts,1.0,2.6,1); hole=np.hypot((xx-316)/8,(yy-80)/12)+1.5*(noise(4,21)-.5)<1
cr=core|hole
for i,b in enumerate(br): cr|=line(b,1.5,.4,i+3)
cr&=(yy<B-4)
edge=np.zeros_like(cr); edge[1:,1:]=cr[:-1,:-1]; edge&=~cr; alb[edge]=np.minimum(alb[edge]*1.9,.9)
alb[cr]=0.02; ids[cr]=0
gl=(hole|line(pts,.3,1.3,1))&(yy<B-4); lv=np.clip(1.15-np.hypot((xx-316)/9,(yy-82)/30),.12,1)
crackl=np.zeros((H,W,3)); crackl[gl]=(np.array([.16,.72,.80])*lv[...,None]*(.45+.9*noise(4,31))[...,None])[gl]
hot=hole&(np.hypot((xx-316)/5,(yy-81)/7)<1); crackl[hot]+=np.array([.35,.38,.30])
rag=noise(9,71)-.5; hole2=(np.hypot((xx-317)/27,(yy-84)/41)+.55*rag<1)&(yy<B)&(yy>30)
if BROKEN:
    dep=np.clip((yy-44)/78,0,1); f=noise(7,72); cave=np.array([.010,.045,.075])*(1.6-dep)[...,None]+np.array([.02,.16,.19])*(np.exp(-(np.hypot((xx-322)/20,(yy-96)/16))**2)*(.6+.6*f))[...,None]
    for k,(c_,y0,am) in enumerate(((.55,86,12),(.30,98,10),(.14,110,8))):   # rock against the light, nearer and nearer
        ridge=y0-am*(np.sin(xx*.19+k*2)+.6*np.sin(xx*.43+k))/1.6-6*abs(xx-318)/26; cave=np.where((yy>ridge)[...,None],cave*c_+np.array([.004,.012,.02]),cave)
    for x0,l in((300,16),(307,9),(314,20),(324,12),(331,18),(338,8)): m_=(abs(xx-x0)<3.2*(1-(yy-46)/l))&(yy<46+l); cave[m_]=(.006,.014,.026)
    for x0,y0,l,t_,c_ in((309,116,24,-.35,(.10,.85,.95)),(316,118,36,-.05,(.25,.95,1.)),(323,117,27,.25,(.45,.45,1.)),(329,118,17,.5,(.7,.35,.95)),(303,118,13,-.6,(.1,.6,.8))):
        u=(y0-yy)/l; mid=x0+t_*(y0-yy); w_=3.6*np.clip(1-u,0,1)**.55*(u<1)+.0; m_=(abs(xx-mid)<w_)&(u>=0); left=xx<mid; cave[m_]=(np.array(c_)*(.55+.55*left+.35*(abs(xx-mid)<.8))[...,None])[m_]
    put(hole2,np.zeros(3),[0,0,1],Pw+[0,0,-40],outline=False,o=.2); emi[hole2]=cave[hole2]
    cutx=(np.roll(hole2,1,0)|np.roll(hole2,2,1)|np.roll(hole2,-2,1)|np.roll(hole2,-2,0))&~hole2&(yy<B); alb[cutx]=np.minimum(alb[cutx]*1.7,.9); ids[hole2]=0
    N[cutx]=norm(np.dstack([(317-xx)/27,(yy-84)/-41,xx*0+.5]))[cutx]
def rock(x,y,rx,ry,seed,base=(.50,.47,.55)):
    d=np.hypot((xx-x)/rx,(yy-y)/ry)+.5*(noise(4,seed)-.5); m=(d<1)&(yy<=y+ry*.65)
    sx=(yy>y+ry*.3)&(np.hypot((xx-x-1)/(rx*1.3),(yy-y-ry*.7)/(ry*.45))<1); occ[sx&~m]*=.45
    nn=np.dstack([(xx-x)/rx,(y-yy)/ry+.25,xx*0+.6]); nn=norm(np.round(nn*2)/2+.01)
    s0=(y-hor)/(B-hor); put(m,np.array(base)*(.75+.5*n1)[...,None],nn,np.dstack([xx,np.maximum(y+ry*.6-yy,0),xx*0+max((1-1/s0)*330,3)]),.05)
for i,(x,y,rx,ry) in enumerate(((304,123,7,6),(326,124,9,7),(315,128,10,7),(334,131,5,4),(299,131,5,3.5),(322,136,4,3),(308,138,3,2.4),(341,126,5,5))): rock(x,y,rx,ry,40+i)
if BROKEN:
    for i,(x,y,rx,ry) in enumerate(((296,122,9,8),(310,125,10,8),(326,126,11,9),(341,124,9,8),(303,130,8,6),(318,133,9,7),(334,134,8,6),(290,132,5,4),(346,133,6,5),(310,139,5,4),(327,141,6,4),(298,139,4,3),(283,137,3,2.5),(340,142,4,3))): rock(x,y,rx,ry,90+i)
# more cracks, by how far the wall has gone
more=np.zeros((H,W)); rr=np.random.RandomState(5)
def grow(x,y,a,n,t0,dt,deep):
    t=t0
    for k in range(n):
        a+=rr.uniform(-.5,.5); x+=np.cos(a)*1.0; y+=np.sin(a)*1.0; t+=dt
        X,Y=int(round(x)),int(round(y))
        if not(272<X<355 and 14<Y<B-6): return
        if more[Y,X]==0: more[Y,X]=min(t,1)
        if deep and rr.rand()<.055: grow(x,y,a+rr.choice([-1,1])*rr.uniform(.6,1.2),int(n*.5),t,dt*1.3,deep-1)
for (x,y),a in zip(((295,67),(337,47),(338,98),(297,106),(326,33),(338,64),(312,30),(306,80),(326,84),(313,60)),(2.9,-.6,.5,2.7,-.9,.2,-1.9,3.3,-.1,3.6)): grow(x,y,a,60,.04,.014,2)
more[cr|hole]=0
# --- torches
TL=[(118,74),(266,74)]
def torch(x,y):
    P3=Pw+[0,0,9]
    m=(abs(xx-x)<=2-(yy-y)/16)&(yy>=y)&(yy<y+20); put(m,[.34,.21,.12],norm(np.dstack([(xx-x)/2,xx*0,xx*0+.7])),P3)
    m=(abs(xx-x)<=4)&(yy>=y-2)&(yy<=y+2); put(m,[.42,.38,.38],norm(np.dstack([(xx-x)/4,xx*0+.2,xx*0+.6])),P3,.5)
    m=(abs(xx-x)<=3)&(yy>=y+9)&(yy<=y+11); put(m,[.42,.38,.38],[0,.2,1],P3,.4)
for x,y in TL: torch(x,y)
# --- cables on the floor
def curve(p,n=200):
    p=np.array(p,float); t=np.linspace(0,1,n)[:,None]; return (1-t)**3*p[0]+3*(1-t)**2*t*p[1]+3*(1-t)*t*t*p[2]+t**3*p[3]
def cable(p,c):
    for X,Y in curve(p):
        X,Y=int(round(X)),int(round(Y)); occ[min(Y+1,H-1),X]*=.6
    for X,Y in curve(p):
        X,Y=int(round(X)),int(round(Y)); alb[Y,X]=c; N[Y,X]=(0,.9,.4); alb[Y+1,X]=np.array(c)*.45; ids[Y,X]=0; spec[Y,X]=.3
before=nid[0]
# --- desk
def shadow(x,y,rx,ry,k): m=np.hypot((xx-x)/rx,(yy-y)/ry); occ[:]=occ*(1-k*np.clip(1.5-1.5*m,0,1)*(yy>B))
shadow(192,187,74,13,.95); shadow(192,203,30,8,.9)
wood=np.array([.44,.27,.15])*(.72+.55*noise(2.2,14,2))[...,None]
def base(yb): return np.dstack([xx,np.maximum(yb-yy,0),xx*0+(1-1/((yb-hor)/(B-hor)))*330])
Pd=base(186)
for lx in(136,244): put((xx>=lx)&(xx<lx+5)&(yy>=166)&(yy<188),wood*.9,[0,0,1],Pd)
put((xx>=140)&(xx<244)&(yy>=166)&(yy<172),wood*.6,[0,-.2,1],Pd)
put((xx>=132)&(xx<253)&(yy>=163)&(yy<167),wood*1.25,np.where((yy<164)[...,None],np.array([0,1.,0]),np.array([0,.1,1.])),Pd,.2)
def box(x0,x1,y0,c,y1=163):
    m=(xx>=x0)&(xx<x1)&(yy>=y0)&(yy<y1); put(m,np.array(c)*(.85+.25*n1)[...,None],norm([0,.55,.85]),Pd,.15)
    t=m&(yy<y0+2); alb[t]=np.minimum(alb[t]*1.5,1); N[t]=(0,1,0)
    for X in(x0+1,x1-2):
        for Y in(y0+3,y1-2): alb[Y,X]=(.75,.6,.3)
def kn(x,y,c=(.12,.10,.10),r=2.6,a=0.):
    m=np.hypot(xx-x,yy-y)<r; alb[m]=c; N[m]=norm([-.1,.8,.6]); spec[m]=.6; ids[m]=0
    alb[int(y-r+.6),int(x+a)]=(1,.95,.8); emi[int(y-r+.6),int(x+a)]=(.25,.22,.15)
box(135,168,143,(.74,.66,.46)); box(217,250,143,(.40,.46,.36)); box(168,217,148,(.52,.32,.18))
for x,a in((141,-1),(149,1),(157,0)): kn(x+.0,157,a=a)
for x,a in((228,1),(236,-1),(244,0)): kn(x,157,a=a)
d=np.hypot(xx-146,yy-149); m=d<4.4; alb[m]=(.05,.05,.04); emi[m]=np.where((np.hypot(xx-146,yy-149)<3.4)[...,None],np.array([.14,.62,.30]),0)[m]
mm=(d<3.4)&(xx>=146)&(abs(yy-149)<(xx-146)*.7); emi[mm]=(.03,.12,.07)
m=(xx>=153)&(xx<165)&(yy>=146)&(yy<153); alb[m]=(.8,.74,.55); emi[m]=(.26,.21,.11); ids[m]=0
for k in range(6): alb[151-k,158+k//2]=(.6,.1,.05); emi[151-k,158+k//2]=(.3,.04,.02)
for i in range(5):
    m=(xx>=222+i*5)&(xx<224+i*5)&(yy>=146)&(yy<153); alb[m]=(.2,.08,.04); lvl=[2,6,4,7,3][i]; mm=m&(yy>=153-lvl); emi[mm]=(1.,.42,.10)
# valves standing on the boxes
for x in(140,149,158,223,232,241):
    m=(abs(xx-x)<=2.4)&(yy>=135)&(yy<143)&~((yy<136)&(abs(xx-x)>1.4)); put(m,[.26,.26,.30],norm(np.dstack([(xx-x)/3,xx*0+.2,xx*0+.6])),Pd,.9,e=[.20,.09,.03])
    emi[137:142,x]=(1.,.55,.16); emi[138:141,x-1]=(.75,.3,.07); emi[136,x-1]=(.6,.6,.6)
front=(ids>before)
# --- the player, from behind
px=192; Pp=base(203)
rob=np.array([.46,.17,.34]); fold=.5+.5*np.sin((xx-px)*(1.25-.006*(yy-150))+np.sin(yy*.13)*.9)
hw=np.interp(yy,[151,155,160,170,184,200,204],[5,11,13,12.5,14,18.5,18.5],left=0,right=0)
def arm(sg):
    m=np.zeros((H,W),bool)
    for t in np.linspace(0,1,60):
        X=px+sg*(9+t*17); Y=157+4*np.sin(t*np.pi)+t*2; m|=np.hypot((xx-X),(yy-Y)*1.0)<4.6-t*.8
    return m
m=(abs(xx-px)<hw)&(yy>=151)&(yy<=203-(np.sin(xx*1.1)>.4))
nx=np.clip((xx-px)/np.maximum(hw,1),-1,1)
put(m,rob*(.62+.5*fold)[...,None],norm(np.dstack([nx*1.1+.35*np.cos((xx-px)*1.25),xx*0+.18,np.sqrt(1-nx**2)*.8+.1])),Pp,.04)
m=(abs(xx-px)<hw)&(yy>=200)&(yy<=203); alb[m]=np.array([.68,.48,.20])
m=(abs(xx-px)<hw)&(yy>=174)&(yy<=175); alb[m]=np.array([.60,.42,.18])
hd=np.interp(yy,[133,135,138,143,149,154,156],[1.5,4,7,8.8,8.8,10.5,10.5],left=0,right=0)
nx=np.clip((xx-px)/np.maximum(hd,1),-1,1); m=(abs(xx-px)<hd)&(yy>=133)&(yy<=156)
put(m,rob*1.15*(.8+.35*n1)[...,None],norm(np.dstack([nx*1.2,np.clip((146-yy)/13,-.6,1),np.sqrt(1-nx**2)*.7+.1])),Pp,.05)
alb[136:155,px]*=.6
fig=np.zeros((H,W),bool); fig[133:204]=(abs(xx-px)<np.maximum(hd,hw))[133:204]; fig=fig
up=fig&~(np.roll(fig,1,0)&np.roll(fig,1,1)&np.roll(fig,-1,1)); rimm=up&(yy<200)
# --- candles and bones
for x,y,hh in((112,200,8),(118,203,5),(107,204,4),(272,201,7),(278,204,4)):
    shadow(x,y+1,7,2.5,.6)
    m=(abs(xx-x)<=1.6)&(yy>=y-hh)&(yy<=y); put(m,[.85,.78,.62],norm(np.dstack([(xx-x)/2,xx*0+.3,xx*0+.6])),base(y),e=[.03,.02,.01])
def bone(x0,y0,x1,y1):
    for t in np.linspace(0,1,24):
        X,Y=int(x0+(x1-x0)*t),int(y0+(y1-y0)*t); alb[Y,X]=(.85,.80,.66); N[Y,X]=(0,.9,.4); alb[Y+1,X]*=.4
    for X,Y in((x0,y0),(x1,y1)):
        for d in((0,0),(1,0),(0,1),(0,-1),(-1,0)): alb[Y+d[1],X+d[0]]=(.88,.83,.70); N[Y+d[1],X+d[0]]=(0,.9,.4)
bone(76,134,88,137); bone(80,141,91,136)
# --- pillars at the front
for c0,sg in((6,1),(378,-1)):
    r_=np.where((yy>186),29,np.where(yy<14,28,22.)); r_=np.where((yy>180)&(yy<=186),25,r_); d0=xx-c0; m=abs(d0)<r_
    nx=np.clip(d0/r_,-1,1); jy=(yy+ (3 if sg>0 else 14))%34; jn=(jy<1.2)
    pa=np.array([.44,.42,.50])*(.65+.6*n1)[...,None]*np.where(jn[...,None],.35,1); ch=(noise(7,17)>.68); pa=np.where(ch[...,None],pa*.6,pa)
    bump=relief(n1*2.4); put(m,pa,norm(np.dstack([nx,xx*0+.05,np.sqrt(1-nx**2)])+bump*[.8,.8,0]),np.dstack([xx,H-yy+0.,150+np.sqrt(np.maximum(r_**2-d0**2,0))]),.06,o=.75)
    rl=m&(np.abs(d0)>r_-3)&(np.sign(d0)==sg); emi[rl]+=np.array([.075,.035,.02])
# ================= light, each kept apart
crl=[((316,42,8),(.14,.62,.72),1.7,26)]
still=[((192,22,95),(1.,.55,.22),1.15,30),((192,70,120),(.40,.36,.55),.20,90),((192,150,-10),(.25,.36,.62),.7,80)]
can=[((112,8,150),(1.,.6,.2),1.0,18),((274,8,150),(1.,.6,.2),.9,18)]
if BROKEN: still.append(((317,40,14),(.16,.70,.85),3.2,34))
tor=[((TL[k][0],B-TL[k][1]+10,20),(1.,.50,.17),2.5,40) for k in(0,1)]
vg=(1-.38*np.clip(np.hypot((xx-192)/215,(yy-104)/135)-.45,0,1))[...,None]
def halo(x,y,rad,c,k): return np.array(c)*(k*np.exp(-(np.hypot(xx-x,yy-y)/rad)**1.25))[...,None]
away=np.where((xx<30)|(xx>354),.3,1)[...,None]
def layers(G):
    A,Nn,Pp_,Sp,Em,Oc,Id=(G[k] for k in('alb','N','P','spec','emi','occ','ids'))
    V=norm(np.array([192,90,420.])-Pp_)
    def lit(L):
        c_=np.zeros((H,W,3))
        for p,c,k,rad in L:
            d=np.array(p,float)-Pp_; D=np.sqrt((d**2).sum(-1)); d=d/(D[...,None]+1e-6); nl=np.clip((Nn*d).sum(-1)*.85+.15,0,1); f=k/(1+(D/rad)**2)*Oc
            c_+=A*np.array(c)*(f*nl)[...,None]; hv=norm(d+V); c_+=np.array(c)*(np.clip((Nn*hv).sum(-1),0,1)**22*Sp*f*1.5)[...,None]
        return c_
    o=np.zeros((H,W),bool)
    for ax,sgn in((0,1),(0,-1),(1,1),(1,-1)): q=np.roll(Id,sgn,ax); o|=(Id>q)&(Id>0)
    o[:,0]=o[:,-1]=False; o[0]=o[-1]=False; k=np.where(o,.38,1)[...,None]
    base=(A*np.array([.085,.095,.185])*1.5*Oc[...,None]+lit(still))*k+Em+((halo(316,81,34,(.1,.55,.65),.34) if BROKEN else 0)+halo(192,150,40,(1,.45,.15),.05))*away
    out=[base]+[lit([tor[j]])*k+halo(TL[j][0],TL[j][1]-9,24,(1.,.42,.12),.42)*away for j in(0,1)]
    out.append(lit(can)*k); out.append(lit(crl)*k+crackl*(Id==0)[...,None]+halo(316,81,20,(.1,.55,.65),.34)*away)
    rim=np.array([.42,.19,.09])
    out=[np.where(rimm[...,None],l*.4+rim*w,l) for l,w in zip(out,(.4,.3,.3,0,0))]
    return [l*vg for l in out]
base0=dict(alb=alb,N=N,P=P,spec=spec,emi=emi,occ=occ,ids=ids)
import json,base64,io
TOP=4.0
def png(a):
    a=np.clip(np.sqrt(np.clip(a,0,TOP)/TOP)*255+.5,0,255).astype('uint8'); f=io.BytesIO(); Image.fromarray(a).save(f,'PNG'); return base64.b64encode(f.getvalue()).decode()
L0=layers(base0)
def raw(a): f=io.BytesIO(); Image.fromarray(a).save(f,'PNG'); return base64.b64encode(f.getvalue()).decode()
WX0,WX1,WY0,WY1=272,356,24,150
if BROKEN:
    json.dump(dict(wall=png(np.concatenate([l[WY0:WY1,WX0:WX1] for l in L0[:3]],0)),wallBox=[WX0,WY0,WX1-WX0,WY1-WY0]),open('wall.json','w')); Image.fromarray((np.clip((L0[0]+.8*(L0[1]+L0[2])),0,1)**.6*255).astype('uint8')).resize((W*3,H*3),0).save('broken.png'); sys.exit()

X0,X1,Y0,Y1=150,234,32,112; frames=[];masks=[]
full=None
for deg in range(-10,11):
    G,m=bell(np.radians(deg)); l=layers(G); frames.append(np.concatenate([q[Y0:Y1,X0:X1] for q in l[:3]],0)); masks.append(m[Y0:Y1,X0:X1])
    if deg==0: full=l
sheet=np.concatenate(frames,1); print('bell sheet',sheet.shape,'max',max(l.max() for l in L0),sheet.max())
# flags: 1 the player, 2 inside the arch; and in the bell sheet which dots are the bell
body=((abs(xx-px)<np.maximum(hd,hw))&(yy>=133)&(yy<=203))
flags=np.zeros((H,W,3),'uint8'); flags[...,0]=body*255; flags[...,1]=inn*255; ringd=np.hypot((xx-192)/112,(yy-183)/29); flags[...,2]=(((ringd>.955)&(ringd<1))|((ringd>.86)&(ringd<.88)))&(ids==0)&(yy>B)&~body
flags[...,2]*=255
crk=np.zeros((H,W,3),'uint8'); crk[...,0]=np.where((more>0)&(ids==0)&(yy<B-5),np.clip(more*254,1,254),0)
bm=np.concatenate(masks,1); bf=np.repeat((bm*255).astype('uint8')[...,None],3,2)
# the palette: from the picture with the torches low, as drawn, and high
def tone(c): return np.clip(1-np.exp(-np.clip(c,0,None)*1.55),0,1)**.80
pic=np.array(Image.open('dungeon-small.png').convert('RGB'))/255.
samp=[pic.reshape(-1,3)[::2]]+[tone(full[0]+g*(full[1]+full[2])).reshape(-1,3)[::4] for g in(.35,.7,1.25)]
vio=np.array([.72,.62,3.1]); fogs=((.14,.20,.27),(.30,.13,.34),(.10,.28,.14),(.08,.14,.42),(.26,.17,.12))
samp+=[tone(full[0]*.9+g*(full[1]+full[2])*vio).reshape(-1,3)[::5] for g in(.35,.9)]+[tone(full[0]+.6*(full[1]+full[2])+np.array(f)*np.clip((yy-104)/60,0,1)[...,None]*n2[...,None]*.9).reshape(-1,3)[::7] for f in fogs]
W3=np.array(Image.open(io.BytesIO(base64.b64decode(json.load(open('wall.json'))['wall']))).convert('RGB')).reshape(-1,3)/255.; samp+=[tone(4*W3**2*g)[::3] for g in(.7,1.2)]
hotp=np.concatenate([p[p.max(1)>.72] for p in samp]); own=np.array([[.62,.35,1],[.35,.42,1],[.55,1,.5],[1,.25,.35],[.20,.12,.34],[.1,.3,.5],[1,.97,.78],[1,.78,.25],[1,.46,.08],[.8,.2,.05],[.12,.8,.72],[.62,1,.98],[1,.75,.3],[.04,.24,.22],[.14,.62,.30]])
samp=np.concatenate(samp+[hotp]); K=160; wgt=np.array([.55,.75,.45]); C=samp[R.choice(len(samp),K,False)].copy(); C[:24]=hotp[R.choice(len(hotp),24)]
for _ in range(22):
    l=np.concatenate([(((c[:,None]-C[None])*wgt)**2).sum(-1).argmin(1) for c in np.array_split(samp,12)])
    for k in range(K):
        q=samp[l==k]
        if len(q): C[k]=q.mean(0)
C[-15:]=tone(own); C=(np.round(C*63)/63*255).astype(int)
CH,CW=78,62
Y,X=np.mgrid[0:CH,0:CW].astype(float); X-=31
A=np.zeros((CH,CW,3)); Nn=np.zeros((CH,CW,3)); Nn[...,2]=1; M=np.zeros((CH,CW),bool); I=np.zeros((CH,CW),int); fur=noise(2.2,55,2)[:CH,:CW]; tuft=noise(5,56,2)[:CH,:CW]; q=[0]
def blob(x,y,rx,ry,c,rough=.35,lim=None):
    d=np.hypot((X-x)/rx,(Y-y)/ry)+rough*(tuft-.5)*.5; m=d<1
    if lim is not None: m&=lim
    q[0]+=1; A[m]=(np.array(c)*(.55+.9*fur)[...,None])[m]; I[m]=q[0]; nz=np.sqrt(np.clip(1-np.minimum(d,1)**2,0,1)); Nn[m]=norm(np.dstack([(X-x)/rx+.5*(fur-.5),-(Y-y)/ry+.5*(tuft-.5),nz+.15]))[m]; M[m]=True
F=(.17,.105,.095); F2=(.125,.08,.08)
blob(-9,70,6.5,13,F2); blob(9,70,6.5,13,F2); blob(0,56,16,15,F2); blob(0,40,25,13,F,.6); blob(0,50,17,12,F2,.5); blob(-22,49,6.5,16,F2,.5); blob(22,49,6.5,16,F2,.5); blob(-23,63,5,5.5,F); blob(23,63,5,5.5,F)
for sg in(-1,1):
    for k in range(3): blob(sg*(20+k*2.6),69,1.0,2.6,(.62,.55,.42),0)
for t in np.linspace(0,1,70):
    for sg in(-1,1):
        w=4.0*(1-t)+.7; blob(sg*(8+15*np.sin(t*2.15)),19+3.5*np.sin(t*3)-19*t**1.4,w,w,np.array((.62,.52,.38))*(.6 if int(t*70)%7<2 else 1),0)
hm=I>17; I[hm]=18; Nn[hm]=norm(np.array([.45,.65,.6]))
blob(-12,24,5,2.6,F2); blob(12,24,5,2.6,F2); blob(0,24,10,9.5,F,.4); blob(0,33,6.0,9.5,(.20,.13,.115),.15); blob(0,39.5,4.6,2.8,(.10,.06,.06),.1)
for sg in(-1,1): blob(sg*2.5,38,.9,.7,(.02,.01,.01),0)
blob(-5.6,20,5.4,2.5,F2,.2); blob(5.6,20,5.4,2.5,F2,.2); blob(0,16,7,4,F2,.7)
for sg in(-1,1): m=(abs(X-sg*9)<6)&(Y>=74); A[m&M]=(.10,.08,.08)
o_=np.zeros((CH,CW),bool)
for ax,sgn in((0,1),(0,-1),(1,1),(1,-1)): z=np.roll(I,sgn,ax); o_|=(I>z)
k_=np.where(o_,.4,1)[...,None]; low=np.clip(1.15-Y/110,.4,1)[...,None]
def lt(d,c): return A*np.array(c)*np.clip((Nn*norm(np.array(d,float))).sum(-1)*.9+.08,0,1)[...,None]*k_*low
beast=[A*np.array([.10,.11,.20])*1.1*k_+lt((-.3,.9,.5),(.10,.13,.24)),lt((.95,.35,.45),(1.,.50,.17))*2.4]
bmask=(M*255).astype('uint8')[...,None].repeat(3,2)
import heapq
seen=(ids==0)&wall; cost=np.where(seen&mort,1.,np.where(seen,7.,60.)); ro=np.hypot(xx-192,yy-66); rimo=((abs(ro-61)<1.2)&(yy<=66))|((abs(abs(xx-192)-61)<1.2)&(yy>66)&(yy<B)); cost[rimo]=1.2; cost[(ids>0)&~rimo&wall]=40; cost[yy>=B]=99; cost[inn]=99; cost[(xx<30)|(xx>353)]=99
def way(a,b):
    D={a:0};F={};Q=[(0,a)]
    while Q:
        d,c=heapq.heappop(Q)
        if c==b: break
        if d>D[c]: continue
        for dx_,dy_ in((1,0),(-1,0),(0,1),(0,-1)):
            n=(c[0]+dx_,c[1]+dy_)
            if 0<=n[0]<W and 0<=n[1]<B and d+cost[n[1],n[0]]<D.get(n,1e9): D[n]=d+cost[n[1],n[0]]; F[n]=c; heapq.heappush(Q,(D[n],n))
    p=[b]
    while p[-1]!=a: p.append(F[p[-1]])
    return [int(y*W+x) for x,y in p[::-1]]
starts=((131,121),(91,121),(253,121),(303,119)); ends=((118,97),(266,97),(192,5),(306,62),(62,48),(80,12),(330,12),(131,66),(253,66))
ways=[[way(a,b) for b in ends] for a in starts]
st=np.zeros((H,W,3),'uint8'); use=np.where(ids==0,sid,0); use[inn&(ids==0)]=sid[inn&(ids==0)]; st[...,0]=use%256; st[...,1]=use//256; st[...,2]=front*255
print('stones',use.max(),'ways',sum(len(w) for a in ways for w in a))
vw=Image.fromarray((np.clip(L0[0]+.5*(L0[1]+L0[2]),0,1)**.6*255).astype('uint8')); vp=np.array(vw)
for a in ways:
    for w in a:
        for i_ in w: vp[i_//W,i_%W]=(255,120,40)
Image.fromarray(vp).resize((W*4,H*4),0).save('ways.png')
data=dict(stones=raw(st),crack=png(L0[4]),ways=ways,beast=png(np.concatenate(beast,0)*1.0),beastMask=raw(bmask),candle=png(L0[3]),cracks=raw(crk),**json.load(open('wall.json')),w=W,h=H,top=TOP,base=png(L0[0]),torch=[png(L0[1]),png(L0[2])],stone=png(alb*vg),flags=raw(flags),bell=png(sheet),bellMask=raw(bf),box=[X0,Y0,X1-X0,Y1-Y0],runes=[[float(a),float(b)] for a,b,_ in RP],glyphs=G_,palette=C.tolist())
json.dump(data,open('layers3.json','w')); print({k:len(json.dumps(v)) for k,v in data.items()})
