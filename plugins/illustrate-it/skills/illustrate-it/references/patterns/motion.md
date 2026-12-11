# Motion templates

For a reader who must see a change happen: a flow filling, a state switching, a number building up, on a website, a slide, a PR or a chat. Motion explains a change or it goes: never decoration, never in a Markdown doc (WCAG 2.2.2). The source is an SVG or an HTML page animated in CSS; `scripts/record.mjs` turns it into a WebM. Copy `motions/quote-billing-flow.json` and replace its content.

```bash
npm ci --prefix .agents/skills/illustrate-it/scripts                              # once per checkout
npx --prefix .agents/skills/illustrate-it/scripts playwright install chromium     # once
node .agents/skills/illustrate-it/scripts/record.mjs path/to/motion.json          # writes motion.webm
```

The spec is a `record.mjs` spec (`recording.md`) whose `url` is the animated file and whose steps are a `goto` to the same file, which restarts the animation once the recording runs, a `wait` as long as the animation, plus a `caption` when the claim needs words. The viewport is the picture plus the page's 8 px margin on each side. Where the destination plays CSS (a website, a slide), ship the animated SVG itself: it is lighter than any video. Where it must start on its own with no player (a web page without a video, a Slack message), and only for 5 s at most since nobody can pause it (WCAG 2.2.2), convert the WebM to an animated WebP with the skill's pinned ffmpeg:

```bash
mise exec -C .agents/skills/illustrate-it -- ffmpeg -i motion.webm -vf fps=15 -c:v libwebp_anim -quality 85 -loop 1 motion.webp
```

`-loop 1` plays it once. WebM stays the default: the template weighs 343 KB as WebM, 423 KB as animated WebP.

## Timing and easing

| Motion                                         | Duration                    | Easing                                                                       |
| ---------------------------------------------- | --------------------------- | ---------------------------------------------------------------------------- |
| A state changes in place (colour, value, icon) | 150–250 ms                  | `cubic-bezier(0.2, 0, 0, 1)`                                                 |
| An element enters                              | 300–500 ms                  | `cubic-bezier(0.05, 0.7, 0.1, 1)`, it decelerates to rest                    |
| An element leaves                              | 200–300 ms                  | `cubic-bezier(0.3, 0, 1, 1)`, it accelerates away                            |
| An element moves across the picture            | 400–600 ms                  | `cubic-bezier(0.2, 0, 0, 1)`                                                 |
| A flow or a progress fills                     | as long as the story, ≤ 3 s | `ease-out`: it starts at once and settles, as `chart.mjs --animate` draws it |

- The whole animation plays once, in 3 s for a picture (the lint stops it at 5 s, WCAG 2.2.2), 15 s for a narrated WebM, then holds its last frame 1.5 s.
- Stagger related elements by 50–100 ms, in reading order: the main object first, its labels after.
- Motion follows the direction of the story: left to right for a flow, top to bottom for a sequence.
- Never bounce, elastic or overshoot: they read as a toy in a business picture.

## Rules

- One change per animation: what moves is the claim, everything else stays still.
- The first frame and the last frame each read on their own: the last one is the still picture, complete.
- Animate `transform` and `opacity` only: the GPU draws them, so nothing stutters in the video.
- `@media (prefers-reduced-motion: reduce)` shows the last frame at once.
- Nothing flashes more than 3 times a second (WCAG 2.3.1), and nothing loops.
- Colours, contrast and both themes follow `../palette.md`; an SVG source passes `check-illustration.mjs`.
- Watch the WebM through once at full speed, then step through its first, middle and last frames: fix the source, never the video.
- Commit the source and the spec, not the video: attach the WebM where it is shared.
