"""Shared deterministic vector style for the manuscript's mathematical figures."""
from pathlib import Path
import os
os.environ.setdefault('MPLCONFIGDIR', '/private/tmp/ccp-matplotlib')
import numpy as np
import matplotlib
matplotlib.use('Agg')
import matplotlib.pyplot as plt
from matplotlib.patches import Polygon
from matplotlib import patheffects
ROOT = Path(__file__).resolve().parents[2]
OUT = Path(os.environ['CCP_FIG_OUT']) if os.environ.get('CCP_FIG_OUT') else ROOT / 'build' / 'figures'
PREVIEW = Path(os.environ.get('CCP_FIG_PREVIEW', '/private/tmp/ccp-panel-previews'))
COLORS = dict(ink='#243746', teal='#4C9FAD', blue='#8CB9DE', amber='#E8B86D', purple='#B5A0CB', gray='#D6DDE3', green='#9AC6AE', red='#C27470')
PALETTE = [COLORS[k] for k in ['teal','blue','amber','purple','green','gray']]
def setup_style():
    plt.rcParams.update({'font.family':'serif','font.serif':['DejaVu Serif'], 'mathtext.fontset':'cm', 'font.size':10, 'axes.titlesize':10, 'axes.labelsize':10, 'pdf.fonttype':42, 'ps.fonttype':42, 'lines.linewidth':.85, 'savefig.facecolor':'white'})
setup_style()
def project3d(vertices, azim=-55, elev=24):
    v=np.asarray(vertices,dtype=float); a,e=np.deg2rad([azim,elev])
    right=np.array([-np.sin(a),np.cos(a),0.])
    up=np.array([-np.sin(e)*np.cos(a),-np.sin(e)*np.sin(a),np.cos(e)])
    toward=np.array([np.cos(e)*np.cos(a),np.cos(e)*np.sin(a),np.sin(e)])
    return np.column_stack([v@right,v@up,v@toward])
def clean(ax, title=None, pad=.1):
    ax.set_aspect('equal'); ax.set_axis_off(); ax.margins(pad)
    if title: ax.set_title(title,pad=7,fontweight='normal')
def mesh(ax, vertices, faces, colors=None, azim=-55, elev=24, alpha=.72, labels=None, label_offsets=None, wireframe=False, vertices_visible=False, lw=.75, title=None):
    v=np.asarray(vertices,float); q=project3d(v,azim,elev)
    colors=colors if colors is not None else [PALETTE[i%len(PALETTE)] for i in range(len(faces))]
    if isinstance(colors,str): colors=[colors]*len(faces)
    if not wireframe:
        for i in sorted(range(len(faces)),key=lambda i: q[list(faces[i]),2].mean()):
            pts=q[list(faces[i]),:2]
            ax.add_patch(Polygon(pts,closed=True,facecolor=colors[i],edgecolor=COLORS['ink'],linewidth=lw,alpha=alpha,joinstyle='round'))
    else:
        edges={tuple(sorted((f[k],f[(k+1)%len(f)]))) for f in faces for k in range(len(f))}
        for i,j in sorted(edges,key=lambda x:q[list(x),2].mean()):
            ax.plot(q[[i,j],0],q[[i,j],1],color=COLORS['ink'],lw=lw)
    if vertices_visible: ax.scatter(q[:,0],q[:,1],s=8,color=COLORS['ink'],zorder=20)
    if labels:
        for i,label in labels.items():
            dx,dy=(label_offsets or {}).get(i,(4,4))
            ann=ax.annotate(label,q[i,:2],xytext=(dx,dy),textcoords='offset points',fontsize=10,zorder=30)
            ann.set_path_effects([patheffects.withStroke(linewidth=2,foreground='white')])
    ax.update_datalim(q[:,:2]);ax.autoscale_view();clean(ax,title)
    return q

def poly(ax, points, color=None, labels=None, lw=.9, alpha=.4, **kwargs):
    pts=np.asarray(points,float)
    ax.add_patch(Polygon(pts,closed=True,facecolor=color or COLORS['blue'],edgecolor=COLORS['ink'],linewidth=lw,alpha=alpha,joinstyle='round',**kwargs))
    if labels:
        center=pts.mean(axis=0)
        for i,s in labels.items():
            d=pts[i]-center; d=d/(np.linalg.norm(d) or 1)
            ax.annotate(s,pts[i],xytext=(7*d[0],7*d[1]),textcoords='offset points',ha='center',va='center')
    ax.update_datalim(pts);ax.autoscale_view();clean(ax)

def new_panel(width=3.2, height=2.6):
    """One independently scalable panel; captions and arrangement belong to TeX."""
    fig, ax = plt.subplots(figsize=(width, height))
    fig.subplots_adjust(left=.08, right=.92, bottom=.08, top=.92)
    return fig, ax

def save_panel(fig, name):
    OUT.mkdir(exist_ok=True,parents=True); PREVIEW.mkdir(exist_ok=True,parents=True)
    stem=Path(name).stem
    fig.savefig(OUT/(stem+'.pdf'),bbox_inches='tight',pad_inches=.07)
    fig.savefig(PREVIEW/(stem+'.png'),dpi=180,bbox_inches='tight',pad_inches=.07)
    plt.close(fig)
    return OUT/(stem+'.pdf')
