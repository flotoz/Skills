# Product Launch Film

Read this file for a launch, a new feature, an app or site promo, a teaser ("product
launch", "lancement", "like the big tech launches"). It replaces the
story pitches and the 3 boards when the subject is a product: propose **3 promises**, not 3 plots, then one preview sheet.

## 1. Before Any Picture

Get, in one turn, only what is missing: the link or the captures, who it is for, where it is shown, what
the viewer must do next, and what exists for the brand (logo, colours, type). Then write:

```text
Before:  what the user does today, in their words
Promise: what changes, in 7 words or fewer, without "revolutionary" or "seamless"
Proofs:  1 to 3 things that one can SEE on the screen
Name:    product, address or action
```

- A promise that the interface cannot show is not ready for a film. Say it.
- **Look at each capture first.** A mock-up, a cropped or small picture, or one with a caption in it is not the
  product: use it only in a draft marked as such, and ask for a real one.
- Every feature on screen exists and works as shown. A concept is labelled as one; a sped-up
  wait is said. Figures follow the fact-check gate.
- Captures come from the user or from a demo account with **synthetic data**: no real customer
  name, address or key. Ask for them at twice the size of the final window.
- "Like <brand>" means its principles (one idea per shot, real product, silence around it), not
  its logo, music, slogan, layout or typeface.

## 2. Structure

| Shot       | 15 s    | 30 s  | 45 s  | What is seen                                                                  |
| :--------- | :------ | :---- | :---- | :---------------------------------------------------------------------------- |
| **Change** | 0-2.5   | 0-4   | 0-6   | The situation or the sentence that the viewer recognises. Readable at frame 0 |
| **Reveal** | 2.5-4.5 | 4-7   | 6-10  | The name with the promise, or the whole product at once                       |
| **Proofs** | 4.5-11  | 7-23  | 10-35 | One action per shot, camera on the part that acts. The strongest one first    |
| **Result** | 11-13   | 23-27 | 35-41 | The state after: what the user has, not what the product has                  |
| **Name**   | 13-15   | 27-30 | 41-45 | Name and one address or action, still for 1.5 s at least                      |

On a feed, open on the best proof and give the name after it: a vertical version then has its own order, in its
own copy of the file. Under 10 s: one proof and the
name. A film that shows more than three features is a tour: use separate clips.

## 3. Film an Interface

- **Large**: the part that matters fills more than half of the window. A whole screen in a
  vertical frame is unreadable.
- Cut the interface down: hide the menus, notifications and fields that the shot does not need.
- One press, then its answer. Shorten the wait, never the cause.
- Keep the camera in one plane, and let it stop before the text is read. A slight tilt is for the
  reveal, not for reading.
- Join the shots by an object: the pressed button becomes the ground of the next shot, the
  card becomes the page.
- One accent, taken from the product, for what must be looked at.

## 4. Build It

Start from [`templates/launch-film.html`](../templates/launch-film.html): 15 s, no dependency, one file
for `16:9`, `9:16`, `4:5` and `1:1`. Fill `PRODUCT` (sentences, `capture`,
`captureRatio`, and for each proof its `target` in fractions of the picture, or its own `capture`), then the colours and the type
of the brand. `CUTS` holds the rhythm. It is a base: replace the reveal and the ending by an
event that belongs to this product, or it will look like any other.

```bash
node "<skill-dir>/scripts/render_html_video.mjs" launch.html --lint --contact-sheet sheet.png --preset 1080p --duration 15 --frames 4
```

With `--frames 4`, the sheet shows the settled instants that the template lists; more tiles are evenly spaced and fall
in the middle of moves. "Instagram" alone means `9:16` for Reels; offer `4:5` for the feed. A small silent draft (480p) is
allowed with the sheet when the rhythm is the question.

Real object, light and depth: [`professional-motion.md`](./professional-motion.md), section 4. Sound: one bed and one precise
sound per press or arrival, on its frame (same file, section 5); the film must work without it.

## 5. Review

1. Without sound, after one viewing: what is it, for whom, what now?
2. Could a competitor put its name at the end of this film? Then the proofs are too vague.
3. Is each word on screen readable on a phone, and each proof true today?
4. Does each format have its own framing, checked on its own sheet?
5. Is the name still on the last frame, for a player that stops on it?
