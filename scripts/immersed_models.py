"""Non-orientable immersions from the current manuscript and companion collection.

Supports both Möbius-band parameterisations:
  - ``band_model="current"`` (default): the current manuscript's Appendix A
    parameterisation ``M(p, q, h)`` (``sections/band-realisation.tex``,
    equations (7)–(8), Lemma A.1: ``h > 0``, ``|q| < min{p, 5}``).
  - ``band_model="legacy"``: the earlier alternative parameterisation
    ``M_alt(b, z, epsilon)`` with ``0 < b < 2``, ``z > 0``,
    ``0 < epsilon/(1+b) < 2b/3``.

Includes:
  - Projective plane (v = 9) and flat Klein bottle (v = 15), Corollary 4.3;
  - Convex cupola S_g with g Möbius bands (9g vertices), Theorem 4.5;
  - Face-interior crosscaps on an 18-vertex genus-two surface (9(g-2) vertices,
    g >= 5), Corollary 4.6;
  - Mirror drilling on Leopold's polyhedron (3(g-2) vertices, even g >= 8),
    Lemma 4.7 and Proposition 4.8;
  - Projective plane vertex-count spectrum via frusta and caps (v >= 9),
    Proposition 4.9;
  - Non-orientable vertex-count spectrum via windows, lateral pyramids and bands
    (g = 2m + b >= 3), Theorem 1.2(ii);
  - Companion upper-bound models attaining the † entries in §5 Table 2
    (N_3 with 17 vertices, N_4 with 24 vertices, N_6 with 32 vertices) and
    octahedral vertex-transitive immersions (N_18 and N_24 with 24 vertices).
"""

from functools import lru_cache
from itertools import combinations, permutations, product
from math import prod

import numpy as np
from scipy.optimize import brentq, least_squares, root

try:
    from embedded_models import (LEOPOLD_FACES, LEOPOLD_VERTICES,
                                 build_orientable_spectrum, build_windows,
                                 solve_odd_window)
    from mesh_geometry import triangulate_face, triangulate_face_with_holes
except ImportError:
    from .embedded_models import (LEOPOLD_FACES, LEOPOLD_VERTICES,
                                  build_orientable_spectrum, build_windows,
                                  solve_odd_window)
    from .mesh_geometry import triangulate_face, triangulate_face_with_holes


SQRT3 = np.sqrt(3.0)


def _rotation(angle):
    c, s = np.cos(angle), np.sin(angle)
    return np.array([[c, -s, 0.0], [s, c, 0.0], [0.0, 0.0, 1.0]])


def _band_faces():
    faces = []
    for i in range(3):
        a = lambda j: j % 3
        b_index = lambda j: 3 + j % 3
        c = 6 + i
        faces.extend([
            [b_index(i), a(i + 1), b_index(i + 1)],
            [b_index(i), b_index(i + 1), c],
            [b_index(i), c, a(i)],
            [a(i - 1), b_index(i + 1), c],
            [c, a(i), a(i - 1)],
        ])
    return faces


def mobius_band_current(p, q, h):
    """Return current Appendix A M(p, q, h); indices 0:3, 3:6, 6:9 are A, B, C."""
    if h <= 0:
        raise ValueError("M(p, q, h) requires h > 0")
    base = np.array([
        [p, q / SQRT3, 0.0],
        [7.0, -7.0 / SQRT3, 4.0 * h],
        [2.0, -10.0 / SQRT3, 5.0 * h],
    ])
    vertices = np.array([
        _rotation(2.0 * np.pi * i / 3.0) @ vertex
        for vertex in base for i in range(3)
    ])
    return vertices, _band_faces()


def mobius_band(b, z, epsilon):
    """Return alternative band M_alt(b, z, epsilon); indices 0:3, 3:6, 6:9 are A, B, C."""
    if b <= 0 or z <= 0 or epsilon < 0:
        raise ValueError("M_alt requires b,z > 0 and epsilon >= 0")
    k = 1.0 / (b + 1.0)
    base = np.array([
        [1.0, 0.0, 0.0],
        [b, -b / SQRT3, np.sqrt(z)],
        [b / 3.0, -(b + epsilon) / SQRT3,
         (1.0 + k * epsilon) * np.sqrt(z)],
    ])
    vertices = np.array([
        _rotation(2.0 * np.pi * i / 3.0) @ vertex
        for vertex in base for i in range(3)
    ])
    return vertices, _band_faces()


mobius_band_legacy = mobius_band


def _angle_sums(vertices, faces):
    """Angle sums for planar triangles and convex polygons."""
    sums = np.zeros(len(vertices))
    for face in faces:
        for j, vertex_index in enumerate(face):
            u = vertices[face[j - 1]] - vertices[vertex_index]
            v = vertices[face[(j + 1) % len(face)]] - vertices[vertex_index]
            sums[vertex_index] += np.arctan2(np.linalg.norm(np.cross(u, v)), u @ v)
    return sums


@lru_cache(maxsize=None)
def solve_band_current(defect, h=None):
    """Solve delta_B = delta_C = defect in the current Appendix A domain |q| < min{p, 5}."""
    defect = float(defect)
    if abs(defect) > 2.0 * np.pi / 9.0 + 1e-12:
        raise ValueError("The proved band family has |defect| <= 2*pi/9")

    def solve_for_h(h_val):
        theta = np.pi / 6.0 - defect / 2.0
        tau = SQRT3 * np.tan(theta)
        p, q = 0.5 * (11.0 + 5.0 * tau), 0.5 * (1.0 + 3.0 * tau)
        steps = max(1, int(np.ceil(h_val / 0.05)))
        for step_idx in range(1, steps + 1):
            hk = h_val * step_idx / steps

            def residual(params):
                verts, fcs = mobius_band_current(params[0], params[1], hk)
                defects = 2.0 * np.pi - _angle_sums(verts, fcs)
                return defects[[3, 6]] - defect

            sol = root(residual, [p, q], tol=1e-14)
            p, q = float(sol.x[0]), float(sol.x[1])
        return p, q

    candidates = [float(h)] if h is not None else [0.45, 0.35, 0.25, 0.15, 0.08, 0.04]
    if any(val <= 0 for val in candidates):
        raise ValueError("A positive h is required for an immersion")

    for h_val in candidates:
        p, q = solve_for_h(h_val)
        if not (abs(q) < min(p, 5.0 if h is not None else 4.9)):
            continue
        vertices, faces = mobius_band_current(p, q, h_val)
        sums = _angle_sums(vertices, faces)
        errors = np.r_[2.0 * np.pi - sums[3:] - defect,
                       np.pi - sums[:3] + 2.0 * defect]
        if np.max(np.abs(errors)) <= 2e-10:
            return p, q, h_val

    raise RuntimeError(
        f"Current Appendix A solution could not be certified inside |q| < min(p, 5) for defect={defect}"
    )


@lru_cache(maxsize=None)
def solve_band(defect, epsilon=0.01):
    """Solve delta_B = delta_C = defect in the alternative domain of M_alt(b, z, epsilon)."""
    defect, epsilon = float(defect), float(epsilon)
    if abs(defect) > 2.0 * np.pi / 9.0 + 1e-12:
        raise ValueError("The proved band family has |defect| <= 2*pi/9")
    if epsilon <= 0:
        raise ValueError("A positive epsilon is required for an immersion")

    def residual(parameters):
        vertices, faces = mobius_band(*parameters, epsilon)
        defects = 2.0 * np.pi - _angle_sums(vertices, faces)
        return defects[[3, 6]] - defect

    best = None
    for guess in ((0.7, 0.4), (1.0, 1.0), (0.4, 0.15), (1.4, 2.0)):
        result = least_squares(
            residual, guess, bounds=([1e-5, 1e-6], [2.0 - 1e-8, 5.0]),
            xtol=1e-13, ftol=1e-13, gtol=1e-13, max_nfev=300,
        )
        error = float(np.max(np.abs(result.fun)))
        if best is None or error < best[0]:
            best = (error, result.x)
        if error < 2e-12:
            break
    error, (b, z) = best
    k = 1.0 / (b + 1.0)
    if error >= 2e-10 or not (0 < b < 2 and z > 0 and 0 < k * epsilon < 2 * b / 3):
        raise RuntimeError(f"Cannot certify numerical band parameters: {best}")
    vertices, faces = mobius_band(b, z, epsilon)
    sums = _angle_sums(vertices, faces)
    errors = np.r_[2 * np.pi - sums[3:] - defect,
                   np.pi - sums[:3] + 2 * defect]
    if np.max(np.abs(errors)) > 2e-10:
        raise RuntimeError("Band symmetry or boundary turning check failed")
    return float(b), float(z), epsilon


solve_band_legacy = solve_band


def _get_band(defect, band_model="current", h=None, epsilon=0.01):
    if band_model == "current":
        p, q, h_val = solve_band_current(defect, h=h)
        bv, bf = mobius_band_current(p, q, h_val)
        return bv, bf, {"band_model": "current", "p": p, "q": q, "h": h_val}
    if band_model == "legacy":
        b, z, eps = solve_band_legacy(defect, epsilon=epsilon)
        bv, bf = mobius_band_legacy(b, z, eps)
        return bv, bf, {"band_model": "legacy", "b": b, "z": z, "epsilon": eps, "k": 1.0 / (b + 1.0)}
    raise ValueError("band_model must be 'current' or 'legacy'")


def _normalise_band_rim(band_vertices):
    """Rotate and scale a band in z >= 0 so A_0 = (1, 0, 0) and the rim has radius 1."""
    a0 = band_vertices[0]
    radius = float(np.hypot(a0[0], a0[1]))
    phi0 = float(np.arctan2(a0[1], a0[0]))
    rot = _rotation(-phi0)
    return (band_vertices @ rot.T) / radius


def _attach_band_on_rim(vertices, faces, rim_ids, outward_normal, band_vertices, band_faces):
    """Attach one scaled copy of a Möbius band along an equilateral triangle rim."""
    band_unit = _normalise_band_rim(band_vertices)
    verts_arr = np.asarray(vertices, dtype=float)
    tri = verts_arr[list(rim_ids)]
    midpoint = tri.mean(axis=0)
    u = tri[0] - midpoint
    scale = float(np.linalg.norm(u))
    u_hat = u / scale
    n_hat = np.asarray(outward_normal, dtype=float)
    n_hat = n_hat / np.linalg.norm(n_hat)
    v_hat = np.cross(n_hat, u_hat)
    if np.dot(tri[1] - midpoint, v_hat) < 0:
        v_hat = -v_hat
    mapped = (midpoint
              + band_unit[:, 0, None] * (scale * u_hat)
              + band_unit[:, 1, None] * (scale * v_hat)
              + band_unit[:, 2, None] * (scale * n_hat))
    if not np.allclose(mapped[:3], tri, rtol=0.0, atol=2e-11):
        raise RuntimeError("Band boundary does not match equilateral rim")
    out_verts = list(verts_arr)
    out_faces = [list(f) for f in faces]
    ids = list(rim_ids) + list(range(len(out_verts), len(out_verts) + 6))
    out_verts.extend(mapped[3:])
    out_faces.extend([[ids[i] for i in f] for f in band_faces])
    return np.array(out_verts, dtype=float), out_faces


def _frustum_height(r_wide, r_narrow, k_wide):
    """Height of a right equilateral triangular frustum with wider-rim turning k_wide."""
    return (r_wide - r_narrow) * np.sqrt(3.0 / (4.0 * np.sin(0.5 * k_wide) ** 2) - 1.0)


def _immersed_record(label, vertices, faces, genus, construction, source, parameters=None):
    vertices = np.asarray(vertices, dtype=float)
    count = len(vertices)
    defect = 2.0 * np.pi * (2 - genus) / count
    result = {
        "name": f"immersed_nonorientable_g{genus}_v{count}_{label}",
        "vertices": vertices,
        "faces": [[int(i) for i in f] for f in faces],
        "orientable": False,
        "genus": int(genus),
        "expected_vertices": count,
        "expected_defect": float(defect),
        "construction": construction,
        "source": source,
    }
    if parameters is not None:
        result["parameters"] = parameters
    return result


def convex_core(genus):
    """Punctured S_g from Lemma 4.4 (lem:uniform-core), with equilateral holes of side 2."""
    if isinstance(genus, bool) or int(genus) != genus or genus < 3:
        raise ValueError("The convex core requires an integer genus >= 3")
    genus = int(genus)
    x = np.pi / (2.0 * genus)
    alpha = np.pi / 6.0 - np.pi / (3.0 * genus)
    rho = 1.0 / np.tan(x)
    q = rho - np.tan(alpha)
    h = np.sqrt(3.0 - np.tan(alpha) ** 2)
    sector = np.array([[q, 0.0, h], [rho, -1.0, 0.0], [rho, 1.0, 0.0]])
    vertices = np.vstack([
        sector @ _rotation(2.0 * np.pi * j / genus).T for j in range(genus)
    ])
    faces = [[3 * j for j in range(genus)],
             [i for j in range(genus) for i in (3 * j + 1, 3 * j + 2)]]
    holes = []
    for j in range(genus):
        following = (j + 1) % genus
        faces.append([3 * j, 3 * following, 3 * following + 1, 3 * j + 2])
        holes.append([3 * j, 3 * j + 1, 3 * j + 2])
    return vertices, faces, holes


def _attach_bands(vertices, faces, holes, band_vertices, band_faces):
    """Reuse seam indices exactly; put every band on the core's outer side."""
    band_unit = _normalise_band_rim(band_vertices)
    center = vertices.mean(axis=0)
    result_vertices = list(vertices)
    result_faces = [list(face) for face in faces]
    for hole in holes:
        triangle = vertices[hole]
        midpoint = triangle.mean(axis=0)
        u = triangle[0] - midpoint
        w = (triangle[1] - triangle[2]) / SQRT3
        scale = np.linalg.norm(u)
        normal = np.cross(u, w)
        normal /= np.linalg.norm(normal)
        if normal @ (midpoint - center) < 0:
            normal = -normal
        mapped = (midpoint + band_unit[:, 0, None] * u
                  + band_unit[:, 1, None] * w
                  + band_unit[:, 2, None] * (scale * normal))
        if not np.allclose(mapped[:3], triangle, rtol=0.0, atol=2e-12):
            raise RuntimeError("Band boundary does not match the core hole")
        if not np.all((mapped[3:] - midpoint) @ normal > 0):
            raise RuntimeError("Band is not on the outer side of the core")
        ids = list(hole) + list(range(len(result_vertices), len(result_vertices) + 6))
        result_vertices.extend(mapped[3:])
        result_faces.extend([[ids[i] for i in face] for face in band_faces])
    return np.array(result_vertices), result_faces


def build_immersed(genus, epsilon=0.01, band_model="current", h=None):
    """Build N_g: projective plane (9v), Klein bottle (15v), or S_g with g bands (9g v)."""
    if isinstance(genus, bool) or int(genus) != genus or genus < 1:
        raise ValueError("Non-orientable genus must be a positive integer")
    if band_model not in ("current", "legacy"):
        raise ValueError("band_model must be 'current' or 'legacy'")
    genus = int(genus)
    count = 9 if genus == 1 else 15 if genus == 2 else 9 * genus
    defect = 2.0 * np.pi * (2 - genus) / count

    band_vertices, band_faces, params = _get_band(defect, band_model=band_model, h=h, epsilon=epsilon)
    source = (
        "sections/band-realisation.tex (Appendix A: M(p, q, h)); "
        "sections/immersion.tex (Corollary 4.3, Lemma 4.4, Theorem 4.5)"
        if band_model == "current" else
        "Earlier alternative band M_alt(b, z, epsilon); "
        "sections/immersion.tex (Corollary 4.3, Lemma 4.4, Theorem 4.5)"
    )

    if genus == 1:
        vertices = band_vertices
        faces = band_faces + [[0, 1, 2]]
        construction = "Projective plane: M(2*pi/9) capped by its boundary triangle"
        label = "projective_plane"
    elif genus == 2:
        vertices = np.vstack([band_vertices, band_vertices[3:] * [1.0, 1.0, -1.0]])
        faces = band_faces + [[i if i < 3 else i + 6 for i in face] for face in band_faces]
        construction = "Flat Klein bottle: two copies of M(0) reflected across their common boundary"
        label = "klein_bottle"
    else:
        core_vertices, core_faces, holes = convex_core(genus)
        vertices, faces = _attach_bands(core_vertices, core_faces, holes, band_vertices, band_faces)
        construction = "Non-orientable surface N_g: convex core S_g with g immersed Möbius bands"
        label = "mobius_bands"

    error = float(np.max(np.abs(2.0 * np.pi - _angle_sums(vertices, faces) - defect)))
    if len(vertices) != count or error > 2e-10:
        raise RuntimeError(f"Closed immersion fails its count or defect check: {error}")
    return _immersed_record(label, vertices, faces, genus, construction, source, params)


def build_projective_spectrum(v, band_model="current"):
    """Proposition 4.9: immersed CCP on the projective plane for any v >= 9."""
    if isinstance(v, bool) or int(v) != v or v < 9:
        raise ValueError("Projective plane immersion requires integer v >= 9")
    v = int(v)
    if v == 9:
        return build_immersed(1, band_model=band_model)
    d = 2.0 * np.pi / v
    q, r = divmod(v - 9, 3)
    bv, bf, params = _get_band(d, band_model=band_model)
    verts = list(_normalise_band_rim(bv))
    faces = [f[:] for f in bf]
    cur_rim = [0, 1, 2]
    cur_r = 1.0
    cur_z = 0.0
    for j in range(1, q + 1):
        # Keep the last rim at radius 0.6 even for long stacks. The turning
        # determines the height for any strictly decreasing pair of radii.
        next_r = 1.0 - 0.4 * j / q
        hf = _frustum_height(cur_r, next_r, (j + 2) * d)
        cur_z -= hf
        next_rim = []
        for k in range(3):
            ang = 2.0 * np.pi * k / 3.0
            next_rim.append(len(verts))
            verts.append([next_r * np.cos(ang), next_r * np.sin(ang), cur_z])
        for k in range(3):
            kn = (k + 1) % 3
            faces.append([cur_rim[k], cur_rim[kn], next_rim[kn], next_rim[k]])
        cur_rim = next_rim
        cur_r = next_r

    c_turn = (q + 3) * d
    if r == 0:
        faces.append([cur_rim[0], cur_rim[2], cur_rim[1]])
    elif r == 1:
        apex_ang = (2.0 * np.pi - d) / 3.0
        l_edge = (0.5 * SQRT3 * cur_r) / np.sin(0.5 * apex_ang)
        hp = float(np.sqrt(max(0.0, l_edge**2 - cur_r**2)))
        apex = len(verts)
        verts.append([0.0, 0.0, cur_z - hp])
        for k in range(3):
            faces.append([cur_rim[k], cur_rim[(k + 1) % 3], apex])
    else:
        alpha = brentq(
            lambda al: 2.0 * al + np.arccos(1.0 - 0.5 * np.cos(al) ** 2) - (np.pi - c_turn),
            1e-11, np.pi / 3.0, xtol=1e-15,
        )
        beta = brentq(
            lambda be: be + np.arccos(0.5 * np.cos(be)) - (np.pi - c_turn),
            1e-11, np.pi / 3.0, xtol=1e-15,
        )
        pa, pb, pc = np.array(verts[cur_rim[0]]), np.array(verts[cur_rim[1]]), np.array(verts[cur_rim[2]])
        side_l = float(np.linalg.norm(pb - pa))
        ap_len = (side_l * np.sin(beta)) / np.sin(alpha + beta)
        t_frac = (ap_len * np.cos(alpha)) / side_l
        h_cap = ap_len * np.sin(alpha)
        p_pt = pa + t_frac * (pb - pa) + np.array([0.0, 0.0, -h_cap])
        q_pt = pa + t_frac * (pc - pa) + np.array([0.0, 0.0, -h_cap])
        p_id = len(verts); verts.append(p_pt.tolist())
        q_id = len(verts); verts.append(q_pt.tolist())
        faces.extend([
            [cur_rim[0], cur_rim[1], p_id],
            [cur_rim[0], p_id, q_id],
            [cur_rim[0], q_id, cur_rim[2]],
            [cur_rim[1], cur_rim[2], q_id, p_id],
        ])

    params = dict(params, q=q, r=r)
    return _immersed_record(
        "frustum_cap", verts, faces, 1,
        f"Projective plane: Möbius band with {q} frust{'um' if q == 1 else 'a'} and {r}-vertex cap",
        "sections/nonorientable-counts.tex: §4.3 Proposition 4.9 (Theorem 1.2(ii))",
        params,
    )


def build_face_crosscaps(genus, band_model="current"):
    """Corollary 4.6: N_g with 9(g-2) vertices for g >= 5 via face-interior crosscaps."""
    if isinstance(genus, bool) or int(genus) != genus or genus < 5:
        raise ValueError("Face-interior crosscap construction requires integer g >= 5")
    genus = int(genus)
    holes_count = genus - 4
    d = -2.0 * np.pi / 9.0
    base = build_orientable_spectrum(2, 18)
    verts = list(base["vertices"])
    faces = [f[:] for f in base["faces"]]

    # Pick the largest lateral rectangular face (4 vertices, vertical wall).
    rect_idx, best_area = None, -1.0
    for idx, f in enumerate(faces):
        if len(f) == 4:
            pts = np.array([verts[i] for i in f])
            if np.ptp(pts[:, 2]) > 1.0:
                area = float(np.linalg.norm(np.cross(pts[1] - pts[0], pts[3] - pts[0])))
                if area > best_area:
                    best_area = area
                    rect_idx = idx
    rect = faces[rect_idx]
    pts_rect = np.array([verts[i] for i in rect])
    c_rect = pts_rect.mean(axis=0)
    # Build orthonormal frame (u_horiz, v_vert, n_out) on the rectangle, pointing outward from base centroid.
    base_center = base["vertices"].mean(axis=0)
    v_vert = np.array([0.0, 0.0, 1.0])
    edge_horiz = pts_rect[1] - pts_rect[0]
    if abs(edge_horiz[2]) > 1e-8:
        edge_horiz = pts_rect[2] - pts_rect[1]
    horiz_span = float(np.linalg.norm(edge_horiz))
    vert_span = float(np.ptp(pts_rect[:, 2]))
    u_horiz = edge_horiz / horiz_span
    n_out = np.cross(u_horiz, v_vert)
    if np.dot(n_out, c_rect - base_center) < 0:
        n_out = -n_out
        u_horiz = -u_horiz

    # Place holes_count disjoint equilateral holes along the horizontal centreline of the rectangle.
    r_hole = min(0.28 * vert_span, 0.34 * horiz_span / holes_count)
    hole_ids_list = []
    for m in range(holes_count):
        x_off = 0.0 if holes_count == 1 else horiz_span * (-0.34 + 0.68 * m / (holes_count - 1))
        center_m = c_rect + x_off * u_horiz
        h_ids = []
        for k in range(3):
            ang = 2.0 * np.pi * k / 3.0
            h_ids.append(len(verts))
            verts.append(center_m + r_hole * (np.cos(ang) * u_horiz + np.sin(ang) * v_vert))
        hole_ids_list.append(h_ids)

    verts_arr = np.array(verts, dtype=float)
    punctured_tris = triangulate_face_with_holes(verts_arr, rect, hole_ids_list)
    new_faces = [f for idx, f in enumerate(faces) if idx != rect_idx] + punctured_tris
    bv, bf, params = _get_band(d, band_model=band_model, h=0.15 if band_model == "current" else None)
    for h_ids in hole_ids_list:
        verts_arr, new_faces = _attach_band_on_rim(verts_arr, new_faces, h_ids, n_out, bv, bf)

    params = dict(params, crosscap_holes=holes_count)
    return _immersed_record(
        "face_crosscaps", verts_arr, new_faces, genus,
        f"Face-interior crosscaps on an 18-vertex genus-two surface (9(g-2) = {len(verts_arr)} vertices)",
        "sections/immersion.tex: §4.2 Corollary 4.6 (Theorem 1.3); §5 Table 2",
        params,
    )


def build_mirror_drilling(genus):
    """Proposition 4.8: N_g with 3(g-2) vertices for even g >= 8 via mirror drilling."""
    if isinstance(genus, bool) or int(genus) != genus or genus < 8 or genus % 2 != 0:
        raise ValueError("Mirror drilling on Leopold's polyhedron requires an even integer g >= 8")
    genus = int(genus)
    k = (genus - 6) // 2
    verts = np.array(LEOPOLD_VERTICES, dtype=float)
    face_f_idx, face_g_idx = 0, 15  # F = v_1 v_2 v_3 ([0,1,2]), G = v_3 v_6 v_10 ([2,5,9])
    face_f = LEOPOLD_FACES[face_f_idx]
    face_g = LEOPOLD_FACES[face_g_idx]

    def sigma(pt):
        pt = np.asarray(pt, dtype=float)
        return np.stack([pt[..., 0], 1.0 - pt[..., 2], 1.0 - pt[..., 1]], axis=-1)

    n_f = np.array([-1.0, 1.0, 1.0]) / SQRT3
    d_vec = np.array([0.0, -1.0, -1.0]) / np.sqrt(2.0)
    d_prime = d_vec - np.dot(d_vec, n_f) * n_f
    c_val = float(np.linalg.norm(d_prime))
    e_axis = d_prime / c_val  # points from base midpoint of Delta towards apex
    e_perp = np.cross(n_f, e_axis)
    tan_t = (1.0 + 2.0 * c_val) / SQRT3
    v3 = verts[2]  # (-6, -1, 2)

    all_verts = list(verts)
    holes_f, holes_g, tunnels = [], [], []
    for m in range(k):
        tau = 1.4 if k == 1 else 0.8 + 1.4 * m / (k - 1)
        center = v3 + tau * np.array([1.0, 1.0, 0.0])
        h_tri = min(0.32, 0.45 / k)
        half_base = h_tri * tan_t
        apex = center + (2.0 / 3.0) * h_tri * e_axis
        b_left = center - (1.0 / 3.0) * h_tri * e_axis + half_base * e_perp
        b_right = center - (1.0 / 3.0) * h_tri * e_axis - half_base * e_perp
        tri_f = [apex, b_left, b_right]
        tri_g = [sigma(pt) for pt in tri_f]
        ids_f = list(range(len(all_verts), len(all_verts) + 3))
        all_verts.extend(tri_f)
        ids_g = list(range(len(all_verts), len(all_verts) + 3))
        all_verts.extend(tri_g)
        holes_f.append(ids_f)
        holes_g.append(ids_g)
        for j in range(3):
            jn = (j + 1) % 3
            tunnels.append([ids_f[j], ids_f[jn], ids_g[jn], ids_g[j]])

    nv = np.array(all_verts, dtype=float)
    tris_f = triangulate_face_with_holes(nv, face_f, holes_f)
    tris_g = triangulate_face_with_holes(nv, face_g, holes_g)
    retained = [f[:] for idx, f in enumerate(LEOPOLD_FACES) if idx not in (face_f_idx, face_g_idx)]
    return _immersed_record(
        "mirror_drilling", nv, retained + tris_f + tris_g + tunnels, genus,
        f"Mirror drilling on Leopold's polyhedron ({k} oblique triangular tunnel{'s' if k != 1 else ''}, 3(g-2) vertices)",
        "sections/immersion.tex: §4.2 Lemma 4.7, Proposition 4.8, Figure 6 (Theorem 1.3)",
        {"base_genus": 3, "oblique_tunnels": k, "c": c_val, "tan_t": float(tan_t)},
    )


def build_nonorientable_spectrum(genus, v, band_model="current", construction_id=None, source_note=None):
    """Proof of Theorem 1.2(ii) (§4.3, Figures 7–8): N_g for g >= 3 and v >= max{8m+11b+2, 10(g-2)}."""
    if isinstance(genus, bool) or int(genus) != genus or genus < 3:
        raise ValueError("Non-orientable spectrum builder requires integer genus >= 3")
    genus = int(genus)
    b = 1 if genus % 2 == 1 else 2
    m = (genus - b) // 2
    min_v = max(8 * m + 11 * b + 2, 10 * (genus - 2))
    if isinstance(v, bool) or int(v) != v or v < min_v:
        raise ValueError(f"Section 4.3 spectrum proof requires integer v >= {min_v} for genus {genus}")
    v = int(v)

    parity = (v - 8 * m - 11 * b) % 2
    eta = 1 if (parity == 1 and m >= 2) else 0
    big_r = 1 if (parity == 1 and m == 1) else 0
    k_total = (v - 8 * m - 11 * b - eta - 3 * big_r) // 2

    s = 2.0 * np.pi * (genus - 2) / v
    d = -s
    a_win = 0.5 * s
    odd_pars = solve_odd_window(a_win) if eta else None
    odd_width = 2.0 / odd_pars["h"] if eta else None

    def pyr_params(r_flag):
        c_val = np.pi / 6.0 + 0.25 * (3 + r_flag) * d
        w_val = 4.0 * np.sin(np.pi / 3.0 - c_val)
        return c_val, w_val, 5.0 * c_val, c_val + d, 6.0 * c_val + d

    # Remaining m - 1 windows placed on the apex replacement path (base of T gets 1 ordinary window).
    rem_windows = []
    for idx in range(m - 1):
        is_odd = bool(eta and idx == 0)
        phi = 2.25 * s if is_odd else 2.0 * s
        n_i = 0
        while 2.0 * (np.pi - phi) - n_i * s >= np.pi - 1e-12:
            n_i += 1
        rem_windows.append({
            "odd": is_odd,
            "phi": phi,
            "n": n_i,
            "psi": 2.0 * (np.pi - phi) - n_i * s,
            "width": odd_width if is_odd else 2.0,
        })

    n_sum = sum(w["n"] for w in rem_windows)
    pyr_list = [1 if (big_r and idx == 0) else 0 for idx in range(b)]

    # Build the sequence of elementary edge/turn tokens along the apex-replacement path (total turn 4s).
    # Each token is either:
    #   ("turn_only", turn_angle, step_len_after)
    #   ("special_edge", kind, r_flag_or_odd, turn_before, edge_len, turn_after, step_len_after)
    short_step = 0.65
    bridge_step = 1.4
    tokens = []

    if n_sum > k_total:
        # Special case (g, v) = (6, 40): m=2, b=2, K=1, n_1=2, 2*F_0 = -s replaces one -s turn of window arc!
        w_sp = rem_windows[0]
        c0, w0, t_a, t_b, _ = pyr_params(0)
        # Window arc has n=2 (p=1, q=1): replace the first -s corner by the two joined pyramid arcs!
        tokens.append(("special_edge", "pyramid", 0, t_a, w0, t_b, 0.8))
        tokens.append(("special_edge", "pyramid", 0, t_a, w0, t_b, 0.8))
        tokens.append(("special_edge", "window", w_sp["odd"], np.pi - w_sp["phi"], w_sp["width"], np.pi - w_sp["phi"], short_step))
        tokens.append(("turn_only", -s, 0.0))
    else:
        rem_k = k_total - n_sum
        # Interleave positive features (window arcs and pyramids) with the rem_k chain turns of -s.
        pos_features = [("pyramid", r_f) for r_f in pyr_list] + [("window_arc", w_sp) for w_sp in rem_windows]
        gaps = max(1, len(pos_features) - 1)
        # When len(pos_features) >= 2 (e.g. Figure 8: b=2, m=1 -> 2 pyramids with K=7 chain vertices between them!),
        # put chain vertices in the interior gaps between features just like Figure 8!
        if len(pos_features) >= 2:
            base_c, extra_c = divmod(rem_k, gaps)
            for idx_f, (f_kind, f_data) in enumerate(pos_features):
                if f_kind == "pyramid":
                    _, w_len, t_a, t_b, _ = pyr_params(f_data)
                    tokens.append(("special_edge", "pyramid", f_data, t_a, w_len, t_b, short_step if rem_k else bridge_step))
                else:
                    p_i = f_data["n"] // 2
                    q_i = f_data["n"] - p_i
                    for _ in range(q_i):
                        tokens.append(("turn_only", -s, short_step))
                    tokens.append(("special_edge", "window", f_data["odd"], np.pi - f_data["phi"], f_data["width"], np.pi - f_data["phi"], short_step))
                    for _ in range(p_i):
                        tokens.append(("turn_only", -s, short_step))
                if idx_f < gaps:
                    cnt = base_c + (1 if idx_f < extra_c else 0)
                    for _ in range(cnt):
                        tokens.append(("turn_only", -s, short_step))
        else:
            # Single pyramid (m=1, b=1): split rem_k chain vertices symmetrically before and after the pyramid!
            q_before = rem_k // 2
            p_after = rem_k - q_before
            _, w_len, t_a, t_b, _ = pyr_params(pyr_list[0])
            for _ in range(q_before):
                tokens.append(("turn_only", -s, short_step))
            tokens.append(("special_edge", "pyramid", pyr_list[0], t_a, w_len, t_b, short_step))
            for _ in range(p_after):
                tokens.append(("turn_only", -s, short_step))

    # Walk tokens starting from incoming leg direction (pi - 2s) of isosceles triangle T (base angles 2s).
    dir_cur = np.pi - 2.0 * s
    pts = [np.array([0.0, 0.0])]
    edge_roles = {}  # edge index within apex path -> ("window", is_odd) or ("pyramid", r_flag)

    def advance(step_l):
        pts.append(pts[-1] + step_l * np.array([np.cos(dir_cur), np.sin(dir_cur)]))

    for idx_tok, tok in enumerate(tokens):
        is_last = idx_tok == len(tokens) - 1
        if tok[0] == "turn_only":
            _, t_ang, step_after = tok
            dir_cur += t_ang
            if not is_last:
                advance(step_after if step_after > 0 else short_step)
        else:
            _, s_kind, flag, t_before, e_len, t_after, step_after = tok
            # NOTE: In Figure 7(b) (sections/nonorientable-counts.tex lines 115-118),
            # AB is directed with the base polygon interior on its LEFT: turn at A is 5c and turn at B is c+d!
            # Since we walk the base polygon CCW (interior on the LEFT!), we hit A FIRST (turn 5c),
            # traverse edge AB of length w_r, and hit B SECOND (turn c+d)!
            dir_cur += t_before
            e_idx = len(pts) - 1
            edge_roles[e_idx] = (s_kind, flag)
            advance(e_len)
            dir_cur += t_after
            if not is_last:
                advance(step_after if step_after > 0 else bridge_step)

    # Verify total turn equals 4s (outgoing leg direction pi + 2s)!
    if not np.isclose(dir_cur, np.pi + 2.0 * s, rtol=0, atol=1e-10):
        raise RuntimeError(f"Apex path turn mismatch: got {dir_cur - (np.pi - 2*s)}, expected {4*s}")

    def _try_close_apex_path(path_pts, path_roles, guard_pts=()):
        delta_xy = path_pts[-1] - path_pts[0]
        sin2s, cos2s = np.sin(2.0 * s), np.cos(2.0 * s)
        all_pts = list(path_pts) + list(guard_pts)
        diam = max((float(np.linalg.norm(p - path_pts[0])) for p in all_pts), default=1.0)
        clearance_rate = max(1e-3, sin2s - max(0.0, cos2s) * np.tan(a_win))
        s_r_start = max(1.0, -delta_xy[1] / sin2s + 1.0)
        if guard_pts:
            s_r_start = max(s_r_start, (1.4 * diam + 2.0) / clearance_rate)
        s_r = s_r_start
        for attempt in range(40):
            s_l = s_r + delta_xy[1] / sin2s
            base_len = (s_r + s_l) * cos2s - delta_xy[0]
            if s_l > 0.5 and base_len > max(3.2, 2.0 * np.sin(a_win)):
                b_left = np.array([-0.5 * base_len, 0.0])
                b_right = np.array([0.5 * base_len, 0.0])
                off = b_right + s_r * np.array([np.cos(np.pi - 2.0 * s), np.sin(np.pi - 2.0 * s)])
                poly = np.array([b_left, b_right] + [off + p for p in path_pts])
                if _is_simple_polygon_2d(poly):
                    win_map = {0: "ordinary"}
                    pyr_map = {}
                    for e_off, (rk, rf) in path_roles.items():
                        if rk == "window":
                            win_map[2 + e_off] = "odd" if rf else "ordinary"
                        else:
                            pyr_map[2 + e_off] = rf
                    try:
                        verts3d, faces3d, attach_list = _extrude_prism_windows_and_pyramids(
                            poly, 1.0, a_win, d, win_map, pyr_map, odd_pars
                        )
                        top_2d = verts3d[faces3d[0], :2]
                        if _is_simple_polygon_2d(top_2d):
                            triangulate_face(verts3d, faces3d[0])
                            center_xy = poly.mean(axis=0)
                            verts3d[:, 0] -= center_xy[0]
                            verts3d[:, 1] -= center_xy[1]
                            bv, bf, params = _get_band(d, band_model=band_model)
                            for rim_ids, n_out in attach_list:
                                verts3d, faces3d = _attach_band_on_rim(verts3d, faces3d, rim_ids, n_out, bv, bf)
                            cid = construction_id or ("crosscap_base" if (genus == 4 and v == 44) else "window_pyramid")
                            src = source_note or "sections/nonorientable-counts.tex: §4.3 Figures 7–8, Theorem 1.2(ii)"
                            params = dict(params, m=m, b=b, K=k_total, eta=eta, R=big_r)
                            return _immersed_record(
                                cid, verts3d, faces3d, genus,
                                f"Prism with {m} window{'s' if m != 1 else ''} and {b} lateral pyramid-band crosscap{'s' if b != 1 else ''} ({v} vertices)",
                                src, params,
                            )
                    except ValueError:
                        pass
            s_r = s_r * 1.25 if guard_pts else (s_r + 1.2)
        return None

    compact_rec = _try_close_apex_path(pts, edge_roles)
    if compact_rec is not None:
        return compact_rec

    # Exact constructive fallback via Lemma 2.5 (projection-separated arc joins) and Lemma 3.6 (scaled window arcs).
    l25_pts, l25_roles, l25_guard = _build_lemma25_apex_path(s, d, a_win, pyr_params, pyr_list, rem_windows, k_total, n_sum)
    exact_rec = _try_close_apex_path(l25_pts, l25_roles, l25_guard)
    if exact_rec is not None:
        return exact_rec
    raise RuntimeError(f"Could not close simple base polygon for N_{genus}, v={v}")


def _is_simple_polygon_2d(poly):
    """Check whether a closed 2D polygon has strictly positive signed area and no non-adjacent edge intersections."""
    pts = np.asarray(poly, dtype=float)
    n = len(pts)
    if n < 3:
        return False
    area2 = 0.0
    for i in range(n):
        j = (i + 1) % n
        area2 += pts[i, 0] * pts[j, 1] - pts[j, 0] * pts[i, 1]
    if area2 <= 1e-9:
        return False

    def _orient(a, b, c):
        return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0])

    def _on_seg(a, b, p, eps=1e-9):
        return (
            min(a[0], b[0]) - eps <= p[0] <= max(a[0], b[0]) + eps
            and min(a[1], b[1]) - eps <= p[1] <= max(a[1], b[1]) + eps
        )

    eps = 1e-9
    for i in range(n):
        a1, a2 = pts[i], pts[(i + 1) % n]
        if np.linalg.norm(a2 - a1) <= eps:
            return False
        for j in range(i + 2, n):
            if i == 0 and j == n - 1:
                continue
            b1, b2 = pts[j], pts[(j + 1) % n]
            o1, o2 = _orient(a1, a2, b1), _orient(a1, a2, b2)
            o3, o4 = _orient(b1, b2, a1), _orient(b1, b2, a2)
            if ((o1 > eps and o2 < -eps) or (o1 < -eps and o2 > eps)) and (
                (o3 > eps and o4 < -eps) or (o3 < -eps and o4 > eps)
            ):
                return False
            if abs(o1) <= eps and _on_seg(a1, a2, b1):
                return False
            if abs(o2) <= eps and _on_seg(a1, a2, b2):
                return False
            if abs(o3) <= eps and _on_seg(b1, b2, a1):
                return False
            if abs(o4) <= eps and _on_seg(b1, b2, a2):
                return False
    return True


def _build_lemma25_apex_path(s, d, a_win, pyr_params, pyr_list, rem_windows, k_total, n_sum):
    """Constructive Lemma 2.5 + Lemma 3.6 apex-replacement path of total turn 4s."""
    def rot2(pt, ang):
        ca, sa = np.cos(ang), np.sin(ang)
        return np.array([pt[0] * ca - pt[1] * sa, pt[0] * sa + pt[1] * ca])

    def join_two(arc_a, arc_b, min_step=0.55, margin=0.55):
        a_end = arc_a["pts"][-1]
        a_rot = -arc_a["out_dir"]
        a_pts = [rot2(p - a_end, a_rot) for p in arc_a["pts"]]
        a_guard = [rot2(p - a_end, a_rot) for p in arc_a["guard"]]
        alpha = arc_a["turn"]

        b_start = arc_b["pts"][0]
        b_rot = -arc_b["in_dir"]
        b_pts = [rot2(p - b_start, b_rot) for p in arc_b["pts"]]
        b_guard = [rot2(p - b_start, b_rot) for p in arc_b["guard"]]
        beta = arc_b["turn"]

        lo = min(-alpha, 0.0, beta)
        hi = max(-alpha, 0.0, beta)
        mu = 0.5 * (lo + hi)
        e_mu = np.array([np.cos(mu), np.sin(mu)])
        max_a = max(float(np.dot(p, e_mu)) for p in (a_pts + a_guard))
        min_b = min(float(np.dot(p, e_mu)) for p in (b_pts + b_guard))
        join_len = max(min_step, (max_a - min_b + margin) / np.cos(mu))
        shift = np.array([join_len, 0.0])
        off = len(a_pts)
        roles = list(arc_a["roles"]) + [(idx + off, rk, rf) for (idx, rk, rf) in arc_b["roles"]]
        return {
            "pts": a_pts + [p + shift for p in b_pts],
            "guard": a_guard + [p + shift for p in b_guard],
            "in_dir": -alpha,
            "out_dir": beta,
            "turn": alpha + beta,
            "roles": roles,
        }

    def make_turn_arc(ang):
        return {"pts": [np.array([0.0, 0.0])], "guard": [], "in_dir": 0.0, "out_dir": ang, "turn": ang, "roles": []}

    def make_pyramid_arc(r_flag):
        _, w_len, t_a, t_b, f_turn = pyr_params(r_flag)
        pa = np.array([0.0, 0.0])
        pb = np.array([w_len * np.cos(t_a), w_len * np.sin(t_a)])
        alt_q = np.sqrt(max(0.0, 3.0 - 0.25 * w_len * w_len))
        n_right = np.array([np.sin(t_a), -np.cos(t_a)])
        q_xy = 0.5 * (pa + pb) + alt_q * n_right
        return {
            "pts": [pa, pb],
            "guard": [q_xy],
            "in_dir": 0.0,
            "out_dir": f_turn,
            "turn": f_turn,
            "roles": [(0, "pyramid", r_flag)],
        }

    def make_window_arc(w_sp):
        phi = w_sp["phi"]
        p_i = w_sp["n"] // 2
        q_i = w_sp["n"] - p_i
        # Left chain ending at A=(0,0) with out_dir=0
        pts_l = [np.array([0.0, 0.0])]
        for j in range(q_i):
            ang_back = phi + j * s
            pts_l.append(pts_l[-1] + np.array([np.cos(ang_back), np.sin(ang_back)]))
        pts_l.reverse()
        turn_l = np.pi - phi - q_i * s
        arc_l = {"pts": pts_l, "guard": [], "in_dir": -turn_l, "out_dir": 0.0, "turn": turn_l, "roles": []}

        # Right chain starting at B=(0,0) with in_dir=0
        pts_r = [np.array([0.0, 0.0])]
        for j in range(p_i):
            ang_fwd = np.pi - phi - j * s
            pts_r.append(pts_r[-1] + np.array([np.cos(ang_fwd), np.sin(ang_fwd)]))
        turn_r = np.pi - phi - p_i * s
        arc_r = {"pts": pts_r, "guard": [], "in_dir": 0.0, "out_dir": turn_r, "turn": turn_r, "roles": []}

        joined = join_two(arc_l, arc_r, min_step=2.5, margin=0.8)
        raw_ab = float(np.linalg.norm(joined["pts"][q_i + 1] - joined["pts"][q_i]))
        sc = w_sp["width"] / raw_ab
        s_pts = [p * sc for p in joined["pts"]]
        open_ang = 2.0 * a_win if w_sp["odd"] else a_win
        pa, pb = s_pts[q_i], s_pts[q_i + 1]
        u_ab = (pb - pa) / w_sp["width"]
        n_left = np.array([-u_ab[1], u_ab[0]])
        apex_c = 0.5 * (pa + pb) + 0.5 * w_sp["width"] * np.tan(open_ang) * n_left
        return {
            "pts": s_pts,
            "guard": [apex_c],
            "in_dir": joined["in_dir"],
            "out_dir": joined["out_dir"],
            "turn": joined["turn"],
            "roles": [(q_i, "window", w_sp["odd"])],
        }

    arcs = []
    if n_sum > k_total:
        w_sp = rem_windows[0]
        p_join = join_two(make_pyramid_arc(0), make_pyramid_arc(0))
        # w_sp has n=2 (q_i=1, p_i=1); p_join replaces one -s turn!
        arcs = [p_join, make_window_arc({**w_sp, "n": 1})]
    else:
        rem_k = k_total - n_sum
        pos_arcs = [make_pyramid_arc(rf) for rf in pyr_list] + [make_window_arc(ws) for ws in rem_windows]
        if len(pos_arcs) >= 2:
            gaps = len(pos_arcs) - 1
            base_c, extra_c = divmod(rem_k, gaps)
            for idx_f, p_arc in enumerate(pos_arcs):
                arcs.append(p_arc)
                if idx_f < gaps:
                    cnt = base_c + (1 if idx_f < extra_c else 0)
                    for _ in range(cnt):
                        arcs.append(make_turn_arc(-s))
        else:
            q_before = rem_k // 2
            p_after = rem_k - q_before
            for _ in range(q_before):
                arcs.append(make_turn_arc(-s))
            arcs.append(pos_arcs[0])
            for _ in range(p_after):
                arcs.append(make_turn_arc(-s))

    while len(arcs) > 1:
        pick = 0
        for idx in range(len(arcs) - 1):
            if arcs[idx]["turn"] * arcs[idx + 1]["turn"] <= 1e-12:
                pick = idx
                break
        merged = join_two(arcs[pick], arcs[pick + 1], min_step=0.55, margin=0.55)
        arcs[pick : pick + 2] = [merged]

    fin = arcs[0]
    rot_fin = (np.pi - 2.0 * s) - fin["in_dir"]
    p0 = fin["pts"][0]
    out_pts = [rot2(p - p0, rot_fin) for p in fin["pts"]]
    out_guard = [rot2(p - p0, rot_fin) for p in fin["guard"]]
    role_map = {idx: (rk, rf) for (idx, rk, rf) in fin["roles"]}
    return out_pts, role_map, out_guard



def _extrude_prism_windows_and_pyramids(poly_2d, half_height, a_win, d_band, win_map, pyr_map, odd_pars=None):
    """Right prism of half-height 1 carrying both windows and lateral pyramids (+ optional R=1 frustum)."""
    poly = np.asarray(poly_2d, dtype=float)
    n = len(poly)
    h = float(half_height)
    verts = [[p[0], p[1], z] for z in (h, -h) for p in poly]
    top_cap, bot_cap, side_faces = [], [], []
    attach_list = []

    for i in range(n):
        j = (i + 1) % n
        top_cap.append(i)
        bot_cap.append(n + i)
        if i in win_map:
            kind = win_map[i]
            pa, pb = poly[i], poly[j]
            length = float(np.linalg.norm(pb - pa))
            if kind == "ordinary":
                if length <= h * np.sin(a_win):
                    raise ValueError("Window side too short")
                ux, uy = (pb - pa) / length
                nx, ny = -uy, ux
                s_ratio = (h * np.sin(a_win)) / length
                c_xy = 0.5 * (pa + pb) + 0.5 * length * np.tan(a_win) * np.array([nx, ny])
                wa_xy = pa + s_ratio * (c_xy - pa)
                wb_xy = pb + s_ratio * (c_xy - pb)
                ct = len(verts); verts.append([c_xy[0], c_xy[1], h])
                cb = len(verts); verts.append([c_xy[0], c_xy[1], -h])
                wa = len(verts); verts.append([wa_xy[0], wa_xy[1], 0.0])
                wb = len(verts); verts.append([wb_xy[0], wb_xy[1], 0.0])
                top_cap.append(ct); bot_cap.append(cb)
                side_faces.extend([
                    [i, ct, cb, n + i, wa],
                    [j, ct, cb, n + j, wb],
                    [i, j, wb, wa],
                    [n + i, n + j, wb, wa],
                    [i, n + i, n + j, j],
                ])
            else:
                pars = odd_pars if odd_pars is not None else solve_odd_window(a_win)
                scale = length / 2.0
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
                top_cap.append(ct); bot_cap.append(cb)
                side_faces.extend([
                    [i, n + i, n + j, j],
                    [i, j, v2, v1],
                    [n + i, n + j, v2, v1],
                    [ct, i, v1], [ct, v1, w_id], [ct, w_id, v2], [ct, v2, j],
                    [cb, v1, n + i], [cb, w_id, v1], [cb, v2, w_id], [cb, n + j, v2],
                ])
        elif i in pyr_map:
            r_flag = pyr_map[i]
            pa, pb = poly[i], poly[j]
            w_len = float(np.linalg.norm(pb - pa))
            ux, uy = (pb - pa) / w_len
            out_x, out_y = uy, -ux  # exterior of CCW polygon
            p_pyr = float(np.sqrt(3.0 - 0.25 * w_len**2))
            q_id = len(verts)
            verts.append([0.5 * (pa[0] + pb[0]) + p_pyr * out_x, 0.5 * (pa[1] + pb[1]) + p_pyr * out_y, 0.0])
            # Keep top, bottom, and B-end equilateral face; replace A-end equilateral face [i, n+i, q_id].
            side_faces.extend([[i, j, q_id], [n + j, n + i, q_id], [j, n + j, q_id]])
            tri_ids = [i, n + i, q_id]
            tri_pts = np.array([verts[idx] for idx in tri_ids])
            mid_t = tri_pts.mean(axis=0)
            n_tri = np.cross(tri_pts[1] - tri_pts[0], tri_pts[2] - tri_pts[0])
            n_tri /= np.linalg.norm(n_tri)
            if np.dot(n_tri, np.array([pb[0], pb[1], 0.0]) - mid_t) > 0:
                n_tri = -n_tri
            if r_flag == 1:
                u_t = tri_pts[0] - mid_t
                r_tri = float(np.linalg.norm(u_t))
                u_hat = u_t / r_tri
                v_hat = np.cross(n_tri, u_hat)
                if np.dot(tri_pts[1] - mid_t, v_hat) < 0:
                    v_hat = -v_hat
                r_narrow = 0.65 * r_tri
                hf = _frustum_height(r_tri, r_narrow, -3.0 * d_band)
                n_ids = []
                for k in range(3):
                    ang = 2.0 * np.pi * k / 3.0
                    pt = mid_t + hf * n_tri + r_narrow * (np.cos(ang) * u_hat + np.sin(ang) * v_hat)
                    n_ids.append(len(verts))
                    verts.append(pt.tolist())
                for k in range(3):
                    kn = (k + 1) % 3
                    side_faces.append([tri_ids[k], tri_ids[kn], n_ids[kn], n_ids[k]])
                attach_list.append((n_ids, n_tri))
            else:
                attach_list.append((tri_ids, n_tri))
        else:
            side_faces.append([i, n + i, n + j, j])

    return np.array(verts, dtype=float), [top_cap, list(reversed(bot_cap))] + side_faces, attach_list


def build_fig8_g4_v44(band_model="current"):
    """Exact Figure 8 model (N_4, v = 44, m = 1, b = 2, K = 7) matching fig/crosscap-base.tex."""
    return build_nonorientable_spectrum(
        4, 44, band_model=band_model, construction_id="crosscap_base",
        source_note="sections/nonorientable-counts.tex: §4.3 Figure 8, Theorem 1.2(ii)",
    )


def build_table2_n3_v17(band_model="current"):
    """§5 Table 2 (†): 17-vertex immersed N_3 (triangular prism + window + pyramid & band)."""
    d = -2.0 * np.pi / 17.0
    turns = [np.pi * x / 51.0 for x in (20, 43, 39)]
    int_angles = [np.pi - e for e in turns]
    w_ab = 4.0 * np.sin(np.pi / 6.0 - 0.75 * d)
    len_bc = w_ab * np.sin(int_angles[0]) / np.sin(int_angles[2])
    pa = np.array([0.0, 0.0])
    pb = np.array([w_ab, 0.0])
    pc = pb + len_bc * np.array([np.cos(turns[1]), np.sin(turns[1])])
    poly = np.array([pa, pb, pc])
    poly -= poly.mean(axis=0)
    verts3d, faces3d, attach_list = _extrude_prism_windows_and_pyramids(
        poly, 1.0, -0.5 * d, d, {1: "ordinary"}, {0: 0}
    )
    h_pref = 0.25 if band_model == "current" else None
    bv, bf, params = _get_band(d, band_model=band_model, h=h_pref)
    for rim_ids, n_out in attach_list:
        verts3d, faces3d = _attach_band_on_rim(verts3d, faces3d, rim_ids, n_out, bv, bf)
    params = dict(params, base_turns_pi_over_51=[20, 43, 39])
    return _immersed_record(
        "triangular_prism", verts3d, faces3d, 3,
        "Triangular prism with one window and one lateral pyramid-band crosscap (17 vertices)",
        "sections/vertex-bounds.tex: §5 Table 2 (†); scripts/check_vertex_bound_seams.py",
        params,
    )


def build_table2_n4_v24():
    """§5 Table 2 (†): 24-vertex immersed N_4 (certified with reflected M_alt across symmetry plane H)."""
    d = -np.pi / 6.0
    turns = [np.pi * x / 24.0 for x in (14, 17, 17)]
    int_angles = [np.pi - e for e in turns]
    w_ab = 4.0 * np.sin(np.pi / 6.0 - 0.75 * d)
    half_a = 0.5 * int_angles[0]
    poly = np.array([
        [0.0, 0.0],
        [w_ab * np.cos(-half_a), w_ab * np.sin(-half_a)],
        [w_ab * np.cos(half_a), w_ab * np.sin(half_a)],
    ])
    verts = [[p[0], p[1], z] for z in (1.0, -1.0) for p in poly]
    top_cap, bot_cap = [0, 1], [3, 4]

    # Window W(pi/12) on side BC (1 -> 2)
    pa, pb = poly[1], poly[2]
    length = float(np.linalg.norm(pb - pa))
    u_xy = (pb - pa) / length
    n_in = np.array([-u_xy[1], u_xy[0]])
    a_win = -0.5 * d
    s_ratio = np.sin(a_win) / length
    c_ap = 0.5 * (pa + pb) + 0.5 * length * np.tan(a_win) * n_in
    wa, wb = pa + s_ratio * (c_ap - pa), pb + s_ratio * (c_ap - pb)
    ct = len(verts); verts.append([c_ap[0], c_ap[1], 1.0])
    cb = len(verts); verts.append([c_ap[0], c_ap[1], -1.0])
    wa_id = len(verts); verts.append([wa[0], wa[1], 0.0])
    wb_id = len(verts); verts.append([wb[0], wb[1], 0.0])
    top_cap.extend([ct, 2])
    bot_cap.extend([cb, 5])
    faces = [
        top_cap, list(reversed(bot_cap)),
        [1, ct, cb, 4, wa_id], [2, ct, cb, 5, wb_id],
        [1, 2, wb_id, wa_id], [4, 5, wb_id, wa_id], [1, 4, 5, 2],
    ]

    # Reflected lateral pyramids on AB (0 -> 1) and CA (2 -> 0) across symmetry plane H (y = 0)
    u01 = (poly[1] - poly[0]) / w_ab
    out01 = np.array([u01[1], -u01[0]])
    p_pyr = float(np.sqrt(3.0 - 0.25 * w_ab**2))
    q1 = np.array([0.5 * (poly[0][0] + poly[1][0]) + p_pyr * out01[0],
                   0.5 * (poly[0][1] + poly[1][1]) + p_pyr * out01[1], 0.0])
    q1_id = len(verts); verts.append(q1.tolist())
    q2_id = len(verts); verts.append([q1[0], -q1[1], 0.0])
    faces.extend([
        [0, 1, q1_id], [4, 3, q1_id], [1, 4, q1_id],
        [2, 0, q2_id], [3, 5, q2_id], [2, 5, q2_id],
    ])

    b_val, z_val, eps_val = solve_band_legacy(d, epsilon=1e-5)
    bv, bf = mobius_band_legacy(b_val, z_val, eps_val)
    rim1 = [q1_id, 0, 3]  # Put Q first so shared vertical edge A+A- lies at X = -1/2 in M_alt frame
    tri1 = np.array([verts[idx] for idx in rim1])
    mid1 = tri1.mean(axis=0)
    u_hat = tri1[0] - mid1
    r_rim = float(np.linalg.norm(u_hat))
    u_hat /= r_rim
    nt = np.cross(tri1[1] - tri1[0], tri1[2] - tri1[0])
    nt /= np.linalg.norm(nt)
    if np.dot(nt, np.array([poly[1][0], poly[1][1], 0.0]) - mid1) > 0:
        nt = -nt
    v_hat = np.cross(nt, u_hat)
    if np.dot(tri1[1] - mid1, v_hat) < 0:
        v_hat = -v_hat

    ids1 = list(rim1)
    for k in range(3, 9):
        pt = bv[k]
        mapped = mid1 + r_rim * (pt[0] * u_hat + pt[1] * v_hat + pt[2] * nt)
        ids1.append(len(verts))
        verts.append(mapped.tolist())
    ids2 = [q2_id, 0, 3]
    for vid in ids1[3:]:
        p_orig = verts[vid]
        ids2.append(len(verts))
        verts.append([p_orig[0], -p_orig[1], p_orig[2]])
    for f_band in bf:
        faces.append([ids1[i] for i in f_band])
        faces.append([ids2[i] for i in f_band])

    verts_arr = np.array(verts, dtype=float)
    verts_arr[:, 0] -= poly[:, 0].mean()
    return _immersed_record(
        "triangular_prism", verts_arr, faces, 4,
        "Symmetric triangular prism with one window and two reflected pyramid-band crosscaps (24 vertices)",
        "sections/vertex-bounds.tex: §5 Table 2 (†); scripts/check_vertex_bound_seams.py",
        {"band_model": "legacy", "b": b_val, "z": z_val, "epsilon": eps_val,
         "base_turns_pi_over_24": [14, 17, 17]},
    )


def build_table2_n6_v32():
    """§5 Table 2 (†): 32-vertex immersed N_6 via an oblique reflected polar octagonal tunnel."""
    base16 = build_windows(2)
    v16 = np.asarray(base16["vertices"], dtype=float)
    f16 = [f[:] for f in base16["faces"]]
    v_ang = np.pi / 8.0
    y_wall = 0.5
    x_wall = 1.0 - np.tan(v_ang) * (1.0 - y_wall)
    p1 = np.array([x_wall, y_wall, 0.25])
    step = (1.0 - x_wall) / (1.0 + np.cos(v_ang))
    p2 = p1 + step * np.array([1.0 + np.cos(v_ang), -np.sin(v_ang), 0.0])
    m_norm = np.array([np.cos(0.5 * v_ang), -np.sin(0.5 * v_ang), 0.0])
    m_mid = 0.5 * (p1 + p2)

    def sigma6(pt):
        pt = np.asarray(pt, dtype=float)
        return pt - 2.0 * np.dot(pt - m_mid, m_norm) * m_norm

    n_f = np.array([np.cos(v_ang), -np.sin(v_ang), 0.0])
    d_dir = (p2 - p1) / np.linalg.norm(p2 - p1)
    d_prime = d_dir - np.dot(d_dir, n_f) * n_f
    c_val = float(np.linalg.norm(d_prime))
    e1 = d_prime / c_val
    e2 = np.cross(n_f, e1)

    phis = [
        brentq(lambda ph, tgt=-0.5 * np.pi + 2.0 * np.pi * k / 8.0: ph + np.arccos(c_val * np.cos(ph)) - tgt,
               -2.0 * np.pi, 2.0 * np.pi, xtol=1e-15)
        for k in range(8)
    ]
    r_oct = 0.06
    oct2d = []
    for k in range(8):
        ph_prev, ph_cur = phis[(k - 1) % 8], phis[k]
        n_prev = np.array([np.sin(ph_prev), -np.cos(ph_prev)])
        n_cur = np.array([np.sin(ph_cur), -np.cos(ph_cur)])
        oct2d.append(np.linalg.solve(np.vstack([n_prev, n_cur]), [r_oct, r_oct]))

    v_all = list(v16)
    ids_f = []
    for pt2 in oct2d:
        ids_f.append(len(v_all))
        v_all.append(p1 + pt2[0] * e1 + pt2[1] * e2)
    ids_g = []
    for idx in ids_f:
        ids_g.append(len(v_all))
        v_all.append(sigma6(v_all[idx]))
    v_arr = np.array(v_all, dtype=float)
    tris_f = triangulate_face_with_holes(v_arr, f16[3], [ids_f])
    tris_g = triangulate_face_with_holes(v_arr, f16[6], [ids_g])
    tunnels = [[ids_f[k], ids_f[(k + 1) % 8], ids_g[(k + 1) % 8], ids_g[k]] for k in range(8)]
    retained = [f for idx, f in enumerate(f16) if idx not in (3, 6)]
    return _immersed_record(
        "oblique_octagonal_tunnel", v_arr, retained + tris_f + tris_g + tunnels, 6,
        "Oblique reflected polar octagonal tunnel on the 16-vertex genus-two window surface (32 vertices)",
        "sections/vertex-bounds.tex: §5 Table 2 (†); scripts/check_vertex_bound_seams.py",
        {"base_model": base16["name"], "tunnel_sides": 8, "inradius": r_oct, "c": c_val},
    )


def build_octahedral_immersion(genus):
    """Companion 24-vertex octahedral vertex-transitive immersions of N_18 and N_24."""
    representatives = {
        18: [(0, 1, 4), (0, 1, 12), (0, 5, 8), (0, 6, 13)],
        24: [(0, 1, 3, 2), (0, 1, 4), (0, 5, 7), (0, 7, 13), (0, 11, 18)],
    }
    if genus not in representatives:
        raise ValueError("Octahedral vertex-transitive immersions are defined for genus in {18, 24}")
    rotations = []
    for order in permutations(range(3)):
        parity = (-1) ** sum(i > j for i, j in combinations(order, 2))
        for signs in product((-1, 1), repeat=3):
            if prod(signs) == parity:
                rotations.append((order, signs))

    def rot_pt(pt, rot):
        order, signs = rot
        return tuple(s * pt[i] for i, s in zip(order, signs))

    def canon(cyc):
        return min(seq[i:] + seq[:i] for seq in (cyc, cyc[::-1]) for i in range(len(seq)))

    verts = sorted({rot_pt((1, 3, 7), r) for r in rotations})
    labels = {pt: i for i, pt in enumerate(verts)}
    face_set = set()
    for rep in representatives[genus]:
        for r in rotations:
            face_set.add(canon(tuple(labels[rot_pt(verts[i], r)] for i in rep)))
    faces = [list(f) for f in sorted(face_set)]
    return _immersed_record(
        "octahedral", np.array(verts, dtype=float), faces, genus,
        f"Octahedral vertex-transitive immersion of N_{genus} (24 vertices)",
        "Companion collection: scripts/verify_octahedral_immersions.py",
        {"symmetry": "chiral octahedral group S_4", "orbit_generator": [1, 3, 7]},
    )


def build_models(band_model="current"):
    """Representative closed immersions covering all §4 families and §5 Table 2 (†) bounds."""
    return (
        [build_immersed(genus, band_model=band_model) for genus in range(1, 7)]
        + [build_projective_spectrum(v, band_model=band_model) for v in (12, 13, 14)]
        + [build_face_crosscaps(genus, band_model=band_model) for genus in (5, 7)]
        + [build_mirror_drilling(genus) for genus in (8, 10)]
        + [
            build_nonorientable_spectrum(3, 21, band_model=band_model),
            build_fig8_g4_v44(band_model=band_model),
            build_table2_n3_v17(band_model=band_model),
            build_table2_n4_v24(),
            build_table2_n6_v32(),
            build_octahedral_immersion(18),
            build_octahedral_immersion(24),
        ]
    )
