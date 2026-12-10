#!/usr/bin/env python3
"""Rebuild the window figure (the prism with windows of Section 3.2) from
manuscript coordinates.

No legacy raster image is used. All polygon incidences below are transcribed
from the manuscript construction and checked before plotting.
"""
import json
import numpy as np

PI = np.pi


def rotation(theta):
    c,s=np.cos(theta),np.sin(theta)
    return np.array([[c,-s,0],[s,c,0],[0,0,1]])


def windows(g):
    """The 8g-vertex surface: g windows on alternate sides of a 2g-gonal prism."""
    a=PI*(g-1)/(4*g)
    R=1/np.tan(PI/(2*g))
    s,t=np.sin(a)/2,np.tan(a)
    local=np.array([[R,-1,1],[R,-1,-1],[R-t,0,1],[R-t,0,-1],
                    [R-s*t,-1+s,0],[R-s*t,1-s,0],[R,1,1],[R,1,-1]])
    per=8
    V=np.vstack([local@rotation(2*PI*k/g).T for k in range(g)])
    def ix(i,k=0):
        return (k%g)*per+i-1
    F=[]; types=[]; sectors=[]
    for level in [[1,3,7],[2,4,8]]:
        F.append([ix(i,k) for k in range(g) for i in level]);types.append('cap');sectors.append(-1)
    for k in range(g):
        for ids,kind in [([1,3,4,2,5],'pentagon'),([7,3,4,8,6],'pentagon'),
                         ([1,7,6,5],'window'),([2,8,6,5],'window'),
                         ([1,2,8,7],'outer')]:
            F.append([ix(i,k) for i in ids]);types.append(kind);sectors.append(k)
        F.append([ix(7,k),ix(8,k),ix(2,k+1),ix(1,k+1)]);types.append('spacer');sectors.append(k)
    return dict(V=V,F=F,types=types,sectors=sectors,g=g,n=g,local=local,per=per,
                a=a,R=R,s=s,t=t,beta=np.arctan(t/2))


def face_normal(poly):
    q=np.asarray(poly)
    n=np.sum(np.cross(q,np.roll(q,-1,axis=0)),axis=0)
    return n/np.linalg.norm(n)


def validate(model):
    from collections import Counter,defaultdict
    V,F,g=model['V'],model['F'],model['g']
    edges=Counter(tuple(sorted((face[i],face[(i+1)%len(face)]))) for face in F for i in range(len(face)))
    assert set(edges.values())=={2}
    assert len(V)-len(edges)+len(F)==2-2*g
    defects=np.full(len(V),2*PI)
    maxplanar=0.
    for f in F:
        poly=V[f];normal=face_normal(poly)
        maxplanar=max(maxplanar,float(np.max(np.abs((poly-poly[0])@normal))))
        for j,v in enumerate(f):
            u=poly[j]-poly[j-1];w=poly[(j+1)%len(poly)]-poly[j]
            angle=PI-np.arctan2(np.dot(normal,np.cross(u,w)),np.dot(u,w))
            defects[v]-=angle
    assert maxplanar<1e-10,maxplanar
    target=2*PI*(2-2*g)/len(V)
    assert np.max(np.abs(defects-target))<1e-10,(defects,target)
    for v in range(len(V)):
        adj=defaultdict(set)
        for face in F:
            if v in face:
                j=face.index(v);p,q=face[j-1],face[(j+1)%len(face)]
                adj[p].add(q);adj[q].add(p)
        assert set(map(len,adj.values()))=={2}
        todo=[next(iter(adj))];seen=set()
        while todo:
            u=todo.pop()
            if u not in seen:seen.add(u);todo.extend(adj[u]-seen)
        assert len(seen)==len(adj)
    return {'V':len(V),'E':len(edges),'F':len(F),'genus':g,
            'target_defect':target,'maximum_defect_error':float(max(np.abs(defects-target))),
            'maximum_planarity_error':maxplanar}

# Plotting helpers use the common style, but all geometry remains local above.
from figure_style import COLORS, mesh, clean, new_panel, save_panel, project3d
from matplotlib.patches import Polygon
from matplotlib import patheffects

INK=COLORS['ink']
FACE_COLORS={'cap':'#D6E6F2','outer':'#C7DDE8','spacer':'#DFE8ED',
             'pentagon':'#ACCFD5','window':'#EED09F'}


def label(ax,xy,text,offset=(0,0),ha='center',va='center',size=9):
    a=ax.annotate(text,xy,xytext=offset,textcoords='offset points',ha=ha,va=va,fontsize=size,
                  color=INK,zorder=50)
    a.set_path_effects([patheffects.withStroke(linewidth=2.3,foreground='white')])
    return a


def cross2(a,b):
    return a[...,0]*b[...,1]-a[...,1]*b[...,0]


def root_plane(m,face):
    """An isometry from a face plane to R^2, with its given cyclic order."""
    v=m['V'][face]
    ex=v[1]-v[0];ex/=np.linalg.norm(ex)
    ey=np.cross(face_normal(v),ex)
    return np.column_stack([(v-v[0])@ex,(v-v[0])@ey])


def unfold_face(m,parent,P,child):
    """Develop a child across its shared edge into the exterior of its parent."""
    common=set(parent)&set(child)
    edges=[(parent[i],parent[(i+1)%len(parent)]) for i in range(len(parent))
           if parent[i] in common and parent[(i+1)%len(parent)] in common]
    assert len(edges)==1,edges
    a,b=edges[0]
    A=P[parent.index(a)];B=P[parent.index(b)]
    E=(B-A)/np.linalg.norm(B-A);N=np.array([-E[1],E[0]])
    # The signed area gives the local interior side of the oriented parent edge,
    # including when the parent is concave. Develop onto the opposite side.
    area=np.sum(cross2(P,np.roll(P,-1,axis=0)))
    exterior=-np.sign(area)
    ex=m['V'][b]-m['V'][a];ex/=np.linalg.norm(ex)
    ey=np.cross(face_normal(m['V'][child]),ex)
    direction=1 if child[(child.index(a)+1)%len(child)]==b else -1
    return np.array([A+((m['V'][i]-m['V'][a])@ex)*E
                     +((m['V'][i]-m['V'][a])@ey)*N*exterior/direction
                     for i in child])


def triangulate(P):
    """Ear clipping, used only to check interior intersections of simple faces."""
    P=np.array(P,float)
    if np.sum(cross2(P,np.roll(P,-1,axis=0)))<0:P=P[::-1]
    ids=list(range(len(P)));triangles=[]
    while len(ids)>3:
        for j,b in enumerate(ids):
            a=ids[j-1];c=ids[(j+1)%len(ids)]
            A,B,C=P[[a,b,c]]
            if cross2(B-A,C-B)<=1e-10:continue
            def inside(Q):
                return min(cross2(B-A,Q-A),cross2(C-B,Q-B),cross2(A-C,Q-C))>=-1e-10
            if any(inside(P[k]) for k in ids if k not in [a,b,c]):continue
            triangles.append(P[[a,b,c]]);ids.pop(j);break
        else:raise AssertionError('No ear in developed face')
    triangles.append(P[ids]);return triangles


def convex_overlap(P,Q):
    # Separating-axis test. Contacts along shared edges and vertices are allowed.
    for R in [P,Q]:
        for edge in np.roll(R,-1,axis=0)-R:
            normal=np.array([-edge[1],edge[0]])/np.linalg.norm(edge)
            a=P@normal;b=Q@normal
            if min(a.max(),b.max())-max(a.min(),b.min())<1e-9:return False
    return True


def partial_development(m):
    """Two adjacent faces, a pentagon and its upper window trapezoid.

    Face interiors stay disjoint; this is intentionally a partial development.
    """
    ids=[2,4]
    parents=[None,0]
    positions=[]
    for j,i in enumerate(ids):
        positions.append(root_plane(m,m['F'][i]) if j==0 else
                         unfold_face(m,m['F'][ids[parents[j]]],positions[parents[j]],m['F'][i]))
    error=0.
    for i,P in zip(ids,positions):
        V=m['V'][m['F'][i]]
        # Check all pairwise distances, rather than only the boundary edges.
        error=max(error,float(np.max(abs(np.linalg.norm(P[:,None]-P[None,:],axis=2)
                                        -np.linalg.norm(V[:,None]-V[None,:],axis=2)))))
    assert error<1e-10,error
    triangles=[triangulate(P) for P in positions]
    for i in range(len(positions)):
        for j in range(i):
            assert not any(convex_overlap(P,Q) for P in triangles[i] for Q in triangles[j]),(i,j)
    return ids,positions,{'face_count':len(ids),'maximum_distance_error':error,
                          'nonoverlapping_interiors':True}


def vertex_name(m,i):
    kind=i%m['per']+1;sector=i//m['per']
    if sector==m['n']-1:sector=-1
    return rf'$v_{{{kind}}}$' if sector==0 else rf'$v_{{{kind},{sector}}}$'


def draw_development(m,name):
    ids,positions,report=partial_development(m)
    fig,ax=new_panel(width=4.5,height=3.6)
    edges={};points={}
    for i,P in zip(ids,positions):
        face=m['F'][i]
        ax.add_patch(Polygon(P,closed=True,facecolor=FACE_COLORS[m['types'][i]],edgecolor='none'))
        for k,v in enumerate(face):
            key=tuple(np.round(P[k],10));points.setdefault(key,(v,P[k]))
            endpoint=tuple(np.round(P[(k+1)%len(P)],10))
            e=tuple(sorted([key,endpoint]));edges.setdefault(e,[]).append(i)
        ax.update_datalim(P)
    for e,faces in edges.items():
        P=np.array(e)
        ax.plot(P[:,0],P[:,1],color=INK,lw=.8,
                linestyle=(0,(4,3)) if len(faces)==2 else '-',solid_joinstyle='round')
    offsets={0:(-10,-5),1:(3,12),2:(11,-1),3:(8,8),4:(12,0),5:(-10,7),6:(-12,-1)}
    for v,P in points.values():
        ax.plot(*P,'o',color=INK,ms=2.1)
        label(ax,P,vertex_name(m,v),offsets.get(v,(6,6)),size=11)
    # Intrinsic lengths belong on the isometric development, not the
    # foreshortened spatial view. Check each annotation against the model.
    pent=dict(zip(m['F'][ids[0]],positions[0]))
    trap=dict(zip(m['F'][ids[1]],positions[1]))
    lengths=[(pent,0,2,1/np.cos(m['a']),r'$\sec a$',(0,-10)),
             (pent,2,3,2,r'$2$',(10,0)),
             (trap,0,6,2,r'$2$',(-4,-11)),
             (trap,4,5,2-2*m['s'],r'$2-2s$',(0,12))]
    for coords,i,j,value,text,offset in lengths:
        assert abs(np.linalg.norm(m['V'][i]-m['V'][j])-value)<1e-10
        label(ax,(coords[i]+coords[j])/2,text,offset,size=11)
    midpoint=(pent[0]+pent[1])/2
    assert abs(np.linalg.norm(pent[4]-midpoint)-m['s']/np.cos(m['a']))<1e-10
    ax.plot(*np.array([pent[0],pent[1]]).T,color='#73818A',lw=.8,ls=':')
    ax.plot(*np.array([midpoint,pent[4]]).T,color=INK,lw=.8,ls=':')
    # A leader keeps the short dimension readable without crossing an edge label.
    ax.annotate(r'$s\,\sec a$',(midpoint+pent[4])/2,xytext=(45,27),
                textcoords='offset points',ha='center',fontsize=11,color=INK,
                arrowprops=dict(arrowstyle='-',color=INK,lw=.65),zorder=45)
    for coords,i in [(pent,4),(trap,5)]:
        ax.plot(*coords[i],'o',color='#B24D49',ms=4,zorder=40)
    report['annotated_lengths_verified']=True
    ax.autoscale_view();clean(ax,pad=.13)
    path=save_panel(fig,name+'-net')
    return path,report


def window_figure(m,name):
    fig,ax=new_panel(width=3.2,height=2.8)
    # Show the complete surface as context, with just one annulus in colour.
    # The surrounding surface is translucent so the whole annulus is visible.
    azim,elev=-55,28
    mesh(ax,m['V'],m['F'],colors='#D6DDE3',azim=azim,elev=elev,
         alpha=.20,lw=.45)
    chosen=[i for i,(kind,k) in enumerate(zip(m['types'],m['sectors']))
            if k==0 and kind in ['pentagon','window']]
    assert len(chosen)==4
    mesh(ax,m['V'],[m['F'][i] for i in chosen],
         colors=[FACE_COLORS[m['types'][i]] for i in chosen],
         azim=azim,elev=elev,alpha=.94,lw=.9)
    q=project3d(m['V'],azim,elev)
    for loop in [[0,2,6,0],[1,3,7,1]]:
        ax.plot(q[loop,0],q[loop,1],color='#316A94',lw=1.4)
    ax.annotate(r'$W(a)$',q[[4,5],:2].mean(axis=0),xytext=(37,-12),
                textcoords='offset points',fontsize=12,color=INK,
                arrowprops=dict(arrowstyle='-',color=INK,lw=.7),zorder=50)
    surface=save_panel(fig,name+'-a')
    isolated=draw_window(m,name)
    net,report=draw_development(m,name)
    return [surface,isolated,net],report


def draw_window(m,name):
    """The four faces of W(a), with both open boundary triangles emphasised."""
    v=m['local']
    faces=[[0,2,3,1,4],[6,2,3,7,5],[0,6,5,4],[1,7,5,4]]
    fig,ax=new_panel(width=3.2,height=3.3)
    azim,elev=-25,27
    q=project3d(v,azim,elev)
    # Dotted segments are edges of the undeformed prism, not edges of W(a).
    for i,j in [(0,1),(6,7)]:
        ax.plot(q[[i,j],0],q[[i,j],1],color='#73818A',ls=':',lw=1)
    mesh(ax,v,faces,colors=[FACE_COLORS['pentagon']]*2+[FACE_COLORS['window']]*2,
         azim=azim,elev=elev,alpha=.65,lw=.85)
    for loop in [[0,2,6,0],[1,3,7,1]]:
        ax.plot(q[loop,0],q[loop,1],color='#316A94',lw=1.6)
    offsets={0:(-10,3),1:(-10,-7),2:(-10,8),3:(-10,-8),
             4:(-15,0),5:(13,0),6:(10,5),7:(10,-7)}
    for i in range(8):
        ax.plot(*q[i,:2],'o',color='#B24D49' if i in [4,5] else INK,
                ms=4 if i in [4,5] else 2.6,zorder=40)
        label(ax,q[i,:2],rf'$v_{{{i+1}}}$',offsets[i],size=12)
    clean(ax,pad=.18)
    return save_panel(fig,name+'-window')


if __name__=='__main__':
    m=windows(3)
    report=validate(m)
    paths,report['partial_development']=window_figure(m,'orientable-8g')
    print([str(p) for p in paths])
    # Check the whole family of the theorem, not only the displayed example.
    for g in range(2,13):validate(windows(g))
    print(json.dumps(report,indent=2))
