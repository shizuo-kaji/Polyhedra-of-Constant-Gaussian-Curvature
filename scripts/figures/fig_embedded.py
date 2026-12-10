"""Exact coordinate figures for the nine-vertex flat torus of Appendix B
and the six-vertex singular torus of Appendix C.
Run with a Python environment containing numpy and matplotlib.
All lengths and face lists come from the manuscript; no raster source is used.
"""
from collections import Counter
import numpy as np
from figure_style import COLORS, mesh, clean, poly, new_panel, save_panel
from matplotlib import patheffects

INK=COLORS['ink']


def point_label(ax,p,label,dx=0,dy=6,size=9):
    ann=ax.annotate(label,p,xytext=(dx,dy),textcoords='offset points',ha='center',va='center',fontsize=size,color=INK)
    ann.set_path_effects([patheffects.withStroke(linewidth=2.2,foreground='white')])


def verify_mesh(v,faces,chi):
    edges=Counter(tuple(sorted((f[k],f[(k+1)%len(f)]))) for f in faces for k in range(len(f)))
    assert set(edges.values())=={2},edges
    assert len(v)-len(edges)+len(faces)==chi
    for f in faces:
        p=v[f]; n=None
        for k in range(1,len(f)-1):
            nn=np.cross(p[k]-p[0],p[k+1]-p[0])
            if np.linalg.norm(nn)>1e-8:n=nn/np.linalg.norm(nn);break
        assert n is not None
        assert np.max(abs((p-p[0])@n))<1e-9
    return len(v),len(edges),len(faces)


def torus9():
    v=[]
    for k,(a,z) in enumerate([(0,0),(np.pi/8,.5),(np.pi/4,1)]):
        for j in range(3):
            v.append([np.cos(a+j*2*np.pi/3),np.sin(a+j*2*np.pi/3),z])
    v=np.asarray(v); faces=[];cols=[]
    for p,q in [(0,2),(2,1),(1,0)]:
        for j in range(3):
            faces += [[3*p+j,3*p+(j+1)%3,3*q+(j+1)%3],[3*p+j,3*q+j,3*q+(j+1)%3]]
            cols += [COLORS['green'] if p==0 else COLORS['blue']]*2
    assert verify_mesh(v,faces,0)==(9,27,18)
    # Check the flatness that the net is intended to illustrate.
    angles=np.zeros(9)
    for f in faces:
        for k,i in enumerate(f):
            u=v[f[(k+1)%3]]-v[i];w=v[f[(k+2)%3]]-v[i]
            angles[i]+=np.arccos(np.dot(u,w)/np.linalg.norm(u)/np.linalg.norm(w))
    assert np.max(abs(angles-2*np.pi))<1e-10
    fig,ax=new_panel(3.2,2.6)
    mesh(ax,v,faces,cols,azim=-54,elev=29,alpha=.88,labels={0:r'$v_{1,0}$',3:r'$v_{2,0}$',6:r'$v_{3,0}$'},label_offsets={0:(8,-2),3:(12,2),6:(10,5)})
    save_panel(fig,'embedded-torus-a')
    fig,ax=new_panel(5.0,2.8)
    L=np.sqrt(3);origin=np.zeros(2); rows=[origin.copy()]
    for p,q in [(0,2),(2,1),(1,0)]:
        l0=np.linalg.norm(v[3*p]-v[3*q]);l1=np.linalg.norm(v[3*p]-v[3*q+1]);x=(l1*l1-l0*l0-L*L)/(2*L);h=np.sqrt(l0*l0-x*x)
        nextrow=origin+np.array([x,-h]); color=COLORS['green'] if p==0 else COLORS['blue']
        for j in range(3):
            p0=origin+[j*L,0];p1=origin+[(j+1)*L,0];q0=nextrow+[j*L,0];q1=nextrow+[(j+1)*L,0]
            for pts in [[p0,p1,q1],[p0,q0,q1]]:poly(ax,pts,color,alpha=.52,lw=.7)
        origin=nextrow;rows.append(origin.copy())
    for ri,(p,o) in enumerate(zip([1,3,2,1],rows)):
        for j in range(4):
            pt=o+[j*L,0]
            # Interior labels remain readable, with identification shown explicitly.
            lab=fr'$v_{{{p},{j%3}}}$'
            point_label(ax,pt,lab,0,7 if ri==0 else -7,size=9)
            ax.plot(*pt,'o',ms=2.3,color=INK)
    clean(ax,pad=.08)
    save_panel(fig,'embedded-torus-c')


def torus6():
    l=1.;d=1.;H=np.sqrt(l*l-d*d/4)
    v=np.array([[0,H,0],[-d/2,0,0],[d/2,0,0],[0,H,1],[-d/2,0,1],[d/2,0,1]])
    faces=[[int(c)-1 for c in s] for s in ['1254','2365','3146','345','156','246','126','234','135']]
    assert verify_mesh(v,faces,0)==(6,15,9)
    fig,ax=new_panel(3.2,2.6)
    mesh(ax,v,faces,[COLORS['gray']]*3+[COLORS['blue']]*6,azim=-58,elev=24,alpha=.30,labels={i:fr'$v_{i+1}$' for i in range(6)},label_offsets={0:(0,-8),1:(-8,-2),2:(7,-6),3:(0,8),4:(-9,4),5:(9,5)})
    save_panel(fig,'torus-block-a')
    fig,ax=new_panel(3.5,3.0)
    x=np.array([0,l,l+d,2*l+d]);low=[0,1,2,0];upp=[3,4,5,3]
    for j in range(3):
        poly(ax,[[x[j],0],[x[j+1],0],[x[j+1],1],[x[j],1]],COLORS['amber'],alpha=.35)
    for is_top,baseids,apexids,base_y,direction in [(True,upp,[2,0,1],1,1),(False,low,[5,3,4],0,-1)]:
        for j in range(3):
            a,b=baseids[j:j+2];c=apexids[j];length=x[j+1]-x[j]
            la=np.linalg.norm(v[c]-v[a]);lb=np.linalg.norm(v[c]-v[b]);xx=(la*la-lb*lb+length*length)/(2*length);yy=np.sqrt(la*la-xx*xx)
            apex=np.array([x[j]+xx,base_y+direction*yy]);poly(ax,[[x[j],base_y],[x[j+1],base_y],apex],COLORS['blue'],alpha=.45)
            point_label(ax,apex,fr'$v_{c+1}$',0,8*direction)
    for yy,ids in [(0,low),(1,upp)]:
        for j,k in enumerate(ids):
            ax.plot(x[j],yy,'o',ms=2.3,color=INK)
            point_label(ax,[x[j],yy],fr'$v_{k+1}$',-7 if j==0 else 7,0)
    clean(ax,pad=.08)
    save_panel(fig,'torus-block-b')



if __name__=='__main__':
    torus9();torus6()
    print('Verified and rendered 4 panels: embedded-torus-a/c, torus-block-a/b')
