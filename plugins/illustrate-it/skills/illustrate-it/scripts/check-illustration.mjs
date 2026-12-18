#!/usr/bin/env node
// Lint illustrations so they stay readable and accessible on the GitHub light
// (#ffffff) and dark (#0d1117) backgrounds: the Mermaid blocks and image alt
// texts of a Markdown file, and hand-written SVGs (also the ones it embeds).
// Usage: node check-illustration.mjs <file.md|file.mmd|file.svg>...
import { existsSync, readFileSync } from "node:fs";
import { dirname, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const BACKGROUNDS = { light: "ffffff", dark: "0d1117" };
const MIN_TEXT_CONTRAST = 4.5; // WCAG 1.4.3
const MIN_MARK_CONTRAST = 3; // WCAG 1.4.11, strokes, arrows, chart marks
const MAX_FILL_ALPHA = 0x40; // a tint above 25 % opacity hides the theme text colour
const MIN_FONT_PX = 12;
const MAX_MOTION_SECONDS = 5; // WCAG 2.2.2: motion that stops within 5 s needs no pause control
const NO_ACC_TYPES = new Set(["sankey-beta"]);
const TYPE_ALIASES = {
  "flowchart-elk": "flowchart",
  graph: "flowchart",
  stateDiagram: "stateDiagram-v2",
  "classDiagram-v2": "classDiagram",
  xychart: "xychart-beta",
};
const ROUTED_TYPES = new Set([
  "flowchart",
  "sequenceDiagram",
  "stateDiagram-v2",
  "erDiagram",
  "classDiagram",
  "timeline",
  "gantt",
  "quadrantChart",
  "xychart-beta",
  "gitGraph",
]);
const REDIRECTS = {
  pie: "`pie`: the first slice is near-black on the dark theme and slices differ by colour only; use `xychart-beta horizontal`, or a `chart.mjs` `donut` spec",
  "sankey-beta":
    "`sankey-beta`: links vanish on the dark theme; use a chart.mjs `sankey` spec (patterns/chart.md), a flowchart with counts on the edges, or a table",
  "radar-beta":
    "`radar-beta`: in a doc, a table plus one `barh` per criterion; on a slide, a `chart.mjs` `radar` spec (patterns/chart.md)",
  "treemap-beta":
    "`treemap-beta`: in a doc, a `barh` or a Sankey with shares; on a slide, a `chart.mjs` `treemap` spec (patterns/chart.md)",
};
const LABELLED_TYPES = new Set(["flowchart"]); // node labels sized by Mermaid, see labelProblems
const MAX_LABEL_LINES = 2;
const MAX_LABEL_WORDS = 4;
const MAX_DIAMOND_WORDS = 3;
const MAX_SAME_EXIT_EDGES = 3;
const ALLOWED_THEME_KEYS = new Set([
  "xyChart",
  "backgroundColor",
  "plotColorPalette",
]);
const DECORATIVE = new Set([".canvas", ".grid", ".grid-rule", ".margin"]); // frame and gridlines: every value is labelled elsewhere
const OCCLUDER = ".occluder"; // an underlay that hides what is behind it: it must be the canvas itself
const PALETTE = new Set([
  "8b949e",
  "0072b2",
  "009e73",
  "b07d00",
  "cc79a7",
  "d55e00", // palette.md strokes, also as tints
  "8957e5",
  "0e8a8a", // palette.md change diagram: code and domain kinds
  "1f2328",
  "e6edf3",
  "59636e",
  "9198a1",
  "ffffff",
  "0d1117",
  "d1d9e0",
  "3d444d", // SVG tokens
  "b4b9e6",
  "e1e3f5",
  "eab0c0",
  "343a66",
  "1d2140",
  "5c2f3d", // Seyès paper: squares, rulings, margin
]);

const luminance = (hex) => {
  const [r, g, b] = [0, 2, 4]
    .map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};

const contrast = (a, b) => {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
};

const normalize = (hex) => {
  const h = hex.replace("#", "").toLowerCase();
  return h.length === 3 || h.length === 4
    ? [...h].map((c) => c + c).join("")
    : h;
};

const alphaOf = (hex) => (hex.length === 8 ? parseInt(hex.slice(6), 16) : 0xff);

const composite = (tint, background) =>
  [0, 2, 4]
    .map((i) => {
      const a = alphaOf(tint) / 255;
      const value =
        a * parseInt(tint.slice(i, i + 2), 16) +
        (1 - a) * parseInt(background.slice(i, i + 2), 16);
      return Math.round(value).toString(16).padStart(2, "0");
    })
    .join("");

const paletteProblems = (hex, what) =>
  PALETTE.has(hex.slice(0, 6))
    ? []
    : [`${what} #${hex} is off the palette: pick a colour from palette.md`];

const markProblems = (hex, backgrounds, what, minimum = MIN_MARK_CONTRAST) =>
  Object.entries(backgrounds).flatMap(([theme, background]) => {
    const ratio = contrast(hex.slice(0, 6), background);
    return ratio < minimum
      ? [
          `${what} #${hex} is ${ratio.toFixed(2)}:1 on the ${theme} background (#${background}), needs ≥ ${minimum}:1`,
        ]
      : [];
  });

// ---------- Mermaid ----------

const extractDiagrams = (path, text) => {
  if (path.endsWith(".mmd")) return [{ start: 1, lines: text.split("\n") }];
  const diagrams = [];
  let current = null;
  text.split("\n").forEach((line, index) => {
    if (!current && /^\s*```mermaid\s*$/.test(line))
      current = { start: index + 2, lines: [] };
    else if (current && /^\s*```\s*$/.test(line))
      (diagrams.push(current), (current = null));
    else if (current) current.lines.push(line);
  });
  return diagrams;
};

const splitFrontmatter = (lines) => {
  if (lines[0]?.trim() !== "---") return { frontmatter: [], bodyStart: 0 };
  const end = lines.indexOf("---", 1);
  return end < 0
    ? { frontmatter: [], bodyStart: 0 }
    : { frontmatter: lines.slice(1, end), bodyStart: end + 1 };
};

const frontmatterProblems = (frontmatter) => {
  const problems = [];
  let themeIndent = -1;
  frontmatter.forEach((line, index) => {
    const report = (message) => problems.push({ offset: index + 1, message });
    const match = line.match(/^(\s*)([\w-]+)\s*:\s*(.*)$/);
    if (!match) return;
    const [, indent, key, value] = match;
    if (themeIndent >= 0 && indent.length <= themeIndent) themeIndent = -1;
    if (["theme", "look", "themeCSS", "darkMode"].includes(key))
      report(`\`${key}:\` locks one GitHub theme and breaks the other`);
    if (key === "themeVariables") themeIndent = indent.length;
    else if (themeIndent >= 0 && !ALLOWED_THEME_KEYS.has(key))
      report(
        `themeVariables.${key} locks one GitHub theme; only xyChart.backgroundColor and xyChart.plotColorPalette are safe`,
      );
    if (key === "backgroundColor" && !/transparent/.test(value))
      report(
        'xyChart.backgroundColor must be "transparent": the default paints a grey #333 panel on the dark page',
      );
    if (key === "plotColorPalette")
      for (const [, hex] of value.matchAll(/#([0-9a-fA-F]{6})\b/g))
        [
          ...paletteProblems(normalize(hex), "chart colour"),
          ...markProblems(normalize(hex), BACKGROUNDS, "chart colour"),
        ].forEach(report);
  });
  return problems;
};

const chartProblems = (type, body, frontmatter) => {
  const problems = [];
  const report = (message) => problems.push({ offset: 0, message });
  const config = frontmatter.join("\n");
  if (REDIRECTS[type]) report(REDIRECTS[type]);
  if (type !== "xychart-beta") return problems;
  if (!/plotColorPalette/.test(config))
    report(
      "`xychart-beta` without plotColorPalette: the default bars are #ECECFF, 1.1:1 on white",
    );
  if (!/backgroundColor\s*:\s*"?transparent/.test(config))
    report(
      '`xychart-beta` without xyChart.backgroundColor "transparent": a grey panel covers the dark page',
    );
  const bars = body.filter((line) => /^\s*bar\b/.test(line)).length;
  const lines = body.filter((line) => /^\s*line\b/.test(line)).length;
  if (bars > 1 || lines > 1)
    report(
      `\`xychart-beta\` with ${bars} bar and ${lines} line series: it has no legend, so same-kind series differ by colour only; split them into small multiples or a table`,
    );
  return problems;
};

// Node and subgraph labels: `label: "…"`, `id["…"]`, `id{"…"}`, `id(["…"])`, `id[text]`… Edge labels (`|…|`) may wrap.
const LABEL_PATTERNS = [
  /\blabel\s*:\s*"([^"]*)"/g,
  /[\w)\]}][[({]+"([^"]*)"[\])}]+/g,
  /\w[[({]+([^"[\](){}|]+)[\])}]+/g,
];

// GitHub paints labels wider than it measured them: a long line spills out of its box or is cut.
const labelProblems = (line) => {
  if (/^\s*(classDef|class|style|linkStyle|click|acc\w+)\b/.test(line))
    return [];
  const labels = LABEL_PATTERNS.flatMap((pattern) =>
    [...line.matchAll(pattern)].map(([, label]) => label),
  );
  return [...new Set(labels)].flatMap((label) => {
    const rows = label
      .split(/<br\s*\/?>|\\n/i)
      .map((row) => row.replace(/<[^>]+>/g, "").trim());
    const problems = [];
    if (rows.length > MAX_LABEL_LINES)
      problems.push(
        `label "${rows.join(" / ")}" has ${rows.length} lines: keep ≤ ${MAX_LABEL_LINES}, move the detail to the caption`,
      );
    for (const row of rows) {
      const words = row
        .split(/\s+/)
        .filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
      if (words > MAX_LABEL_WORDS)
        problems.push(
          `label line "${row}" has ${words} words: keep ≤ ${MAX_LABEL_WORDS}, GitHub paints it wider than its box`,
        );
    }
    return problems;
  });
};

// A diamond grows with the square of its label: four words already make it taller than the rest of the row.
const DIAMOND_PATTERNS = [
  /\w\{(?!\{)"?([^"{}]*)"?\}/g,
  /@\{[^}]*\bshape\s*:\s*(?:diam|diamond|decision|question)\b[^}]*\blabel\s*:\s*"([^"]*)"/g,
];

const diamondProblems = (line) =>
  DIAMOND_PATTERNS.flatMap((pattern) =>
    [...line.matchAll(pattern)].map(([, label]) => label),
  ).flatMap((label) => {
    const words = label
      .replace(/<[^>]+>/g, " ")
      .split(/\s+/)
      .filter((word) => /[\p{L}\p{N}]/u.test(word)).length;
    return words > MAX_DIAMOND_WORDS
      ? [
          `diamond "${label}" has ${words} words: keep ≤ ${MAX_DIAMOND_WORDS}, or draw the checks as a gate chain (patterns/flowchart.md)`,
        ]
      : [];
  });

// Several same-label edges into one node (`no`, `fails`) are one exit drawn N times: they fan in and cross.
const EDGE =
  /(\w+)\s*(?:--\s*([^-|>]+?)\s*-->|-\.\s*([^.|>]+?)\s*\.->|[-.=]{2,}>)\s*(?:\|"?([^|"]*?)"?\|)?\s*(\w+)/;

const fanInProblems = (body) => {
  const edges = new Map();
  body.forEach((line, index) => {
    const stripped = line.replace(
      /@\{[^}]*\}|\[[^\]]*\]|\{[^}]*\}|\([^)]*\)/g,
      "",
    );
    const match = stripped.match(EDGE);
    const label = (match?.[2] ?? match?.[3] ?? match?.[4] ?? "").trim();
    if (!label) return;
    const key = `${match[5]}\u0000${label}`;
    edges.set(key, [...(edges.get(key) ?? []), index]);
  });
  return [...edges].flatMap(([key, indexes]) => {
    const [target, label] = key.split("\u0000");
    return indexes.length >= MAX_SAME_EXIT_EDGES
      ? [
          {
            offset: indexes[0],
            message: `${indexes.length} edges labelled "${label}" converge on ${target}: group their sources in a subgraph and draw one edge from it (gate chain, patterns/flowchart.md)`,
          },
        ]
      : [];
  });
};

const mermaidProblems = (lines) => {
  const { frontmatter, bodyStart } = splitFrontmatter(lines);
  const body = lines.slice(bodyStart);
  const keyword =
    body
      .find((line) => line.trim() && !line.trim().startsWith("%%"))
      ?.trim()
      .split(/\s+/)[0] ?? "";
  const type = TYPE_ALIASES[keyword] ?? keyword;
  const problems = [
    ...frontmatterProblems(frontmatter),
    ...chartProblems(type, body, frontmatter),
  ];
  if (type && !ROUTED_TYPES.has(type) && !REDIRECTS[type])
    problems.push({
      offset: 0,
      message: `\`${type}\`: no row of SKILL.md section 2 routes to it; draw the nearest row for the reader's question and name the refused form in the caption or the report`,
    });
  if (LABELLED_TYPES.has(type))
    problems.push(
      ...fanInProblems(body).map((problem) => ({
        ...problem,
        offset: bodyStart + problem.offset,
      })),
    );
  if (!NO_ACC_TYPES.has(type)) {
    if (!body.some((line) => /^\s*accTitle\s*:/.test(line)))
      problems.push({
        offset: 0,
        message: "no `accTitle:`: screen readers announce an unnamed image",
      });
    if (!body.some((line) => /^\s*accDescr\s*[:{]/.test(line)))
      problems.push({
        offset: 0,
        message: "no `accDescr:`: screen readers miss the claim",
      });
  }
  body.forEach((line, index) => {
    const report = (message) =>
      problems.push({ offset: bodyStart + index, message });
    if (/%%\{\s*init/.test(line))
      report("`%%{init}%%`: it locks one GitHub theme and breaks the other");
    if (/<small\b/i.test(line))
      report(
        "`<small>`: GitHub sizes the box for small text but paints it full size, so the line spills out or is cut",
      );
    if (LABELLED_TYPES.has(type))
      [...labelProblems(line), ...diamondProblems(line)].forEach(report);
    if (/^\s*box\s+(?!rgba?\(|transparent\b|#)/.test(line))
      report(
        "`box` without an explicit translucent colour: a CSS colour name in the label becomes the fill",
      );
    if (!/^\s*(classDef|style|linkStyle)\b/.test(line)) return;
    for (const [, property, hex] of line.matchAll(
      /\b(fill|stroke|color)\s*:\s*#([0-9a-fA-F]{3,8})\b/g,
    )) {
      const value = normalize(hex);
      paletteProblems(value, property).forEach(report);
      if (property === "color")
        report(
          `forced text colour #${hex}: the label loses the theme colour in one of the two themes`,
        );
      else if (property === "fill" && alphaOf(value) > MAX_FILL_ALPHA)
        report(
          `opaque fill #${hex}: use a translucent 8-digit fill (alpha ≤ ${MAX_FILL_ALPHA.toString(16)})`,
        );
      else if (property === "stroke")
        markProblems(value, BACKGROUNDS, "stroke").forEach(report);
    }
  });
  return problems;
};

// ---------- Markdown images ----------

const HEAVY_MEDIA =
  /(?:<(?:img|video|source)\b[^>]*\b(?:src|srcset)\s*=\s*"|!\[[^\]]*\]\()([^")\s?#]+\.(a?png|jpe?g?|jfif|pjpeg|gif|bmp|tiff?|ico|heic|heif|avif|mp4|m4v|mov|avi|wmv|flv|mpe?g|3gp|mkv|ogv))(?=[")\s?#])/gi;

const imageProblems = (text) =>
  text.split("\n").flatMap((rawLine, index) => {
    const line = rawLine.replace(/`[^`]*`/g, "");
    const problems = [];
    for (const [tag] of line.matchAll(/<img\b(?:[^>"]|"[^"]*")*>/g))
      if (!/\balt\s*=\s*"[^"]*\S[^"]*"/.test(tag))
        problems.push({
          line: index + 1,
          message: "<img> without a meaningful alt: write the claim",
        });
    for (const [, alt] of line.matchAll(/!\[([^\]]*)\]\([^)]+\)/g))
      if (!alt.trim())
        problems.push({
          line: index + 1,
          message: "![](…) with an empty alt: write the claim",
        });
    for (const [, src, extension] of line.matchAll(HEAVY_MEDIA))
      problems.push({
        line: index + 1,
        message: `${src}: .${extension.toLowerCase()} in a doc, use Mermaid or SVG for a drawing, WebP for a still raster; a video is a WebM attached to the PR or the issue, never in the doc`,
      });
    return problems;
  });

const embeddedSvgs = (path, text) =>
  [
    ...text.matchAll(
      /(?:<img\b[^>]*\bsrc\s*=\s*"|!\[[^\]]*\]\()([^")\s]+\.svg)/g,
    ),
  ]
    .map(([, src]) => relative(process.cwd(), resolve(dirname(path), src)))
    .filter((svgPath) => existsSync(svgPath));

// ---------- SVG ----------

const DARK_BLOCK =
  /@media\s*\(prefers-color-scheme:\s*dark\)\s*\{([\s\S]*?)\n\s*\}/;

const parseRules = (css) =>
  [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].flatMap(([, selectors, body]) => {
    const declarations = Object.fromEntries(
      body
        .split(";")
        .map((d) => d.split(":").map((s) => s.trim()))
        .filter(([k, v]) => k && v),
    );
    return selectors
      .split(",")
      .map((selector) => ({ selector: selector.trim(), declarations }));
  });

const themeRules = (lightRules, darkRules) => {
  const merged = new Map();
  for (const { selector, declarations } of [...lightRules, ...darkRules])
    merged.set(selector, { ...(merged.get(selector) ?? {}), ...declarations });
  return merged;
};

const hexOf = (value) =>
  value?.match(/^#([0-9a-fA-F]{3,8})$/)?.[1] && normalize(value.slice(1));

const seconds = (time) =>
  time.endsWith("ms") ? parseFloat(time) / 1000 : parseFloat(time);

// A doc never moves. A website or a slide may play one bounded entrance: once,
// within 5 s, and not at all for a reader who asks for reduced motion.
const motionProblems = (svg, inDoc) => {
  if (!/<animate|<set\b|@keyframes|\banimation\s*:/.test(svg)) return [];
  if (inDoc)
    return [
      "animation in a doc: embed the still SVG, keep the -animated one for a website or a slide (WCAG 2.2.2)",
    ];
  const problems = [];
  if (/<animate|<set\b/.test(svg))
    problems.push(
      "SMIL <animate>/<set>: animate with CSS, which prefers-reduced-motion can stop",
    );
  if (/\binfinite\b|animation-iteration-count\s*:\s*(?!1\b)/.test(svg))
    problems.push("animation repeats: play it once (WCAG 2.2.2)");
  if (
    !/prefers-reduced-motion:\s*reduce\)[^{]*\{[^}]*animation\s*:\s*none/.test(
      svg,
    )
  )
    problems.push(
      "no @media (prefers-reduced-motion: reduce) { … animation: none }: some readers get sick from motion (WCAG 2.3.3)",
    );
  const durations = [
    ...svg.matchAll(/\banimation\s*:\s*[\w-]+\s+(\d*\.?\d+m?s)/g),
  ].map(([, time]) => seconds(time));
  const delays = [...svg.matchAll(/animation-delay\s*:\s*(\d*\.?\d+m?s)/g)].map(
    ([, time]) => seconds(time),
  );
  const end = Math.max(0, ...durations) + Math.max(0, ...delays);
  if (end > MAX_MOTION_SECONDS)
    problems.push(
      `animation ends after ${end.toFixed(1)} s: stop within ${MAX_MOTION_SECONDS} s (WCAG 2.2.2)`,
    );
  return problems;
};

const svgProblems = (svg, inDoc = false) => {
  const problems = [];
  const report = (message) => problems.push(message);
  const root = svg.match(/<svg\b[^>]*>/)?.[0] ?? "";
  if (!/\brole\s*=\s*"img"/.test(root)) report('root <svg> without role="img"');
  if (!/aria-labelledby/.test(root))
    report("root <svg> without aria-labelledby pointing at <title>");
  if (!/<title\b[^>]*>\s*\S/.test(svg))
    report("no <title>: the image has no accessible name");
  if (!/<desc\b[^>]*>\s*\S/.test(svg))
    report("no <desc>: the image has no accessible claim");
  if (/\s(width|height)\s*=/.test(root))
    report("width/height on the root <svg>: size it with viewBox only");
  if (/<script\b|<foreignObject\b/.test(svg))
    report("<script> or <foreignObject>: GitHub strips them");
  if (/\bhref\s*=\s*"https?:|@import|url\(\s*["']?https?:/.test(svg))
    report("external resource: GitHub loads none");
  motionProblems(svg, inDoc).forEach(report);

  for (const [, size] of svg.matchAll(
    /font(?:-size)?\s*[:=]\s*"?[^;"}]*?(\d+(?:\.\d+)?)px/g,
  ))
    if (Number(size) < MIN_FONT_PX)
      report(
        `font size ${size}px: use ≥ ${MIN_FONT_PX}px, the image shrinks on narrow screens`,
      );

  const style = svg.match(/<style\b[^>]*>([\s\S]*?)<\/style>/)?.[1] ?? "";
  for (const [, hex] of svg.matchAll(/#([0-9a-fA-F]{6}(?:[0-9a-fA-F]{2})?)\b/g))
    paletteProblems(normalize(hex), "colour").forEach(report);
  const darkCss = style.match(DARK_BLOCK)?.[1];
  if (darkCss === undefined)
    report(
      "no prefers-color-scheme: dark block: dark ink stays dark on the black page",
    );
  const lightRules = parseRules(style.replace(DARK_BLOCK, ""));
  const themes = {
    light: themeRules(lightRules, []),
    dark: themeRules(lightRules, parseRules(darkCss ?? "")),
  };
  const textClasses = new Set(
    [...svg.matchAll(/<(?:text|tspan)\b[^>]*\bclass\s*=\s*"([^"]+)"/g)].flatMap(
      ([, list]) => list.split(/\s+/),
    ),
  );

  for (const [theme, rules] of Object.entries(themes)) {
    const canvas = hexOf(rules.get(".canvas")?.fill);
    if (!canvas) {
      report(
        `no .canvas fill in the ${theme} theme: paint the background so the image reads in any viewer`,
      );
      continue;
    }
    if (canvas !== BACKGROUNDS[theme]) {
      report(
        `.canvas is #${canvas} in the ${theme} theme: use #${BACKGROUNDS[theme]}, the GitHub page colour the palette is checked on`,
      );
      continue;
    }
    const background = { [theme]: canvas };
    const tints = [];
    for (const [selector, declarations] of rules) {
      if (DECORATIVE.has(selector)) continue;
      if (selector === OCCLUDER) {
        const fill = hexOf(declarations.fill);
        if (fill && fill !== canvas)
          report(
            `${OCCLUDER} fill #${fill} in the ${theme} theme: an occluder must be the canvas colour #${canvas}`,
          );
        if (fill) continue;
      }
      const isText =
        selector === "text" ||
        [...textClasses].some(
          (c) => selector === `.${c}` || selector === `text.${c}`,
        );
      const fill = hexOf(declarations.fill);
      const stroke = hexOf(declarations.stroke);
      if (stroke)
        markProblems(stroke, background, `${selector} stroke`).forEach(report);
      if (!fill) continue;
      if (isText)
        markProblems(
          fill,
          background,
          selector === "text" ? "text ink" : `${selector} text`,
          MIN_TEXT_CONTRAST,
        ).forEach(report);
      else if (alphaOf(fill) === 0xff)
        markProblems(fill, background, `${selector} fill`).forEach(report);
      else if (alphaOf(fill) > MAX_FILL_ALPHA)
        report(
          `${selector} fill #${fill} is a tint above alpha ${MAX_FILL_ALPHA.toString(16)}: text on it loses contrast`,
        );
      else tints.push({ selector, tint: composite(fill, canvas) });
    }
    const ink = hexOf(rules.get("text")?.fill);
    if (!ink) report(`no \`text { fill }\` in the ${theme} theme`);
    else
      for (const { selector, tint } of tints)
        markProblems(
          ink,
          { [theme]: tint },
          `text on ${selector}`,
          MIN_TEXT_CONTRAST,
        ).forEach(report);
  }

  for (const [, element, property, raw] of svg.matchAll(
    /<(\w+)\b[^>]*?\b(fill|stroke)\s*=\s*"#([0-9a-fA-F]{3,8})"/g,
  ))
    markProblems(
      normalize(raw),
      BACKGROUNDS,
      `inline ${property} on <${element}> (it does not switch theme)`,
      element === "text" ? MIN_TEXT_CONTRAST : MIN_MARK_CONTRAST,
    ).forEach(report);

  return [...new Set(problems)];
};

// ---------- Entry point ----------

export const lint = (path, inDoc = false) => {
  const text = readFileSync(path, "utf8");
  if (path.endsWith(".svg"))
    return svgProblems(text, inDoc).map((message) => `${path}: ${message}`);
  const found = extractDiagrams(path, text).flatMap((diagram) =>
    mermaidProblems(diagram.lines).map(
      ({ offset, message }) => `${path}:${diagram.start + offset}: ${message}`,
    ),
  );
  if (path.endsWith(".md")) {
    found.push(
      ...imageProblems(text).map(
        ({ line, message }) => `${path}:${line}: ${message}`,
      ),
    );
    for (const svgPath of embeddedSvgs(path, text))
      found.push(...lint(svgPath, true));
  }
  return found;
};

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const problems = process.argv.slice(2).flatMap((path) => lint(path));
  problems.forEach((problem) => console.error(problem));
  if (problems.length > 0) {
    console.error(
      `${problems.length} problem(s): see .agents/skills/illustrate-it/SKILL.md and references/palette.md`,
    );
    process.exit(1);
  }
}
