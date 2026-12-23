#!/usr/bin/env python3
"""Pignon, étape 2, second tour : pistes D, E et F.

Le nom est dessiné lettre par lettre dans source/lettres2.py (aucune police) ; les lignes
« métier » et « lieu » sont composées en Archivo (largeur 80, graisse 620), comme au premier tour.
Génère les masters SVG, le sprite, la planche planche-2.html à partir de source/planche-2.src.html,
et corrige au passage la planche du premier tour (build.py est relancé à l'identique).

    cd 02-concepts-logo && PYTHONPATH=<skia-pathops> python3 source/build2.py

Une seule série de mesures par piste : les fonctions piste_d/e/f produisent toutes les versions
(bloc complet, version courte, favicon) à partir des mêmes constantes.
"""
import math
import os
import re
import sys

HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
sys.dont_write_bytecode = True

import build as B                                   # noqa: E402
from build import (f, poly, clean, unite, minus, bbox, shift, d_of, line, text_width, G,  # noqa: E402
                   L1, L2, INK, BLEU, ENDUIT, ROSE, typo_fr, _t, _l, _cote_h, _cote_v, _arc, _svg)
import lettres2 as L                                # noqa: E402
from lettres2 import rect, inter, T20               # noqa: E402

OUT = os.path.dirname(HERE)
NOM = "PIGNON"


def mk(W, H, ink, signal=None, tile=None):
    """Un logo : encre, signal rose (formes séparées, jamais superposées), tuile claire éventuelle.
    L'encre « couleur » est l'encre moins le signal : les deux se touchent bord à bord."""
    W, H = math.ceil(W - 0.01), math.ceil(H - 0.01)
    ink = clean(ink)
    sig = clean(signal) if signal else []
    return {"W": W, "H": H, "ink": ink, "signal": sig,
            "ink_colour": minus(ink, sig) if sig else None, "tile": tile}


def area_of(contours):
    p = B.to_pp(contours)
    return abs(p.area)


def track_for(text, cap, width, track0=40):
    """Espacement (unités de police) qui justifie une ligne à la largeur voulue."""
    sc = cap / G["desc"]["cap"]
    return track0 + (width - text_width("desc", text, cap, track0)) / (len(text) - 1) / sc


# ---------------------------------------------------------------------------
# D « Le fronton » : le nom dans un pignon au trait, toit à 20°
# ---------------------------------------------------------------------------
D_PAIRS = {"PI": -10, "IG": 0, "GN": 10, "NO": 0, "ON": 0}


def fronton(x0, x1, y_bas, t):
    """Pentagone au trait : murs verticaux, toit à 20°. y_bas = bas extérieur.
    Retourne (cadre, y_egout extérieur, y_faîte extérieur, sommets intérieurs)."""
    W = x1 - x0
    xc = (x0 + x1) / 2
    rise = W / 2 * T20
    return xc, rise


def d_frame(x0, x1, y_e, y_b, t):
    """Cadre en pignon. y_e : égout (haut des murs) extérieur ; y_b : bas extérieur."""
    xc = (x0 + x1) / 2
    y_a = y_e - (x1 - x0) / 2 * T20
    outer = poly([(x0, y_b), (x0, y_e), (xc, y_a), (x1, y_e), (x1, y_b)])
    dy = t / math.cos(math.radians(20))          # décalage vertical d'une rive de toit d'épaisseur t
    yi_e = y_e - t * T20 + dy                     # égout intérieur
    inner = poly([(x0 + t, y_b - t), (x0 + t, yi_e), (xc, y_a + dy), (x1 - t, yi_e), (x1 - t, y_b - t)])
    return minus([outer], [inner]), outer, inner, y_a, y_a + dy


def piste_d():
    C, pad = 112, 40
    t = round(C * 0.13, 1)              # trait du cadre
    px = C * 0.56                       # air entre le nom et les murs
    cap_d = round(C * 0.235, 1)
    nm, wn = L.word(L.D_GLYPHS, NOM, C, 0, 0, pairs=D_PAIRS)
    nx0, ny0, nx1, ny1 = bbox(nm)
    wn = nx1 - nx0
    x0 = pad
    x1 = x0 + wn + 2 * (t + px)
    xc = (x0 + x1) / 2
    y_a = pad
    y_e = y_a + (x1 - x0) / 2 * T20
    # le lieu dans le tympan, le nom sur le mur, le métier dessous
    top_nom = y_e + C * 0.30
    base_nom = top_nom + C
    b_l1 = base_nom + C * 0.40 + cap_d
    y_b = b_l1 + C * 0.42 + t
    frame, outer, inner, ya, yi_a = d_frame(x0, x1, y_e, y_b, t)
    nm = shift(nm, x0 + t + px - nx0, base_nom)
    d1, _ = line(L1, cap_d, x0 + t + px, b_l1, 40, width=wn)
    # lieu : centré, assez bas dans le tympan pour garder 0,2 C d'air sous les rives
    tr2 = 150
    w2 = text_width("desc", L2, cap_d, tr2)
    b_l2 = top_nom - C * 0.62
    d2, _ = line(L2, cap_d, xc, b_l2, tr2, align="center")
    lock = mk(x1 + pad, y_b + pad, frame + nm + d1 + d2)

    # version courte : le cadre et le nom, rien d'autre ; même trait, même air
    yb2 = base_nom + C * 0.42 + t
    frame2, *_ = d_frame(x0, x1, y_e, yb2, t)
    compact = mk(x1 + pad, yb2 + pad, frame2 + nm)

    # favicon : le P du nom, seul. Le pignon n'y entre pas : à 16 px, un pentagone devient l'icône « Accueil ».
    fav = mk(256, 256, d_fav_P(16), tile=tile_square())
    return lock, compact, fav, {"t": t, "C": C, "cap_d": cap_d, "wn": wn}


def d_fav_P(u):
    """P de la piste D sur la grille : fût 3 px, traverses 2 px, 12 px de haut."""
    x0, top, bot = 4 * u, 2 * u, 14 * u
    s, h = 3 * u, 2 * u
    W, bh = 9 * u, 7 * u
    stem = rect(x0, top, x0 + s, bot)
    out = L.rrect(x0, top, x0 + W, top + bh, (0, 3 * u, 3 * u, 0), (0, 3 * u, 3 * u, 0), k=0.62)
    inn = L.rrect(x0 + s, top + h, x0 + W - s, top + bh - h, (0, 1.5 * u, 1.5 * u, 0), (0, 1.2 * u, 1.2 * u, 0), k=0.68)
    return unite([stem], minus([out], [inn]))


def tile_square():
    return [B.rounded_square(0, 0, 256, 256, 40)]


# ---------------------------------------------------------------------------
# E « Le pochoir » : capitales géométriques, tous les ponts sur une même ligne de coupe
# ---------------------------------------------------------------------------
E_PAIRS = {"PI": -10, "IG": 0, "GN": 0, "NO": 0, "ON": 0}


def piste_e():
    C, pad = 150, 44
    nm, _ = L.word(L.E_GLYPHS, NOM, C, 0, 0, pairs=E_PAIRS)
    nx0, ny0, nx1, ny1 = bbox(nm)
    wn = nx1 - nx0
    base = pad + C
    nm = shift(nm, pad - nx0, base)
    nm = L.e_cut(nm, C, base)
    cut_top, cut_bot = base + L.E_CUT[0] * C / 1000, base + L.E_CUT[1] * C / 1000
    # le métier au-dessus de la coupe, le lieu dessous : la coupe traverse tout le bloc
    cap_d = round(C * 0.19, 1)
    xd = pad + wn + C * 0.50
    d1, w1 = line(L1, cap_d, xd, cut_top, 40)
    d2, w2 = line(L2, cap_d, xd, cut_bot + cap_d, track_for(L2, cap_d, w1) if False else 40)
    W = xd + max(w1, w2) + pad
    lock = mk(W, base + pad, nm + d1 + d2)
    compact = mk(pad + wn + pad, base + pad, nm)

    # favicon : le P au pochoir, calé sur la grille (16 unités = 1 px)
    u = 16
    fav = mk(256, 256, e_fav_P(u), tile=tile_square())
    return lock, compact, fav, {"C": C, "cap_d": cap_d, "wn": wn, "cut": cut_bot - cut_top}


def e_fav_P(u):
    """P au pochoir dessiné sur la grille : fût 2 px, panse 2 px, coupe de 1 px."""
    x0, top, bot = 4 * u, 2 * u, 14 * u
    s = 2 * u
    bh = 9 * u                     # panse : 9 px sur 12
    W = 8 * u
    rr = bh / 2
    stem = rect(x0, top, x0 + s, bot)
    out = unite([rect(x0, top, x0 + W - rr, top + bh)], [L.ellipse(x0 + W - rr, top + rr, rr, rr)])
    ri = rr - s
    inn = unite([rect(x0 + s, top + s, x0 + W - rr, top + bh - s)], [L.ellipse(x0 + W - rr, top + rr, ri, ri)])
    P = unite([stem], minus(out, inn))
    return minus(P, [rect(0, top + 4 * u, 256, top + 5 * u)])


# ---------------------------------------------------------------------------
# F « La latine » : capitales à empattements en dents, composition d'enseigne centrée
# ---------------------------------------------------------------------------
F_PAIRS = {"PI": -6, "IG": 0, "GN": 0, "NO": 0, "ON": 0}


def piste_f():
    C, pad = 132, 44
    nm, _ = L.word(L.F_GLYPHS, NOM, C, 0, 0, pairs=F_PAIRS)
    nx0, ny0, nx1, ny1 = bbox(nm)
    wn = nx1 - nx0
    base = pad + C
    nm = shift(nm, pad - nx0, base)
    xc = pad + wn / 2
    cap_d = round(C * 0.19, 1)
    b1 = base + C * 0.36 + cap_d
    b2 = b1 + cap_d * 1.75
    d1, _ = line(L1, cap_d, xc, b1, 90, align="center")
    d2, _ = line(L2, cap_d, xc, b2, 90, align="center")
    lock = mk(pad + wn + pad, b2 + pad, nm + d1 + d2)
    compact = mk(pad + wn + pad, base + pad, nm)
    u = 16
    fav = mk(256, 256, f_fav_P(u), tile=tile_square())
    # l'enseigne verticale : les mêmes lettres, empilées sur un axe
    Cv, gap = 132, 132 * 0.22
    col, bottom = L.stack(L.F_GLYPHS, NOM, Cv, 0, 0, gap)
    vx0, vy0, vx1, vy1 = bbox(col)
    col = shift(col, pad - vx0, pad - vy0)
    drapeau = mk(pad + (vx1 - vx0) + pad, pad + (vy1 - vy0) + pad, col)
    return lock, compact, fav, drapeau, {"C": C, "cap_d": cap_d, "wn": wn}


def f_last_tooth(C, dx, base):
    """La dernière dent : l'empattement extérieur, en tête du fût droit du dernier N."""
    sc = C / 1000
    _, wfull = L.word(L.F_GLYPHS, NOM, 1000, 0, 0, pairs=F_PAIRS)
    W = 920
    r1 = (wfull - W) + W - L.F_E          # bord droit du fût droit du dernier N, repère du mot
    v = L.F_V * 0.85
    e = v * T20
    pts = [(r1, -1000), (r1 + e, -1000), (r1, -1000 + v)]
    return poly([(dx + x * sc, base + y * sc) for x, y in pts])


def f_fav_P(u):
    x0, top, bot = 5 * u, 2 * u, 14 * u
    s = 3 * u
    stem = rect(x0, top, x0 + s, bot)
    e = u
    w = [poly([(x0, bot), (x0 - e, bot), (x0, bot - 2.5 * u)]), poly([(x0 + s, bot), (x0 + s + e, bot), (x0 + s, bot - 2.5 * u)]),
         poly([(x0, top), (x0 - e, top), (x0, top + 2.5 * u)])]
    W, bh, tt = 8 * u, 7 * u, 1 * u
    ry = bh / 2
    out = L.rrect(x0, top, x0 + W, top + bh, (0, 3.5 * u, 3.5 * u, 0), (0, ry, ry, 0))
    inn = L.rrect(x0 + s, top + tt, x0 + W - 2 * u, top + bh - tt, (0, 2 * u, 2 * u, 0), (0, ry - tt, ry - tt, 0))
    return unite([stem], w, minus([out], [inn]))


# ---------------------------------------------------------------------------
# Épures de construction (planche seulement)
# ---------------------------------------------------------------------------
from build import ANNOT  # noqa: E402


def _ink(c):
    return f'<path fill="{INK}" d="{d_of(c)}"/>'


def epure_d():
    W, H = 560, 340
    C, x, base = 210, 36, 262
    g, wg = L.word(L.D_GLYPHS, "G", C, x, base)
    b = _ink(g)
    sc = C / 1000
    # la coupe du bec : un point et une pente
    px, py = x + 1000 * L.D_CUT_X * sc, base - 575 * sc
    ex = 286
    ey = py - (ex - px) * T20
    b += _l(px, py, ex, ey, dash=True)
    b += _l(px, py, px + 120, py, dash=True)
    b += _arc(px, py, 104, -20, 0, "20°", px + 110, py - 12)
    # le cadre, en petit, à droite : sa rive gauche est parallèle à la coupe
    fx0, fx1, fy_e, fy_b, t = 300, 536, 216, 306, 6
    fr, outer, inner, ya, yia = d_frame(fx0, fx1, fy_e, fy_b, t)
    b += _ink(fr)
    nm, wn = L.word(L.D_GLYPHS, NOM, 30, 0, 0, pairs=D_PAIRS)
    nx0, _, nx1, _ = bbox(nm)
    b += _ink(shift(nm, (fx0 + fx1) / 2 - (nx0 + nx1) / 2, fy_e + 52))
    b += _l(fx0, fy_e, fx0 + 70, fy_e, dash=True)
    b += _arc(fx0, fy_e, 58, -20, 0, "20°", fx0 + 62, fy_e - 4)
    b += _t(300, 112, "La coupe du G et les rives du toit")
    b += _t(300, 127, "ont la même pente : 20°, l’angle")
    b += _t(300, 142, "des flancs de la dent.")
    b += _t(36, 326, "Cadre : trait 0,13 C · air autour du nom 0,56 C")
    return _svg(W, H, b, "Construction de la piste D : la coupe du G parallèle au toit, à 20°")


def epure_e():
    W, H = 560, 340
    C, x, base = 150, 36, 232
    nm, w = L.word(L.E_GLYPHS, "PIGN", C, x, base, pairs=E_PAIRS)
    nm = L.e_cut(nm, C, base)
    clip = rect(0, 0, 430, H)
    b = _ink(inter(nm, [clip]))
    ct, cb = base + L.E_CUT[0] * C / 1000, base + L.E_CUT[1] * C / 1000
    b += _l(20, ct, 540, ct, dash=True) + _l(20, cb, 540, cb, dash=True)
    b += _cote_v(462, ct, cb, "0,112 C")
    # contre-forme du P : deux bandes égales de part et d'autre de la coupe
    sc = C / 1000
    it, ib = base - 812 * sc, base - 488 * sc
    xp = x + 300 * sc
    b += _cote_v(xp, it, ct, "", side="left") + _cote_v(xp, cb, ib, "", side="left")
    b += _t(36, base + 34, "Contre-forme du P : 0,106 C de part et d’autre de la coupe.")
    b += _t(36, 34, "Une seule ligne de coupe pour tout le mot :")
    b += _t(36, 49, "tous les ponts du pochoir à la même hauteur.")
    b += _t(36, 310, "À 25 mm de large, la coupe garde 0,48 mm :")
    b += _t(36, 325, "elle se découpe, et le tampon ne la bouche pas.")
    return _svg(W, H, b, "Construction de la piste E : une ligne de coupe de 0,112 C, au milieu de la panse du P")


def epure_f():
    W, H = 560, 340
    C, x, base = 240, 70, 272
    i_c, wi = L.word(L.F_GLYPHS, "I", C, x, base)
    b = _ink(i_c)
    sc = C / 1000
    x1 = x + (L.F_E + L.F_S) * sc            # bord droit du fût
    e, v = L.F_E * sc, L.F_V * sc
    # empattement droit, au pied : 20° sur la verticale
    x0 = x + L.F_E * sc                      # bord gauche du fût : on mesure sur l'empattement gauche
    b += _l(x0, base - v - 46, x0, base + 10, dash=True)
    b += _arc(x0, base - v, 34, 90, 110, "20°", x0 - 58, base - v + 30)
    b += _cote_h(x1, x1 + e, base + 22, "0,07 C", below=True)
    b += _cote_v(x1 + e + 22, base - v, base, "0,19 C")
    # une dent de crémaillère, au même angle, posée sur la même ligne
    tx0, depth = 300, 120
    run = depth * T20
    land = 70
    tooth = poly([(tx0, base), (tx0 + run, base - depth), (tx0 + run + land, base - depth), (tx0 + 2 * run + land, base)])
    band = rect(tx0 - 30, base, tx0 + 2 * run + land + 30, base + 22)
    b += _ink(unite([tooth], [band]))
    b += _l(tx0, base, tx0, base - depth - 30, dash=True)
    b += _arc(tx0, base, 66, -90, -70, "20°", tx0 - 40, base - 76)
    b += _t(300, 60, "L’empattement de la latine")
    b += _t(300, 75, "est un flanc de dent :")
    b += _t(300, 90, "même angle, 20° sur la verticale.")
    b += _t(36, 330, "Pleins 0,20 C · déliés 0,096 C · empattements au pied et en tête")
    return _svg(W, H, b, "Construction de la piste F : un empattement triangulaire à 20°, comme le flanc d’une dent")


# ---------------------------------------------------------------------------
# Sorties
# ---------------------------------------------------------------------------

def svg_doc2(title, m, colour=False, desc=""):
    W, H = f(m["W"]), f(m["H"])
    body = ""
    if m.get("tile"):
        body += f'  <path id="tuile" fill="{ENDUIT}" d="{d_of(m["tile"])}"/>\n'
        body += f'  <path id="trace" fill="{BLEU}" d="{d_of(m["ink"])}"/>'
    elif colour and m["signal"]:
        body += f'  <path id="trace" fill="{BLEU}" d="{d_of(m["ink_colour"])}"/>\n'
        body += f'  <path id="signal" fill="{ROSE}" d="{d_of(m["signal"])}"/>'
    else:
        body += f'  <path id="trace" fill="{BLEU if colour else INK}" d="{d_of(m["ink"])}"/>'
    d = f"\n  <desc>{desc}</desc>" if desc else ""
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {W} {H}" width="{W}" height="{H}" '
            f'role="img" aria-labelledby="title">\n  <title id="title">{title}</title>{d}\n{body}\n</svg>\n')


def symbols2(id_, m):
    vb = f'viewBox="0 0 {f(m["W"])} {f(m["H"])}"'
    if m.get("tile"):
        return (f'<symbol id="{id_}" {vb}><path fill="{ENDUIT}" d="{d_of(m["tile"])}"/>'
                f'<path fill="{BLEU}" d="{d_of(m["ink"])}"/></symbol>')
    s = f'<symbol id="{id_}" {vb}><path fill="currentColor" d="{d_of(m["ink"])}"/></symbol>'
    if m["signal"]:
        s += (f'<symbol id="{id_}-sig" {vb}><path fill="currentColor" d="{d_of(m["ink_colour"])}"/>'
              f'<path fill="var(--signal, {ROSE})" d="{d_of(m["signal"])}"/></symbol>')
    return s


def write(name, content):
    with open(os.path.join(OUT, name), "w", encoding="utf-8") as fh:
        fh.write(content)


def marks():
    d_lock, d_compact, d_fav, dm = piste_d()
    e_lock, e_compact, e_fav, em = piste_e()
    f_lock, f_compact, f_fav, f_drap, fm = piste_f()
    files = {
        "concept-d": ("Pignon, piste D : le fronton", d_lock),
        "concept-d-compact": ("Pignon, piste D : fronton et nom", d_compact),
        "concept-d-favicon": ("Pignon, piste D : favicon", d_fav),
        "concept-e": ("Pignon, piste E : le pochoir", e_lock),
        "concept-e-mot": ("Pignon, piste E : logotype seul", e_compact),
        "concept-e-favicon": ("Pignon, piste E : favicon", e_fav),
        "concept-f": ("Pignon, piste F : la latine", f_lock),
        "concept-f-mot": ("Pignon, piste F : logotype seul", f_compact),
        "concept-f-favicon": ("Pignon, piste F : favicon", f_fav),
        "concept-f-vertical": ("Pignon, piste F : enseigne verticale", f_drap),
    }
    return files, {"D": dm, "E": em, "F": fm}


def svg_dims(key):
    head = open(os.path.join(OUT, key + ".svg"), encoding="utf-8").read(400)
    w, h = re.search(r'viewBox="0 0 ([\d.]+) ([\d.]+)"', head).groups()
    return w, h


def main():
    B.main()                                  # premier tour : masters et planche.html, corrections de texte comprises
    files, meas = marks()
    desc = ("Master en noir. Nom dessiné lettre par lettre (aucune police) ; lignes métier et lieu "
            "composées en Archivo (SIL OFL 1.1). Tout est vectorisé.")
    for fn, (title, m) in files.items():
        if m.get("tile"):
            write(fn + ".svg", svg_doc2(title, m, desc="Favicon : bleu de travail sur tuile blanc d’enduit, calé sur la grille de 16 px."))
        else:
            write(fn + ".svg", svg_doc2(title, m, desc=desc))
    for fn in ("concept-d", "concept-e", "concept-f"):
        title, m = files[fn]
        write(fn + "-couleur.svg", svg_doc2(title + " (couleur)", m, colour=True, desc="Bleu de travail seul : pas de rose dans ce logo."))
    sprite = "".join(symbols2(k, m) for k, (t, m) in files.items())
    write("source/_sprite2.html", sprite)
    sprite1 = open(os.path.join(HERE, "_sprite.html"), encoding="utf-8").read()
    tpl = open(os.path.join(HERE, "planche-2.src.html"), encoding="utf-8").read()
    svg = (f'<svg width="0" height="0" style="position:absolute" aria-hidden="true" focusable="false">'
           f'{sprite1}{sprite}</svg>')
    html = tpl.replace("<!--SPRITE-->", svg)
    dims = {k: (f(m["W"]), f(m["H"])) for k, (t, m) in files.items()}

    def logo(mo):
        key, sig, label, cap = mo.group(1), mo.group(2) or "", (mo.group(3) or "")[1:], mo.group(5)
        w, h = dims[key] if key in dims else svg_dims(key)
        aria = f'role="img" aria-label="{label}"' if label else 'aria-hidden="true"'
        style = f' style="width:{f(float(w) * 30 / float(cap))}px"' if cap else ""
        return (f'<svg class="logo" viewBox="0 0 {w} {h}" {aria}{style}>'
                f'<use href="#{key}{sig}" width="{w}" height="{h}"/></svg>')
    html = re.sub(r"\{\{logo:([a-z-]+?)(-sig)?(\|[^}|]*)?(\|echelle=(\d+))?\}\}", logo, html)
    for k, fn in (("D", epure_d), ("E", epure_e), ("F", epure_f)):
        html = html.replace(f"<!--EPURE-{k}-->", fn())
    html = typo_fr(html)                      # après les épures : leurs légendes suivent aussi les règles
    assert "{{" not in html, "macro non résolue"
    write("planche-2.html", html)
    for fn, (t, m) in files.items():
        print(f"{fn:22s} {f(m['W'])} x {f(m['H'])}")
    print(meas)


if __name__ == "__main__":
    main()
