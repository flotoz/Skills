# Destinations and formats

Where the image will be used decides its format, its size and its constraints before anything is drawn: a 3D shop for a doc, an icon and a hero image on a website are three different files. Infer the destination from the words of the request and the file being edited (`favicon` → icon, `site`, `landing`, `hero` → website, `deck` → slides); ask when two destinations stay equally likely, or when the output format is in doubt, recommending SVG, then WebP.

## Two families

| Family      | The request                                     | Driven by                              | Checks                                                                            |
| ----------- | ----------------------------------------------- | -------------------------------------- | --------------------------------------------------------------------------------- |
| **Explain** | a flow, an architecture, a chart, a mechanism   | a claim, drawn from the code           | the whole skill: claim, budgets, both themes, accessibility                       |
| **Show**    | a 3D shop, an object, an icon, a website visual | a brief: subject, style, size, palette | the palette, both themes when the destination has them, alt text, the design pass |

Both families are drawn in code and rendered the same way every time: never a model-generated image, never a stock picture. A brief states the subject, what must be recognisable, the destination, the pixel size and whether the background is light, dark or both. Default what is missing from the destination table below and state the defaults in the report, rather than asking.

## Pick the format by the destination

Small files with little loss: **SVG** for anything drawn, **WebP** for a still raster (quality 85–90), **WebM** for any video or animation. PNG, APNG, JPEG, GIF, BMP, TIFF, ICO, HEIC, AVIF, MP4, MOV, AVI, WMV, FLV, MPEG, 3GP, MKV or OGV only when the destination cannot read these, and say which destination forced it; `check-illustration.mjs` refuses them in a doc. A screen recording is a `record.mjs` spec (`patterns/recording.md`), an animation too (`patterns/motion.md`).

| Destination                       | Still image                                   | Constraints                                                                                                                                         |
| --------------------------------- | --------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------- |
| Markdown doc, PR, issue on GitHub | Mermaid fence; SVG for the rest               | no script; both themes in one file (`prefers-color-scheme`); the source diffs                                                                       |
| Website, web app                  | SVG; else WebP in `<picture>`                 | `width`/`height` set, `srcset` for 1x and 2x, a dark variant through `<source media="(prefers-color-scheme: dark)">` when the page has a dark theme |
| Icon, favicon, logo               | SVG                                           | legible at 16 px: one silhouette, no text, no hairline; PNG only where a platform demands it (Apple touch icon 180 px, app stores)                  |
| Slides                            | SVG                                           | one theme, the deck's background                                                                                                                    |
| Slack, Teams, social preview      | WebP; PNG where the client does not show WebP | one theme, set its background explicitly                                                                                                            |
| Email                             | PNG                                           | Outlook reads no SVG or WebP; one theme, inline size                                                                                                |

An architecture for a slide, a deck, a website or a chat is an `arch.mjs` spec (`patterns/architecture.md`): roles, icons, zones and a hot path, laid out by ELK, SVG plus WebP per theme. A doc keeps its Mermaid fence.

Any other Mermaid diagram off GitHub (a sequence on a slide, a state diagram in Slack) keeps its `.mmd` as the source: `render.sh` writes its PNGs at 2x, and the ffmpeg line below turns the destination's theme into WebP. A slide takes that WebP too: `render.sh` exports no SVG.

A chart for a slide, a website or a chat that cannot show an SVG is the same `chart.mjs` spec run with `--webp`: the SVG plus one WebP per theme at 2x. Only when the destination asks for it: a doc or a PR embeds the SVG.

A **show** image of an object or a place for a website, an icon or a slide is a `scene.mjs` spec with `"style": "showcase"` (`patterns/scene.md`): transparent background, WebP at 2x, the SVG gzipped by the server.

A raster is exported from its source (an `arch.mjs`, `scene.mjs` or `chart.mjs` spec, or an SVG), never edited by hand, and committed next to it only when the destination cannot render the source itself. Export at 2x the display size. Convert a PNG export to WebP with the skill's pinned ffmpeg: `mise exec -C .agents/skills/illustrate-it -- ffmpeg -i in.png -c:v libwebp -quality 90 out.webp`.

## Checks per family

- **Explain**, on any destination: sections 1 to 6 of the skill apply in full.
- **Show** on a doc or a page with both themes: the SVG follows both themes like any other, linted by `check-illustration.mjs`.
- **Show** on a one-theme destination (email, slide, icon): render the theme the destination uses, and keep the palette strokes, which hold on both.
- Every destination gets alt text that names what the image shows, and nothing moves in a still image. Motion is for a website, a slide, a PR or a chat, played once, as `patterns/motion.md` sets it; the `chart.mjs --animate` Sankey diagram is its ready-made case (`patterns/chart.md`).
