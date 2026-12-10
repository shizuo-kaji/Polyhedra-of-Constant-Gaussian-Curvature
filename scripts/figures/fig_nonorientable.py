"""Exact-coordinate vector figures for the singular projective plane and
Klein bottle of Appendix C.
Run with a Python environment containing numpy and matplotlib.
"""
from collections import Counter
from figure_style import np, COLORS as C, mesh, poly, clean, new_panel, save_panel
from matplotlib import patheffects

S3=np.sqrt(3.)
KLEIN_HEIGHT=0.5*np.sqrt(3*(1+S3))
RF=[[0,1,2],[0,4,5],[1,3,5],[2,3,4],[1,2,4,5],[2,0,5,3],[0,1,3,4]]

def R(r,h):
    return np.array([[1,0,0],[-.5,S3/2,0],[-.5,-S3/2,0],[-r,0,h],[r/2,-S3*r/2,h],[r/2,S3*r/2,h]]),RF.copy()

def check(V,F,counts,defect=None):
    V=np.array(V,float); E=Counter(tuple(sorted((f[i],f[(i+1)%len(f)]))) for f in F for i in range(len(f)))
    assert (len(V),len(E),len(F))==counts, ((len(V),len(E),len(F)),counts)
    assert set(E.values())=={2}, Counter(E.values())
    sums=np.zeros(len(V))
    for f in F:
        q=V[f]; n=np.cross(q[1]-q[0],q[2]-q[0]); nn=np.linalg.norm(n)
        assert nn>1e-9
        assert np.max(np.abs((q-q[0])@n/nn))<1e-8
        for i,idx in enumerate(f):
            a=q[(i-1)%len(f)]-q[i];b=q[(i+1)%len(f)]-q[i]
            sums[idx]+=np.arccos(np.clip(a@b/np.linalg.norm(a)/np.linalg.norm(b),-1,1))
    defects=2*np.pi-sums
    if defect is not None: assert np.max(abs(defects-defect))<1e-8,(defects,defect)
    print('mesh verified',counts,'defects',np.round(np.unique(np.round(defects,10)),10))
    return defects

def facecolors(F): return [C['blue'] if len(f)==3 else C['teal'] for f in F]

def vertices(ax,pts,names,offsets=None,size=10):
    for i,name in enumerate(names):
        if not name: continue
        dx,dy=(offsets or {}).get(i,(0,6))
        label=ax.annotate(name,pts[i],xytext=(dx,dy),textcoords='offset points',ha='center',va='center',fontsize=size,zorder=40)
        label.set_path_effects([patheffects.withStroke(linewidth=2.5,foreground='white')])

def projective():
    V,F=R(1,np.sqrt(2));check(V,F,(6,12,7),np.pi/3)
    fig,ax=new_panel()
    mesh(ax,V,F,facecolors(F),azim=-3,elev=20,alpha=.57,vertices_visible=True)
    save_panel(fig,'projective-block-a')
    # Develop two adjacent faces of the flat band used in the Klein bottle.
    r,h=0.5,KLEIN_HEIGHT
    W,_=R(r,h);D=np.sqrt(r*r-r+1+h*h)
    wide,short=S3,S3*r
    height=np.sqrt(D*D-(wide-short)**2/4)
    rise=np.sqrt(D*D-short*short/4)
    points={1:np.array([0,height+rise]),2:np.array([-wide/2,0]),
            3:np.array([wide/2,0]),5:np.array([short/2,height]),
            6:np.array([-short/2,height])}
    assert np.allclose(points[5], (points[1]+points[3])/2)
    assert np.allclose(points[6], (points[1]+points[2])/2)
    faces=[[1,5,6],[2,3,5,6]]
    developed=[np.array([points[i] for i in face]) for face in faces]
    for face,pts in zip(faces,developed):
        # Pairwise distances certify each face is developed isometrically.
        original=W[np.array(face)-1]
        assert np.allclose(np.linalg.norm(pts[:,None]-pts,axis=2),
                           np.linalg.norm(original[:,None]-original,axis=2),atol=1e-10)
    assert not overlap(*developed)
    fig,ax=new_panel(3,3.3)
    for pts,col in zip(developed,[C['blue'],C['teal']]):poly(ax,pts,col,alpha=.45)
    ax.plot([points[5][0],points[6][0]],[height,height],color=C['ink'],lw=.9,ls=(0,(4,3)))
    ordered=[1,2,3,5,6]
    vertices(ax,np.array([points[i] for i in ordered]),[f'$v_{i}$' for i in ordered],
             {0:(0,10),1:(-8,-8),2:(8,-8),3:(12,0),4:(-12,0)},size=12)
    ax.scatter(*np.array([points[i] for i in ordered]).T,s=7,c=C['ink'],zorder=20)
    clean(ax,pad=.12)
    save_panel(fig,'projective-block-net')

def klein():
    V,F=R(.5,KLEIN_HEIGHT)
    VV=np.vstack([V,V[3:]*[1,1,-1]]); FF=F[1:]+[[i if i<3 else i+3 for i in f] for f in F[1:]]
    check(VV,FF,(9,21,12),0)
    fig,ax=new_panel(3.2,3)
    q=mesh(ax,VV,FF,[C['blue']]*6+[C['teal']]*6,azim=-63,elev=18,alpha=.46,vertices_visible=True)
    pts=q[[0,1,2,0],:2];ax.plot(pts[:,0],pts[:,1],lw=1.5,color=C['amber'])
    save_panel(fig,'klein-bottle-a')

def overlap(P,Q):
    # Convex polygon SAT; touching boundaries are permitted.
    for R in [P,Q]:
        for i in range(len(R)):
            e=R[(i+1)%len(R)]-R[i];n=np.array([-e[1],e[0]])
            a=P@n;b=Q@n
            if min(a.max(),b.max())-max(a.min(),b.min())<1e-7:return False
    return True

if __name__=='__main__':
    projective();klein()
