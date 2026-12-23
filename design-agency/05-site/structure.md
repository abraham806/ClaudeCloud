# Pignon : structure du site

*Étape 5 · Site, phase A. Web designer. Décembre 2026. Internal working document (English), client-facing copy quoted in French.*

**Files in `05-site/`:**
- `contenu.md`: every word of the site, final.
- `structure.md` (this file): section order, layout intent, components, accessibility, identity hooks.
- `wireframe.html`: greyscale wireframe with the real copy, system fonts.
- `apercu-wireframe.png` (1280 px) and `apercu-wireframe-mobile.png` (390 px): its previews.

**What phase A fixes:** the content, the order, the components and their behaviour, and the accessibility rules.
**What waits for the identity (phase B):** colours, fonts, logo files, the tooth profile, the pentagon frame, every drawing, and the final layout and spacing.

---

## 1. Section order

One page, plus `mentions-legales.html` and an optional `404.html`. The page’s one main action is « Demander un rendez-vous » (→ `#contact`).

| # | Section | `id` | Purpose | The visitor’s question | Main content | Words |
|---|---|---|---|---|---|---|
| 0 | Header | — | Brand, way around, main action | « Où suis-je, où aller ? » | Logo lockup, 5 anchor links, button | 10 |
| 1 | Ouverture | `#haut` | Say what Pignon is, for whom, where, at what price | « Qui êtes-vous, et c’est pour moi ? » | Sign band, tagline (H1), sub-line, 2 buttons, 3 facts | 67 |
| 2 | La rue | `#rue` | Make the shopkeeper recognise their own situation | « Est-ce qu’ils comprennent ma situation ? » | 4 street scenes, the insight line, why it happens | 213 |
| 3 | Ce qu’on fait | `#ce-quon-fait` | Show the full scope and how Pignon works differently | « Qu’est-ce que vous faites, et en quoi c’est différent ? » | Inventory of 9 things drawn, 4 house rules | 256 |
| 4 | Projets | `#projets` | Prove it, one case per formula | « Ça donne quoi, chez quelqu’un comme moi ? » | 3 before/after cases (fictional, labelled) | 348 |
| 5 | Formules et prix | `#formules` | Publish the price; let the visitor pick | « Combien, pour quoi, et quand je paie ? » | 3 offer cards + La Tournée band, reassurance line, button | 527 |
| 6 | Méthode | `#methode` | Remove the fear of the unknown | « Comment ça se passe, concrètement ? » | 6 steps, from first visit to installation, with payment points | 211 |
| 7 | L’atelier | `#atelier` | Make the place and the people real | « Vous êtes qui, et je peux passer ? » | Former hardware store, Thursdays, two founders, facts | 124 |
| 8 | Questions | `#questions` | Answer objections in the shopkeeper’s words | « Et si… ? » | 6 questions, accordion | 279 |
| 9 | Contact | `#contact` | Convert | « Comment je vous fais venir ? » | Form (3 required fields), aside facts, states | 159 |
| 10 | Footer | — | Facts and legal | « Où, et c’est qui ? » | Sign band, address, links, legal row, fictional notice | 57 |

**Why this order (it differs from the lead’s suggestion in two places):**
- **The projects come before the prices.** The visitor sees what 2 900 € buys (La Dame du Levain’s sign, bags and slate) before reading the number. The cases also answer the street scenes of section 2 directly: the bakery’s tarp, then the bakery redone; the plumber’s van, then Julien’s van lettered.
- **The method comes after the prices.** The payment terms mention « la validation des pistes »; the method explains what that is, right below. The hero’s « Voir les prix » link and the nav still take an impatient visitor straight to the prices.
- **The atelier sits late, just before the questions and the form.** It is the bridge to the action: « passez le jeudi » and « on passe vous voir » are the two ways in.

**Total:** about 2 000 words, which is long for a one-page site. The prices account for a quarter of it, and they are copied word for word from the strategy (published, complete prices are the brand’s main proof). Everything else is short. If phase B needs to trim, cut in this order: scene 4 (the market stall), then rule 3, then FAQ Q4. Never the offer lists.

**Where the main action appears:** header button, hero (primary), under the formulas (« Vous hésitez… »), and the form. The four « Choisir… » links in the formulas go to the same form with the formula preselected. On one screen the action shows twice at most (header and hero).

---

## 2. Layout intent (in words, no visual style)

**Global.**
- A centred container about 1 200 px wide on a 12-column grid. The gutters grow on wide screens; the measure does not.
- Body text runs 60 to 70 characters wide.
- Sections are separated by generous vertical space, plus a rule or a band change. One identity element (see §5) may mark the transitions, used sparingly.
- Mobile first. Every layout below collapses to one column under about 820 px, in reading order: heading, text, then visual.
- The page alternates dense and quiet sections: rue (grid, then a statement) → ce qu’on fait (two lists) → projets (one large case, then two) → formules (cards and a band, the densest) → méthode (steps grid) → atelier (split) → questions (rows) → contact (form).

**0. Header.**
- Desktop: one line. Logo lockup on the left, five links, the button on the right. Sticky, about 72 px tall. Behind the sticky header, anchors land with `scroll-padding-top` so headings are never hidden.
- Mobile: logo and a « Menu » button. The menu opens as a full-width panel holding the same five links and the button.

**1. Ouverture.**
- Desktop: typographic hero with no picture. The sign band (three cells: name | trade | place) sits above the H1. The H1 is composed like a shop fascia across 8 to 10 columns: very large type, two lines, framed by rules above and below (the « bandeau d’enseigne »). Below it come the sub-line on about 7 columns, the two buttons, then the three facts in a row, set as workshop dimension notes.
  - Headline, sub-line and primary button must all be visible at 1 280 × 800. Checked in the wireframe: the primary button’s bottom edge sits at 725 px, including the wireframe’s 81 px review band (about 645 px without it).
- Mobile: same order. The H1 fills the width in three lines, the buttons stack, and the facts become a short vertical list.

**2. La rue.**
- Desktop: heading and chapeau on the left 7 columns. Below, four scenes across (drawing on top, H3, two to four lines). Then the insight sentence as a full-width statement between two rules, in large type, the page’s one statement. Then the explanation paragraph on 7 columns.
- Mobile: scenes stack one per row, drawing first. Option for phase B: a horizontal rail of the four scenes to keep the section short.

**3. Ce qu’on fait.**
- Desktop: heading and chapeau, then two columns. On the left, 5 columns hold the inventory as a vertical stack of labels (« ce qu’on dessine »). On the right, 7 columns hold the four rules in a 2 × 2 grid.
- Mobile: the inventory first, then the rules one per row.

**4. Projets.**
- Desktop: the lead case (La Dame du Levain) as a split: a before/after pair of drawings on 7 columns, the text on 5. Below, the other two cases side by side, each with its pair on top and its text below. The varied sizes avoid three identical cards.
- Mobile: each case stacks, with the pair of drawings kept side by side (two narrow frames) above the text.

**5. Formules et prix.**
- Desktop: heading and the exact « Prix fixes… » paragraph. Below, three equal-height cards for the three project formulas. Pignon sur rue sits in the middle, marked by the « La formule phare » tab and a heavier frame, never by colour alone. Inside each card: name, price, who it’s for, the full « Compris » list, deadline, payment terms and the « Choisir… » link, aligned to the bottom so the three links line up.
  - Below the cards, La Tournée as a full-width horizontal band. It’s a monthly subscription, a different kind of thing from the three one-off projects, so it doesn’t sit in the row of three.
  - Then the reassurance line with the button.
- Mobile: cards stack in price order (990, 2 900, 4 500), then La Tournée. The lists stay fully visible: no « voir plus » toggles on prices.

**6. Méthode.**
- Desktop: six numbered steps in a 3 × 2 grid, each a numeral, an H3 and two or three lines. Payment points (steps 2, 4 and 5) carry a small mark so the three-instalment rhythm reads at a glance. Phase B option: draw the row as a measuring rule with ticks (see §5).
- Mobile: one vertical list.

**7. L’atelier.**
- Desktop: split, text on 7 columns, the facts list on 5. An optional drawing of the shop window sits above the facts.
- Mobile: text, then the drawing, then the facts.

**8. Questions.**
- Desktop: the H2 on the left 4 columns, the accordion on the right 8, one row per question between hairlines. The first question is open by default.
- Mobile: heading, then the full-width accordion.

**9. Contact.**
- Desktop: on the left 5 columns, the heading, chapeau and three short facts. On the right 7, the form: name and e-mail paired, then trade, then town and phone paired, then formula and message full width, then the button and the privacy line.
- Mobile: one field per row. The submit button is full width.

**10. Footer.**
- Desktop: the sign band large on the left, the links on the right, the address under the band. Below a hairline: ©, the legal link, the fictional notice, the font credits and « Haut de page ».
- Mobile: everything in one column.

**Legal page and 404:** same header and footer. Single text column. The 404 has one heading, two sentences and one button.

---

## 3. Components

| Component | Used in | Content | Behaviour and states | Notes |
|---|---|---|---|---|
| **Skip link** | top of `<body>` | « Aller au contenu » → `#contenu` (`<main>`) | Hidden until focused, then visible top left | First focusable element |
| **Header** | all pages | Logo link, `<nav aria-label="Navigation principale">` with 5 links, button | Sticky. Mobile: « Menu » / « Fermer le menu » toggle (`aria-expanded`, `aria-controls`); Esc closes and returns focus to the toggle; a link click closes it | Without JS the 5 links stay visible (wrapped), never trapped in a closed menu |
| **Sign band** (bandeau d’enseigne) | header lockup (if the logo is built that way), hero, footer | Three cells: Pignon / Atelier de design graphique / Saint-Étienne | Static | One accessible line: a visually hidden « Pignon, atelier de design graphique, Saint-Étienne » plus `aria-hidden` cells (done in the wireframe). Source text in sentence case; any capitals by CSS |
| **Facts list** (« repères ») | hero, atelier, contact aside | 2 to 4 short facts | Static | `<ul>` in the hero, `<dl>` in the atelier |
| **Scene card** | La rue | Drawing (SVG), H3, 2 to 4 lines | Static | Drawing has `role="img"` and the alt text from `contenu.md` §12 |
| **Statement** | La rue | The insight sentence | Static | `<p>`, not `<blockquote>`: it is Pignon’s own line. Once per page |
| **Inventory list** | Ce qu’on fait | 9 short items | Static | `<ul>`. Phase B hook: drawer labels (see §5) |
| **Rules list** | Ce qu’on fait | 4 × (short title + 1 to 2 sentences) | Static | `<ol>`; titles are H4 under the H3 « Les règles de l’atelier » |
| **Project card** | Projets | Tag « Commerce fictif », H3, meta line, before/after pair, Avant/Après `<dl>`, closing line, optional note | Static. No carousel, no hover-only content | Two variants: lead (split) and standard (stacked). Each drawing has its own alt text |
| **Offer card** | Formules | Name (H3), price, who it’s for, « Compris » list, `<dl>` deadline and payment, « Choisir… » link | Link goes to `#contact?formule=…`; a few lines of JS preselect the select field; without JS it just lands on the form | Price markup: `2 900 € <abbr title="hors taxes">HT</abbr>`. Flagship variant adds the « La formule phare » tab as real text |
| **Offer band** | Formules (La Tournée) | Same content as a card, laid out horizontally | As above | Distinct shape on purpose: subscription, not project |
| **Process steps** | Méthode | 6 × (numeral, H3, 2 to 3 lines) | Static | Real `<ol>`; the numeral comes from the list, not typed text. Payment marks are text inside the step, never colour only |
| **FAQ accordion** | Questions | 6 × (question, answer) | Native `<details>`/`<summary>`; several can be open; Q1 open by default; all content reachable without JS | The +/– marker is CSS with empty alt text (`content: "+" / ""`), so screen readers don’t read « plus ». If phase B needs heading navigation, switch to `h3 > button[aria-expanded]` |
| **Contact form** | Contact | 7 fields (3 required), select of formulas, submit, privacy line | Validate on submit; after the first error, re-check each field on input. On error: summary box at the top gets focus and lists each error as a link to its field; each field gets `aria-invalid="true"` and an error line linked by `aria-describedby` (with the hint). Sending: button text « Envoi en cours… » and disabled. Sent: the form is replaced by the confirmation (`role="status"`) with the demo line. Network failure: message above the button, input kept | Labels always visible (no placeholder-as-label); `autocomplete` on name, organization, address-level2, email, tel; `type="email"`, `type="tel"`; no CAPTCHA; nothing is posted (demo) |
| **Footer** | all pages | Sign band, address, `<nav aria-label="Pied de page">`, legal row, font credits, « Haut de page » | Static | No tagline, no sign-off |
| **Legal page / 404** | separate files | `contenu.md` §13, §14 | Static | `noindex` |

No component needs a library. JS total: the menu toggle, the formula preselect and the form validation, roughly 80 lines.

---

## 4. Accessibility requirements (WCAG 2.2 AA, checked in phase B)

**Structure and language**
- `<html lang="fr">`. Landmarks: one `header`, `nav` (main), `main`, `footer` (with its own `nav`).
- One H1 (the tagline). One H2 per section. H3 for cards, scenes, steps and project names; H4 only for the four rules.
- No skipped levels. The sign band and the « Commerces fictifs » label are not headings.
- Reading order equals visual order at every width. No CSS reordering of content.

**Colour and contrast** (palette from strategy §10; ratios recomputed)

| Pair | Ratio | Allowed use |
|---|---|---|
| Workwear blue `#1F3557` on plaster white `#F4F2EC` | 11.0:1 | All text |
| Plaster white on workwear blue | 11.0:1 | All text |
| Silk pink `#EC8C95` on workwear blue | 5.13:1 | Text allowed, any size |
| Workwear blue on silk pink | 5.13:1 | Text allowed (e.g. a blue label on a pink tab) |
| Silk pink on plaster white | 2.14:1 | **Never** text, never a focus ring, never an icon that carries meaning. Flat decorative accents only |

- Focus indicator: visible on every interactive element, at least 3:1 against its background. On light grounds use blue (or the ink colour), never pink. On blue grounds pink or white works.
- State and emphasis never rely on colour alone. The flagship has a text tab; errors have text plus a thicker border; links in body text are underlined.

**Keyboard and focus**
- Every action reachable and operable by keyboard, in a logical order.
- Focus not hidden by the sticky header (2.4.11): `scroll-padding-top` equal to the header height.
- Mobile menu: focus moves into the panel on open and back to the toggle on close; Esc closes it.
- Form errors: focus moves to the summary; each summary link moves focus to its field.

**Targets and reflow**
- Targets at least 24 × 24 px (2.5.8), and 44 px tall in practice for buttons, inputs and accordion rows.
- No horizontal scroll at 320 px wide or at 400 % zoom. Checked in the wireframe at 390 px: no overflow.
- Text stays readable with user text spacing (1.4.12): no fixed heights on text containers.

**Content**
- Images: every meaningful SVG drawing gets `role="img"` with `<title>` or `aria-label` (texts in `contenu.md` §12); decorative shapes (teeth, pentagons, rules, dimension marks) get `aria-hidden="true"`.
- Abbreviations: `HT` wrapped in `<abbr title="hors taxes">` at least at first use in each card.
- **Numbers with U+202F:** prices use a narrow non-breaking space (« 2 900 € »). Phase B must check with VoiceOver and NVDA in French that « 2 900 » is read as « deux mille neuf cents » and not « deux, neuf cents ». If a reader splits it, switch the thousands separator to U+00A0 on the site only.
- Long text never set in capitals in the source. Capitals for the sign band, if the identity wants them, come from CSS.
- Links say where they go (« Choisir le Coup de propre », never « en savoir plus »).

**Forms** (3.3.1, 3.3.2, 3.3.3, 4.1.2)
- Visible labels. Hints linked by `aria-describedby`.
- « (facultatif) » on optional fields; required fields marked with `required` and the line « Seuls le nom, l’e-mail et le message sont obligatoires. »
- Error messages say what to do (texts in `contenu.md` §10). Confirmation announced with `role="status"`.

**Motion**
- No autoplay, no parallax needed. Any transition respects `prefers-reduced-motion: reduce`.
- Content is fully visible with JS off.

---

## 5. Hooks for the identity

The four graphic territories of strategy §10, mapped to where they could appear. These are proposals for the Brand designer and the Creative director, not decisions. Each one should be used in few places so it stays a signature, not wallpaper.

**Le bandeau d’enseigne** (the strongest structure; reading order name → trade → place)
- The hero: the sign band above, then the H1 composed as the fascia itself, between two heavy rules. This is the page’s opening image, with no picture needed.
- The header lockup, if the final logo is built as a band.
- The footer mast: the band large, like the shop’s own sign.
- The legal page and 404 headers, small.
- Not on every section heading: that would turn a signature into a template.

**La dentelure** (one straight tooth profile, never closed into a circle)
- One edge per major break, used two or three times on the page at most:
  - the bottom edge of the hero fascia;
  - the top edge of the La Tournée band (a subscription reads naturally as a perforated ticket, if the chosen profile allows it);
  - the top edge of the footer.
- As a short divider inside the offer cards, between the price and the list.
- Never as a bullet, never round, never as a loading spinner.

**Le cadre pentagone** (abstract gable; never a house with a door or windows)
- Pick **one** role:
  - (a) the frame of the atelier drawing (the gable of the former hardware store, abstracted);
  - (b) the cartouche of the step numerals in the method;
  - (c) the « La formule phare » tab, cut as a pentagon point.
- My preference is (a) or (c). (b) risks six small house shapes in a row, which reads as real estate.
- Also the natural shape for the favicon frame, if the Brand designer agrees.

**Les cotes d’atelier** (dimension lines, arrows, measurements)
- The hero’s three facts, set as dimension notes.
- The « après » drawings of the projects, with real-looking dimensions (« bandeau 2,40 m », « lisible à 15 m »). This is where the method shows.
- The method’s six steps drawn as a measuring rule, with ticks at the three payment points.
- Hairline style, never decorative noise. Always `aria-hidden` when they repeat text already on the page.

**L’ancienne quincaillerie** (not one of the four territories; it comes from strategy « L’atelier »)
- The inventory list « Ce qu’on dessine » could take the look of hardware-store drawer labels. Optional; it fits the place and the trades without being a cliché.

**Silk pink** (≤ 10 % of the surface, flat, small; never on light grounds as text)
- Candidates:
  - one tooth of the dentelure;
  - the flagship tab (blue text on pink, 5.13:1);
  - prices only where they sit on a blue band;
  - the numeral of the current step on a blue ground.
- Not for links, focus rings on light grounds, errors or large fills.

**Blue bands:** at most two full-bleed workwear-blue areas on the page. Suggested: the footer, and either La Tournée or the contact section. More would make it read as a bank.

**Still off-limits** (strategy §10 and CD review):
- a house icon, a round sprocket or cog, a bicycle;
- the Couriot headframe, the Cité du design and the crossed palms;
- green, blue with yellow, vermilion, default gradients;
- script lettering, faux vintage.

---

## 6. What phase B needs

**From the Brand designer (`03-identite/`):**
- Logo: horizontal lockup that fits a 44 px-tall header slot, a compact version for 390 px screens, the favicon, and one-colour versions for light and blue grounds.
- Palette hex values and the approved text pairs; tints are not allowed (strategy §10).
- Fonts: Google Fonts names, weights, any width axis, and the fallback stack. Check that the faces contain U+202F (narrow non-breaking space) and « ». If not, the browser falls back for those characters and spacing breaks.
- The tooth profile as an SVG path with its spacing rule, the pentagon frame as an SVG, and how the sign band is built (cells, rules, capitals or not).

**From the lead:** answers to the open points listed in my report (first visit free, Thursday hours, og:image, site timeframe, `noindex`, Instagram handle).

**Technical plan:**
- Files: `05-site/index.html`, `05-site/mentions-legales.html`, optional `05-site/404.html`, `05-site/styles.css`, `05-site/site.js` and `05-site/img/*.svg`.
- All drawings in SVG, inline or as files. No raster images, no external images.
- Google Fonts loaded with `display=swap`. Colours and fonts declared once as CSS custom properties.
- Previews: `05-site/apercu.png` (1280, full page) and `apercu-mobile.png` (390), per BRIEF.md. Self-check with the web-design-guidelines and accessibility review skills before handing over.
