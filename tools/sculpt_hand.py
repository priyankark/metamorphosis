"""Bake the hand's rest pose, occlusion and joint landmarks for the browser."""
from pathlib import Path
import json
import numpy as np
from scipy.interpolate import PchipInterpolator
from scipy.ndimage import map_coordinates
from skimage.measure import marching_cubes
from fast_simplification import simplify

assets = Path(__file__).resolve().parents[1] / 'src'
step = .003
X,Y,Z = axes = [np.arange(a,b,step,dtype='f') for a,b in ((-.54,.36),(-.53,.98),(-.19,.42))]
field = np.full(tuple(map(len, axes)), 1, 'f')

# Elliptical cross sections with a flatter back and rounded palm.
def union(rows, softness, kind='palm'):
    points=np.asarray(rows)
    y,x,z,w,h=points.T
    fx, fz, fw, fh = [PchipInterpolator(y,k) for k in [x,z,w,h]]
    lo=[min(x-w),min(y)-w[0],min(z-h)]
    hi=[max(x+w),max(y)+w[-1],max(z+h)]
    region=tuple(slice(np.searchsorted(g,a-.08),np.searchsorted(g,b+.08)) for g,a,b in zip(axes,lo,hi))
    u,v,q = np.ix_(*[g[k] for g,k in zip(axes,region)])
    t=np.clip(v,y[0],y[-1])
    cx,cz,rx,rz=[f(t).astype('f') for f in (fx,fz,fw,fh)]
    a=(u-cx)/rx
    if kind=='palm':
        # Metacarpal arch and tendons, tapering into the wrist.
        cz=cz+.026*a*a*np.clip(v*2.7,0,1)
        for i in [-.16,-.051,.058,.153]:
            cz-=.0045*np.exp(-((u-i*(.59+v))/.017)**2)*np.exp(-((v-.29)/.187)**2)
    b=(q-cz)/rz
    power=2.65 if kind=='palm' else 2.16
    d=(abs(a)**power+abs(b)**power)**(1/power)
    dist=(np.sqrt(d*d+((v-t)/rx)**2)-1)*np.minimum(rx,rz)
    if kind=='palm':
        # Slightly squared distal edge, softly rounded webbing.
        dist=np.maximum(dist,v-.474+.03*(a+.32)**2)
    f=field[region]
    f[:]=np.minimum(dist,f)-np.maximum(softness-np.abs(dist-f),0)**2/(4*softness)

union([(-.34,0,.004,.16,.131),(-.22,0,0,.147,.111),(-.085,0,0,.133,.095),
       (-.031,0,0,.131,.092),(.008,0,.002,.141,.093),(.065,-.003,0,.148,.098),
       (.14,-.012,.001,.174,.107),(.24,-.011,.004,.197,.104),(.316,.001,0,.208,.091),
       (.386,.002,-.005,.211,.079),(.439,-.007,-.006,.204,.064),(.482,-.02,0,.173,.044)],.025)
# Each row describes the knuckle, length, width, splay and independent curl.
digits=[
 (-.158,.444,-.008,.40,.050,-.057,.096),
 (-.049,.455,-.023,.438,.052,-.011,.121),
 (.061,.431,-.014,.407,.048,.027,.141),
 (.157,.397,.009,.32,.041,.057,.153)]
bones=[]
for i,(x,y,z,l,r,s,curl) in enumerate(digits):
    def path(t):
        return np.array([x+s*(t*1.15-.15*t*t),y+l*t,z+curl*(.15*t+.85*max(0,(t-.33)/.67)**1.55)])
    pts=[]
    for t,w,h in [(-.107,.87,1.03),(.01,1.02,1.21),(.12,1,1.05),(.27,.89,.92),(.375,.9,.89),(.436,.944,.952),(.49,.893,.86),(.567,.81,.765),(.65,.76,.735),(.702,.795,.78),(.742,.817,.79),(.79,.777,.748),(.857,.778,.746),(.923,.742,.718)]:
        px,py,pz=path(t)
        pts.append((py,px,pz,r*w,r*h))
    union(pts,.035,'finger')
    bones.append(dict(joints=[path(t).tolist() for t in [0,.436,.733]], nail=path(.865).tolist(), tip=path(.94).tolist(), radius=r))
# Opposable thumb, with the thumb pad at its base.
union([(.093,-.11,.026,.065,.074),(.154,-.158,.041,.083,.086),(.227,-.207,.052,.077,.072),(.293,-.27,.07,.072,.063),(.339,-.305,.085,.064,.055),(.384,-.329,.101,.055,.05),(.428,-.347,.127,.056,.051),(.472,-.359,.158,.049,.046),(.506,-.365,.188,.045,.043)],.057,'thumb')
bones.append(dict(joints=[[-.128,.13,.025],[-.27,.293,.07],[-.347,.428,.127]],nail=[-.359,.473,.158],tip=[-.365,.506,.188],radius=.059))
# Reduce triangles away from the fingertips before baking small wrinkles and color.
v,f,_,_=marching_cubes(field,0,spacing=(step,)*3,gradient_direction='ascent',allow_degenerate=False)
v+=np.array([a[0] for a in axes])
v,f=simplify(v,f,target_count=52000,agg=5)
def sample(v):
    return map_coordinates(field,((v-np.array([a[0] for a in axes]))/step).T,order=1,mode='nearest')
n=np.stack([sample(v+a)-sample(v-a) for a in np.eye(3)*step],axis=1)
n/=np.maximum(np.linalg.norm(n,axis=1,keepdims=True),.00001)
if np.mean((np.cross(v[f[:,1]]-v[f[:,0]],v[f[:,2]]-v[f[:,0]])*n[f[:,0]]).sum(axis=1))<0:
    f=f[:,::-1]
ao=np.ones(len(v))
for d,weight in [(.013,.26),(.035,.28),(.068,.21),(.105,.14)]:
    ao-=weight*np.clip(1-sample(v+n*d)/d,0,1)
x,y,z=v.T
tone=np.zeros(len(v))
wrinkle=np.zeros(len(v))
for b in bones:
    for j,(kx,ky,kz) in enumerate(b['joints']):
        tone+=np.exp(-((x-kx)/.047)**2-((y-ky)/.03)**2)
        if j>0:
            for k in [-1,0,1]:
                crease=y-ky-.0075*k+3*(x-kx)**2
                wrinkle+=np.exp(-(crease/.0028)**2-((x-kx)/.029)**4)
    tone+=.63*np.exp(-np.linalg.norm(v-np.asarray(b['nail']),axis=1)**2/.004)
# Tiny wrist folds and subdued cool blue veins.
for offset in [-.044,-.022]:
    wrinkle+=np.exp(-((y-offset-.012*np.sin(22*x))/.004)**2)*np.maximum(n[:,2],0)
vein=np.exp(-((x-.029*np.sin(12*y)-.05)/.009)**2-((y-.008)/.228)**2)*np.maximum(-n[:,2],0)
# Smooth cavity shading and the junctions between fingers on the final topology.
from scipy.sparse import coo_matrix, diags
adj=coo_matrix((np.ones(f.size),(f.ravel(),np.roll(f,1,axis=1).ravel())),shape=(len(v),len(v))).tocsr()
mean=diags(1/np.maximum(1,adj.sum(axis=1).A1))@adj
for i in range(5):
    ao=.4*ao+.6*(mean@ao)
    v+=.47*(mean@v-v)
v-=n*(.0015*wrinkle)[:,None]
c=np.array([220.,161.,137.])+tone[:,None]*[5,-18,-14]-vein[:,None]*[14,4,2]
c*=np.clip(ao-.064*wrinkle,.35,1)[:,None]
with (assets/'hand.bin').open('wb') as out:
    out.write(np.array([len(v),len(f)],'<u4').tobytes())
    out.write(np.rint(v*30000).astype('<i2').tobytes())
    out.write(f.astype('<u2').tobytes())
    out.write(c.astype('u1').tobytes())
(assets/'hand.json').write_text(json.dumps(bones,indent=2))
print(len(v),len(f))
