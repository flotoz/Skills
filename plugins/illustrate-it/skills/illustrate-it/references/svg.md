# Hand-authored SVG

Use SVG only when Mermaid cannot draw the picture: a mechanism or an anatomy (`patterns/mechanism.md`), a layered stack to scale, two options on one pixel grid, an annotated topology. The `.svg` sits next to the doc and is its own source: write it by hand so it diffs.

Embed it with `<img src="./images/<name>.svg" alt="<the claim>" width="720">`. GitHub shows an SVG as an image, which means:

- no script runs;
- `<foreignObject>` is stripped;
- no external font, CSS or image loads;
- the viewer's `prefers-color-scheme` does apply, so one file follows both themes (the GitHub mobile app always shows light).

```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 720 240" role="img" aria-labelledby="t" aria-describedby="d">
  <!-- Source of truth: edit by hand. Check it in light and dark before committing. -->
  <title id="t">Tariff cache layers</title>
  <desc id="d">Requests hit Redis first; only misses reach Cosmos DB.</desc>
  <style>
    .canvas { fill: #ffffff; stroke: #d1d9e0; stroke-width: 1; }
    text { font: 13px -apple-system, "Segoe UI", Helvetica, Arial, sans-serif; fill: #1f2328; }
    .small { font-size: 12px; fill: #59636e; }
    .line { stroke: #59636e; fill: none; } .arrowhead { fill: #59636e; }
    .box { fill: #8B949E1A; stroke: #8B949E; }
    .focus { fill: #0072B233; stroke: #0072B2; stroke-width: 2.5; }
    .context { fill: #8B949E0D; stroke: #8B949E; stroke-width: 1; }
    @media (prefers-color-scheme: dark) {
      .canvas { fill: #0d1117; stroke: #3d444d; }
      text { fill: #e6edf3; } .small { fill: #9198a1; } .line { stroke: #9198a1; } .arrowhead { fill: #9198a1; }
    }
  </style>
  <defs>
    <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse">
      <path d="M0,0 L10,5 L0,10 z" class="arrowhead"/>
    </marker>
  </defs>
  <rect class="canvas" x="0.5" y="0.5" width="719" height="239" rx="8"/>
  <!-- one <g> per component, aligned to an 8 px grid -->
</svg>
```

Rules:

- Size with `viewBox` only, with no `width`/`height` on the root.
- The first shape is the `.canvas` rect, the full `viewBox` size: the image carries its own background, so it reads even where the viewer's theme and the page disagree.
- Text at 12–14 px, in the system font stack: a 720 px image halves on a phone.
- Colours come from `palette.md` (the SVG tokens). Secondary text sits on the canvas, never on a tint.
- An inline `fill="#…"` or `stroke="#…"` attribute does not switch theme: it must pass on both backgrounds.
- No animation, no `<script>`, no external resource.
- Never write a raw `<` or `>` inside `<style>`: the file is parsed as XML.
- Keep sentences in the Markdown caption, not in the drawing.
- Before hand-over, run `node .agents/skills/illustrate-it/scripts/preview-svg.mjs <file.svg>... [--out <dir>]`: it lints every SVG (`check-illustration.mjs`: canvas, contrast of text and marks, font size, title and desc) and lays it on the GitHub white and black backgrounds in one `index.html`. Serve it with the `python3 -m http.server` line it prints, open it in the built-in browser and read both rows. Never check an SVG opened alone with `colorScheme: dark`: the browser draws its dark ink on a white page.
