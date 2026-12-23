# Design skills: team index

This file was written by the Brand designer in phase 0 on 2026-12-21. It lists the design skills available to the team, says who should use each one and when, and records which candidates were rejected and why.

**How to use a skill:** read its `SKILL.md` at the absolute path given below, then the reference files it points to. Skills installed this session may also appear in the Skill tool list. If they don't, read the files directly. Plugin skills (`design:*`, `design-skills:*`, `frontend-design:*`) are invoked with the Skill tool.

**The brief always wins.** If a skill conflicts with `BRIEF.md`, follow the brief: SVG/HTML/CSS only, no raster images or image generation, no external images, Google Fonts with fallbacks, hex colours, WCAG AA, Playwright `apercu.png` previews, all client copy in French, no imitation of real brands, and no git. In particular:
- **Never** run `impeccable hooks …`, impeccable "live" mode setup, or any skill step that writes to `.claude/settings*.json`, `~/.claude`, `.impeccable/` or hook files.
- Skip any skill step that says "ask the user". Take the answer from `BRIEF.md` and the Strategist's output in `01-strategie/`.
- For `logo-design` previews, use Playwright as the brief requires, not its `render_png.py`.

Install counts come from the skills.sh search API (2026-12-21). The skills.sh leaderboard page (`www.skills.sh`) is blocked by this environment's network proxy, so it could not be read.

---

## 1. Newly installed (project scope, `.claude/skills/`, recorded in `skills-lock.json`)

| Skill | Source | Installs | SKILL.md | Good for |
|---|---|---|---|---|
| **logo-design** | `kaankiziltug/logo-design-skill` (MIT, ~9.7k GitHub stars, commit `9e92d67`) | 6,895 | `/home/user/ClaudeCloud/.claude/skills/logo-design/SKILL.md` | The full logo process from brief to delivery. Mark types, geometric SVG construction, optical refinement, colour (incl. CMYK/Pantone spec), type for logos, testing (16 px, one-colour, reversed), presentation, identity system, brand guidelines template. Ships stdlib-only Python scripts (no network calls) and a 1,432-logo SVG study library ("study only, never trace"). |
| **humaniseur-fr** | `samber/cc-skills` (commit `e5d716e`) | 5,973 | `/home/user/ClaudeCloud/.claude/skills/humaniseur-fr/SKILL.md` | Removes 38 AI-writing patterns from **French** text: AI vocabulary, anglicisms, formulaic openings, "-ant" clauses, em-dash overuse, uniform rhythm. Covers French typography (« » with non-breaking spaces, space before `; : ! ?`, `1 000,50`). A single editing pass that respects the brand voice. |
| **critique-brand-consistency** | `owl-listener/designer-skills` (commit `42241ae`) | 2,746 | `/home/user/ClaudeCloud/.claude/skills/critique-brand-consistency/SKILL.md` | A structured consistency check of mood, voice and tokens with a pass/minor/major rating per dimension. The skill expects `mood.md`, `voice.md` and `tokens.md`. Map these to the Strategist's positioning and tone of voice (`01-strategie/`) and the identity specs (`03-identite/`, `04-charte/`). |

Key `logo-design` files (all under `/home/user/ClaudeCloud/.claude/skills/logo-design/`):
- `references/process.md`, `discovery-brief.md`, `mark-types.md`: concept stage (greyscale first, 3 genuinely different mark types).
- `references/svg-construction.md`, `visual-techniques.md`, `principles.md`: building and refining the SVG.
- `references/color.md`, `typography.md`: palette (screen and print values) and type for the logo and identity.
- `references/identity-system.md`: logo variants, clear space, minimum size, secondary elements, **applications (business cards, letterhead, social)**.
- `references/testing-checklist.md`, `critique.md`: QA and the critique scorecard.
- `references/presentation-delivery.md`, `templates/brand-guidelines-template.md`: concept board and brand book structure.
- `scripts/svg_audit.py`: SVG hygiene check. Run it as `python3 -I <path>/svg_audit.py file.svg`. `scripts/search_library.py`: search the reference library by type, technique or industry.
- Caveat: `presentation_board.py` mock text is in English ("Alex Morgan"). Build French boards in HTML instead.

## 2. Already installed and relevant (not reinstalled)

| Skill | Source | Installs | SKILL.md | Good for |
|---|---|---|---|---|
| **hallmark** | `nutlope/hallmark` | 168,311 | `/home/user/ClaudeCloud/.claude/skills/hallmark/SKILL.md` | Websites that look designed, not generated. Useful files: `references/fonts.md` (lists of overused faces and alternatives; **Google Fonts entries only, no Fontshare**, per the brief), `direction.md`, `layout.md`, `texture.md`, `review-hero.md`, `review-finish.md`. Skip `brand-truth.md`: it is for real brands. |
| **design-taste-frontend** | `leonxlnx/taste-skill` | 921,487 | `/home/user/ClaudeCloud/.claude/skills/design-taste-frontend/SKILL.md` | Anti-slop company websites: `references/copy*.md`, `layout-v4.md`, `gate.md`, `library/type.json`, `library/palettes.json`. |
| **impeccable** | `pbakaus/impeccable` | 501,665 | `/home/user/ClaudeCloud/.claude/skills/impeccable/SKILL.md` | Frontend design, critique and polish: `reference/colorize.md`, `typeset.md`, `layout.md`, `critique.md`, `critique-rubric.md`, `polish.md`, `audit.md`. **Do not use `hooks.md` or `live*.md`.** |
| **frontend-design** (plugin) | `anthropics/skills` | 1,278,964 | Skill tool: `frontend-design:frontend-design` | A distinctive aesthetic direction for UI. |
| **ui-ux-pro-max** | `nextlevelbuilder/ui-ux-pro-max-skill` | 524,506 | `/home/user/ClaudeCloud/.claude/skills/ui-ux-pro-max/SKILL.md` | UI/UX reference data (styles, font pairings, colours, UX rules) under `data/`. |
| **web-design-guidelines** | `vercel-labs/agent-skills` | 1,005,418 | `/home/user/ClaudeCloud/.claude/skills/web-design-guidelines/SKILL.md` | Reviews UI code against web interface guidelines (accessibility, forms, focus, typography). |
| **emil-design-eng** | `emilkowalski/skills` | 552,371 | `/home/user/ClaudeCloud/.claude/skills/emil-design-eng/SKILL.md` | UI polish, component details, motion decisions. |
| **apple-design** | `emilkowalski/skills` | 392,803 | `/home/user/ClaudeCloud/.claude/skills/apple-design/SKILL.md` | Fluid, physical motion and gesture-driven UI for the web. |
| `design:accessibility-review`, `design:design-critique`, `design-skills:design-critique`, `design-skills:accessibility-audit`, `design-skills:ux-writing` | plugins | n/a | Skill tool | WCAG 2.x audits, structured critique, microcopy. |

## 3. Who uses what, by step

| Step | Role | Primary skills | Supporting |
|---|---|---|---|
| 1. Strategy and naming | Strategist | **humaniseur-fr** (final pass on all French copy, register taken from your own tone of voice) | `design-skills:ux-strategy` for positioning, if useful |
| 2. Logo concepts (3 directions) | Brand designer | **logo-design**: `process.md`, `mark-types.md`, `svg-construction.md`, `presentation-delivery.md`, `svg_audit.py` | hallmark `references/fonts.md` (avoid its banned and saturated faces; Google Fonts only). ui-ux-pro-max `data/` for font pairings |
| 2. Review | Creative director | **logo-design** `references/critique.md` (scorecard) and `testing-checklist.md` | `design:design-critique` |
| 3. Final identity | Brand designer | **logo-design**: `identity-system.md`, `color.md`, `typography.md`, `testing-checklist.md`, `svg_audit.py` | impeccable `reference/colorize.md` and `typeset.md` (screen use of colour and type) |
| 4. Brand book | Brand designer | **logo-design** `templates/brand-guidelines-template.md` and `identity-system.md`. **humaniseur-fr** for the French text | `design:accessibility-review` for contrast tables |
| 5. Landing page (French) | Web designer | **hallmark**, **design-taste-frontend**, **impeccable**, `frontend-design:frontend-design` | ui-ux-pro-max, emil-design-eng, apple-design (motion). **humaniseur-fr** for copy. **web-design-guidelines** self-check |
| 6. Mockups (cards, Instagram, letterhead) | Web designer | **logo-design** `references/identity-system.md` §7 (applications) and the brand book in `04-charte/` | hallmark `references/texture.md` and `layout.md`. humaniseur-fr for French copy |
| 7. Final review | Creative director | **critique-brand-consistency** (across all touchpoints), **web-design-guidelines**, `design:accessibility-review` | impeccable `reference/critique.md` and `critique-rubric.md`. logo-design `critique.md` |

## 4. Rejected candidates

| Candidate | Installs | Reason |
|---|---|---|
| `rknall/claude-skills@svg-logo-designer` | 10.9K | Safe, but its examples are generic: indigo-to-purple gradients, Arial/Helvetica `<text>` wordmarks, colour-psychology clichés. These clash with "no default gradients". `logo-design` is clearly better. |
| `anthropics/skills@canvas-design` | 157.7K | Outputs PNG/PDF art posters and downloads fonts, which conflicts with the SVG/HTML/CSS-only rule. Also contains a manipulative "the user ALREADY said…" instruction. |
| `anthropics/skills@brand-guidelines` (and the `nexu-io/open-design` mirror) | 132.5K / 3.4K | Applies Anthropic's own brand. Irrelevant, and it would mean imitating a real brand. |
| `anthropics/skills@theme-factory` | 117K | Ten preset themes for slides and docs. Generic. |
| `leonxlnx` brandkit (now `leonxlnx/imagegen-skills`), `mengto` brand-worlds | 390.9K / 2.5K | Image-generation prompting. Image generation is banned by the brief. |
| `higgsfield-ai/skills@higgsfield-brandkit` | 185.7K | Requires installing the Higgsfield CLI and signing in (credentials). Generates images. |
| `nextlevelbuilder/ui-ux-pro-max-skill@design` / `ckmdesign` | 73.9K / 32.5K | AI logo generation needing Gemini and other API keys. Reads `~/.claude/.env` and calls external APIs. |
| `nextlevelbuilder/ui-ux-pro-max-skill@ckmbrand` | 32K | Scripts that write brand tokens into project source. Low value, duplicative. |
| `nextlevelbuilder/ui-ux-pro-max-skill@banner-design` | 72.5K | Safe, but generic (glassmorphism, neon, "gradient" as a default direction). It adds little to the installed ui-ux-pro-max and asks the user questions. |
| `meodai/skill.color-expert` | 3.7K | About 3 MB and 200+ reference files at the repo root. Too large to read every file before installing, as the vetting rule requires. |
| `jakubkrehel/skills@better-colors`, `@better-typography` | 53.5K / 58K | Good quality, but focused on web-UI tokens and text rendering, which duplicates impeccable (colorize, typeset) and ui-ux-pro-max. better-typography refuses to propose typefaces. |
| `wondelai/skills@web-typography` | 12K | Duplicative. Steers toward overused pairings (Playfair + Source Sans, Inter). Contains an Amazon affiliate link. |
| `wshobson/agents@visual-design-foundations` | 15.4K | Basic UI-token material. Duplicative. |
| `arnabbagxd/brand-building-skills@brand-identity`, `@brand-guidelines` | 4K / 2.9K | Generic templates. brand-identity says to "reference 3 real logos by name to borrow from", which conflicts with "don't imitate". |
| `claude-office-skills@brand-guidelines-generator`, `travisjneuman` brand-identity / graphic-design | 5.3K / 1.8K / 614 | Generic textbook content, or under 1K installs. |
| `pablostanley/efecto-plugin` (graphic-design, web-design, social-media) | 908 | Requires the Efecto MCP server (`npx -y @efectoapp/mcp`): code we can't see plus a third-party app service. Under 1K installs. |
| `suzheng/k2f` (k2f-flyer, k2f-menu, k2f-idml) | 9.2K / 4.7K / 7.2K | Depends on the proprietary K2F engine and a second core skill that installs its toolchain. Outputs `.K2F` packages, not SVG/HTML/CSS. |
| `bergside/awesome-design-skills` (paper, riso, …) | 3.4K / 3.2K | Preset theme packs with generic defaults (Roboto/Montserrat, `#8B5CF6` purple). |
| `uizze.sh/ui-taste`, `*.surge.sh` look-alikes (web-design-guidelines, ui-ux-pro-max, frontend-design, tailwind tokens, landing-page-design) | 105K–1.2M | Web-hosted copies reusing famous skill names with inflated counts. No GitHub repo to vet. |
| `refoundai` naming-and-branding, `pablostanley/designteam-app@print-designer` | 696 / 397 | Under 1K installs. Naming is the Strategist's own work. |
