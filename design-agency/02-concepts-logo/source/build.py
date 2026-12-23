#!/usr/bin/env python3
"""Pignon, étape 2 : pistes de logo.

Génère les masters SVG des trois pistes (lettres en tracés, aucun <text>, aucune police requise)
et injecte les mêmes tracés dans la planche HTML.

    cd 02-concepts-logo && python3 -I source/build.py

Base typographique : Archivo (SIL Open Font License 1.1), largeur 70, graisse 800 pour le nom,
largeur 80, graisse 620 pour les lignes « métier » et « lieu ». Les contours sont extraits une
fois pour toutes dans source/glyphes.json (extract_glyphs.py), puis redessinés ici.
"""
import copy
import json
import re
import math
import os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.dirname(HERE)
INK = "#111111"        # masters en noir : on juge la forme avant la couleur
BLEU, ENDUIT, ROSE = "#1F3557", "#F4F2EC", "#EC8C95"

G = json.load(open(os.path.join(HERE, "glyphes.json"), encoding="utf-8"))

try:   # opérations booléennes (union, différence) : pip install skia-pathops
    from pathops import Path as PPath, PathOp, op as p_op, union as p_union
except ImportError:  # pragma: no cover
    raise SystemExit("Il faut skia-pathops : PYTHONPATH=<dossier> python3 source/build.py")


def f(v):
    s = f"{v:.2f}".rstrip("0").rstrip(".")
    return "0" if s in ("-0", "", "-") else s


# ---------------------------------------------------------------------------
# Contours : listes d'opérations absolues ["M",x,y] ["L",x,y] ["Q",x1,y1,x,y] ["C",...] ["Z"]
# ---------------------------------------------------------------------------

def split(ops):
    out, cur = [], []
    for o in ops:
        cur.append(list(o))
        if o[0] == "Z":
            out.append(cur)
            cur = []
    if cur:
        out.append(cur)
    return out


def xform(contours, sc, x0, base):
    """Unités de police (y vers le haut) -> SVG (y vers le bas)."""
    res = []
    for c in contours:
        nc = []
        for o in c:
            if o[0] == "Z":
                nc.append(["Z"])
                continue
            pts = o[1:]
            nc.append([o[0]] + [v for j in range(0, len(pts), 2)
                                for v in (x0 + pts[j] * sc, base - pts[j + 1] * sc)])
        res.append(nc)
    return res


def oncurve(c):
    return [(o[-2], o[-1]) for o in c if o[0] != "Z"]


def area(c):
    p = oncurve(c)
    return 0.5 * sum(p[i][0] * p[(i + 1) % len(p)][1] - p[(i + 1) % len(p)][0] * p[i][1] for i in range(len(p)))


def reverse(c):
    """Inverse le sens d'un contour fermé (pour régler l'enroulement)."""
    segs, start = [], None
    cur = None
    for o in c:
        if o[0] == "M":
            start = cur = (o[1], o[2])
        elif o[0] == "Z":
            if cur != start:
                segs.append(("L", cur, [], start))
        else:
            end = (o[-2], o[-1])
            ctrl = [(o[i], o[i + 1]) for i in range(1, len(o) - 2, 2)]
            segs.append((o[0], cur, ctrl, end))
            cur = end
    out = [["M", *start]]
    for kind, a, ctrl, b in reversed(segs):
        out.append([kind] + [v for p in reversed(ctrl) for v in p] + [a[0], a[1]])
    out.append(["Z"])
    return out


def orient(contours, outer_sign=1):
    """Contours extérieurs d'un signe, contre-formes du signe opposé (règle nonzero)."""
    res = []
    for c in contours:
        res.append(c)
    return res


def d_of(contours):
    parts = []
    for c in contours:
        for o in c:
            if o[0] == "Z":
                parts.append("Z")
            else:
                parts.append(o[0] + " ".join(f(v) for v in o[1:]))
    return "".join(p if p == "Z" else p for p in parts).replace("Z", "Z ").strip()


def bbox(contours):
    pts = [p for c in contours for p in oncurve(c)]
    return min(p[0] for p in pts), min(p[1] for p in pts), max(p[0] for p in pts), max(p[1] for p in pts)


def shift(contours, dx, dy):
    res = []
    for c in contours:
        nc = []
        for o in c:
            if o[0] == "Z":
                nc.append(["Z"])
            else:
                nc.append([o[0]] + [v + (dx if i % 2 == 0 else dy) for i, v in enumerate(o[1:])])
        res.append(nc)
    return res


def scale_about(contours, s, cx, cy):
    res = []
    for c in contours:
        nc = []
        for o in c:
            if o[0] == "Z":
                nc.append(["Z"])
            else:
                nc.append([o[0]] + [(cx + (v - cx) * s) if i % 2 == 0 else (cy + (v - cy) * s)
                                    for i, v in enumerate(o[1:])])
        res.append(nc)
    return res


def centroid_x(contours):
    """Centre de masse horizontal (contours polygonaux, trous compris)."""
    A = Cx = 0.0
    for c in contours:
        p = oncurve(c)
        for i in range(len(p)):
            x0, y0 = p[i]
            x1, y1 = p[(i + 1) % len(p)]
            cr = x0 * y1 - x1 * y0
            A += cr
            Cx += (x0 + x1) * cr
    return Cx / (3 * A)


def poly(pts):
    c = [["M", *pts[0]]] + [["L", *p] for p in pts[1:]] + [["Z"]]
    return c


def ccw(c):
    """Sens anti-horaire à l'écran (aire négative en repère SVG)."""
    return c if area(c) < 0 else reverse(c)


def cw(c):
    return c if area(c) > 0 else reverse(c)


# --- opérations booléennes -------------------------------------------------

def to_pp(contours):
    p = PPath()
    pen = p.getPen()
    for c in contours:
        for o in c:
            k = o[0]
            if k == "M":
                pen.moveTo((o[1], o[2]))
            elif k == "L":
                pen.lineTo((o[1], o[2]))
            elif k == "Q":
                pen.qCurveTo((o[1], o[2]), (o[3], o[4]))
            elif k == "C":
                pen.curveTo((o[1], o[2]), (o[3], o[4]), (o[5], o[6]))
            elif k == "Z":
                pen.closePath()
    return p


def from_pp(p):
    out, cur, last = [], [], None
    for kind, pts in p.segments:
        if kind == "moveTo":
            cur = [["M", *pts[0]]]
            last = pts[0]
        elif kind == "lineTo":
            cur.append(["L", *pts[0]])
            last = pts[0]
        elif kind == "qCurveTo" and pts[-1] is None:
            # contour fermé fait uniquement de points hors courbe (convention TrueType)
            offs = list(pts[:-1])
            mid = lambda a, b: ((a[0] + b[0]) / 2, (a[1] + b[1]) / 2)
            cur = [["M", *mid(offs[-1], offs[0])]]
            for i, c in enumerate(offs):
                cur.append(["Q", *c, *mid(c, offs[(i + 1) % len(offs)])])
            cur.append(["Z"])
            out.append(cur)
            cur = []
        elif kind == "qCurveTo":
            pts = list(pts)
            offs, end = pts[:-1], pts[-1]
            for i, c in enumerate(offs):
                e = end if i == len(offs) - 1 else ((c[0] + offs[i + 1][0]) / 2, (c[1] + offs[i + 1][1]) / 2)
                cur.append(["Q", *c, *e])
            last = end
        elif kind == "curveTo":
            cur.append(["C", *pts[0], *pts[1], *pts[2]])
            last = pts[2]
        elif kind in ("closePath", "endPath"):
            cur.append(["Z"])
            out.append(cur)
            cur = []
    return out


def clean(contours):
    """Union : supprime les recouvrements, oriente les contours de façon cohérente."""
    r = PPath()
    p_union([to_pp(contours)], r.getPen())
    return from_pp(r)


def unite(*groups):
    return clean([c for g in groups for c in clean(g)])


def minus(a, b):
    return from_pp(p_op(to_pp(clean(a)), to_pp(clean(b)), PathOp.DIFFERENCE))


# ---------------------------------------------------------------------------
# Composition de texte à partir des contours d'Archivo
# ---------------------------------------------------------------------------

def glyph(font, ch):
    return copy.deepcopy(G[font]["glyphs"][ch])


def set_line(font, text, cap, x, base, track=0.0, pair_adjust=None, glyph_fn=None):
    """Compose une ligne. track et pair_adjust en unités de police (1000 = 1 cadratin)."""
    fnt = G[font]
    sc = cap / fnt["cap"]
    pos, cx, prev = [], 0.0, None
    for i, ch in enumerate(text):
        if prev is not None:
            cx += fnt["kern"].get(prev + ch, 0)
            cx += (pair_adjust or {}).get(prev + ch, 0)
        pos.append(cx)
        cx += fnt["glyphs"][ch]["adv"] + track
        prev = ch
    width_units = cx - track
    contours = []
    for i, ch in enumerate(text):
        if ch == " ":
            continue
        g = glyph(font, ch)
        ops = glyph_fn(i, ch, g, pos) if glyph_fn else g["ops"]
        contours += xform(split(ops), sc, x + pos[i] * sc, base)
    return contours, width_units * sc


def text_width(font, text, cap, track=0.0, pair_adjust=None):
    return set_line(font, text, cap, 0, 0, track, pair_adjust)[1]


# --- le nom ---------------------------------------------------------------

NAME = "Pignon"
NAME_ADJ = {"Pi": 4, "ig": 6, "gn": -4, "no": 2, "on": 0}   # approches optiques, unités de police


def g_ligature(i, ch, g, pos, bridge=True):
    """Le « gn » d'un seul trait : l'oreille du g devient une barre à hauteur d'x
    qui rejoint le fût du n. Un son [ɲ], une seule forme."""
    if ch != "g" or not bridge:
        return g["ops"]
    ops = g["ops"]
    # contour extérieur : 0..39 ; l'oreille occupe les opérations 17 à 23
    n_stem_left = (pos[i + 1] - pos[i]) + 43           # bord gauche du fût du n, repère du g
    xh = 527                                           # hauteur d'x (haut plat du n)
    bar_bottom = 434                                   # rejoint la panse là où elle redevient verticale
    new = ops[:17] + [["L", 300, xh], ["L", n_stem_left + 30, xh], ["L", n_stem_left + 30, bar_bottom],
                      ["L", 395, bar_bottom]] + ops[24:]
    return new


def name_contours(cap, x, base, ligature=True):
    fn = (lambda i, ch, g, pos: g_ligature(i, ch, g, pos, ligature))
    return set_line("nom", NAME, cap, x, base, 0, NAME_ADJ, fn)


def descent(cap):
    return 202 * cap / G["nom"]["cap"]


# --- la dent : un seul profil, une crémaillère droite -----------------------

FLANC = math.radians(20)   # angle de pression normalisé d'une crémaillère : 20°


def rack_edge(x0, x1, y, depth, pitch, land_ratio=0.42, down=True, n=None):
    """Points d'un bord droit denté (de gauche à droite). Dents trapézoïdales, flancs à 20°.
    Retourne la liste des points du profil, dents vers le bas si down."""
    if n is None:
        n = max(1, round((x1 - x0) / pitch))
    p = (x1 - x0) / n
    land = p * land_ratio
    run = depth * math.tan(FLANC)
    root = land + 2 * run
    gap = (p - root)
    sgn = 1 if down else -1
    pts = [(x0, y)]
    for k in range(n):
        a = x0 + k * p + gap / 2
        pts += [(a, y), (a + run, y + sgn * depth), (a + run + land, y + sgn * depth), (a + root, y)]
    pts.append((x1, y))
    return pts, (land, root, gap, p)


# ---------------------------------------------------------------------------
# Pistes
# ---------------------------------------------------------------------------

L1, L2 = "ATELIER DE DESIGN GRAPHIQUE", "SAINT-ÉTIENNE"


def line(text, cap, x, base, track, align="left", width=None):
    """Une ligne en capitales espacées ; si width, l'espacement est ajusté pour la justifier."""
    sc = cap / G["desc"]["cap"]
    w = text_width("desc", text, cap, track)
    if width:
        track = track + (width - w) / (len(text) - 1) / sc
        w = width
    x0 = {"left": x, "center": x - w / 2, "right": x - w}[align]
    c, _ = set_line("desc", text, cap, x0, base, track)
    return c, w


def mark(W, H, ink, signal=None, ink_colour=None):
    W, H = math.ceil(W - 0.01), math.ceil(H - 0.01)     # toile en nombres entiers
    return {"W": W, "H": H, "ink": clean(ink), "signal": clean(signal) if signal else [],
            "ink_colour": clean(ink_colour) if ink_colour else None}


def piste_a():
    """A. Logotype : le « gn » lié, composé comme un bandeau d'enseigne, sans cadre.
    Nom / filet / métier / lieu."""
    cap, pad = 150, 44
    nm, _ = name_contours(cap, 0, 0)
    x0, y0, x1, y1 = bbox(nm)
    w = x1 - x0
    nm = shift(nm, pad - x0, pad - y0)
    base_name = pad - y0
    rule_y = base_name + descent(cap) + 20
    rule_h = 8
    cap_d = 25
    b1 = rule_y + rule_h + 20 + cap_d
    b2 = b1 + cap_d * 1.75
    d1, _ = line(L1, cap_d, pad, b1, 40, width=w)
    d2, w2 = line(L2, cap_d, pad, b2, 40 + (w - text_width("desc", L1, cap_d, 40)) / (len(L1) - 1) / (cap_d / G["desc"]["cap"]))
    rule = [poly([(pad, rule_y), (pad + w, rule_y), (pad + w, rule_y + rule_h), (pad, rule_y + rule_h)])]
    sx = pad + w - w * 0.11
    tab = [poly([(sx, rule_y), (pad + w, rule_y), (pad + w, rule_y + rule_h), (sx, rule_y + rule_h)])]
    rule_col = [poly([(pad, rule_y), (sx + 0.6, rule_y), (sx + 0.6, rule_y + rule_h), (pad, rule_y + rule_h)])]
    lock = mark(w + 2 * pad, b2 + pad, nm + rule + d1 + d2, tab, nm + rule_col + d1 + d2)

    mot_c, _ = name_contours(cap, 0, 0)
    bx0, by0, bx1, by1 = bbox(mot_c)
    mot = mark(bx1 - bx0 + 64, 256, shift(mot_c, 32 - bx0, (256 - (by1 - by0)) / 2 - by0))

    # favicon : le « gn » seul, en réserve dans une tuile
    fn = (lambda i, ch, g, pos: g_ligature(i, ch, g, pos, True))
    gn, _ = set_line("nom", "gn", 300, 0, 0, 0, NAME_ADJ, fn)
    gn = clean(gn)
    x0, y0, x1, y1 = bbox(gn)
    s = 256 * 0.74 / max(x1 - x0, y1 - y0)
    gn = scale_about(gn, s, 0, 0)
    x0, y0, x1, y1 = bbox(gn)
    gn = shift(gn, 128 - (x0 + x1) / 2, 128 - (y0 + y1) / 2)
    fav = mark(256, 256, minus([rounded_square(0, 0, 256, 256, 36)], gn))
    return lock, mot, fav


def rounded_square(x0, y0, x1, y1, r):
    k = 0.5523
    return [["M", x0 + r, y0], ["L", x1 - r, y0], ["C", x1 - r + k * r, y0, x1, y0 + r - k * r, x1, y0 + r],
            ["L", x1, y1 - r], ["C", x1, y1 - r + k * r, x1 - r + k * r, y1, x1 - r, y1], ["L", x0 + r, y1],
            ["C", x0 + r - k * r, y1, x0, y1 - r + k * r, x0, y1 - r], ["L", x0, y0 + r],
            ["C", x0, y0 + r - k * r, x0 + r - k * r, y0, x0 + r, y0], ["Z"]]


def toothed_band(x0, x1, top, bottom, depth, pitch, land_ratio=0.44, n=None):
    """Bande dont le bord bas est une crémaillère droite. Retourne (bande, dents individuelles)."""
    edge, (land, root, gap, p) = rack_edge(x0, x1, bottom, depth, pitch, land_ratio, n=n)
    band = [poly([(x0, top), (x1, top)] + list(reversed(edge)))]
    teeth = []
    for k in range(1, len(edge) - 1, 4):
        a, b, c, d = edge[k:k + 4]
        teeth.append(poly([(a[0], bottom - 0.6), (d[0], bottom - 0.6), c, b]))
    return band, teeth, (land, root, gap, p)


def piste_b():
    """B. Bandeau d'enseigne : le nom en réserve dans une bande dont le bord bas est une
    crémaillère droite (une dent, un seul profil). Puis le métier, puis le lieu."""
    cap, pad = 128, 40
    nm, _ = name_contours(cap, 0, 0, ligature=False)
    x0, y0, x1, y1 = bbox(nm)
    wn = x1 - x0
    padx = cap * 0.42
    top = pad
    base = top + cap * 0.30 + cap
    bottom = base + descent(cap) + cap * 0.22
    bx0, bx1 = pad, pad + wn + 2 * padx
    nm = shift(nm, bx0 + padx - x0, base)
    depth = cap * 0.26
    band, teeth, _ = toothed_band(bx0, bx1, top, bottom, depth, pitch=cap * 0.52)
    cx = (bx0 + bx1) / 2
    cap_d = 26
    b1 = bottom + depth + 26 + cap_d
    b2 = b1 + cap_d * 1.75
    d1, _ = line(L1, cap_d, cx, b1, 90, align="center")
    d2, _ = line(L2, cap_d, cx, b2, 90, align="center")
    ink = minus(band, nm) + d1 + d2
    pink = teeth[-1]
    ink_col = minus(minus(band, nm), [pink]) + d1 + d2
    lock = mark(bx1 + pad, b2 + pad, ink, [pink], ink_col)
    compact = mark(bx1 + pad, bottom + depth + pad, minus(band, nm), [pink], minus(minus(band, nm), [pink]))

    # favicon : un morceau de bandeau, le P en réserve, trois dents
    P, _ = set_line("nom", "P", 150, 0, 0)
    x0, y0, x1, y1 = bbox(P)
    t, b = 24, 192
    P = shift(P, 128 - (x0 + x1) / 2 + 6, (t + b) / 2 - (y0 + y1) / 2)
    band2, teeth2, _ = toothed_band(16, 240, t, b, 40, 74, land_ratio=0.44, n=3)
    fav = mark(256, 256, minus(band2, P))
    return lock, compact, fav


def p_dent(x, top, h):
    """C. Le P-dent : un fût et, pour panse, une dent de crémaillère couchée (flancs à 20°),
    comme une enseigne drapeau qui sort du mur."""
    stem = h * 0.25
    bowl_h = h * 0.64
    depth = h * 0.46
    th = h * 0.145         # épaisseur des flancs, mesurée à la verticale
    sw = h * 0.235         # épaisseur du bout de la dent
    t = math.tan(FLANC)
    a, b = x + stem, x + stem + depth
    run = depth * t
    outer = poly([(x, top), (a, top), (b, top + run), (b, top + bowl_h - run), (a, top + bowl_h),
                  (a, top + h), (x, top + h)])
    ix1 = b - sw
    inner = poly([(a, top + th), (ix1, top + th + (ix1 - a) * t),
                  (ix1, top + bowl_h - th - (ix1 - a) * t), (a, top + bowl_h - th)])
    return minus([outer], [inner]), [inner], (x, top, b, top + h)


def piste_c():
    """C. Symbole + logotype : le P-dent, puis le nom, le métier et le lieu."""
    sym, inner, (sx0, sy0, sx1, sy1) = p_dent(0, 0, 200)
    gx = (sx0 + sx1) / 2
    dx, dy = 128 - gx + 3, (256 - (sy1 - sy0)) / 2   # centre géométrique, +3 : la panse pointue allège la droite
    symbole = mark(256, 256, shift(sym, dx, dy), shift(inner, dx, dy))

    pad, cap = 44, 116
    cap_d = 21
    s_h = cap + descent(cap) + 16 + cap_d * 2.75   # nom, jambage du g, puis deux lignes
    sym2, inner2, (a0, b0, a1, b1) = p_dent(pad, pad, s_h)
    xn = a1 + s_h * 0.17
    nm, _ = name_contours(cap, 0, 0, ligature=False)
    x0, y0, x1, y1 = bbox(nm)
    wn = x1 - x0
    nm = shift(nm, xn - x0, pad + cap)    # haut de la capitale aligné sur le haut du symbole
    yb = pad + s_h                        # pied du symbole = ligne de base du lieu
    d1, _ = line(L1, cap_d, xn, yb - cap_d * 1.75, 40, width=wn)
    tr = 40 + (wn - text_width("desc", L1, cap_d, 40)) / (len(L1) - 1) / (cap_d / G["desc"]["cap"])
    d2, w2 = line(L2, cap_d, xn, yb, tr)
    lock = mark(xn + wn + pad, pad + s_h + pad, sym2 + nm + d1 + d2, inner2)
    # compact : symbole haut comme le nom (capitale + jambage), sans lignes
    sh3 = cap + descent(cap)
    sym3, inner3, (c0, c1_, c2, c3) = p_dent(pad, pad, sh3)
    xn3 = c2 + sh3 * 0.30   # assez d'air pour ne pas lire « PPignon »
    nm3, _ = name_contours(cap, 0, 0, ligature=False)
    x0, y0, x1, y1 = bbox(nm3)
    nm3 = shift(nm3, xn3 - x0, pad + cap)
    compact = mark(xn3 + (x1 - x0) + pad, pad + sh3 + pad, sym3 + nm3, inner3)
    return lock, compact, symbole


# ---------------------------------------------------------------------------
# Sorties
# ---------------------------------------------------------------------------

# ---------------------------------------------------------------------------
# Épures de construction (planche uniquement : elles contiennent du texte)
# ---------------------------------------------------------------------------

ANNOT = "#5E5A52"     # 6,1:1 sur blanc d'enduit
MONO = "font-family=\"'IBM Plex Mono', ui-monospace, Menlo, monospace\""


def _t(x, y, s, anchor="start", size=11):
    return (f'<text x="{f(x)}" y="{f(y)}" {MONO} font-size="{size}" fill="{ANNOT}" '
            f'text-anchor="{anchor}">{s}</text>')


def _l(x0, y0, x1, y1, dash=False, w=1):
    da = ' stroke-dasharray="3 3"' if dash else ""
    return f'<line x1="{f(x0)}" y1="{f(y0)}" x2="{f(x1)}" y2="{f(y1)}" stroke="{ANNOT}" stroke-width="{w}"{da}/>'


def _cote_h(x0, x1, y, label, below=False):
    s = _l(x0, y, x1, y) + _l(x0, y - 5, x0, y + 5) + _l(x1, y - 5, x1, y + 5)
    return s + _t((x0 + x1) / 2, y + (16 if below else -6), label, "middle")


def _cote_v(x, y0, y1, label, side="right"):
    s = _l(x, y0, x, y1) + _l(x - 5, y0, x + 5, y0) + _l(x - 5, y1, x + 5, y1)
    dx, anc = (8, "start") if side == "right" else (-8, "end")
    return s + _t(x + dx, (y0 + y1) / 2 + 4, label, anc)


def _arc(cx, cy, r, a0, a1, label, lx, ly):
    """Arc d'angle (degrés, sens écran) et sa valeur."""
    p0 = (cx + r * math.cos(math.radians(a0)), cy + r * math.sin(math.radians(a0)))
    p1 = (cx + r * math.cos(math.radians(a1)), cy + r * math.sin(math.radians(a1)))
    return (f'<path d="M{f(p0[0])} {f(p0[1])}A{f(r)} {f(r)} 0 0 1 {f(p1[0])} {f(p1[1])}" '
            f'fill="none" stroke="{ANNOT}" stroke-width="1"/>' + _t(lx, ly, label))


def _svg(w, h, body, label):
    return (f'<svg class="epure" viewBox="0 0 {w} {h}" role="img" aria-label="{label}">{body}</svg>')


def epure_a():
    W, H = 560, 300
    cap = 150
    fnt, sc = G["nom"], cap / G["nom"]["cap"]
    pos, cx = [], 0.0
    for i, chr_ in enumerate(NAME):           # mêmes approches que set_line
        if i:
            cx += fnt["kern"].get(NAME[i - 1] + chr_, 0) + NAME_ADJ.get(NAME[i - 1] + chr_, 0)
        pos.append(cx)
        cx += fnt["glyphs"][chr_]["adv"]
    x_i, x_o = pos[1] * sc, pos[4] * sc       # du i jusqu'au o exclu
    dx = 104 - x_i
    base = 62 + cap
    word, _ = name_contours(cap, dx, base)
    ghost, _ = name_contours(cap, dx, base, ligature=False)
    ear = minus(ghost, word)
    bar = minus(word, ghost)
    xh, ch = base - 527 * sc, base - cap
    clip_x1 = x_o + dx - 6
    b = '<defs><clipPath id="epure-a-clip"><rect x="108" y="0" width="{}" height="{}"/></clipPath></defs>'.format(
        f(clip_x1 - 108), H)
    for y, lab in ((ch, "capitale"), (xh, "hauteur d’x"), (base, "ligne de base")):
        b += _l(0, y, W, y, dash=True) + _t(6, y - 5, lab)
    b += f'<path clip-path="url(#epure-a-clip)" fill="{INK}" d="{d_of(word)}"/>'
    b += (f'<path fill="none" stroke="{ANNOT}" stroke-width="1.2" stroke-dasharray="4 3" '
          f'd="{d_of(ear)}"/>')
    ex0, ey0, ex1, ey1 = bbox(ear)
    b += _l(ex1 + 2, ey0 + 4, 424, 30) + _t(428, 26, "oreille d’origine") + _t(428, 40, "(Archivo), retirée")
    bx0, by0, bx1, by1 = bbox(bar)
    bxm = (bx0 + bx1) / 2
    b += _l(bxm + 8, (by0 + by1) / 2, 424, xh + 40) + _t(428, xh + 44, "barre de liaison") + _t(428, xh + 58, "posée sur l’x")
    b += _t(428, base + 34, "un son [ɲ],") + _t(428, base + 48, "un seul trait")
    return _svg(W, H, b, "Construction de la piste A : l’oreille du g devient une barre qui rejoint le n")


def epure_b():
    W, H = 560, 340
    top, bottom, depth, pitch = 20, 150, 84, 154
    edge, (land, root, gap, p) = rack_edge(-96, 520, bottom, depth, pitch, 0.44, n=4)
    band = [poly([(-96, top), (520, top)] + list(reversed(edge)))]
    teeth = []
    for k in range(1, len(edge) - 1, 4):
        a, bb, c, d = edge[k:k + 4]
        teeth.append(poly([(a[0], bottom - 0.6), (d[0], bottom - 0.6), c, bb]))
    sig = teeth[-1]
    tip = bottom + depth
    b = f'<path fill="{INK}" d="{d_of(minus(band, [sig]))}"/>'
    b += f'<path fill="#A8A398" d="{d_of([sig])}"/>'
    centre = [(edge[k][0] + edge[k + 3][0]) / 2 for k in range(1, len(edge) - 1, 4)]
    t1 = edge[6]                                    # 2e dent, coin bas gauche
    b += _l(t1[0], bottom - 6, t1[0], tip, dash=True)
    b += _arc(t1[0], t1[1], 52, 270, 250, "20°", t1[0] - 46, t1[1] - 58)
    gx = (centre[1] + centre[2]) / 2
    b += _cote_v(gx, bottom, tip, "") + _t(gx, tip + 18, "0,26 C", "middle")
    b += _cote_h(centre[1], centre[2], tip + 44, "pas 0,52 C", below=True)
    b += _l(centre[3], tip + 4, centre[3], tip + 22) + _t(W - 12, tip + 36, "dernière dent : le signal rose", "end")
    b += _t(16, H - 26, "C : hauteur de capitale du nom. Flancs à 20°, l’angle")
    b += _t(16, H - 10, "d’une crémaillère normalisée. Bord droit, jamais en roue.")
    return _svg(W, H, b, "Construction de la piste B : la dent de crémaillère, flancs à 20°")


def epure_c():
    W, H = 560, 340
    h = 270
    x, top = 150, 34
    sym, inner, (x0, y0, x1, y1) = p_dent(x, top, h)
    stem, bowl_h, depth = h * 0.25, h * 0.64, h * 0.46
    b = f'<path fill="{INK}" d="{d_of(sym)}"/>'
    b += (f'<path fill="none" stroke="{ANNOT}" stroke-width="1.2" stroke-dasharray="4 3" d="{d_of(inner)}"/>')
    b += _cote_v(x - 22, top, top + h, "h", side="left")
    b += _cote_h(x, x + stem, top + h + 18, "0,25 h", below=True)
    b += _cote_v(x1 + 22, top, top + bowl_h, "0,64 h")
    b += _cote_h(x + stem, x1, top - 12, "0,46 h")
    a = x + stem
    b += _l(a, top, a + 110, top, dash=True)
    b += _arc(a, top, 92, 0, 20, "20°", a + 98, top + 26)
    ix = (bbox(inner)[0] + bbox(inner)[2]) / 2
    iy = bbox(inner)[3]
    b += _l(ix, iy - 10, 336, top + bowl_h + 64) + _t(340, top + bowl_h + 68, "contre-forme : rose en couleur,")
    b += _t(340, top + bowl_h + 82, "vide en une couleur")
    return _svg(W, H, b, "Construction de la piste C : un fût et une dent couchée, flancs à 20°")


def svg_doc(title, m, fill=INK, signal=None, desc=""):
    body = ""
    ink = m["ink"]
    if signal and m["signal"]:
        body += f'  <path id="signal" fill="{signal}" d="{d_of(m["signal"])}"/>\n'
        ink = m["ink_colour"] or ink
    body += f'  <path id="trace" fill="{fill}" d="{d_of(ink)}"/>'
    d = f"\n  <desc>{desc}</desc>" if desc else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {f(m["W"])} {f(m["H"])}" '
            f'width="{f(m["W"])}" height="{f(m["H"])}" role="img" aria-labelledby="title">\n'
            f'  <title id="title">{title}</title>{d}\n{body}\n</svg>\n')


def typo_fr(html):
    """Espaces insécables du français, dans le texte seulement (pas dans les balises,
    ni dans <style> ou <script>)."""
    out, skip = [], False
    for part in re.split(r"(<[^>]+>)", html):
        if part.startswith("<"):
            low = part.lower()
            if low.startswith(("<style", "<script")):
                skip = True
            elif low.startswith(("</style", "</script")):
                skip = False
            out.append(part)
            continue
        if not skip:
            part = re.sub(r" ([;!?])", "\u202f\\1", part)
            part = re.sub(r" :", "\u00a0:", part)
            part = part.replace("« ", "«\u00a0").replace(" »", "\u00a0»")
            part = re.sub(r"(\d) %", "\\1\u202f%", part)
            part = re.sub(r"(\d) (mm|cm|px|m)\b", "\\1\u00a0\\2", part)
        out.append(part)
    return "".join(out)


def symbols(id_, m):
    """Deux symboles pour la planche : une couleur (currentColor) et couleur + signal rose."""
    vb = f'viewBox="0 0 {f(m["W"])} {f(m["H"])}"'
    s = f'<symbol id="{id_}" {vb}><path fill="currentColor" d="{d_of(m["ink"])}"/></symbol>'
    if m["signal"]:
        s += (f'<symbol id="{id_}-sig" {vb}><path fill="var(--signal, {ROSE})" d="{d_of(m["signal"])}"/>'
              f'<path fill="currentColor" d="{d_of(m["ink_colour"] or m["ink"])}"/></symbol>')
    return s


def write(name, content):
    with open(os.path.join(OUT, name), "w", encoding="utf-8") as fh:
        fh.write(content)


def main():
    a_lock, a_mot, a_fav = piste_a()
    b_lock, b_compact, b_fav = piste_b()
    c_lock, c_compact, c_sym = piste_c()
    def desc_of(fn):
        if fn.startswith("concept-a"):
            return "Master en noir. Archivo (SIL OFL 1.1), g redessiné, vectorisé."
        return "Master en noir. Composé en Archivo (SIL OFL 1.1), approches retouchées, vectorisé."
    files = {
        "concept-a": ("Pignon, piste A : le gn lié", a_lock),
        "concept-a-mot": ("Pignon, piste A : logotype seul", a_mot),
        "concept-a-favicon": ("Pignon, piste A : favicon", a_fav),
        "concept-b": ("Pignon, piste B : le bandeau denté", b_lock),
        "concept-b-compact": ("Pignon, piste B : bandeau seul", b_compact),
        "concept-b-favicon": ("Pignon, piste B : favicon", b_fav),
        "concept-c": ("Pignon, piste C : le P denté", c_lock),
        "concept-c-compact": ("Pignon, piste C : symbole et nom", c_compact),
        "concept-c-symbole": ("Pignon, piste C : symbole et favicon", c_sym),
    }
    for fn, (title, m) in files.items():
        write(fn + ".svg", svg_doc(title, m, desc=desc_of(fn)))
    # versions couleur indicatives (bleu de travail, signal rose)
    for fn in ("concept-a", "concept-b", "concept-c"):
        title, m = files[fn]
        write(fn + "-couleur.svg", svg_doc(title + " (couleur)", m, fill=BLEU, signal=ROSE, desc="Premier passage couleur."))
    sprite = "".join(symbols(k, m) for k, (t, m) in files.items())
    write("source/_sprite.html", sprite)
    tpl_path = os.path.join(HERE, "planche.src.html")
    if os.path.exists(tpl_path):
        tpl = open(tpl_path, encoding="utf-8").read()
        svg = f'<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">{sprite}</svg>'
        html = tpl.replace("<!--SPRITE-->", svg)
        dims = {k: (m["W"], m["H"]) for k, (t, m) in files.items()}

        def logo(mo):
            key, sig, label = mo.group(1), mo.group(2) or "", (mo.group(3) or "")[1:]
            w, h = dims[key]
            aria = f'role="img" aria-label="{label}"' if label else 'aria-hidden="true"'
            return (f'<svg class="logo" viewBox="0 0 {w} {h}" {aria}>'
                    f'<use href="#{key}{sig}" width="{w}" height="{h}"/></svg>')
        html = re.sub(r"\{\{logo:([a-z-]+?)(-sig)?(\|[^}]*)?\}\}", logo, html)
        for k, fn in (("A", epure_a), ("B", epure_b), ("C", epure_c)):
            html = html.replace(f"<!--EPURE-{k}-->", fn())
        html = typo_fr(html)                  # après les épures : leurs légendes suivent aussi les règles
        write("planche.html", html)
    write("source/_epures.html", "<!doctype html><meta charset=utf-8><body style='background:#F4F2EC'>"
          + "".join(fn() for fn in (epure_a, epure_b, epure_c)))
    for fn, (t, m) in files.items():
        print(f"{fn:22s} {f(m['W'])} x {f(m['H'])}")


if __name__ == "__main__":
    main()
