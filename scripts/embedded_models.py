"""Embedded constant-curvature polyhedra from the current manuscript and companion collection.

The returned faces are the manuscript's cyclic polygon boundaries, including
concave faces.  Exporters must triangulate those polygons rather than use a
fan at their first vertex.  Coordinates have no rounding or STL dependencies.

Vertex numbering in the functions is zero-based; the paper uses one-based
numbering.  ``build_models()`` provides the shipped examples, while the family
builders support arbitrary genus and vertex counts in their stated ranges.
"""

from itertools import product

import numpy as np
from scipy.optimize import brentq

try:
    from mesh_geometry import triangulate_face, triangulate_face_with_holes
except ImportError:
    from .mesh_geometry import triangulate_face, triangulate_face_with_holes


LEOPOLD_VERTICES = [
    [1, 2, 6], [-2, 6, -1], [-6, -1, 2], [6, 1, 2],
    [-1, -2, 6], [2, -6, -1], [1, -2, -6], [-2, -6, 1],
    [-6, 1, -2], [-1, 2, -6], [2, 6, 1], [6, -1, -2],
]

LEOPOLD_FACES = [
    [0, 1, 2], [10, 1, 0], [0, 2, 4], [4, 3, 0], [0, 3, 6], [0, 6, 11], [0, 7, 10], [11, 7, 0],
    [8, 2, 1], [6, 3, 1], [1, 3, 8], [1, 5, 6], [9, 5, 1], [10, 9, 1], [9, 4, 2], [2, 5, 9],
    [11, 5, 2], [8, 7, 2], [2, 7, 11], [3, 4, 5], [3, 5, 11], [10, 8, 3], [11, 10, 3], [7, 5, 4],
    [10, 7, 4], [9, 8, 4], [4, 8, 10], [7, 6, 5], [6, 7, 8], [6, 8, 9], [6, 9, 11], [9, 10, 11],
]


def _model(construction_id, vertices, faces, genus, construction, source,
           parameters=None, historical=False):
    vertices = np.asarray(vertices, dtype=float)
    count = len(vertices)
    result = {
        "name": f"embedded_orientable_g{genus}_v{count}_{construction_id}",
        "vertices": vertices,
        "faces": [[int(i) for i in face] for face in faces],
        "orientable": True,
        "genus": genus,
        "expected_vertices": count,
        "expected_defect": 2 * np.pi * (2 - 2 * genus) / count,
        "construction": construction,
        "source": source,
    }
    if parameters is not None:
        result["parameters"] = parameters
    if historical:
        result["historical"] = True
    return result


def _rotation(angle):
    c, s = np.cos(angle), np.sin(angle)
    return np.array([[c, -s, 0.0], [s, c, 0.0], [0.0, 0.0, 1.0]])


def build_tetrahedron():
    """The regular tetrahedron representing the sphere (defect pi)."""
    vertices = [[1, 1, 1], [1, -1, -1], [-1, 1, -1], [-1, -1, 1]]
    faces = [[0, 2, 1], [0, 1, 3], [0, 3, 2], [1, 2, 3]]
    return _model("tetrahedron", vertices, faces, 0, "Regular tetrahedron",
                  "main.tex: §3 Embedded orientable surfaces; Table 2")


def build_sphere_pyramid(v=5):
    """Right pyramid over a regular (v-1)-gon realising any sphere count v >= 4."""
    if not isinstance(v, int) or isinstance(v, bool) or v < 4:
        raise ValueError("Sphere pyramid requires an integer vertex count v >= 4")
    n = v - 1
    defect = 4.0 * np.pi / v
    apex_angle = (2.0 * np.pi - defect) / n
    lateral_edge = np.sin(np.pi / n) / np.sin(0.5 * apex_angle)
    height = float(np.sqrt(lateral_edge**2 - 1.0))
    vertices = [
        [np.cos(2.0 * np.pi * j / n), np.sin(2.0 * np.pi * j / n), 0.0]
        for j in range(n)
    ] + [[0.0, 0.0, height]]
    faces = [list(range(n - 1, -1, -1))] + [
        [j, (j + 1) % n, n] for j in range(n)
    ]
    return _model(
        "pyramid", vertices, faces, 0,
        f"Right pyramid over a regular {n}-gon ({v} vertices)",
        "sections/even-counts.tex: §3.3 Prescribing the vertex count (Theorem 1.2(i))",
        {"base_sides": n, "height": height},
    )


def build_torus(theta=np.pi / 4):
    """The paper's nine-vertex embedded flat torus (Appendix B, Figure 10)."""
    theta = float(theta)
    if not (0 < theta < np.pi / 3):
        raise ValueError("Nine-vertex flat torus requires 0 < theta < pi/3")
    vertices = []
    for angle, height in [(0.0, 0.0), (0.5 * theta, 0.5), (theta, 1.0)]:
        for j in range(3):
            phi = angle + 2.0 * np.pi * j / 3.0
            vertices.append([np.cos(phi), np.sin(phi), height])
    faces = []
    for p, q in [(0, 2), (2, 1), (1, 0)]:
        for j in range(3):
            k = (j + 1) % 3
            faces.extend([[3 * p + j, 3 * p + k, 3 * q + k],
                          [3 * p + j, 3 * q + j, 3 * q + k]])
    return _model("flat_torus", vertices, faces, 1,
                  "A flat torus with nine vertices",
                  "sections/torus-embedding.tex: Appendix B, Figure 10",
                  {"theta": theta, "ring_heights": [0.0, 0.5, 1.0]})


def build_leopold():
    """Leopold's 12-vertex embedded genus-three vertex-transitive polyhedron."""
    return _model(
        "leopold", LEOPOLD_VERTICES, LEOPOLD_FACES, 3,
        "Leopold's twelve-vertex genus-three polyhedron",
        "sections/drilling.tex: §3.1 Theorem 3.2, Figure 1; §5 Table 2",
        {"symmetry": "tetrahedral rotation group T", "invariant_faces": [0, 26]},
    )


def build_leopold_drilling(g):
    """Theorem 3.2: 6(g-1)-vertex embedded CCP for g >= 3 via parallel triangular tunnels."""
    if not isinstance(g, int) or isinstance(g, bool) or g < 3:
        raise ValueError("Triangular drilling of Leopold's polyhedron requires integer g >= 3")
    if g == 3:
        return build_leopold()

    k = g - 3
    verts = np.array(LEOPOLD_VERTICES, dtype=float)
    face_a, face_b = LEOPOLD_FACES[0], LEOPOLD_FACES[26]
    c_a = verts[face_a].mean(axis=0)
    c_b = verts[face_b].mean(axis=0)
    axis = c_b - c_a
    axis /= np.linalg.norm(axis)  # outward normal of face_b; inward normal of face_a
    u_dir = verts[face_a[0]] - c_a
    u_dir /= np.linalg.norm(u_dir)
    w_dir = np.cross(axis, u_dir)

    # Place k disjoint equilateral holes strictly inside the clear cylinder (radius > 2.06).
    if k == 1:
        centres_2d = [(0.0, 0.0)]
        hole_radius = 1.05
    else:
        ring_r = 0.85
        hole_radius = min(0.42, 0.58 * ring_r * np.sin(np.pi / k))
        centres_2d = [
            (ring_r * np.cos(2.0 * np.pi * m / k), ring_r * np.sin(2.0 * np.pi * m / k))
            for m in range(k)
        ]

    all_verts = list(verts)
    holes_a, holes_b, tunnel_walls = [], [], []
    for cx, cy in centres_2d:
        offset = cx * u_dir + cy * w_dir
        ids_a, ids_b = [], []
        for j in range(3):
            ang = 2.0 * np.pi * j / 3.0
            rim_vec = hole_radius * (np.cos(ang) * u_dir + np.sin(ang) * w_dir)
            ids_a.append(len(all_verts))
            all_verts.append(c_a + offset + rim_vec)
        for j in range(3):
            ang = 2.0 * np.pi * j / 3.0
            rim_vec = hole_radius * (np.cos(ang) * u_dir + np.sin(ang) * w_dir)
            ids_b.append(len(all_verts))
            all_verts.append(c_b + offset + rim_vec)
        holes_a.append(ids_a)
        holes_b.append(ids_b)
        for j in range(3):
            jn = (j + 1) % 3
            tunnel_walls.append([ids_a[j], ids_a[jn], ids_b[jn], ids_b[j]])

    nv = np.array(all_verts, dtype=float)
    tris_a = triangulate_face_with_holes(nv, face_a, holes_a)
    tris_b = triangulate_face_with_holes(nv, face_b, holes_b)
    retained = [f[:] for idx, f in enumerate(LEOPOLD_FACES) if idx not in (0, 26)]
    return _model(
        "leopold_drilling", nv, retained + tris_a + tris_b + tunnel_walls, g,
        f"Leopold's polyhedron with {k} parallel triangular tunnel{'s' if k != 1 else ''} (6(g-1) vertices)",
        "sections/drilling.tex: §3.1 Lemma 3.1, Theorem 3.2 (Theorem 1.3); §5 Table 2",
        {"base_genus": 3, "tunnels": k, "tunnel_sides": 3, "hole_radius": float(hole_radius)},
    )


def build_windows(g, shared=False):
    """Theorem 3.4 ('A prism with windows'): 8g vertices, or 6g if shared (companion).

    ``shared=False`` requires g >= 2.  The companion shared family requires g >= 5;
    at g=4 its inner vertices would coincide and no embedding results.
    """
    if not isinstance(g, int) or isinstance(g, bool) or g < (5 if shared else 2):
        raise ValueError("The window family needs integer g >= "
                         + ("5" if shared else "2"))
    a = np.pi * (g - 1) / ((3 if shared else 4) * g)
    prism_sides = g if shared else 2 * g
    radius = 1 / np.tan(np.pi / prism_sides)
    s, t = np.sin(a) / 2, np.tan(a)
    local = np.array([
        [radius, -1, 1], [radius, -1, -1],
        [radius - t, 0, 1], [radius - t, 0, -1],
        [radius - s * t, -1 + s, 0], [radius - s * t, 1 - s, 0],
        [radius, 1, 1], [radius, 1, -1],
    ])
    per_sector = 6 if shared else 8
    vertices = np.vstack([local[:per_sector] @ _rotation(2 * np.pi * k / g).T
                          for k in range(g)])

    def ix(i, k=0):
        if shared and i in [7, 8]:
            return ((k + 1) % g) * per_sector + i - 7
        return (k % g) * per_sector + i - 1

    faces = []
    for level in ([1, 3], [2, 4]) if shared else ([1, 3, 7], [2, 4, 8]):
        faces.append([ix(i, k) for k in range(g) for i in level])
    for k in range(g):
        for ids in [[1, 3, 4, 2, 5], [7, 3, 4, 8, 6],
                    [1, 7, 6, 5], [2, 8, 6, 5], [1, 2, 8, 7]]:
            faces.append([ix(i, k) for i in ids])
        if not shared:
            faces.append([ix(7, k), ix(8, k), ix(2, k + 1), ix(1, k + 1)])
    return _model(
        "shared_windows" if shared else "windows", vertices, faces, g,
        "A prism with windows (6g vertices, shared vertices; companion)" if shared else
        "A prism with windows (8g vertices)",
        "Companion collection: adjacent windows sharing prism vertices" if shared else
        "main.tex: §3.2 Lemma 3.3, Theorem 3.4, Figure 2",
        {"a": float(a), "R": float(radius), "s": float(s), "t": float(t),
         "prism_sides": prism_sides, "shared": shared},
    )


def solve_odd_window(a):
    """Lemma 3.5 parameters for the modified five-vertex odd window W*(a), 0 < a < pi/4."""
    a = float(a)
    if not (0 < a < np.pi / 4):
        raise ValueError("Modified window W*(a) requires 0 < a < pi/4")
    t = np.tan(2.0 * a)
    kappa = 0.5 * a
    ov2 = np.hypot(t, 1.0)

    def residual(beta_comp):
        u_val = t - np.tan(2.0 * a - beta_comp)
        tan_alpha = (np.cos(kappa) - np.cos(beta_comp)) / np.sin(kappa)
        big_h = ov2 * tan_alpha
        wc = np.array([-u_val, 0.0, big_h])
        wv2 = np.array([t - u_val, 1.0, 0.0])
        omega = np.arccos(np.dot(wc, wv2) / (np.linalg.norm(wc) * np.linalg.norm(wv2)))
        return omega - (0.5 * np.pi + kappa)

    q_sol = brentq(residual, kappa + 1e-11, 4.0 * kappa - 1e-11, xtol=1e-15)
    u_val = t - np.tan(2.0 * a - q_sol)
    big_h = ov2 * (np.cos(kappa) - np.cos(q_sol)) / np.sin(kappa)
    b_scale = 1.0 + big_h * np.cos(2.0 * a) * np.sin(kappa) / (np.cos(2.0 * a) + np.cos(kappa))
    return {
        "u": float(u_val),
        "H": float(big_h),
        "b": float(b_scale),
        "t": float(t),
        "h": float(big_h / b_scale),
    }


def _extrude_prism_with_windows(poly_2d, half_height, a, window_map, odd_params=None):
    """Build 3D vertices and faces of a right prism over CCW poly_2d with windows.

    ``window_map`` maps edge index ``i`` (connecting ``i`` to ``(i+1) % N``) to
    ``"ordinary"`` (W(a)) or ``"odd"`` (W*(a), requiring edge length 2 at half-height h).
    """
    poly = np.asarray(poly_2d, dtype=float)
    n = len(poly)
    h = float(half_height)
    verts = [[p[0], p[1], z] for z in (h, -h) for p in poly]
    top_cap, bot_cap, side_faces = [], [], []
    for i in range(n):
        j = (i + 1) % n
        top_cap.append(i)
        bot_cap.append(n + i)
        kind = window_map.get(i)
        if kind == "ordinary":
            pa, pb = poly[i], poly[j]
            length = float(np.linalg.norm(pb - pa))
            if length <= h * np.sin(a):
                raise ValueError("Ordinary window side must exceed h*sin(a)")
            ux, uy = (pb - pa) / length
            nx, ny = -uy, ux
            s_ratio = (h * np.sin(a)) / length
            c_xy = 0.5 * (pa + pb) + 0.5 * length * np.tan(a) * np.array([nx, ny])
            wa_xy = pa + s_ratio * (c_xy - pa)
            wb_xy = pb + s_ratio * (c_xy - pb)
            ct = len(verts); verts.append([c_xy[0], c_xy[1], h])
            cb = len(verts); verts.append([c_xy[0], c_xy[1], -h])
            wa = len(verts); verts.append([wa_xy[0], wa_xy[1], 0.0])
            wb = len(verts); verts.append([wb_xy[0], wb_xy[1], 0.0])
            top_cap.append(ct)
            bot_cap.append(cb)
            side_faces.extend([
                [i, ct, cb, n + i, wa],
                [j, ct, cb, n + j, wb],
                [i, j, wb, wa],
                [n + i, n + j, wb, wa],
                [i, n + i, n + j, j],
            ])
        elif kind == "odd":
            pars = odd_params if odd_params is not None else solve_odd_window(a)
            pa, pb = poly[i], poly[j]
            length = float(np.linalg.norm(pb - pa))
            scale = length / 2.0
            if not np.isclose(h, pars["h"] * scale, rtol=0, atol=1e-10):
                raise ValueError("Odd window half-height does not match side length")
            mid = 0.5 * (pa + pb)
            u_half = 0.5 * (pb - pa)
            n_half = np.array([-u_half[1], u_half[0]])
            t_val, b_val, u_val = pars["t"], pars["b"], pars["u"]
            c_xy = mid + t_val * n_half
            v1_xy = c_xy - (t_val / b_val) * n_half - (1.0 / b_val) * u_half
            v2_xy = c_xy - (t_val / b_val) * n_half + (1.0 / b_val) * u_half
            w_xy = c_xy - (u_val / b_val) * n_half
            ct = len(verts); verts.append([c_xy[0], c_xy[1], h])
            cb = len(verts); verts.append([c_xy[0], c_xy[1], -h])
            v1 = len(verts); verts.append([v1_xy[0], v1_xy[1], 0.0])
            v2 = len(verts); verts.append([v2_xy[0], v2_xy[1], 0.0])
            w_id = len(verts); verts.append([w_xy[0], w_xy[1], 0.0])
            top_cap.append(ct)
            bot_cap.append(cb)
            side_faces.extend([
                [i, n + i, n + j, j],
                [i, j, v2, v1],
                [n + i, n + j, v2, v1],
                [ct, i, v1], [ct, v1, w_id], [ct, w_id, v2], [ct, v2, j],
                [cb, v1, n + i], [cb, w_id, v1], [cb, v2, w_id], [cb, n + j, v2],
            ])
        else:
            side_faces.append([i, n + i, n + j, j])
    return np.array(verts, dtype=float), [top_cap, list(reversed(bot_cap))] + side_faces


def build_orientable_spectrum(g, v, construction_id=None, source_note=None):
    """Theorem 1.2(i) (§3.3): embedded orientable CCP for any g >= 2 and v >= 8g."""
    if not isinstance(g, int) or isinstance(g, bool) or g < 2:
        raise ValueError("Orientable spectrum requires integer g >= 2")
    if not isinstance(v, int) or isinstance(v, bool) or v < 8 * g:
        raise ValueError("Orientable spectrum requires integer v >= 8g")
    if v == 8 * g:
        return build_windows(g)

    eta = v % 2
    k_total = (v - 8 * g - eta) // 2
    a = 2.0 * np.pi * (g - 1) / v
    tau = 2.0 * a
    odd_pars = solve_odd_window(a) if eta else None
    h = odd_pars["h"] if eta else 0.75

    if g == 2:
        # Proof of Theorem 1.2(i) for g=2 (Figure 4a): isosceles base with angles 4a,
        # ordinary window on base, second window (W* if odd) + all K chain vertices at apex.
        p = k_total // 2
        q = k_total - p
        phi_top = 4.5 * a if eta else 4.0 * a
        chain_len = 0.56 if k_total <= 4 else min(0.56, 1.8 / max(1, q))
        top_width = 2.0
        # Traverse CCW starting along the incoming leg (direction pi - 4a):
        # q short chain steps turning by -tau, turn pi - phi_top into top window side,
        # turn pi - phi_top, p short chain steps turning by -tau into outgoing leg (direction pi + 4a).
        dir_cur = np.pi - 4.0 * a
        chain_pts = [np.array([0.0, 0.0])]
        for _ in range(q):
            dir_cur -= tau
            chain_pts.append(chain_pts[-1] + chain_len * np.array([np.cos(dir_cur), np.sin(dir_cur)]))
        dir_cur += np.pi - phi_top
        top_start_idx = len(chain_pts) - 1
        chain_pts.append(chain_pts[-1] + top_width * np.array([np.cos(dir_cur), np.sin(dir_cur)]))
        dir_cur += np.pi - phi_top
        for _ in range(p):
            chain_pts.append(chain_pts[-1] + chain_len * np.array([np.cos(dir_cur), np.sin(dir_cur)]))
            dir_cur -= tau
        delta = chain_pts[-1] - chain_pts[0]
        sin4a, cos4a = np.sin(4.0 * a), np.cos(4.0 * a)
        # Solve s_R, s_L > 0 so base has length >= max(4.6, 2.5*h*sin(a)) and ample opening clearance.
        s_r_min = max(0.8, -delta[1] / sin4a + 0.8)
        s_r = s_r_min
        while True:
            s_l = s_r + delta[1] / sin4a
            base_len = (s_r + s_l) * cos4a - delta[0]
            top_y_min = s_r * sin4a + min(pt[1] for pt in chain_pts) - top_width * np.tan(2.0 * a if eta else a)
            bot_apex_y = 0.5 * base_len * np.tan(a)
            if base_len >= max(4.6 if k_total >= 2 else 2.6, 2.2 * h * np.sin(a)) and top_y_min > bot_apex_y + 0.45:
                break
            s_r += 0.5
        b_left = np.array([-0.5 * base_len, 0.0])
        b_right = np.array([0.5 * base_len, 0.0])
        offset = b_right + s_r * np.array([np.cos(np.pi - 4.0 * a), np.sin(np.pi - 4.0 * a)])
        poly = [b_left, b_right] + [offset + pt for pt in chain_pts]
        # Remove duplicate if k_total == 0 (when p=q=0, chain_pts has 2 points: A_top and B_top)
        poly_arr = np.array(poly)
        poly_arr -= poly_arr.mean(axis=0)
        win_map = {0: "ordinary", 2 + top_start_idx: "odd" if eta else "ordinary"}
        verts, faces = _extrude_prism_with_windows(poly_arr, h, a, win_map, odd_pars)
        cid = construction_id or ("odd_window" if v == 17 else "window_chain" if v == 18 else "window_chains")
        src = source_note or "sections/even-counts.tex: §3.3 Lemmas 3.5–3.6, Theorem 1.2(i)"
        return _model(
            cid, verts, faces, 2,
            f"Two-window prism over a {len(poly_arr)}-gon ({v} vertices)",
            src,
            {"a": float(a), "K": k_total, "eta": eta, "half_height": float(h)},
        )

    # General g >= 3: Lemma 3.6 window arcs + Lemma 2.5 corner replacement.
    phis = [4.5 * a if (eta and idx == 0) else 4.0 * a for idx in range(g)]
    n_turns = []
    psis = []
    for phi in phis:
        n_i = 0
        while 2.0 * (np.pi - phi) - n_i * tau >= np.pi - 1e-12:
            n_i += 1
        n_turns.append(n_i)
        psis.append(2.0 * (np.pi - phi) - n_i * tau)
    rem_k = k_total - sum(n_turns)

    # Build cyclic sequence of corner replacement specs around an auxiliary polygon:
    # Interleave remaining -tau turns among the g window arcs; if any window arc has psi <= 0
    # (only possible when rem_k == 0 and tau > pi/4), absorb it into an adjacent positive arc.
    specs = []
    base_q, extra_r = divmod(max(0, rem_k), g)
    for idx in range(g):
        specs.append({"kind": "window", "odd": bool(eta and idx == 0), "phi": phis[idx], "n": n_turns[idx], "turn": psis[idx]})
        cnt_neg = base_q + (1 if idx < extra_r else 0)
        for _ in range(cnt_neg):
            specs.append({"kind": "chain", "turn": -tau})

    # Group each window spec with its following chain turns (or build directly on auxiliary polygon if all turns > 0
    # or match Figure 4b / 4c directly). First build local polyline for each spec, then join opposite-sign neighbours
    # into M >= 3 strictly positive corners summing to 2*pi, and circumscribe about a circle of radius R!
    ord_win_len = max(2.0, 1.6 * h * np.sin(a))
    short_len = 0.55
    local_arcs = []
    for sp in specs:
        if sp["kind"] == "chain":
            # Single corner of turn -tau: incoming dir 0 -> vertex (0,0) -> outgoing dir -tau
            local_arcs.append({
                "pts": [np.array([0.0, 0.0])],
                "turn": -tau,
                "windows": [],
            })
        else:
            w_len = 2.0 if sp["odd"] else ord_win_len
            n_i = sp["n"]
            p_i = n_i // 2
            q_i = n_i - p_i
            phi = sp["phi"]
            pts = [np.array([0.0, 0.0])]
            d_ang = 0.0
            for _ in range(q_i):
                d_ang -= tau
                pts.append(pts[-1] + short_len * np.array([np.cos(d_ang), np.sin(d_ang)]))
            d_ang += np.pi - phi
            w_idx = len(pts) - 1
            pts.append(pts[-1] + w_len * np.array([np.cos(d_ang), np.sin(d_ang)]))
            d_ang += np.pi - phi
            for idx_p in range(p_i):
                pts.append(pts[-1] + short_len * np.array([np.cos(d_ang), np.sin(d_ang)]))
                d_ang -= tau
            # Wait: when p_i > 0, the last vertex is pts[-1] where outgoing ray turns by -tau to direction d_ang!
            # Total turn d_ang = 2*(pi - phi) - (p_i + q_i)*tau = psi_i! Exact!
            local_arcs.append({
                "pts": pts,
                "turn": sp["turn"],
                "windows": [(w_idx, "odd" if sp["odd"] else "ordinary")],
            })

    def join_two(arc1, arc2, bridge_len=1.8):
        # Rotate & translate arc2 so arc1's outgoing ray (direction arc1["turn"]) connects along bridge_len to arc2[0]
        th = arc1["turn"]
        c, s = np.cos(th), np.sin(th)
        rot2 = np.array([[c, -s], [s, c]])
        end1 = arc1["pts"][-1]
        start2 = end1 + bridge_len * np.array([c, s])
        pts2 = [start2 + rot2 @ pt for pt in arc2["pts"]]
        off = len(arc1["pts"])
        return {
            "pts": arc1["pts"] + pts2,
            "turn": arc1["turn"] + arc2["turn"],
            "windows": arc1["windows"] + [(w + off, knd) for w, knd in arc2["windows"]],
        }

    merged = list(local_arcs)
    while any(item["turn"] <= 1e-9 for item in merged):
        for idx in range(len(merged)):
            nxt = (idx + 1) % len(merged)
            if (merged[idx]["turn"] <= 1e-9 or merged[nxt]["turn"] <= 1e-9) and abs(merged[idx]["turn"] + merged[nxt]["turn"]) < np.pi - 1e-9:
                joined = join_two(merged[idx], merged[nxt], bridge_len=1.8)
                if nxt > idx:
                    merged = merged[:idx] + [joined] + merged[nxt + 1:]
                else:
                    merged = [joined] + merged[1:idx]
                break

    # Now all turns in merged lie in (0, pi) and sum to 2*pi!
    # Circumscribe an M-gon about a circle of radius R and replace corners by the arcs.
    headings_in = [0.0]
    for item in merged[:-1]:
        headings_in.append(headings_in[-1] + item["turn"])

    arc_trim = []
    for item in merged:
        th = item["turn"]
        p_end = item["pts"][-1]
        t_int = -p_end[1] / np.sin(th)
        x_int = p_end[0] + t_int * np.cos(th)
        arc_trim.append((x_int, -t_int))

    r_circ = 1.6
    for _ in range(30):
        ok = True
        m_cnt = len(merged)
        corners = []
        for j in range(m_cnt):
            h_in = headings_in[j]
            h_out = h_in + merged[j]["turn"]
            np_vec = np.array([np.sin(h_in), -np.cos(h_in)])
            nc_vec = np.array([np.sin(h_out), -np.cos(h_out)])
            corners.append(np.linalg.solve(np.vstack([np_vec, nc_vec]), [r_circ, r_circ]))
        poly_pts = []
        win_map = {}
        for j in range(m_cnt):
            prev_j = (j - 1) % m_cnt
            side_avail = np.linalg.norm(corners[j] - corners[prev_j])
            need = max(0.0, arc_trim[prev_j][1]) + max(0.0, arc_trim[j][0]) + 0.65
            if side_avail < need:
                ok = False
                break
            h_in = headings_in[j]
            u_in = np.array([np.cos(h_in), np.sin(h_in)])
            n_in = np.array([-u_in[1], u_in[0]])
            rot = np.column_stack([u_in, n_in])
            origin = corners[j] - arc_trim[j][0] * u_in
            base_idx = len(poly_pts)
            for pt in merged[j]["pts"]:
                poly_pts.append(origin + rot @ pt)
            for w_off, knd in merged[j]["windows"]:
                win_map[base_idx + w_off] = knd
        if ok:
            # Verify polygon + opening triangles simplicity by attempting face triangulation of top cap!
            try:
                verts, faces = _extrude_prism_with_windows(poly_pts, h, a, win_map, odd_pars)
                triangulate_face(verts, faces[0])
                poly_arr = np.array(poly_pts)
                center = poly_arr.mean(axis=0)
                verts[:, 0] -= center[0]
                verts[:, 1] -= center[1]
                cid = construction_id or ("corner_replacement" if k_total == 0 else "window_arcs")
                src = source_note or "sections/even-counts.tex: §3.3 Lemmas 2.5, 3.5, 3.6, Theorem 1.2(i)"
                return _model(
                    cid, verts, faces, g,
                    f"Corner-replacement prism with {g} windows ({v} vertices)",
                    src,
                    {"a": float(a), "K": k_total, "eta": eta, "half_height": float(h)},
                )
            except ValueError:
                pass
        r_circ *= 1.35
    raise RuntimeError(f"Could not place simple base polygon for g={g}, v={v}")


def build_fig4b_g3_v40():
    """Exact Figure 4(b) model (g=3, v=40) from fig/window-arcs-40.tex."""
    a = np.pi / 10.0
    h = 0.75
    poly = np.array([
        [2.17294902, 1.57873933],
        [1.62294902, 1.57873933],
        [2.24098301, -0.32337370],
        [2.68594235, 0.00000000],
        [5.44675053, 0.00000000],
        [7.78675274, -1.70011220],
        [7.95671235, -2.22319422],
        [9.57474634, -1.04762372],
        [9.12978700, -0.72434401],
        [8.06535994, 2.55162453],
        [8.64235045, 4.32741840],
        [9.08730980, 4.65069811],
        [7.46927581, 5.82626861],
        [7.29931620, 5.30318659],
    ], dtype=float)
    # Recompute exact double-precision coordinates from the exact edge lengths & turns of Figure 4(b)
    # so face angles match 2*pi*(1-3)/40 = -pi/5 to 1e-15!
    tau = 2.0 * a          # pi/5
    phi = 4.0 * a          # 2*pi/5, turn pi - phi = 3*pi/5
    lens = [
        2.0, 0.55, 2.76080818, 2.89242598, 0.55,
        2.0, 0.55, 3.44456229, 1.86717843, 0.55,
        2.0, 0.55, 5.78485196, 0.55,
    ]
    # Auxiliary pentagon has exterior turns [4*pi/5, -pi/5, 4*pi/5, -pi/5, 4*pi/5]
    # Solve exact closing lengths for sides 2 and 7 while keeping window sides = 2 and short steps = 0.55:
    turns = [
        np.pi - phi, -tau, 0.0, -tau, -tau,
        np.pi - phi, np.pi - phi, -tau, -tau, -tau,
        np.pi - phi, np.pi - phi, -tau, np.pi - phi,
    ]
    # Wait: let's list the exact 14 vertices' CCW exterior turns of Fig 4(b):
    # 3 window sides (each preceded & followed by turn 3*pi/5, flanked by 1 short edge on each side -> 6 turns of -pi/5)
    # plus 2 auxiliary reflex vertices of turn -pi/5 -> total 6 + 6 + 2 = 14 vertices!
    # Sum of turns = 6*(3*pi/5) + 8*(-pi/5) = 10*pi/5 = 2*pi!
    turns = [
        3 * np.pi / 5,  # end of window 0
        -np.pi / 5,     # short step -> auxiliary edge 1
        -np.pi / 5,     # auxiliary reflex corner 1
        -np.pi / 5,     # start of short step before window 1
        3 * np.pi / 5,  # start of window 1
        3 * np.pi / 5,  # end of window 1
        -np.pi / 5,     # short step -> auxiliary edge 2
        -np.pi / 5,     # auxiliary reflex corner 2
        -np.pi / 5,     # start of short step before window 2
        3 * np.pi / 5,  # start of window 2
        3 * np.pi / 5,  # end of window 2
        -np.pi / 5,     # short step -> long closing edge
        -np.pi / 5,     # start of short step before window 0
        3 * np.pi / 5,  # start of window 0
    ]
    headings = [0.0]
    for t_ang in turns[:-1]:
        headings.append(headings[-1] + t_ang)
    dirs = np.array([[np.cos(th), np.sin(th)] for th in headings])
    # Fixed lengths for all edges except index 2 and index 7 (solve exact closure!)
    fixed_lens = [
        2.0, 0.55, 0.0, 2.89242598, 0.55,
        2.0, 0.55, 0.0, 1.86717843, 0.55,
        2.0, 0.55, 5.78485196, 0.55,
    ]
    rhs = -sum(fixed_lens[idx] * dirs[idx] for idx in range(14) if idx not in (2, 7))
    l2, l7 = np.linalg.solve(np.column_stack([dirs[2], dirs[7]]), rhs)
    fixed_lens[2], fixed_lens[7] = float(l2), float(l7)
    pts = [np.array([0.0, 0.0])]
    for idx in range(13):
        pts.append(pts[-1] + fixed_lens[idx] * dirs[idx])
    poly_exact = np.array(pts)
    poly_exact -= poly_exact.mean(axis=0)
    verts, faces = _extrude_prism_with_windows(poly_exact, h, a, {0: "ordinary", 5: "ordinary", 10: "ordinary"})
    return _model(
        "window_arcs", verts, faces, 3,
        "Three window arcs on an auxiliary pentagon (Figure 4(b), 40 vertices)",
        "sections/even-counts.tex: §3.3 Lemmas 2.5, 3.6, Figure 4(b), Theorem 1.2(i)",
        {"a": float(a), "K": 8, "eta": 0, "half_height": h},
    )


def build_central_handle(g):
    """The companion central-handle family with 7g-7 vertices for g=4, 5, 6."""
    if not isinstance(g, int) or isinstance(g, bool) or g not in (4, 5, 6):
        raise ValueError("The central-handle construction needs g in {4, 5, 6}")
    n = g - 1
    a = np.pi / n
    rho = 1 / np.tan(a)
    tau = 1 / np.tan(a + np.pi / 14)
    x0 = np.sin(np.pi / 7) / (3 * np.sqrt(np.sin(a)**2 - np.sin(np.pi / 7)**2))
    y0 = 1 - np.sin(a + np.pi / 14) * np.sin(2 * np.pi / 7) / (
        3 * (np.sin(a + np.pi / 14) + np.cos(2 * np.pi / 7)))
    local = np.array([
        [rho, -1, 1 / 3], [rho, -1, -1 / 3],
        [rho - tau, 0, 1 / 3], [rho - tau, 0, -1 / 3],
        [rho - (1 - y0) * tau, -y0, 0], [rho - (1 - y0) * tau, y0, 0],
        [rho - tau - x0, 0, 0],
    ])
    vertices = np.vstack([local @ _rotation(2 * np.pi * k / n).T
                          for k in range(n)])

    def ix(i, k=0):
        return (k % n) * 7 + i - 1

    faces = []
    for k in range(n):
        specs = [
            [(1, k), (2, k), (2, k + 1), (1, k + 1)],
            [(1, k), (3, k), (3, k - 1)],
            [(2, k), (4, k), (4, k - 1)],
            [(1, k), (5, k), (6, k), (1, k + 1)],
            [(2, k), (5, k), (6, k), (2, k + 1)],
            [(1, k), (3, k), (4, k), (2, k), (5, k)],
            [(1, k + 1), (3, k), (4, k), (2, k + 1), (6, k)],
            [(3, k), (7, k), (7, k + 1), (3, k + 1)],
            [(4, k), (7, k), (7, k + 1), (4, k + 1)],
        ]
        faces.extend([[ix(i, j) for i, j in face] for face in specs])
    return _model("central_handle", vertices, faces, g,
                  "A central handle (7g-7 vertices; companion)",
                  "Companion collection: central-handle construction",
                  {"a": float(a), "rho": float(rho), "tau": float(tau),
                   "x0": float(x0), "y0": float(y0)})


def build_drilled_windows(radius=0.2):
    """One central octagonal tunnel: genus 3, 32 vertices, defect -pi/4."""
    clearance = 1 - np.tan(np.pi / 8)
    if not np.isfinite(radius) or not 0 < radius < clearance / 2:
        raise ValueError(f"Choose a positive tunnel radius below {clearance / 2}")
    base = build_windows(2)
    vertices = list(base["vertices"])
    faces = [face[:] for face in base["faces"][2:]]
    for level, height in enumerate([1, -1]):
        hole = []
        for j in range(8):
            theta = np.pi * j / 4
            hole.append(len(vertices))
            vertices.append([radius * np.cos(theta), radius * np.sin(theta), height])
        outer = base["faces"][level]
        for pos, a in enumerate(outer):
            b = outer[(pos + 1) % len(outer)]
            ja = int(round(np.arctan2(vertices[a][1], vertices[a][0]) / (np.pi / 4))) % 8
            jb = int(round(np.arctan2(vertices[b][1], vertices[b][0]) / (np.pi / 4))) % 8
            count = (jb - ja) % 8
            faces.append([a, b] + [hole[(ja + step) % 8]
                                   for step in range(count, -1, -1)])
    for j in range(8):
        k = (j + 1) % 8
        faces.append([16 + j, 16 + k, 24 + k, 24 + j])
    return _model("drilled_windows", vertices, faces, 3,
                  "Drilling an octagonal tunnel through the genus-two window surface",
                  "sections/drilling.tex: §3.1 Lemma 3.1 (companion n=8 example)",
                  {"base_genus": 2, "tunnels": 1, "tunnel_sides": 8,
                   "tunnel_radius": float(radius)})


def build_historical_cube(b=0.32, c=0.085):
    """Corrected 24-vertex cube model retained from the earlier manuscript."""
    if not (0 < c < 1 / (4 * np.sqrt(3)) and c < b < 1 / np.sqrt(3)):
        raise ValueError("Require 0 < c < min(b,1/(4*sqrt(3))) and b < 1/sqrt(3)")
    base = np.array([[1, 1, 1], [1 - np.sqrt(3) * b, 1 - b, 1],
                     [1 - np.sqrt(3) * c, 1 - c, 1 - 4 * np.sqrt(3) * c]])
    signs = list(product([1, -1], repeat=3))
    keys = [(k, *s) for k in range(3) for s in signs]
    lookup = {key: i for i, key in enumerate(keys)}
    vertices = np.array([base[k] * s for k, *s in keys])
    representatives = [
        [(0, 1, 1, 1), (0, 1, -1, 1), (0, 1, -1, -1), (0, 1, 1, -1)],
        [(0, 1, 1, 1), (0, -1, 1, 1), (0, -1, 1, -1), (0, 1, 1, -1)],
        [(0, 1, 1, 1), (0, 1, -1, 1), (1, 1, -1, 1), (1, -1, -1, 1),
         (0, -1, -1, 1), (0, -1, 1, 1), (1, -1, 1, 1), (1, 1, 1, 1)],
        [(0, 1, 1, 1), (1, 1, 1, 1), (1, 1, 1, -1), (0, 1, 1, -1),
         (2, 1, 1, -1), (2, 1, 1, 1)],
        [(1, 1, 1, 1), (1, -1, 1, 1), (1, -1, 1, -1), (1, 1, 1, -1)],
        [(2, 1, 1, 1), (2, -1, 1, 1), (2, -1, 1, -1), (2, 1, 1, -1)],
        [(0, 1, 1, 1), (0, -1, 1, 1), (2, -1, 1, 1), (2, 1, 1, 1)],
    ]
    faces, seen = [], set()
    for representative in representatives:
        for sx, sy, sz in signs:
            face = [lookup[k, x * sx, y * sy, z * sz]
                    for k, x, y, z in representative]
            key = frozenset(face)
            if key not in seen:
                seen.add(key)
                faces.append(face)
    return _model("historical_cube", vertices, faces, 2,
                  "Cube construction (earlier manuscript; corrected coordinates)",
                  "Earlier manuscript cube construction",
                  {"b": float(b), "c": float(c)}, historical=True)


def build_models():
    """Return the embedded examples included in the generated model catalogue."""
    return (
        [build_tetrahedron(), build_sphere_pyramid(5), build_torus()]
        + [build_leopold_drilling(g) for g in range(3, 7)]
        + [build_windows(g) for g in range(2, 9)]
        + [
            build_orientable_spectrum(2, 17, "odd_window",
                                      "sections/even-counts.tex: §3.3 Lemma 3.5, Figure 3, Theorem 1.2(i)"),
            build_orientable_spectrum(2, 18, "window_chain",
                                      "sections/even-counts.tex: §3.3 Theorem 1.2(i); base for Corollary 4.6"),
            build_orientable_spectrum(2, 22, "window_chains",
                                      "sections/even-counts.tex: §3.3 Figure 4(a), Theorem 1.2(i)"),
            build_orientable_spectrum(3, 25, "corner_replacement",
                                      "sections/even-counts.tex: §3.3 Figure 4(c), Theorem 1.2(i)"),
            build_fig4b_g3_v40(),
        ]
        + [build_windows(g, shared=True) for g in range(5, 9)]
        + [build_central_handle(g) for g in (4, 5, 6)]
        + [build_drilled_windows(), build_historical_cube()]
    )
