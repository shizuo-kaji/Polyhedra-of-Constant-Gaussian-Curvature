"""Verify the companion prism and tunnel constructions for genera 3, 4, 6 and 8.

Run ``python scripts/check_vertex_bound_seams.py [--band current|legacy|both]``
with mpmath installed.
The turns and the genus-eight data are rational. The trigonometric and band
checks use outward-rounded interval arithmetic:
  - N_3 (17 vertices, d = -2*pi/17): verified with the current Appendix A band
    M(p, q, h) (and optionally the alternative band M_alt(b, z, eps)).
  - N_4 (24 vertices, d = -pi/6): verified with the alternative band
    M_alt(b, z, eps), including the full perturbation range
    0 <= eps <= 1/100000 and strict separation of the two reflected bands
    across their symmetry plane H.
"""

import argparse
from fractions import Fraction

from mpmath import iv


def require(condition, description):
    if condition is not True:
        raise ArithmeticError(description)


def enclose(value):
    """Convert a rational number to an outward-rounded interval."""
    q = Fraction(value)
    return iv.mpf(q.numerator) / q.denominator


def intervals(lower, upper, count):
    """Cover the full closed interval by rational subdivisions."""
    left, right = Fraction(lower), Fraction(upper)
    step = (right - left) / count
    for i in range(count):
        yield iv.mpf([enclose(left + i * step).a, enclose(left + (i + 1) * step).b])


def difference(p, q):
    return tuple(x - y for x, y in zip(p, q))


def dot(u, v):
    return sum(x * y for x, y in zip(u, v))


def cross(u, v):
    x, y, z = u
    a, b, c = v
    return (y * c - z * b, z * a - x * c, x * b - y * a)


def _defect_from_neighbours(centre, neighbours):
    rays = [difference(point, centre) for point in neighbours]
    defect = 2 * iv.pi
    for u, v in zip(rays, rays[1:] + rays[:1]):
        area = iv.sqrt(sum(x**2 for x in cross(u, v)))
        require(area > 0, "Degenerate triangle in the band")
        defect -= iv.atan2(area, dot(u, v))
    return defect


def band_defect_current(p_val, q_val, h_val, orbit):
    """Angle defect on the indicated interior orbit of the Appendix A band M(p, q, h)."""
    root3, half = iv.sqrt(3), enclose("1/2")

    def rot(pt):
        x, y, z = pt
        return (-half * x - (root3 / 2) * y, (root3 / 2) * x - half * y, z)

    a0 = (p_val, q_val / root3, iv.mpf(0))
    a1 = rot(a0)
    a2 = rot(a1)
    b0 = (iv.mpf(7), -iv.mpf(7) / root3, 4 * h_val)
    b1 = rot(b0)
    b2 = rot(b1)
    c0 = (iv.mpf(2), -iv.mpf(10) / root3, 5 * h_val)
    c1 = rot(c0)
    c2 = rot(c1)
    if orbit == "B":
        return _defect_from_neighbours(b0, (a1, b1, c0, a0, b2, c2))
    return _defect_from_neighbours(c0, (b0, b1, a2, a0))


def band_defect_legacy(b, z, epsilon, orbit):
    """Angle defect on the indicated interior orbit of the alternative band M_alt(b, z, epsilon)."""
    h, root3, half = iv.sqrt(z), iv.sqrt(3), enclose("1/2")
    height_c = (1 + epsilon / (1 + b)) * h
    a0, a1, a2 = (1, 0, 0), (-half, root3 / 2, 0), (-half, -root3 / 2, 0)
    b0, b1, b2 = (b, -b / root3, h), (0, 2 * b / root3, h), (-b, -b / root3, h)
    c0 = (b / 3, -(b + epsilon) / root3, height_c)
    c2 = (-2 * b / 3 - epsilon / 2, epsilon / (2 * root3), height_c)
    if orbit == "B":
        return _defect_from_neighbours(b0, (a1, b1, c0, a0, b2, c2))
    return _defect_from_neighbours(c0, (b0, b1, a2, a0))


def check_genus_three_band_current():
    """Certify M(p, q, h) at d = -2*pi/17 inside the Lemma A.1 domain |q| < min{p, 5}."""
    p_min, p_max = "9.34", "9.45"
    q_min, q_max = "3.55", "3.78"
    h_val = enclose("1/4")
    require(enclose(q_max) < 5 and enclose(q_max) < enclose(p_min) and enclose(q_min) > 0,
            "N3 rectangle must lie inside the Lemma A.1 domain |q| < min{p, 5}")
    target = -2 * iv.pi / 17
    sides = (
        ("left (p=9.34)", "B", p_min, q_min, q_max, 1),
        ("right (p=9.45)", "B", p_max, q_min, q_max, -1),
        ("bottom (q=3.55)", "C", q_min, p_min, p_max, 1),
        ("top (q=3.78)", "C", q_max, p_min, p_max, -1),
    )
    for label, orbit, fixed, low, high, expected_sign in sides:
        lo_val, hi_val = None, None
        for varying in intervals(low, high, 12):
            p_i, q_i = (enclose(fixed), varying) if orbit == "B" else (varying, enclose(fixed))
            res = 1000 * (band_defect_current(p_i, q_i, h_val, orbit) - target)
            if expected_sign > 0:
                require(res > 0, f"N3 current M(p,q,h) {label} must be strictly positive")
            else:
                require(res < 0, f"N3 current M(p,q,h) {label} must be strictly negative")
            lo_val = res.a if lo_val is None else min(lo_val, res.a)
            hi_val = res.b if hi_val is None else max(hi_val, res.b)
        print(f"N3 current M(p,q,1/4) {label}: 1000*(delta_{orbit} + 2*pi/17) in [{float(lo_val):.2f}, {float(hi_val):.2f}]")


def check_genus_three_band_legacy():
    """Certify M_alt(b, z, eps) at d = -2*pi/17 as an alternative realisation."""
    b_min, b_max = "0.614", "0.630"
    z_min, z_max = "0.110", "0.130"
    epsilon = iv.mpf([0, "0.00001"])
    target = -2 * iv.pi / 17
    sides = (
        ("left (b=0.614)", "B", b_min, z_min, z_max, -1),
        ("right (b=0.630)", "B", b_max, z_min, z_max, 1),
        ("bottom (z=0.110)", "C", z_min, b_min, b_max, -1),
        ("top (z=0.130)", "C", z_max, b_min, b_max, 1),
    )
    for label, orbit, fixed, low, high, expected_sign in sides:
        lo_val, hi_val = None, None
        for varying in intervals(low, high, 12):
            b_i, z_i = (enclose(fixed), varying) if orbit == "B" else (varying, enclose(fixed))
            res = 1000 * (band_defect_legacy(b_i, z_i, epsilon, orbit) - target)
            if expected_sign > 0:
                require(res > 0, f"N3 legacy M_alt {label} must be strictly positive")
            else:
                require(res < 0, f"N3 legacy M_alt {label} must be strictly negative")
            lo_val = res.a if lo_val is None else min(lo_val, res.a)
            hi_val = res.b if hi_val is None else max(hi_val, res.b)
        print(f"N3 legacy M_alt {label}: 1000*(delta_{orbit} + 2*pi/17) in [{float(lo_val):.2f}, {float(hi_val):.2f}]")


def check_genus_four_band(xi):
    """Certify N_4 (d = -pi/6) and bisector-plane separation using M_alt(b, z, eps)."""
    b_min, b_max = "0.595", "0.610"
    z_min, z_max = "0.052", "0.064"
    epsilon = iv.mpf([0, "0.00001"])
    sides = (
        ("left", "B", b_min, z_min, z_max, -53, -6),
        ("right", "B", b_max, z_min, z_max, 4, 50),
        ("bottom", "C", z_min, b_min, b_max, -37, -1),
        ("top", "C", z_max, b_min, b_max, 2, 37),
    )
    for side, orbit, fixed, low, high, lower_bound, upper_bound in sides:
        for varying in intervals(low, high, 12):
            b, z = (enclose(fixed), varying) if orbit == "B" else (varying, enclose(fixed))
            residual = 1000 * (band_defect_legacy(b, z, epsilon, orbit) + iv.pi / 6)
            require(residual in iv.mpf([lower_bound, upper_bound]), f"N4 {side} sign")
        print(f"N4 M_alt {side}: 1000 * (delta_{orbit} + pi/6) in [{lower_bound},{upper_bound}]")

    b, z = iv.mpf([b_min, b_max]), iv.mpf([z_min, z_max])
    # For epsilon < 2b/3 the threefold rotations of each B and C vertex of M_alt
    # have X >= -b and Z >= sqrt(z). The common rim edge has X = -1/2, Z = 0.
    require(epsilon < 2 * b / 3, "N4 perturbation bound")
    require(0 < xi and xi < iv.pi / 2, "N4 angle to the bisector")
    distance = (enclose("1/2") - b) * iv.sin(xi) + iv.sqrt(z) * iv.cos(xi)
    require(distance > 0, "N4 bands must lie on opposite sides of the symmetry plane")
    print(f"N4 M_alt positive separation from H: distance >= {float(distance.a):.6f} > 0")


def check_triangular_prisms(band_mode="both"):
    for genus, vertex_count, expected in (
        (3, 17, (20, 43, 39, 51)),
        (4, 24, (14, 17, 17, 24)),
    ):
        d = Fraction(2 * (2 - genus), vertex_count)
        window = 1 + 2 * d
        pyramid_b = Fraction(1, 6) + 7 * d / 4
        pyramid_a = pyramid_b + Fraction(2, 3) + 2 * d
        shared = window + pyramid_b - d
        turns = ((pyramid_a, shared, window) if genus == 3
                 else (2 * pyramid_a - d, shared, shared))
        a, b, c, denominator = expected
        require(turns == tuple(Fraction(x, denominator) for x in (a, b, c)), "Base turns")
        require(sum(turns) == 2 and all(0 < e < 1 for e in turns), "Convex triangle")
        angle_a, angle_b, angle_c = (iv.pi * enclose(1 - e) for e in turns)
        theta = iv.pi * enclose(Fraction(1, 6) - 3 * d / 4)
        w = 2 * iv.sin(theta)
        length_bc = 2 * w * iv.sin(angle_a) / iv.sin(angle_c)
        window_angle = iv.pi * enclose(-d / 2)
        require(length_bc > 2 * w and 2 * w > 2, "Window width")
        require(angle_b > window_angle and angle_c > window_angle, "Window footprint")
        alpha = iv.atan2(iv.sqrt(3 - w**2), w)
        if genus == 3:
            require(alpha < iv.pi * enclose(turns[0]), "Pyramid supporting plane")
            if band_mode in ("current", "both"):
                check_genus_three_band_current()
            if band_mode in ("legacy", "both"):
                check_genus_three_band_legacy()
        else:
            require(turns[1] == turns[2], "Mirror symmetry of the base")
            check_genus_four_band(angle_a / 2 + alpha)
        print(f"N{genus} base turns (pi/{denominator}): {a}, {b}, {c}; window fits")


def check_octagonal_mouths():
    v = iv.pi / 8
    tangent = iv.tan(v)
    half = enclose("1/2")
    y_on_wall = half
    x_on_wall = 1 - tangent * (1 - y_on_wall)
    waist = 1 - iv.sin(v) / 2
    require(0 < y_on_wall and y_on_wall < waist, "N6 first mouth on the window pentagon")
    step = (1 - x_on_wall) / (1 + iv.cos(v))
    target_y = y_on_wall - step * iv.sin(v)
    require(step > 0 and -1 < target_y and target_y < 1, "N6 second mouth on outer rectangle")
    print("N6 reflected octagons: both mouth centres in the face interiors")


def check_triangular_mouths():
    def r(v):
        x, y, z = v
        return -y, z, -x

    def s(v):
        x, y, z = v
        return -x, -y, z

    p = (1, 2, 6)
    q = s(p)
    face_a = (p, r(p), r(r(p)))
    face_b = tuple(s(v) for v in (q, r(q), r(r(q))))
    a, b = (0, 2, 5), (1, 1, 5)
    normal_a, normal_b = (1, -1, -1), (1, -1, 1)
    for face, normal, centre, weights in (
        (face_a, normal_a, a, (30, 3, 4)),
        (face_b, normal_b, b, (41, 5, 3)),
    ):
        require(all(dot(normal, difference(v, centre)) == 0 for v in face), "N8 face normal")
        require(cross(difference(face[1], face[0]), difference(face[2], face[0])) != (0, 0, 0),
                "N8 nondegenerate face")
        require(all(w > 0 for w in weights), "N8 positive barycentric weights")
        for column, component in zip(zip(*face), centre):
            require(dot(weights, column) == sum(weights) * component, "N8 mouth centre")
    require(s(tuple(-x for x in normal_a)) == normal_b, "N8 compatible normals")
    require((a[1] - 1, a[0] + 1, a[2]) == b, "N8 reflection of the mouth centres")
    require((normal_a[1], normal_a[0], normal_a[2]) == tuple(-x for x in normal_b),
            "N8 reflection of the normals")
    direction = difference(b, a)
    require(dot(normal_a, direction) > 0 and dot(normal_b, direction) > 0, "N8 transversality")
    print("N8 reflected triangles (companion mouth pair): exact face interiors, normals and reflection")


def check_leopold_mirror_drilling():
    """Exact rational verification of Proposition 4.8 (sections/immersion.tex)."""
    v1, v2, v3 = (1, 2, 6), (-2, 6, -1), (-6, -1, 2)
    v6, v10 = (2, -6, -1), (-1, 2, -6)
    face_f = (v1, v2, v3)
    face_g = (v3, v6, v10)
    normal_f, normal_g = (-1, 1, 1), (1, 1, 1)

    def sigma(pt):
        x, y, z = pt
        return (x, 1 - z, 1 - y)

    require(all(dot(normal_f, v) == 7 for v in face_f), "Prop. 4.8 plane of F")
    require(all(dot(normal_g, v) == -5 for v in face_g), "Prop. 4.8 plane of G")
    # Choose t = 1 > 0 along v3 + t*(1, 1, 0) off the mirror y + z = 1:
    p = (Fraction(-5, 1), Fraction(0, 1), Fraction(2, 1))
    sp = sigma(p)
    require(p != sp and p[1] + p[2] != 1, "Prop. 4.8 point off mirror")
    require(dot(normal_f, p) == 7 and dot(normal_g, sp) == -5, "Prop. 4.8 planes mapped by sigma")
    # Strict positive barycentric coordinates of p in F and of sigma(p) in G:
    weights_f = (Fraction(3, 37), Fraction(4, 37), Fraction(30, 37))
    weights_g = (Fraction(41, 49), Fraction(3, 49), Fraction(5, 49))
    for weights, face, target in ((weights_f, face_f, p), (weights_g, face_g, sp)):
        require(sum(weights) == 1 and all(w > 0 for w in weights), "Prop. 4.8 interior weights")
        for col, coord in zip(zip(*face), target):
            require(sum(w * c for w, c in zip(weights, col)) == coord, "Prop. 4.8 barycentric match")
    # Linear part of sigma maps outward normal of F to inward normal (-normal_g) of G:
    require((normal_f[0], -normal_f[2], -normal_f[1]) == tuple(-x for x in normal_g),
            "Prop. 4.8 orientation-reversing normal image")
    print("Proposition 4.8 mirror drilling (F = v1v2v3, G = v3v6v10): exact rational overlap and normals")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--band", choices=("current", "legacy", "both"), default="both",
                        help="Band parameterisation for the N_3 check (N_4 uses M_alt; default: both)")
    args = parser.parse_args(argv)
    iv.dps = 40
    check_triangular_prisms(args.band)
    check_octagonal_mouths()
    check_triangular_mouths()
    check_leopold_mirror_drilling()


if __name__ == "__main__":
    main()
