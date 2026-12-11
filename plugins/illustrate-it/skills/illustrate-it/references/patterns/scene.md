# 3D scene templates

For a reader who asks what a thing or a place looks like: a shop, an office, a device, an object a policy covers. A JSON spec is rendered by `scripts/scene.mjs` with three.js cameras into a flat-shaded SVG that follows both GitHub themes, and into WebP for the destinations that need a raster, encoded by headless Chromium (`../destinations.md`). Copy `scenes/shoe-shop.json` and replace its content.

```bash
npm ci --prefix .agents/skills/illustrate-it/scripts   # once per checkout: three and Playwright, pinned
npx --prefix .agents/skills/illustrate-it/scripts playwright install chromium-headless-shell   # once, for WebP
node .agents/skills/illustrate-it/scripts/scene.mjs path/to/scene.json   # writes scene.svg, plus scene-light/-dark.webp (diagram) or scene.webp (showcase)
```

## Spec

| Field                  | Meaning                                                                                                                                                                                                                                                                                                                                                                                              |
| ---------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| `title`, `description` | the `<title>` and `<desc>`: what the scene shows, conclusion first                                                                                                                                                                                                                                                                                                                                   |
| `style`                | `diagram` (default): palette tints on both GitHub themes, callouts, linted. `showcase`: opaque colours with continuous shading on a transparent background, for a website, an icon or a slide; no callouts, one WebP                                                                                                                                                                                 |
| `camera`               | `type` `isometric` (default) or `perspective` (`fov`); `azimuth` in degrees around the vertical, 45 by default; `elevation`, isometric by default                                                                                                                                                                                                                                                    |
| `objects[]`            | `name`, `shape` (`box`, `rounded`, `cylinder`, `cone`, `pyramid`, `sphere`, `plane`), `size` `[width, height, depth]`, `at` `[x, y, z]` of the base centre, `rotate` around the vertical, `colour`, `segments` for round shapes (16 by default, 32 for a large rounded part); `radius` (corners in plan) and `bevel` (top and bottom edges) for `rounded`, a full `radius` makes a capsule or a disc |
| `colour`               | `neutral` (default), `blue` for the one focus, `green`, `yellow`, `vermillion`, `pink`: the palette axes of `../palette.md`, one question per scene; a `showcase` also takes `#RRGGBB`, the brand colours                                                                                                                                                                                            |
| `callouts[]`           | `at` `[x, y, z]` and `label`: a numbered pin on the part, the label in a column on the right; 3–9                                                                                                                                                                                                                                                                                                    |
| `outputs`              | `svg` (default), plus `webp` per theme in `themes` (`light`, `dark` by default), at `scale` 2x                                                                                                                                                                                                                                                                                                       |

The y axis points up and the floor is `y = 0`. One unit is whatever the scene needs (a metre for a room, a centimetre for a device): keep it constant.

## Rules

- A `showcase` is modern when it is rounded: build it from `rounded` slabs, soft bevels and capsules, a single body colour, and accents only on the parts that matter. Never copy a real product, its logo or its symbols (a console controller, a phone): draw a generic one.
- Same-colour `rounded` solids may overlap to make one body (a controller shell from a centre and two grips); solids of different colours never do.

- Build the thing from a few simple solids: the silhouette and the layout must be recognisable, not the texture. 5–25 objects; above that, draw an overview and one detail scene.
- Solids never interpenetrate: stack them (`at` y = the height of the one below) or set them apart. The renderer orders them by their bounding boxes and warns on a cycle; split the object it names.
- An L-shaped or hollow thing is several boxes. A wall that hides the content is dropped, or kept to the two walls away from the camera.
- One `blue` object carries the point; everything else stays `neutral`. A status or a kind takes its palette colour and a callout that says it, never colour alone.
- Faces are palette tints over an occluder, shaded by their orientation; no texture, gradient, shadow or outline weight of yours.
- The SVG is generated: fix the spec and render again, never edit the output. Read both rasters, or the SVG through `scripts/preview-svg.mjs`, the dark one first.
- Under the image, a `# | Part | Role` table repeats the callouts, as for an anatomy.
