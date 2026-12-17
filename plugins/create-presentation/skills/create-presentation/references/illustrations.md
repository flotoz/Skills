# Illustrate a Slide from a Source

A chart or diagram from an article never ships as is: verify it, describe it in
text, draw your own version, and credit the source (steps 1–5). A real place,
object or scene ships as a freely licensed photograph (Photographs, below).

## When it applies

Only when a picture carries something data cannot: a mechanism, a historical
scene, a place, a product, a before/after. If a chart, a table or a big number
already carries the idea, there is no picture to source.

## 1. Choose the source

- Prefer the article's own figure or the primary document it cites (central
  bank, regulator, company filing, statistical office, museum archive). Use web
  search only to reach the primary source, never an aggregator.
- Record author, title, date, URL, and figure number immediately.
- Check the licence before proceeding. Public domain, CC0, CC-BY, institutional
  press kit: usable as reference. Unknown or all rights reserved: reference
  only, and no near-copy of a photograph — a redrawn chart or diagram is yours
  and stays legitimate.
- A social-media image with no accessible origin: skip it.

## 2. Verify the claim before the picture

- The claim or figure matches the primary source word for word: value, unit,
  date, perimeter.
- When press and primary disagree, the primary wins and the slide says so.
- List every label and number the redrawn image will carry, each with its
  source. Remove unsourced labels rather than softening them.

## 3. Describe it in text (image-to-text brief)

Write the brief that lets the image be rebuilt from scratch:

- composition: what sits where, relative sizes, reading order, focal point;
- subjects: count, posture, framing, abstraction level (a photo becomes a
  schematic);
- marks: axes, arrows, labels, thresholds, highlighted point, exact label text;
- palette and typeface mapped to the deck's design system;
- what the original leaves ambiguous and what you decide.

Never trace a photograph's pixels.

## 4. Draw it

Rebuild it with inline SVG in `slides.html` (or an illustration skill such as
`illustrate-it`), using the deck's palette and type: one focus, ≤ 12 nodes,
≥ 24 px text, contrast ≥ 4.5:1, no meaning carried by colour alone.

## 5. Credit

- On the slide: `diagram adapted from <author>, <title>, <year>`, or
  `adapted from <institution>`.
- On the references slide: the original link with its licence; record the
  verdict in `facts.md`.

## Photographs

Use a photograph only when the audience must see the real thing and it carries
the slide's message.

1. **Find** in [image-sources.md](image-sources.md), Wikimedia Commons first.
   Always read the licence on the image's own page, never from a search result.
   On Wikimedia Commons, browse categories when full-text search is busy, and
   include a `User-Agent` header with a short pause between API calls.
2. **Keep** public domain, CC0, CC BY or CC BY-SA; Unsplash, Pexels or Pixabay
   licences when no face is recognisable. For strictly non-commercial talks,
   CC BY-NC may apply; CC BY-ND may only be used uncropped. Never use raw
   image-search results, press photos or social-media photos without rights.
3. **Prepare**: crop to the message (unless ND), convert to WebP at the
   displayed size (any local tool, e.g. `ffmpeg -c:v libwebp -quality 80`),
   keep it under ~300 KB, and embed as `data:image/webp;base64,…` with explicit
   `width`, `height` and descriptive `alt`.
4. **Credit** on the slide (`photo <author> (<year>), <licence>`) and on the
   references slide, linked to the image's own page; note when cropped.
