# Screen recording templates

For a reader who must see something happen in an interface: a bug reproduction, a user journey, a demo of a feature. A JSON spec lists the steps and `scripts/record.mjs` plays them with Playwright in Chromium, at a human pace; Playwright's screencast writes a VP9 WebM with a seek index next to the spec. Copy `recordings/quote-form.json` and replace its content.

```bash
npm ci --prefix .agents/skills/illustrate-it/scripts                              # once per checkout
npx --prefix .agents/skills/illustrate-it/scripts playwright install chromium     # once
node .agents/skills/illustrate-it/scripts/record.mjs path/to/recording.json       # writes recording.webm
```

## Spec

| Field                  | Meaning                                                                                                                                                                                                                                                                                                                              |
| ---------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------ |
| `title`, `description` | what the video shows, conclusion first; the description becomes the caption next to the link                                                                                                                                                                                                                                         |
| `url`                  | the first page: an http(s) address, or a file path relative to the spec                                                                                                                                                                                                                                                              |
| `viewport`             | `{ "width", "height" }`, 1280 × 720 by default; the video has the same size                                                                                                                                                                                                                                                          |
| `pace`                 | `human` (default), `slow` for a dense screen, `brisk` for a short demo                                                                                                                                                                                                                                                               |
| `steps[]`              | `goto` (`url`), `click`, `hover` (`selector`), `type` (`selector`, `text`), `press` (`key`), `select` (`selector`, `value`), `scroll` (`by`, pixels), `wait` (`ms` or `selector`), `chapter` (`title`, `description`, `ms`: a centred card over a blurred page), `caption` (`text`, `ms`: a banner at the bottom that hides nothing) |

At the `human` pace, Playwright draws the cursor moving from one action to the next and highlights each target, typing runs at about 11 characters a second, and every step leaves 0.7 s to see its result. Chromium rasterises on the GPU, so scrolling and transitions stay smooth; the video runs at 25 frames a second, about 40 KB a second.

## Rules

- One story per video, 5 to 15 steps, under 30 seconds: split a longer journey.
- A bug reproduction opens with a `chapter` naming the bug and ends with a `caption` stating the expected and the actual result, so the wrong value stays visible.
- Record a local, review or staging environment with test data only: never a real customer, a real password or a production account. A secret never goes in a spec.
- Selectors are stable ids or roles (`#price`, `button[name=quote]`), never a position or a generated class.
- The WebM goes where it is shared: attached to the PR, the issue or the Slack message. Commit the spec, not the video.
- A doc illustration never moves: a recording is for a PR, an issue, a chat or a demo, never embedded in a Markdown doc as its picture.
