#!/usr/bin/env python3
"""Extrait les contours d'Archivo (SIL Open Font License 1.1, Omnibus-Type) vers glyphes.json.

Les lettres du logo sont ensuite redessinées dans build.py à partir de ces contours :
le master final ne dépend d'aucune police.

    PYTHONPATH=<fonttools> python3 extract_glyphs.py <police-nom.ttf> <police-descripteur.ttf>
"""
import json
import os
import sys

from fontTools.pens.basePen import BasePen
from fontTools.ttLib import TTFont

HERE = os.path.dirname(os.path.abspath(__file__))
CHARS = ("ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz"
         "ÉÈéèêàçô-·’'.,0123456789 ")


class Rec(BasePen):
    def __init__(self, gs):
        super().__init__(gs)
        self.ops = []

    def _moveTo(self, p):
        self.ops.append(["M", *p])

    def _lineTo(self, p):
        self.ops.append(["L", *p])

    def _qCurveToOne(self, p1, p2):
        self.ops.append(["Q", *p1, *p2])

    def _curveToOne(self, p1, p2, p3):
        self.ops.append(["C", *p1, *p2, *p3])

    def _closePath(self):
        self.ops.append(["Z"])


def kerning(font, names):
    """Paires de crénage GPOS (formats 1 et 2) limitées aux glyphes utiles."""
    out = {}
    if "GPOS" not in font:
        return out
    gpos = font["GPOS"].table
    wanted = set(names.values())
    rev = {v: k for k, v in names.items()}
    for lookup in gpos.LookupList.Lookup:
        subs = lookup.SubTable
        if lookup.LookupType == 9:
            subs = [s.ExtSubTable for s in subs]
        for st in subs:
            if getattr(st, "LookupType", 2) != 2 and lookup.LookupType != 9:
                continue
            if not hasattr(st, "Format") or not hasattr(st, "Coverage"):
                continue
            cov = st.Coverage.glyphs
            if st.Format == 1:
                for i, g1 in enumerate(cov):
                    if g1 not in wanted:
                        continue
                    for pvr in st.PairSet[i].PairValueRecord:
                        if pvr.SecondGlyph in wanted and pvr.Value1 is not None:
                            v = getattr(pvr.Value1, "XAdvance", 0) or 0
                            key = rev[g1] + rev[pvr.SecondGlyph]
                            out.setdefault(key, v)
            elif st.Format == 2:
                cd1 = st.ClassDef1.classDefs
                cd2 = st.ClassDef2.classDefs
                for g1 in wanted:
                    if g1 not in cov:
                        continue
                    c1 = cd1.get(g1, 0)
                    for g2 in wanted:
                        c2 = cd2.get(g2, 0)
                        rec = st.Class1Record[c1].Class2Record[c2]
                        v = getattr(rec.Value1, "XAdvance", 0) if rec.Value1 is not None else 0
                        if v:
                            out.setdefault(rev[g1] + rev[g2], v)
    return out


def dump(path):
    font = TTFont(path)
    gs = font.getGlyphSet()
    cmap = font.getBestCmap()
    names = {c: cmap[ord(c)] for c in CHARS if ord(c) in cmap}
    glyphs = {}
    for c, gname in names.items():
        pen = Rec(gs)
        gs[gname].draw(pen)
        glyphs[c] = {"adv": font["hmtx"][gname][0], "ops": pen.ops}
    os2 = font["OS/2"]
    return {
        "source": os.path.basename(path),
        "name": font["name"].getDebugName(4),
        "upm": font["head"].unitsPerEm,
        "cap": os2.sCapHeight, "xh": os2.sxHeight,
        "asc": font["hhea"].ascent, "desc": font["hhea"].descent,
        "glyphs": glyphs, "kern": kerning(font, names),
    }


if __name__ == "__main__":
    data = {"licence": "Archivo, SIL Open Font License 1.1 (Omnibus-Type). Contours redessinés pour le logo.",
            "nom": dump(sys.argv[1]), "desc": dump(sys.argv[2])}
    with open(os.path.join(HERE, "glyphes.json"), "w", encoding="utf-8") as fh:
        json.dump(data, fh, ensure_ascii=False, separators=(",", ":"))
    print("glyphes.json :", len(data["nom"]["glyphs"]), "+", len(data["desc"]["glyphs"]), "glyphes ;",
          len(data["nom"]["kern"]), "+", len(data["desc"]["kern"]), "paires de crénage")
