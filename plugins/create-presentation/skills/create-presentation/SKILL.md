---
name: create-presentation
description: >-
  Builds a timed, fact-checked talk deck from a single self-contained 1920x1080
  slides.html: sourced figures, cited primary studies, timed speaker notes,
  WCAG contrast checks, and optional export to static PDF and presenter PPTX
  outside any git repository. Use when the user asks to make a presentation,
  prepare a talk, build slides or a deck on a topic (présentation, slides,
  talk, conférence).
version: "0.2.1"
author: Florian METOZ
license: MIT
effort: high
disable-model-invocation: false
user-invocable: true
---

# Create Presentation

Turn a topic into a deck people remember: one claim per slide, every number
sourced, every study cited, timed speaker notes in `<aside>`, verified visually
and against primary sources before handing over.

Answer in the user's language; write the slides in the language the user picks.
Each language reads as written natively, never translated word for word.

## Hard rules

- **Outside any git repository.** Store every deck in
  `~/talks/<YYYY-MM-DD>-<topic>/` (`slides.html`, `facts.md`, `out/`). Never
  commit a deck or large export to a code repository; `export_deck.py` refuses
  paths inside a git work tree.
- **No invented statistics, quotes or authors.** Every figure cites its primary
  source on screen. If a figure is missing or unverifiable, use a bracketed
  placeholder and list it to the user, or mark it `unverified`.
- **No silent installs or downloads.** Never auto-download Chrome or install
  `python-pptx` without asking. If local Chrome/Chromium or `uv`/`python-pptx`
  is missing, hand over `slides.html` and list the exact optional command and
  skipped checks.
- **No hotlinks or unlicensed images.** Embed only freely licensed photographs
  (as base64 WebP, credited on the slide and references slide) or redraw charts
  and diagrams yourself ([references/illustrations.md](references/illustrations.md)).
- **No generic bullet walls.** One idea per slide; its title states that idea
  as a claim the room can repeat. Alternate layouts (big numbers, inline SVG
  charts, timelines, tables, split screens, before/after).
- **Legible from the back of the room.** Text ≥ 24 px and contrast ≥ 4.5:1;
  colour never carries meaning alone.
- **Static, portable output.** Never deliver a proprietary AI-only artifact;
  the source is plain `slides.html`, and the deliverables are static PDF +
  presenter PPTX.

## Process

Copy this checklist and tick it (`<skill-dir>` is the folder containing this
`SKILL.md`):

```text
- [ ] 1. Frame duration, audience and presenter
- [ ] 2. Create working folder outside git
- [ ] 3. Research primary sources
- [ ] 4. Propose 5 title prisms and outline (wait for pick)
- [ ] 5. Write slides.html with on-slide citations
- [ ] 6. Write timed speaker notes in <aside>
- [ ] 7. Run a separate fact-check pass into facts.md
- [ ] 8. Export PDF + PPTX and fix every FIX: line (optional)
- [ ] 9. Inspect contact-sheet renders visually and hand over
```

### 1. Frame

Ask only what changes the deck; state remaining defaults in one line:

- **Duration** first: offer 10, 20, 30 or 45 minutes (≈ 1 content slide per
  minute: 10, 20, 28, 40, leaving ~2 min for questions).
- **Slide language** (e.g. French, English, or both), **audience** and **angle**
  (propose show-of-hands polls only when the topic invites the room to answer
  from its own practice).
- **Presenter** (and optional team/org): never leave placeholders. Infer from
  `git config user.name` if available and ask the user to confirm.

The cover shows the title, presenter name (and optional team) and date — the
hook and takeaways appear on click (`class="fragment"`).

### 2. Create working folder

Create `~/talks/<YYYY-MM-DD>-<topic>/` holding `slides.html`, `facts.md` and
`out/`. Every `<body>` child in `slides.html` is a
`<section id="sN" aria-label="<title>">` at 1920×1080, with speaker notes inside
`<aside>`. Paste [references/design.css](references/design.css) verbatim into
the single `<style>` block (then add only deck-specific rules). It uses system
fonts, so the deck opens the same offline; for a brand typeface the user owns,
embed it as a base64 `@font-face`, never a web link. Use
`class="fragment"` for click reveals.

### 3. Research primary sources

In parallel when subagents are available (sequentially otherwise): read every
source the user provides and the primary source it cites. A source you cannot
open is listed as unverified, never summarised from its title. Search scientific
studies (arXiv, ACM, IEEE, journals) and reference authors. Record exact value,
wording, authors, year, venue and URL for every figure.

### 4. Propose 5 title prisms and outline

Before writing slides, propose **5 titles across 5 distinct prisms** (key
figure, anomaly, decision at stake, promise, counter-intuitive claim), each with
what it promises and whom it serves. Wait for the user to pick one.

Structure: **hook** (story or crisp definition) → **premises** (uncontested
facts on one slide) → **understand** (model, 2–3 big numbers, causes,
self-diagnosis) → **angle/parallel** (promise vs measures) → **act** (concrete
actions or benchmark) → **close** (one quote, one punchline) → **appendix**.
The chosen title is echoed by the cover, hook, key-figure slide and close.

### 5. Write slides & cite on screen

- Expand every acronym on first appearance and gloss domain terms inline.
- Every figure carries a footer source `Authors (year), Title, venue/arXiv id`
  (illustrative demo screens mark their section `data-no-source`).
- Label each source type honestly: peer-reviewed study, arXiv preprint, industry
  report, vendor blog (note when the vendor sells the remedy), survey, or field
  observation.
- Translated quotes are marked `(trad.)`; redrawn charts say
  `diagram adapted from <author>`; hypotheses stay conditional.
- Use [references/illustrations.md](references/illustrations.md) and
  [references/image-sources.md](references/image-sources.md) for any visual or
  photograph.

### 6. Write timed speaker notes

Every presented slide (not the appendix) gets an `<aside>` containing
`(≈ N s)` or `(≈ N min)` timing, what to say, and where to pause or click. Keep
the total within the last two minutes of the target duration.

### 7. Separate fact-check pass

Run a fresh pass (a subagent when available) that re-opens every URL and checks
every number against its primary source into `facts.md` (claim, verdict, exact
source wording, URL, correction). Apply all corrections.

Build the appendix (`class="appendix"`, hidden in PPTX slideshow, outside
timing): one **references** slide (clickable `<a href="...">` short labels in
2–3 columns at ≥ 24 px, licence after third-party media, `unverified` if a URL
could not be opened) and an optional **lexicon** slide when the deck uses many
acronyms. Keep caveats and verdicts in `facts.md`.

### 8. Export PDF + PPTX (optional)

When the user has a local Chrome/Chromium (or `CHROME=/path/to/chrome`) and `uv`
(or Python 3.11+ with `python-pptx==1.0.2`), ask before running if packages are
not yet cached, then run:

```bash
uv run <skill-dir>/scripts/export_deck.py \
  ~/talks/<name>/slides.html ~/talks/<name>/out <name> \
  --duration <minutes> --presenter "<First Last>" [--team "<Team>"] --keep-renders
```

Outputs `<name>.pdf` (one 1920×1080 page per slide) and `<name>-presenter.pptx`
(one full-bleed image per click step, alt text = title, `<aside>` in notes pane).
Fix every `FIX:` line (page count, duplicate slide, no-op click, missing notes
or timing, unsourced figure, text < 24 px, overflow, contrast < 4.5:1, unloaded
typeface, remote file, file > 20 MiB) and re-run until none remain.

### 9. Visual inspection & hand-over

Inspect the rendered PNGs and `contact-NN.png` sheets per
[references/preview.md](references/preview.md) (check empty half-slides,
highlighted curve crossings, SVG labels < 24 px). Hand over the output file
paths, a brief outline summary, any placeholders to fill, unverified sources,
and which checks ran.
