# Architecture showcase

For a slide, a deck, a website, a chat post or a README hero: an architecture drawn to be **shown**, with one colour and one icon per role, zones and a hot path. In a doc, a PR, an ADR or a spec, the architecture stays a Mermaid fence (`flowchart.md`): it diffs, GitHub renders it, and the reader edits it in place. Use this generator only when the destination is a presentation one (`../destinations.md`) or the user asks for this style.

A JSON spec, with no coordinate, is placed by ELK (layered, orthogonal routes) and rendered by `scripts/arch.mjs` into one SVG that follows both GitHub themes, plus a WebP per theme for the destinations that need a raster. Copy `architectures/quote-request-path.json` and replace its content with what the code and the Terraform say.

```bash
mise install -C .agents/skills/illustrate-it   # once: elkjs, three, Playwright with its browsers, mermaid-cli, ffmpeg, pinned in .mise.toml and mise.lock
node .agents/skills/illustrate-it/scripts/arch.mjs path/to/architecture.json   # writes architecture.svg, plus -light/-dark.webp
```

## Spec

| Field                  | Meaning                                                                                                                                                                                                      |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `title`, `description` | The `<title>` and `<desc>`: the claim, conclusion first                                                                                                                                                      |
| `direction`            | `RIGHT` (default) or `DOWN`, the reading direction                                                                                                                                                           |
| `zones[]`              | `id`, `label`, `kind`, `parent`: `region` (a cloud, a subscription: dashed, tinted), `group` (a family of components: dotted), `security` (a trust boundary: dashed vermillion). Zones nest through `parent` |
| `nodes[]`              | `id`, `label` (the name), `tech` (the second line, in monospace: `.NET 11`, `tariff cache`), `role`, `zone`, `icon`, `focus`                                                                                 |
| `role`                 | `gateway`, `compute`, `data`, `messaging`, `external`: the fill, the stroke and the default icon                                                                                                             |
| `icon`                 | Overrides the role's icon: `user`, `shield`, `chip`, `database`, `cache`, `queue`, `export`, `globe`, `key`, `function`, `file`                                                                              |
| `focus`                | `true` on the one node the picture is about: a thick stroke and a `focus` pill inside the box, top right, never on its border                                                                                |
| `edges[]`              | `from`, `to`, `label` (a verb, plus a route or a protocol: `POST /quotes`), `kind`: `hot` (the claim's path, thick blue), `sync` (default, solid grey), `async` (dashed grey, also a conditional read)       |
| `outputs`              | `svg` (default), plus `webp`, per theme in `themes` (`light`, `dark` by default), at `scale` 2x (above 0, at most 4)                                                                                         |

The legend lists only the roles and the edge kinds the spec uses. The drawing sits on Seyès paper, 32 px squares with three faint rulings and a pink margin, pale enough to keep every contrast.

## Rules

- Colour answers the role here, the one exception to the emphasis axis of `../palette.md`: the reader of a slide meets the system cold and reads the kind first. The focus is told by its stroke and its pill, and the hot path by its weight, never by the colour alone.
- 5–12 nodes, 15 at most; one abstraction level; nodes of one role in one zone share one width.
- Every edge carries a label: a verb, never `uses`.
- The spec is the source: fix it and render again, never edit the SVG.
- `arch.mjs` exits 1 on any problem. Its geometry lint names a rule and a fix:

| Code                           | Problem                                              | Fix                                                          |
| ------------------------------ | ---------------------------------------------------- | ------------------------------------------------------------ |
| `ARCH-NODE-OVERLAP`            | Two nodes overlap                                    | Split the zone or the diagram                                |
| `ARCH-EDGE-THROUGH-NODE`       | An edge runs through a node it does not touch        | Reorder the nodes or the zones                               |
| `ARCH-EDGE-THROUGH-ZONE-LABEL` | An edge runs through a zone title                    | Reorder the nodes or the zones                               |
| `ARCH-EDGE-CROSSING`           | Two edges cross                                      | Reorder, move a node across a zone, or split                 |
| `ARCH-LABEL-ON-EDGE`           | A label sits on another edge                         | Shorten the label or reorder                                 |
| `ARCH-LABEL-OVERLAP`           | A label covers a node, a zone title or another label | Shorten a label                                              |
| `ARCH-BENDS`                   | An edge bends more than twice                        | Move a node into the zone it talks to, or flip the direction |
| `ARCH-ASPECT`                  | The canvas is over 3:1                               | Wrap a chain into a zone, flip the direction, or split       |

Then `check-illustration.mjs` checks the SVG: palette, contrast on both themes, font size, title and description.

- Read both WebP, the dark one first, and fix by section 6 of the skill. Show the user the final light and dark images.
