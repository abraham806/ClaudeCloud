"""Pignon, second tour : les lettres dessinées des pistes D, E et F.

Aucune police : chaque lettre du nom est construite ici, à partir de rectangles, d'arcs
(courbes de Bézier cubiques) et d'opérations booléennes (skia-pathops, via build.py).
Repère : unités de 1000 = hauteur de capitale, y vers le bas, ligne de base à y = 0,
capitale à y = -1000. Chaque fonction renvoie (contours, chasse, approche gauche, approche droite).

  D « Le fronton »    linéale large, courbes carrées, coupes à 20° (la pente du toit)
  E « Le pochoir »    capitales géométriques au trait égal, ponts tous sur une même ligne
  F « La colonne »    capitales à empattements en dents : chaque pied s'évase à 20°
"""
import math

from build import poly, clean, minus, unite, to_pp, from_pp, bbox, shift
from pathops import PathOp, op as p_op

K = 0.5523                      # quart de cercle en Bézier
T20 = math.tan(math.radians(20))


def inter(a, b):
    return from_pp(p_op(to_pp(clean(a)), to_pp(clean(b)), PathOp.INTERSECTION))


def rect(x0, y0, x1, y1):
    return poly([(x0, y0), (x1, y0), (x1, y1), (x0, y1)])


def rrect(x0, y0, x1, y1, rx=0.0, ry=None, k=K):
    """Rectangle à coins arrondis. rx, ry : nombre ou 4-uplet (haut-gauche, haut-droit,
    bas-droit, bas-gauche). k > 0,5523 donne des coins plus carrés (superellipse)."""
    rx = tuple(rx) if isinstance(rx, (tuple, list)) else (rx,) * 4
    ry = rx if ry is None else (tuple(ry) if isinstance(ry, (tuple, list)) else (ry,) * 4)
    (a, b, c, d), (e, g, h, i) = rx, ry
    q = 1 - k
    o = [["M", x0 + a, y0], ["L", x1 - b, y0]]
    if b or g:
        o.append(["C", x1 - b * q, y0, x1, y0 + g * q, x1, y0 + g])
    o.append(["L", x1, y1 - h])
    if c or h:
        o.append(["C", x1, y1 - h * q, x1 - c * q, y1, x1 - c, y1])
    o.append(["L", x0 + d, y1])
    if d or i:
        o.append(["C", x0 + d * q, y1, x0, y1 - i * q, x0, y1 - i])
    o.append(["L", x0, y0 + e])
    if a or e:
        o.append(["C", x0, y0 + e * q, x0 + a * q, y0, x0 + a, y0])
    o.append(["Z"])
    return o


def ellipse(cx, cy, rx, ry, k=K):
    return rrect(cx - rx, cy - ry, cx + rx, cy + ry, rx, ry, k)


# ===========================================================================
# D « Le fronton » : linéale large, rondes tendues, une coupe à 20° (la pente du toit)
# ===========================================================================
D_S, D_H, D_OV = 204, 172, 12


def d_ring(W):
    out = rrect(0, -1000 - D_OV, W, D_OV, 0.42 * W, 400, k=0.62)
    inn = rrect(D_S, -1000 - D_OV + D_H, W - D_S, D_OV - D_H, 0.42 * W - 190, 250, k=0.68)
    return out, inn


def d_O():
    W = 1000
    out, inn = d_ring(W)
    return minus([out], [inn]), W, 60, 60


D_CUT_X = 0.50          # la coupe du bec part du milieu de la lettre


def d_G():
    W = 1000
    out, inn = d_ring(W)
    ring = minus([out], [inn])
    yb = -470                              # haut de la barre
    x0 = W * D_CUT_X
    y0 = -575                              # la coupe passe par (x0, y0) et monte vers la droite à 20°
    mouth = poly([(x0, y0), (W + 60, y0 - (W + 60 - x0) * T20), (W + 60, yb), (x0, yb)])
    g = minus(ring, [mouth])
    bar = inter([rect(W * 0.52, yb, W + 1, yb + D_H)], [out])
    return unite(g, bar), W, 60, 80


def d_P():
    W, bh = 800, 580
    stem = rect(0, -1000, D_S, 0)
    out = rrect(0, -1000, W, -1000 + bh, (0, 330, 330, 0), (0, 260, 260, 0), k=0.62)
    inn = rrect(D_S, -1000 + D_H, W - D_S, -1000 + bh - D_H, (0, 150, 150, 0), (0, 110, 110, 0), k=0.68)
    return unite([stem], minus([out], [inn])), W, 100, 50


T60 = 1000 / math.tan(math.radians(60))     # 577,35 : toutes les diagonales de N à 60° pile


def d_N():
    dw = 290
    W = T60 + dw
    st = [rect(0, -1000, D_S, 0), rect(W - D_S, -1000, W, 0)]
    diag = inter([poly([(0, -1000), (dw, -1000), (W, 0), (W - dw, 0)])], [rect(0, -1000, W, 0)])
    return unite(st, diag), W, 100, 100


def d_I():
    return [rect(0, -1000, D_S, 0)], D_S, 100, 100


D_GLYPHS = {"P": d_P, "I": d_I, "G": d_G, "N": d_N, "O": d_O}


# ===========================================================================
# E « Le pochoir » : géométrique au trait égal, tous les ponts sur une seule ligne
# ===========================================================================
E_S, E_OV = 188, 16
E_CUT = (-706, -594)            # la ligne de coupe : 0,112 de capitale, au milieu de la panse du P


def e_O():
    D = 1000 + 2 * E_OV
    r = D / 2
    ring = minus([ellipse(r, -500, r, r)], [ellipse(r, -500, r - E_S, r - E_S)])
    return ring, D, 46, 46


def e_G():
    ring, D, _, _ = e_O()
    r = D / 2
    yb = -462                                  # haut de la barre
    mouth = rect(r, E_CUT[0], D + 40, yb)      # le bec s'arrête net sur la ligne de coupe
    g = minus(ring, [mouth])
    bar = inter([rect(r + 20, yb, D + 1, yb + 170)], [ellipse(r, -500, r, r)])
    return unite(g, bar), D, 46, 60


def e_P():
    W, bh = 700, 700
    rr = bh / 2
    stem = rect(0, -1000, E_S, 0)
    out = unite([rect(0, -1000, W - rr, -1000 + bh)], [ellipse(W - rr, -1000 + rr, rr, rr)])
    ri = rr - E_S
    inn = unite([rect(E_S, -1000 + E_S, W - rr, -1000 + bh - E_S)], [ellipse(W - rr, -1000 + rr, ri, ri)])
    return unite([stem], minus(out, inn)), W, 90, 36


def e_N():
    dw = 262
    W = T60 + dw
    st = [rect(0, -1000, E_S, 0), rect(W - E_S, -1000, W, 0)]
    diag = inter([poly([(0, -1000), (dw, -1000), (W, 0), (W - dw, 0)])], [rect(0, -1000, W, 0)])
    return unite(st, diag), W, 90, 90


def e_I():
    return [rect(0, -1000, E_S, 0)], E_S, 90, 90


E_GLYPHS = {"P": e_P, "I": e_I, "G": e_G, "N": e_N, "O": e_O}


def e_cut(contours, cap, base, x0=-1e4, x1=1e4):
    """La ligne de coupe, la même pour tout le mot (repère du mot composé)."""
    sc = cap / 1000.0
    return minus(contours, [rect(x0, base + E_CUT[0] * sc, x1, base + E_CUT[1] * sc)])


# ===========================================================================
# F « La latine » : capitales à empattements triangulaires ; chaque empattement
# est un flanc de dent, incliné à 20° sur la verticale
# ===========================================================================
F_S, F_T, F_OV = 200, 96, 14      # plein, délié, débord des rondes
F_V = 190                          # hauteur d'un empattement
F_E = F_V * T20                    # avancée (69) : 20° comme les flancs de la crémaillère


def wedge(x, y, side, up, v=F_V):
    """Empattement triangulaire collé au fût en x. side -1 : vers la gauche, +1 : vers la droite.
    up True : en tête (y = haut de la lettre), sinon au pied (y = ligne de base)."""
    e = v * T20
    s = 1 if up else -1
    return poly([(x, y), (x + side * e, y), (x, y + s * v)])


def f_I():
    x0, x1 = F_E, F_E + F_S
    stem = rect(x0, -1000, x1, 0)
    w = [wedge(x0, 0, -1, False), wedge(x1, 0, 1, False), wedge(x0, -1000, -1, True), wedge(x1, -1000, 1, True)]
    return unite([stem], w), F_S + 2 * F_E, 56, 56


def f_P():
    x0, x1 = F_E, F_E + F_S
    W, bh = 790, 600
    stem = rect(x0, -1000, x1, 0)
    w = [wedge(x0, 0, -1, False), wedge(x1, 0, 1, False), wedge(x0, -1000, -1, True)]
    ry = bh / 2
    out = rrect(x0, -1000, W, -1000 + bh, (0, 300, 300, 0), (0, ry, ry, 0))
    inn = rrect(x1, -1000 + F_T, W - F_S, -1000 + bh - F_T, (0, 190, 190, 0), (0, ry - F_T, ry - F_T, 0))
    return unite([stem], w, minus([out], [inn])), W, 56, 40


def f_N():
    dw = 230                                 # diagonale, plein (230 à l'horizontale, 199 d'épaisseur)
    l0, l1 = F_E, F_E + F_T                  # fût gauche, délié
    r1 = l0 + T60 + dw
    r0 = r1 - F_T                            # fût droit, délié
    W = r1 + F_E
    st = [rect(l0, -1000, l1, 0), rect(r0, -1000, r1, 0)]
    diag = inter([poly([(l0, -1000), (l0 + dw, -1000), (r1, 0), (r1 - dw, 0)])], [rect(l0, -1000, r1, 0)])
    v = F_V * 0.85
    w = [wedge(l0, 0, -1, False, v), wedge(l1, 0, 1, False, v), wedge(l0, -1000, -1, True, v),
         wedge(r0, -1000, -1, True, v), wedge(r1, -1000, 1, True, v)]
    return unite(st, diag, w), W, 40, 40


def f_ring(W):
    rx, ry = W / 2, 500 + F_OV
    return ellipse(rx, -500, rx, ry), ellipse(rx, -500, rx - F_S, ry - F_T)


def f_O():
    W = 960
    out, inn = f_ring(W)
    return minus([out], [inn]), W, 36, 36


def f_G():
    W = 940
    out, inn = f_ring(W)
    ring = minus([out], [inn])
    rx, ry = W / 2, 500 + F_OV
    yt = -690                                 # fin du bras haut (coupe horizontale)
    ys = -500                                 # haut de la barre, à mi-hauteur
    g = minus(ring, [rect(rx + 30, yt, W + 60, ys)])
    # le bras haut porte un empattement qui descend le long du bord extérieur : une dent
    xo = rx + rx * math.sqrt(1 - ((yt + 500) / ry) ** 2)
    barb = [poly([(xo - F_T * 1.1, yt), (xo, yt), (xo, yt + F_V * 0.75)])]
    # la barre : un délié épais qui rentre dans la panse ; à son bout, un empattement qui descend à 20°
    xb = rx + 10
    bh = F_T * 1.25
    bar = inter([rect(xb, ys, W, ys + bh)], [out])
    v = F_V * 0.8
    tooth = [poly([(xb, ys + bh - 1), (xb + v * T20, ys + bh - 1), (xb, ys + bh + v)])]   # 20° sur la verticale
    return unite(g, barb, bar, tooth), W, 36, 46


F_GLYPHS = {"P": f_P, "I": f_I, "G": f_G, "N": f_N, "O": f_O}


# ===========================================================================
# Composition
# ===========================================================================

def word(glyphs, text, cap, x=0.0, base=0.0, track=0.0, pairs=None):
    """Compose un mot. track et pairs en unités de 1000 = capitale. Renvoie (contours, largeur)."""
    sc = cap / 1000.0
    cx, out, prev_r = 0.0, [], None
    for i, ch in enumerate(text):
        c, W, lsb, rsb = glyphs[ch]()
        if i:
            cx += prev_r + lsb + track + (pairs or {}).get(text[i - 1] + ch, 0)
        out += [[[o[0]] + [(x + (cx + v) * sc) if j % 2 == 0 else (base + v * sc)
                           for j, v in enumerate(o[1:])] if o[0] != "Z" else ["Z"] for o in cc] for cc in c]
        cx += W
        prev_r = rsb
    return out, cx * sc


def stack(glyphs, text, cap, cx, top, gap):
    """Empile les lettres, centrées sur cx (enseigne verticale). Renvoie (contours, bas)."""
    sc = cap / 1000.0
    out, y = [], top
    for ch in text:
        c, W, lsb, rsb = glyphs[ch]()
        c = [[[o[0]] + [(cx + (v - W / 2) * sc) if j % 2 == 0 else (y + cap + v * sc)
                        for j, v in enumerate(o[1:])] if o[0] != "Z" else ["Z"] for o in cc] for cc in c]
        out += c
        y += cap + gap
    return out, y - gap
