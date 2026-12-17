# Three upper bounds in Table 2

The constructions give $i_3\le17$, $i_4\le24$ and $i_6\le32$. Here $i_g$ is the minimum number of vertices of an immersed polyhedron with equal angle defects on the closed non-orientable surface $N_g$. The arguments below specify exact models. The JSON files give numerical representatives.

To reproduce the interval enclosures and the link checks, install the dependencies listed in the [README](../README.md) and run the following commands from the repository root with Python assertions enabled.

~~~sh
python scripts/check_vertex_bound_seams.py --band both
python scripts/verify_mobius_links.py --band both
~~~

## Triangular prisms for genera three and four

Use a right prism of height 2 with base $ABC$. Insert an ordinary window $W(-d/2)$ on $BC$. Erect a pyramid on the rectangle over $AB$ and, for $N_4$, another over $AC$. In each pyramid replace the equilateral face at the vertical edge over $A$ by a Möbius band with interior defect $d$ and rim turning $-2d$. Section 4.3 of the paper gives the required widths and angle changes. Let $c=\pi/6+3d/4$.

| Model | $d$ | $c$ | Exterior turns at $A,B,C$ |
|---|---|---|---|
| [17 vertices](immersed_nonorientable_g3_v17_triangular_prism.json) | $-2\pi/17$ | $4\pi/51$ | $(20,43,39)\pi/51$ |
| [24 vertices](immersed_nonorientable_g4_v24_triangular_prism.json) | $-\pi/6$ | $\pi/24$ | $(14,17,17)\pi/24$ |

A window lowers the endpoint defects by $\pi+d$. Each pyramid with its band lowers the defects by $5c-d$ at the two vertices over $A$ and by $c$ at the other end. Subtract these changes from the tabulated turns, counting both changes at shared vertices. The resulting defects are all $d$.

Scale $AB$ to $4\sin(\pi/3-c)$. In the second case $AC$ has the same length. The window fits since $BC>AB>2$ and the interior angles at $B,C$ both exceed $-d/2$. These inequalities are checked in [check_triangular_prisms](../scripts/check_vertex_bound_seams.py). The window adds one handle and four vertices. Each pyramid with its band adds one crosscap and seven vertices. The counts are therefore $6+4+7=17$ and $6+4+14=24$.

For $N_3$, Lemma 4.1 provides the band and the supporting plane argument of Section 4.3 separates its interior from the prism at the rim. The script also verifies the particular Appendix A band with $h=1/4$ used for the coordinates. For $N_4$ the two bands share the vertical edge over $A$, so they must also be separated from each other near this edge.

## Separating the bands in genus four

Keep the faces of the band in Appendix A. In coordinates $(X,Y,H)=(x,\sqrt3\,y,z/\sqrt Z)$ use

$$
A_0=(1,0,0),\quad B_0=(b,-b,1),\quad
C_0=(b/3,-b-\varepsilon,1+\varepsilon/(1+b)).
$$

The two other triples are obtained by rotations through $2\pi/3$ and $4\pi/3$ about the physical $z$-axis. Fix $\varepsilon=10^{-5}$ and let $(b,Z)$ range over $[0.595,0.610]\times[0.052,0.064]$.

**Local injectivity.** The affine change of coordinates preserves simplicity of vertex links. The [symbolic check](../scripts/verify_mobius_links.py) uses the three representative stars $A_0,B_0,C_0$, including the cap at the boundary. It projects each ray from the centre of its star onto the plane $n\cdot r=1$, with $n=(-1,0,5),(-1,0,-1),(0,0,-1)$ respectively. All denominators are positive. For each pair of nonadjacent sides in the resulting link polygon, the endpoints of one lie strictly on the same side of the line through the other. This excludes crossings and overlapping consecutive sides. The signs are checked by determinants of triples of rays. Substituting $b=2u/(1+u)$ and $\varepsilon=(1+b)2bv/(3(1+v))$ with $u,v>0$ gives rational functions whose numerator and denominator signs follow from their coefficients. This covers the rectangle above. Strict positivity of $\varepsilon$ is used here.

**Equal defects.** Let $f=1000(\delta_B+\pi/6)$ and $k=1000(\delta_C+\pi/6)$ for the two interior orbits. The [interval check](../scripts/check_vertex_bound_seams.py) subdivides each side of the rectangle into twelve equal intervals and evaluates each face angle between rays $u,v$ as $\operatorname{atan2}(\lVert u\times v\rVert,u\cdot v)$ with outward rounding. It gives the following enclosures, even with $0\le\varepsilon\le10^{-5}$.

| Side | Residual | Enclosure |
|---|---|---|
| $b=0.595$ | $f$ | $[-53,-6]$ |
| $b=0.610$ | $f$ | $[4,50]$ |
| $Z=0.052$ | $k$ | $[-37,-1]$ |
| $Z=0.064$ | $k$ | $[2,37]$ |

Subtract $(f,k)$ from $(b,Z)$ and project back to the rectangle by clamping each coordinate. This continuous self-map has a fixed point by the Brouwer fixed point theorem. The signs exclude a fixed point on any side. At an interior fixed point both residuals vanish. Threefold symmetry and the Gauss–Bonnet theorem now give the required rim turning.

**Common edge.** Identify $A_0$ with the pyramid apex and $A_1A_2$ with the common edge. Reflect this assembly in the vertical bisector plane at $A$. The rim plane makes angle $\xi=5\pi/24+\omega$ with the bisector, where $\cos\omega=2\sin(7\pi/24)/\sqrt3$. The prism and the other pyramid are on the same side of this rim plane since $2\xi<\pi$. Attach the band on the opposite side. In band units each interior vertex has signed distance from the bisector at least

$$
(1/2-b)\sin\xi+\sqrt Z\cos\xi>0,
$$

since $X\ge-b$ and $H\ge1$. The interval check gives a lower bound of $0.0137$. By affinity on every face, the two bands meet only along the common edge. Together with the supporting plane separation at the rims, this gives local injectivity.

## An octagonal tunnel for genus six

Start with the genus-two window surface of Theorem 3.4 in the cube $[-1,1]^3$, with $a=\pi/8$ and a window on $x=1$. One pentagonal wall lies in $x-1=(y-1)\tan a$. Reflection in the plane through the line $x=y=1$ with unit normal $d=(\cos(a/2),-\sin(a/2),0)$ takes the wall plane to $x=1$ and its outward normal $(\cos a,-\sin a,0)$ to $(-1,0,0)$. At $y=1/2$ and $z=1/4$ the wall point is interior, since $1/2<1-\tfrac12\sin a$. Its image has $y=1-\tfrac12\sec a$ in the interior of the outer rectangle.

Circumscribe an octagon about a sufficiently small circle in the wall centred at that point. Measure the direction $\phi$ of each oriented side from the projection of $d$ in the wall plane. Its angle to $d$ is $\beta(\phi)=\arccos(\sin(a/2)\cos\phi)$. From one side to the next, the removed angle is $\pi-\Delta\phi$ and the two tunnel angles sum to $\pi+\Delta\beta$. The defect at the new vertex is therefore $-\Delta(\phi+\beta)$.

Choose the eight directions at equal increments $\pi/4$ of $\phi+\beta$. Since $|\beta'|\le\sin(a/2)<1/2$, the direction gaps are positive and less than $\pi$, so the corresponding tangents form a convex octagon. The openings can be taken inside the two faces. As in Lemma 4.7 the reflected openings bound a tunnel with parallel generators. The reversed normals give a non-orientable immersion with Euler characteristic $-4$ and $16+16=32$ vertices, all of defect $-\pi/4$.

The [32-vertex model](immersed_nonorientable_g6_v32_oblique_octagonal_tunnel.json) illustrates the construction. The interval script checks the two centres. The direction argument above explains why a small opening with the required defects exists.
