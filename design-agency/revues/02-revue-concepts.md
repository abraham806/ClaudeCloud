# Review 02: logo concepts (step 2)

**Reviewer:** Creative director · **Date:** 2026-12-23
**Reviewed:** `02-concepts-logo/apercu.png` (the full board, read in 8 sections), `apercu-a/b/c.png`, the `concept-*.svg` masters (re-rendered with Playwright at 16 px, 32 px, 95 px (about 25 mm), 150 px, 1 310 px, and 10× on the pink tooth), `audit.txt`, `planche.html` (copy extracted and proofread) and `source/build.py`.
**Checked against:** `revues/01-revue-strategie.md` (designer notes and must-fix 5), `DECISIONS.md` #6–7, and the strategy §10.

---

## Verdict: B « Le bandeau denté » is approved for step 3. I agree with the recommendation.

**Ranking: 1. B · 2. C · 3. A**

| | Verdict in one line |
|---|---|
| **B · Le bandeau denté** | The only direction that is both the word and a shape you recognise from across the street. It puts the strategy's two strongest territories (the shop-sign band and the serrated edge) into one mark. It's best on the van and on kraft. It's still typeset Archivo, though, and it needs a proper small-size system. |
| **C · Le P-dent** | A real symbol with a real idea (a projecting shop sign that is also a tooth) and the best favicon. But the letter comes before the name, which the direction forbids. « P Pignon » stutters. The bowl reads as a pennant before it reads as a tooth. And the lone-P monogram is a crowded, parking-adjacent space. |
| **A · Le gn lié** | Clean and durable, but its only idea disappears below 24 px. What's left is Archivo ExtraBold over a rule, which anyone with the font gets 90 % of. Not ownable. |

**On what the Brand designer proposes to borrow:**
- **A's « gn » join, into B: no.** It would be a second idea competing with the rack. In the reversed band, the bar fills the white gap between g and n, so the pair becomes a blob exactly where the board says it already disappears (below 24 px). Keep the g clean.
- **C's favicon, for B: no.** A favicon must be a reduction of the chosen logo, not a second symbol. Keep the *principle* (blue on light, nothing that fills in) and draw it from B's own geometry (must-fix 7).
- **A's rule as a composition device under headings: yes,** for the identity system in step 3, not in the logo.

**A bonus the board misses:** in French, a *crémaillère* is also what you « pend » when you move in (*pendre la crémaillère*, the housewarming). For an agency whose flagship offer is « L'Ouverture », that's a free and true story. Give it to the Strategist and the Web designer.

---

## Must-fix list for step 3 (direction B)

Owner for all items: **Brand designer**. Measurements are taken from `concept-b.svg` (viewBox 655 × 444; name cap height C ≈ 128.5 units).

### Construction
1. **Clean the colour master.** In `concept-b-couleur.svg`, the blue path contains two degenerate slivers along the pink tooth's flanks. At 10× they show as **navy hairlines outlining the pink tooth**, and they would print. Rebuild it as follows:
   - The band as a clean shape with the ninth tooth cut out.
   - The pink tooth as its own closed trapezoid.
   - No 0.6-unit overlap (271.65 vs 272.25). If print needs a trap, specify it in the print files, not in the master.
   - The one-colour master closes the tooth again.

   Generate every version from one set of parameters (band, pitch 0.52 C, depth 0.26 C, 20° flanks), so the rack can be rebuilt for borders and cut-outs.
2. **Open up the roots of the teeth.** The gap at the root is 11.5 units against a 28-unit flat at the tip (about 0.09 C). At 25 mm the root is about 0.5 mm, and below about 120 px wide each notch becomes a V. The edge then reads as a **pinking-shear zigzag**, which the board itself bans. Fixes:
   - Give the root a visible flat, at least about 0.6 × the tip flat, keeping the flanks at 20°. If needed, drop to 8 or 7 teeth.
   - Define a **small-format rack** (fewer, larger teeth, e.g. 5) for the compact version, the stamp, embroidery and the favicon.
   - Every gap must stay at 0.4 mm or more at the smallest print size.
3. **Make the band and the rack one module.** State the band's padding as fractions of C and draw it to that grid. Today it is uneven:
   - top (cap → edge) about 0.29 C;
   - sides about 0.42 C;
   - descender → edge about 0.22 C;
   - the i dot sits only about 0.24 C from the top edge.

   The name presses against the top. Rebalance to something like top 0.35 C, sides 0.40 C, descender clearance 0.25 C or more, then judge it by eye and write the result into the construction sheet.

### Optical corrections
4. **Draw the lettering. Right now it is outlined Archivo** (wdth 70, wght 800) with four spacing tweaks (`NAME_ADJ` in `build.py`). The board's « lettres redessinées » isn't true for B yet. At minimum:
   - **g:** open the lower counter, which is the first thing to fill in when reversed, or test a single-storey g. Cut the ear at the rack's 20° so the name and the teeth share one angle.
   - **i:** bring the dot down to cap height, so it stops crowding the top edge.
   - **Reverse compensation:** white letters knocked out of a dark band look heavier, and the o and n counters (the o's counter is about 30 % of its width) fill in first. Thin the knocked-out master by about 3 %, or open the counters, and check it against the positive.
   - Re-space by eye after redrawing. Check the overshoots of o, n and g against the band.
5. **No band without teeth.** Without the rack, it is a generic box logo (the streetwear "word in a box" cliché). The rack is what makes the mark Pignon's. Also: no rounded corners, no shadow, no outline plus fill, except the stamp version.

### Stamp version
6. **Draw the « au trait » master** for rubber stamps, engraving and embroidery:
   - the band as a keyline (about 0.12 C, and never under 0.3 mm at 25 mm);
   - the name in solid letters (positive, not knocked out);
   - the teeth solid (small areas ink well).

   Test at 25 mm actual size. The compact band is the stamp; the descriptor lines only appear on stamps of 50 mm or more.

### Favicon
7. **Never a white P on a blue square** (the French parking sign). Draw it as follows:
   - **16 and 32 px:** a blue P standing on a short blue rack (three teeth, snapped to the pixel grid, e.g. teeth 3 px wide with 2 px gaps at 16 px), on an off-white tile. Hint each size by hand, and test on light and dark browser tabs. No pink at 16 px: at 2.1:1 on off-white, a pink tooth reads as a gap.
   - **Apple touch icon (180 px) and social avatars:** the whole word « Pignon » in the band with its rack, not a lone P.
   - Don't borrow C's P-dent.

### Lettering of the two text lines
8. **« ATELIER DE DESIGN GRAPHIQUE / SAINT-ÉTIENNE »:**
   - **Width:** line 1 is **wider than the band**, by about 10 units on each side (59–1 246 px against 80–1 227 px at 2×). That reads as a construction error. Align it optically to the band's outer edges, so only the A diagonals overshoot, by their optical amount.
   - **Tracking:** line 1 is justified by stretching its tracking, while line 2 is centred at the base tracking, so the two lines are letterspaced differently. Use one tracking value for both lines and fit the width with size, not with spacing.
   - **Minimum size:** at the board's 180 px minimum, the descriptor's capitals are about 7 px, which is too small on screen. Set the full block's minimum at **240 px on screen and 40 mm in print**, and use the compact band below that.
   - **Details:** keep the capital accent on « É » (mandatory in French). Check its clearance against line 1. Centre the hyphen on the cap height.

### Colour use
9. **Pink: one tooth, always the last one on the right, and only in full colour** on off-white or on blue (5.1:1 against blue).
   - Never on kraft (1.03:1), in one-colour versions, in the 16 px favicon or on the stamp.
   - Never moved under a letter, never two pink teeth.
   - When the rack becomes a border on the website or the quote templates: at most one pink tooth per page or surface.
   - The one-colour and kraft versions are complete and are not a fallback; the board already shows this, so keep it as a rule.

---

## Problems found

### Resemblance to real brands or signs
- **The French parking sign (white P on a blue square).** It affects B's favicon and C's symbol on blue. It's covered by must-fix 7 (B) and by the board's own rule (C).
- **The generic box logo.** A white word knocked out of a dark rectangle is a common structure in streetwear and retail. B is only ownable *with* its rack (must-fix 5).
- **C's pennant.** A pointed shape on a mast reads as a flag (golf flag, pennant) before it reads as a tooth. The board admits this. Lone-P monograms are a crowded field (parking apps and many retail brands).
- **No direct match** to a specific real brand that I recognise, in any of the three. No local emblem is used: no crossed palms, Couriot headframe, Cité du design silhouette or green.

### Legibility
- **B:** at 95 px (about 25 mm) the full block's descriptor is unreadable while the compact band holds. The rack turns into a zigzag at small sizes (must-fix 2). The knocked-out counters are tight (must-fix 4). The favicon is « P + grey fringe » at 16 px (must-fix 7).
- **A:** the gn join is invisible below 24 px. At 16 px the favicon « gn » fills in.
- **C:** the best at 16 px. Its full block needs 54 mm or 240 px.
- **Audit:** the « near-miss angle » warnings are the A diagonals of the descriptor (Archivo's own drawing), so they aren't errors. The « tiny detail » warnings are the descriptor's counters, which is why the minimum sizes in must-fix 8 matter.

### French copy errors on the board (`planche.html`)
| Passage | Problem | Fix |
|---|---|---|
| « Pignon · Étape 2 sur 4 · Pistes de logo » | The project has 7 steps (the strategy preview says « Étape 1 sur 7 ») | « Étape 2 sur 7 » |
| « Le g et le n, qui font ensemble le son de « pignon » » | Wrong: « gn » makes the sound [ɲ], not the sound of the whole word | « Le g et le n, qui ne font qu'un son, le [ɲ] de « pignon », sont reliés par une barre » |
| « Le reste du mot reste sage » | « reste » twice | « Les autres lettres restent sages » |
| « la plus proche de la note », « ce qui va contre la note » | « la note » is opaque jargon for a client | « la direction créative » |
| « Notes de la DA » (three times) | Jargon, and the direction comes from the strategy and the creative director | « Face à la direction créative » |
| « 6 % », « 0,8 % », « 1,1 % », « 5,2 % » | Plain space before %, which can break across lines | Narrow non-breaking space (U+202F) before % |
| « Lettres : Redessinées d'après Archivo » | Not yet true for B (only the spacing is adjusted) | Redraw in step 3 (must-fix 4), or write « Composées en Archivo, approches retouchées » until then |
| « Le P-dent » | Read aloud, it is « pédant ». Fine if deliberate (malice), an own goal if not | Keep only if intended. Otherwise « Le P denté » |

### Board presentation
- `apercu-a/b/c.png` are cropped with **0 px of left margin**: the left labels (« CE QUE ÇA DIT », « NOTES DE LA DA ») touch the image edge. Add about 40 px of margin when cropping.
- Everything else is clean: black masters first, then colour; tests on real supports; an honest comparison table; the doubts shown. This is the level of board a client can choose from.
