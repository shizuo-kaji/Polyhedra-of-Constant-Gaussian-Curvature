"""Verify local injectivity of the nine-vertex Möbius band over its full parameter domain.

Supports both parameterisations:
  --band current   Current Appendix A (Lemma A.1): M(p, q, h) with h > 0, |q| < min{p, 5}
  --band legacy    Alternative (earlier Appendix A) parameterisation: M_alt(b, z, eps)
  --band both      Verify both parameterisations (default)

Run ``python scripts/verify_mobius_links.py`` with SymPy installed.
All calculations use exact rational functions; no point of the parameter domain is sampled.
"""
import argparse
from functools import cache
from itertools import combinations

from sympy import Matrix, Poly, cancel, symbols


p, q, b, eps, u, v = symbols("p q b eps u v")
ROT = Matrix([[-1, -1, 0], [3, -1, 0], [0, 0, 2]]) / 2


def _faces():
    faces = []
    for i in range(3):
        j, m = (i + 1) % 3, (i - 1) % 3
        ai, aj, am = f"A{i}", f"A{j}", f"A{m}"
        bi, bj, ci = f"B{i}", f"B{j}", f"C{i}"
        faces.extend([
            (bi, aj, bj), (bi, bj, ci), (bi, ci, ai),
            (am, bj, ci), (ci, ai, am),
        ])
    # Include the cap A0 A1 A2 so A0's link is a closed cycle (stronger check).
    faces.append(("A0", "A1", "A2"))
    return faces


def _coeff_sign(polynomial, require_u_zero_nonzero=False):
    poly = Poly(polynomial, u, v)
    coeffs = poly.coeffs()
    if not coeffs:
        return 0
    if require_u_zero_nonzero and Poly(polynomial.subs(u, 0), v).is_zero:
        return 0
    if all(c > 0 for c in coeffs):
        return 1
    if all(c < 0 for c in coeffs):
        return -1
    return 0


# ---------------------------------------------------------------------------
# Current Appendix A (Lemma A.1): M(p, q, h), h > 0, |q| < min{p, 5}
# ---------------------------------------------------------------------------
def verify_current_band():
    # Scaled coordinates (X, Y, H) = (x, sqrt(3)*y, z/h).
    generators = {
        "A": Matrix([p, q, 0]),
        "B": Matrix([7, -7, 4]),
        "C": Matrix([2, -10, 5]),
    }
    vertices = {name + str(i): ROT**i * pt
                for name, pt in generators.items() for i in range(3)}
    faces = _faces()

    # Cover |q| < min{p, 5} exhaustively by two half-domains:
    #   q >= 0: q = 5u/(1+u),  p = 5u/(1+u) + v  (u >= 0, v > 0)
    #   q <= 0: q = -5u/(1+u), p = 5u/(1+u) + v  (u >= 0, v > 0)
    for sign_q, label in ((1, "q >= 0"), (-1, "q <= 0")):
        q_sub = sign_q * 5 * u / (1 + u)
        p_sub = 5 * u / (1 + u) + v

        @cache
        def csign(expr):
            reduced = cancel(expr.subs({p: p_sub, q: q_sub}))
            num, den = reduced.as_numer_denom()
            return _coeff_sign(num, True) * _coeff_sign(den, True)

        # 1. Star at A0 (capped): single chart normal (-1, 0, 2)
        order_a = ["A2", "C0", "B0", "B2", "C1", "A1"]
        _check_single_chart(vertices, faces, "A0", order_a, [-1, 0, 2], csign)

        # 2. Star at C0: cycle [B0, B1, A2, A0] projected onto H = 0
        #    Check the exact quadrant separation around (0, 5) from Lemma A.1.
        order_c = ["B0", "B1", "A2", "A0"]
        _check_link_combinatorics(faces, "C0", order_c)
        c0 = vertices["C0"]
        proj_c = {}
        for name in order_c:
            ray = vertices[name] - c0
            if csign(-ray[2]) != 1:
                raise ValueError(f"C0 ({label}): ray to {name} does not descend to H = 0")
            # Intersection with H = 0 is c0 + (5 / (-ray_H)) * ray
            pt = c0 + (5 / (-ray[2])) * ray
            proj_c[name] = (cancel(pt[0]), cancel(pt[1]))
        # Quadrants around (0, 5):
        #   B0: X > 0, Y >= 5 (exact (27, 5))
        #   B1: X < 0, Y > 5  (exact (-8, 110))
        #   A2: X < 0, Y < 5
        #   A0: X > 0, Y < 5
        assert proj_c["B0"] == (27, 5) and proj_c["B1"] == (-8, 110)
        assert csign(proj_c["A0"][0]) == 1 and csign(5 - proj_c["A0"][1]) == 1
        assert csign(-proj_c["A2"][0]) == 1 and csign(5 - proj_c["A2"][1]) == 1
        # Confirm both nonadjacent pairs are separated strictly:
        # (B0,B1) vs (A2,A0) separated by Y = 5; (B1,A2) vs (A0,B0) separated by X = 0.

        # 3. Star at B0: exact section proof from Lemma A.1 in coordinates (u_b, v_b) = (dY, 3*dX + dY)
        order_b = ["A1", "B1", "C0", "A0", "B2", "C2"]
        _check_link_combinatorics(faces, "B0", order_b)
        b0 = vertices["B0"]

        def rel_uv(name):
            d = vertices[name] - b0
            return (cancel(d[1]), cancel(3 * d[0] + d[1]), cancel(d[2]))

        u_dir = rel_uv("B1")
        v_dir = rel_uv("B2")
        c0_uv = rel_uv("C0")
        c2_uv = rel_uv("C2")
        s_uv = rel_uv("A0")
        t_uv = rel_uv("A1")
        assert u_dir == (21, 0, 0) and v_dir == (0, -42, 0)
        assert c0_uv == (-3, -18, 1) and c2_uv == (9, -30, 1)
        assert s_uv[2] == -4 and t_uv[2] == -4
        # Horizontal crossing rays W (face B0 C0 A0) and W' (face B0 C2 A1) at H = 4:
        w_vec = (cancel(4 * c0_uv[0] + s_uv[0]), cancel(4 * c0_uv[1] + s_uv[1]))
        wp_vec = (cancel(4 * c2_uv[0] + t_uv[0]), cancel(4 * c2_uv[1] + t_uv[1]))
        # Sign sectors of U=(+,0), V=(0,-), W=(-,?), W'=(+,-) and H=0 separation S_u < T_u:
        assert csign(-w_vec[0]) == 1, f"B0 ({label}): W_u must be < 0"
        assert csign(wp_vec[0]) == 1 and csign(-wp_vec[1]) == 1, f"B0 ({label}): W' must be in (+,-)"
        assert csign(t_uv[0] - s_uv[0]) == 1, f"B0 ({label}): S_u < T_u failed"
        print(f"current M(p,q,h) [{label}]: A0 (chart), B0 (sections H=0,4,5), C0 (quadrants) verified.")

    print("Current Appendix A M(p, q, h): all three vertex-link orbits are simple for h > 0, |q| < min{p, 5}.")


# ---------------------------------------------------------------------------
# Previous parameterisation: M_alt(b, z, eps), 0 < b < 2, z > 0, 0 < eps/(1+b) < 2b/3
# ---------------------------------------------------------------------------
def verify_legacy_band():
    generators = {
        "A": Matrix([1, 0, 0]),
        "B": Matrix([b, -b, 1]),
        "C": Matrix([b / 3, -b - eps, 1 + eps / (1 + b)]),
    }
    vertices = {name + str(i): ROT**i * pt
                for name, pt in generators.items() for i in range(3)}
    faces = _faces()

    @cache
    def csign(expr):
        # u, v > 0 parametrise 0 < b < 2, 0 < eps/(b+1) < 2b/3.
        expr = expr.subs(eps, (1 + b) * 2 * b * v / (3 * (1 + v)))
        expr = cancel(expr.subs(b, 2 * u / (1 + u)))
        num, den = expr.as_numer_denom()
        return _coeff_sign(num) * _coeff_sign(den)

    _check_single_chart(vertices, faces, "A0", ["A2", "C0", "B0", "B2", "C1", "A1"], [-1, 0, 5], csign, verbose=True)
    _check_single_chart(vertices, faces, "B0", ["A1", "B1", "C0", "A0", "B2", "C2"], [-1, 0, -1], csign, verbose=True)
    _check_single_chart(vertices, faces, "C0", ["B0", "B1", "A2", "A0"], [0, 0, -1], csign, verbose=True)
    print("Legacy M_alt(b, z, eps): all three vertex-link orbits are simple throughout the parameter domain.")


def _check_link_combinatorics(faces, centre, order):
    edges = {frozenset(x for x in face if x != centre)
             for face in faces if centre in face}
    cycle = list(zip(order, order[1:] + order[:1]))
    if len(order) != len(set(order)) or edges != set(map(frozenset, cycle)):
        raise ValueError(f"{centre}: the given order is not the vertex link")
    return cycle


def _check_single_chart(vertices, faces, centre, order, normal, csign, verbose=False):
    cycle = _check_link_combinatorics(faces, centre, order)
    rays = {name: vertices[name] - vertices[centre] for name in order}
    for name, ray in rays.items():
        if csign(Matrix(normal).dot(ray)) != 1:
            raise ValueError(f"{centre}: chart denominator is not positive at {name}")

    @cache
    def orientation(x, y, z):
        return csign(rays[x].dot(rays[y].cross(rays[z])))

    count = 0
    for (a1, c1), (d1, f1) in combinations(cycle, 2):
        if len({a1, c1, d1, f1}) != 4:
            continue
        separated = (orientation(a1, c1, d1) * orientation(a1, c1, f1) == 1 or
                     orientation(d1, f1, a1) * orientation(d1, f1, c1) == 1)
        if not separated:
            raise ValueError(f"{centre}: edges {(a1, c1)} and {(d1, f1)} were not separated")
        count += 1
    if verbose:
        print(f"legacy M_alt {centre}: {len(cycle)} rays in one chart, {count} nonadjacent pairs separated")


def main(argv=None):
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("--band", choices=("current", "legacy", "both"), default="both",
                        help="Band parameterisation to verify (default: both)")
    args = parser.parse_args(argv)
    if args.band in ("current", "both"):
        verify_current_band()
    if args.band in ("legacy", "both"):
        verify_legacy_band()


if __name__ == "__main__":
    main()
