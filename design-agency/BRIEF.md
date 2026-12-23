# Brief: a graphic design agency, from ideation to the final brand

The lead keeps this file up to date. Every teammate reads it before starting.

## The client request
- **A fictional graphic design agency**, built as a portfolio piece.
- **Its clients:** local businesses (shops, makers, restaurants, cafés, independents, small service businesses).
- **Language:** every client-facing text is in **French**: name, tagline, website, brand book, mockups. Internal notes may be in English.
- **Bar:** professional, the level of a real branding agency. Nothing generic: no default gradients, no stock "agency" clichés, no lorem ipsum.
- **Everything is fictional.** Don't use or imitate the name, logo or style of any real agency or brand. Names can't be checked against trademark or domain registries here, so mark them "disponibilité à vérifier (INPI, nom de domaine)".

## Team (all Opus)
| Role | Owns |
|---|---|
| Strategist | `01-strategie/` |
| Brand designer | `02-concepts-logo/`, `03-identite/`, `04-charte/` |
| Web designer | `05-site/`, `06-maquettes/` |
| Creative director (critic) | `revues/` |
| Lead | `BRIEF.md`, `index.html` (final presentation), `DECISIONS.md` |

Edit only the folders you own. Ask for changes to anyone else's files through the lead.

## Steps (each one is shown to the client when it's finished)
1. **Ideation & strategy:** positioning, target clients, offer, values, tone of voice, 5 name options with taglines, a recommendation, and a creative direction for the designer.
2. **Logo concepts:** 3 distinct directions on one board.
3. **Final identity:** the chosen logo and its variants, palette, typography and graphic elements.
4. **Brand guidelines:** a complete brand book page.
5. **Website:** the agency's landing page, in French.
6. **Mockups:** business cards (front and back), 3 Instagram posts, letterhead.
7. **Final review and presentation.**

The creative director reviews steps 1, 2 and the final set. Decisions are recorded in `DECISIONS.md`.

## Technical rules
- Build visuals as **SVG, HTML and CSS only**. No raster images, no image-generation APIs, no external images. Exception: a PNG rendered with Playwright from our own SVG/HTML is allowed where a raster file is required (og:image, previews).
- Fonts come from Google Fonts (reachable here) with a sensible fallback stack. Name them in the files that use them.
- Use the colors as hex values, and check text contrast (WCAG AA: 4.5:1 for body text).
- **Every step produces a preview** named `apercu.png` (or `apercu-*.png` for several) inside its own folder:
  - Take it with Playwright, which is pre-installed: `require('playwright')` works and `chromium.launch()` needs no options. **Never run `playwright install`.**
  - Use `deviceScaleFactor: 2`, a 1280px-wide viewport, a full-page screenshot, and wait for fonts: `await page.evaluate(() => document.fonts.ready)`.
  - Open local files with `file://` URLs.
  - Look at your own preview before reporting (Read the PNG), and fix anything broken: overflow, clipped text, missing fonts, overlaps.
- Paths are relative to `/home/user/ClaudeCloud/design-agency/`.
- Don't touch git, and don't start long-running servers.
