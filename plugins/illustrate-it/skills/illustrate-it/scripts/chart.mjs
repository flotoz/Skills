#!/usr/bin/env node
// Render a chart spec (JSON) as an SVG that follows the GitHub light and dark
// themes: highlighted bars, direct labels, a reference line and annotations,
// which Mermaid's xychart cannot draw, and Sankey diagrams, which Mermaid's
// sankey-beta draws unreadable on the dark theme. The spec is the source; the SVG is
// written next to it. --table prints the Markdown table that goes under it.
// --animate also writes <name>-animated.svg, a sankey whose flows fill once,
// left to right, for a website or a slide; a doc keeps the still SVG.
// --webp also writes <name>-light.webp and <name>-dark.webp, for a slide, a
// website or a chat that cannot show an SVG; a doc keeps the SVG.
// Usage: node chart.mjs <chart.json>... [--table] [--animate] [--webp]
// Needs, for --webp only: mise install -C .agents/skills/illustrate-it (Playwright and its browsers, pinned in its .mise.toml)
import { readFileSync, writeFileSync } from "node:fs";
import { launchBrowser, writeWebp } from "./raster.mjs";

const WIDTH = 720;
const MARGIN = 16;
const CHAR_PX = 7.2; // average advance of the 13 px system font
const SERIES_COUNT = 3;
const DASHES = ["", "6 4", "2 4"];
const LABEL_GAP = 16;

const STYLE = `
    .canvas { fill: #ffffff; stroke: #d1d9e0; stroke-width: 1; } .occluder { fill: #ffffff; }
    text { font: 13px -apple-system, "Segoe UI", Helvetica, Arial, sans-serif; fill: #1f2328; font-variant-numeric: tabular-nums; }
    .title { font-size: 15px; font-weight: 600; }
    .muted { font-size: 12px; fill: #59636e; }
    .value { font-size: 12px; font-weight: 600; }
    .end { text-anchor: end; } .middle { text-anchor: middle; }
    .grid { stroke: #d1d9e0; stroke-width: 1; stroke-dasharray: 2 4; }
    .axis { stroke: #59636e; stroke-width: 1; }
    .reference { stroke: #59636e; stroke-width: 1.5; stroke-dasharray: 6 4; fill: none; }
    .annotation { stroke: #59636e; stroke-width: 1; stroke-dasharray: 2 3; }
    .bar { fill: #8B949E; } .bar-focus { fill: #0072B2; }
    .line { fill: none; stroke-width: 2.5; stroke-linejoin: round; stroke-linecap: round; }
    .series-0 { stroke: #0072B2; } .series-1 { stroke: #D55E00; } .series-2 { stroke: #009E73; }
    .dot-0 { fill: #0072B2; } .dot-1 { fill: #D55E00; } .dot-2 { fill: #009E73; }
    .node { fill: #8B949E; } .node-focus { fill: #0072B2; } .node-risk { fill: #D55E00; }
    .link { fill: #8B949E40; } .link-focus { fill: #0072B240; } .link-risk { fill: #D55E0033; }
    .heat-high-1 { fill: #0072B210; } .heat-high-2 { fill: #0072B220; } .heat-high-3 { fill: #0072B230; } .heat-high-4 { fill: #0072B240; }
    .slice { fill: #8B949E; } .track { fill: #8B949E33; } .area-0 { fill: #0072B21A; }
    .big { font-size: 32px; font-weight: 600; }
    .tint { fill: #8B949E40; } .tint-focus { fill: #0072B240; }
    .tone-good { fill: #0072B226; } .tone-neutral { fill: #8B949E1A; } .tone-bad { fill: #D55E0026; }
    .zone-1 { fill: #8B949E10; } .zone-2 { fill: #8B949E20; } .zone-3 { fill: #8B949E30; } .zone-4 { fill: #D55E0026; }
    .zone-name { font-size: 14px; font-weight: 600; }
    .rise { fill: #0072B2; } .fall { fill: #D55E00; } .delta-good { fill: #0072B2; } .delta-bad { fill: #D55E00; }
    .band-1 { fill: #8B949E40; } .band-2 { fill: #8B949E2A; } .band-3 { fill: #8B949E14; } .tile { fill: #8B949E14; }
    .point { fill: #8B949E40; stroke: #8B949E; stroke-width: 1.5; } .point-focus { fill: #0072B240; stroke: #0072B2; stroke-width: 1.5; }
    .box { fill: #0072B226; stroke: #0072B2; stroke-width: 1.5; } .median { stroke: #1f2328; stroke-width: 2.5; } .outlier { fill: none; stroke: #D55E00; stroke-width: 1.5; }
    .cal-none { fill: none; stroke: #8B949E; stroke-width: 1; stroke-dasharray: 2 2; } .cal-0 { fill: #8B949E1A; } .cal-1 { fill: #0072B226; } .cal-2 { fill: #0072B240; } .cal-3 { fill: #0072B2; }
    .tile-focus { fill: #0072B240; } .tile-other { fill: #8B949E26; }
    .es-event { fill: #B07D0026; stroke: #B07D00; stroke-width: 2; } .es-command { fill: #0072B226; stroke: #0072B2; stroke-width: 2; }
    .es-policy { fill: #CC79A726; stroke: #CC79A7; stroke-width: 2; } .es-read { fill: #009E7326; stroke: #009E73; stroke-width: 2; }
    .es-system { fill: #8B949E26; stroke: #8B949E; stroke-width: 2; } .es-hotspot { fill: #D55E0026; stroke: #D55E00; stroke-width: 2; stroke-dasharray: 4 3; }
    .es-person { fill: none; stroke: #8B949E; stroke-width: 2.5; stroke-linecap: round; } .es-tag { font-size: 12px; font-weight: 600; }
    .es-arrow { stroke: #59636e; stroke-width: 1.5; } .es-head { fill: #59636e; }
    .target { stroke: #D55E00; stroke-width: 3.5; } .slope-other { stroke: #8B949E; stroke-width: 1.5; } .dot-other { fill: #8B949E; }
    .heat-low-1 { fill: #D55E0010; } .heat-low-2 { fill: #D55E0020; } .heat-low-3 { fill: #D55E0030; } .heat-low-4 { fill: #D55E0040; }
    @media (prefers-color-scheme: dark) {
      .canvas { fill: #0d1117; stroke: #3d444d; } .occluder { fill: #0d1117; }
      text { fill: #e6edf3; } .muted { fill: #9198a1; }
      .grid { stroke: #3d444d; } .axis, .reference, .annotation { stroke: #9198a1; }
      .median { stroke: #e6edf3; } .es-arrow { stroke: #9198a1; } .es-head { fill: #9198a1; }
    }`;

const escape = (text) =>
  String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

let decimals = 0; // one precision per chart keeps the figures aligned
const format = (value, unit = "") =>
  `${value.toLocaleString("en-US", { minimumFractionDigits: decimals, maximumFractionDigits: decimals })}${unit === "%" ? "%" : unit ? ` ${unit}` : ""}`;

const textWidth = (text) => String(text).length * CHAR_PX;

const ticks = (min, max) => {
  const raw = (max - min || 1) / 4;
  const power = 10 ** Math.floor(Math.log10(raw));
  const step = [1, 2, 2.5, 5, 10].map((m) => m * power).find((s) => s >= raw);
  const values = [];
  for (
    let v = Math.floor(min / step) * step;
    v <= Math.ceil(max / step) * step + step / 2;
    v += step
  )
    values.push(Number(v.toFixed(10)));
  return values;
};

const validate = (spec, path) => {
  const fail = (message) => {
    throw new Error(`${path}: ${message}`);
  };
  if (!Object.hasOwn(RENDERERS, spec.type))
    fail(`type must be one of ${Object.keys(RENDERERS).join(", ")}`);
  if (!spec.title || !spec.description)
    fail("title and description (the claim) are required");
  if (spec.type === "sankey") return validateFlows(spec, fail);
  if (spec.type === "heatmap") return validateMatrix(spec, fail);
  if (["radar", "donut", "gauge"].includes(spec.type))
    return validatePolar(spec, fail);
  if (["sunburst", "ninebox", "stacey"].includes(spec.type))
    return validateGrid(spec, fail);
  if (["waterfall", "funnel", "bullet", "slope", "kpi"].includes(spec.type))
    return validateMeasures(spec, fail);
  if (["scatter", "box", "calendar", "treemap"].includes(spec.type))
    return validateDistribution(spec, fail);
  if (spec.type === "eventstorming") return validateStorm(spec, fail);
  if (
    !Array.isArray(spec.categories) ||
    !Array.isArray(spec.series) ||
    spec.series.length === 0
  )
    fail("categories and series are required");
  if (spec.type !== "line" && spec.series.length > 1)
    fail("bars take one series: draw small multiples or a line");
  if (spec.series.length > SERIES_COUNT)
    fail(`at most ${SERIES_COUNT} series: split into small multiples`);
  for (const series of spec.series)
    if (series.values.length !== spec.categories.length)
      fail(`series ${series.name} needs one value per category`);
};

const WIPE_SECONDS = 2.4;
const FADE_SECONDS = 0.4;
const ANIMATION = `
    .wipe { animation: wipe ${WIPE_SECONDS}s ease-out 1 both; }
    .fade { animation: fade ${FADE_SECONDS}s ease-out 1 both; }
    @keyframes wipe { from { transform: scaleX(0); } to { transform: scaleX(1); } }
    @keyframes fade { from { opacity: 0; } to { opacity: 1; } }
    @media (prefers-reduced-motion: reduce) { .wipe, .fade { animation: none; } }`;

const header = (spec, height, animate = false) => {
  const subtitle = spec.subtitle
    ? `\n  <text class="muted" x="${MARGIN}" y="${MARGIN + 34}">${escape(spec.subtitle)}</text>`
    : "";
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${WIDTH} ${height}" role="img" aria-labelledby="t" aria-describedby="d">
  <!-- Generated by .agents/skills/illustrate-it/scripts/chart.mjs from the .json next to it: edit the spec, not this file. -->
  <title id="t">${escape(spec.title)}</title>
  <desc id="d">${escape(spec.description)}</desc>
  <style>${STYLE}${animate ? ANIMATION : ""}
  </style>
  <rect class="canvas" x="0.5" y="0.5" width="${WIDTH - 1}" height="${height - 1}" rx="8"/>
  <text class="title" x="${MARGIN}" y="${MARGIN + 14}">${escape(spec.title)}</text>${subtitle}`;
};

const plotTop = (spec) =>
  MARGIN + (spec.subtitle ? 56 : 40) + (spec.annotations?.length ? 24 : 0);

const isFocus = (spec, index) =>
  !spec.focus || spec.focus.includes(spec.categories[index]);

const referenceLine = (spec, left, right, y) =>
  spec.reference
    ? `\n  <line class="reference" x1="${left}" y1="${y(spec.reference.value)}" x2="${right}" y2="${y(spec.reference.value)}"/>` +
      `\n  <text class="muted end" x="${right}" y="${y(spec.reference.value) - 6}">${escape(spec.reference.label)}</text>`
    : "";

const annotations = (spec, top, x, stop) =>
  (spec.annotations ?? [])
    .map(({ at, label }) => {
      const index = spec.categories.indexOf(at);
      const ax = x(index);
      return (
        `\n  <line class="annotation" x1="${ax}" y1="${top - 8}" x2="${ax}" y2="${stop(index)}"/>` +
        `\n  <text class="muted" x="${ax + 6}" y="${top - 10}">${escape(label)}</text>`
      );
    })
    .join("");

const verticalBars = (spec) => {
  const height = spec.height ?? 320;
  const [series] = spec.series;
  const top = plotTop(spec);
  const bottom = height - MARGIN - 24;
  const left = MARGIN;
  const right = WIDTH - MARGIN;
  const max = Math.max(...series.values, spec.reference?.value ?? 0);
  const y = (value) => bottom - (value / max) * (bottom - top - 20);
  const band = (right - left) / spec.categories.length;
  const x = (index) => left + band * index + band / 2;
  const barWidth = Math.min(band * 0.6, 64);
  const bars = series.values
    .map((value, index) => {
      const cls = isFocus(spec, index) ? "bar-focus" : "bar";
      return (
        `\n  <rect class="${cls}" x="${x(index) - barWidth / 2}" y="${y(value)}" width="${barWidth}" height="${bottom - y(value)}" rx="2"/>` +
        `\n  <text class="value middle" x="${x(index)}" y="${y(value) - 6}">${escape(format(value, spec.unit))}</text>` +
        `\n  <text class="muted middle" x="${x(index)}" y="${bottom + 18}">${escape(spec.categories[index])}</text>`
      );
    })
    .join("");
  return (
    header(spec, height) +
    annotations(spec, top, x, (index) => y(series.values[index]) - 22) +
    bars +
    `\n  <line class="axis" x1="${left}" y1="${bottom}" x2="${right}" y2="${bottom}"/>` +
    referenceLine(spec, left, right, y) +
    "\n</svg>\n"
  );
};

const horizontalBars = (spec) => {
  const [series] = spec.series;
  const rowHeight = 32;
  const barHeight = 18;
  const top = plotTop(spec);
  const height = top + rowHeight * spec.categories.length + MARGIN;
  const left = MARGIN + Math.max(...spec.categories.map(textWidth)) + 12;
  const valueWidth =
    Math.max(...series.values.map((v) => textWidth(format(v, spec.unit)))) + 8;
  const right = WIDTH - MARGIN - valueWidth;
  const max = Math.max(...series.values, spec.reference?.value ?? 0);
  const x = (value) => left + (value / max) * (right - left);
  const rows = series.values
    .map((value, index) => {
      const rowY = top + rowHeight * index;
      const cls = isFocus(spec, index) ? "bar-focus" : "bar";
      return (
        `\n  <text class="end" x="${left - 12}" y="${rowY + barHeight - 4}">${escape(spec.categories[index])}</text>` +
        `\n  <rect class="${cls}" x="${left}" y="${rowY}" width="${x(value) - left}" height="${barHeight}" rx="2"/>` +
        `\n  <text class="value" x="${x(value) + 8}" y="${rowY + barHeight - 4}">${escape(format(value, spec.unit))}</text>`
      );
    })
    .join("");
  const reference = spec.reference
    ? `\n  <line class="reference" x1="${x(spec.reference.value)}" y1="${top - 8}" x2="${x(spec.reference.value)}" y2="${height - MARGIN}"/>` +
      `\n  <text class="muted" x="${x(spec.reference.value) + 6}" y="${top - 10}">${escape(spec.reference.label)}</text>`
    : "";
  return (
    header(spec, height) +
    rows +
    `\n  <line class="axis" x1="${left}" y1="${top - 4}" x2="${left}" y2="${height - MARGIN - rowHeight + barHeight + 4}"/>` +
    reference +
    "\n</svg>\n"
  );
};

const spreadLabels = (labels, top, bottom, gap = LABEL_GAP) => {
  const sorted = [...labels].sort((a, b) => a.y - b.y);
  sorted.forEach((label, index) => {
    if (index > 0) label.y = Math.max(label.y, sorted[index - 1].y + gap);
  });
  const overflow = Math.max(0, sorted.at(-1).y - bottom);
  sorted.forEach((label) => (label.y = Math.max(top, label.y - overflow)));
  return labels;
};

const lines = (spec) => {
  const height = spec.height ?? 320;
  const top = plotTop(spec);
  const bottom = height - MARGIN - 24;
  const values = spec.series
    .flatMap((s) => s.values)
    .concat(spec.reference ? [spec.reference.value] : []);
  const scale = ticks(spec.yMin ?? 0, Math.max(...values));
  const [min, max] = [scale[0], scale.at(-1)];
  const left = MARGIN + Math.max(...scale.map((t) => textWidth(format(t)))) + 8;
  const right =
    WIDTH -
    MARGIN -
    Math.max(
      ...spec.series.map((s) =>
        textWidth(`${s.name} ${format(s.values.at(-1), spec.unit)}`),
      ),
    ) -
    16;
  const y = (value) => bottom - ((value - min) / (max - min)) * (bottom - top);
  const x = (index) =>
    left + ((right - left) * index) / Math.max(1, spec.categories.length - 1);
  const every = Math.ceil(spec.categories.length / 8);
  const grid = scale
    .map(
      (t) =>
        `\n  <line class="grid" x1="${left}" y1="${y(t)}" x2="${right}" y2="${y(t)}"/>` +
        `\n  <text class="muted end" x="${left - 8}" y="${y(t) + 4}">${escape(format(t))}</text>`,
    )
    .join("");
  const xLabels = spec.categories
    .map((category, index) =>
      index % every === 0 || index === spec.categories.length - 1
        ? `\n  <text class="muted middle" x="${x(index)}" y="${bottom + 18}">${escape(category)}</text>`
        : "",
    )
    .join("");
  const ends = spreadLabels(
    spec.series.map((s, index) => ({
      index,
      y: y(s.values.at(-1)) + 4,
      text: s.name,
      value: format(s.values.at(-1), spec.unit),
    })),
    top,
    bottom,
  );
  const paths = spec.series
    .map((s, index) => {
      const d = s.values
        .map(
          (v, i) =>
            `${i === 0 ? "M" : "L"}${x(i).toFixed(1)},${y(v).toFixed(1)}`,
        )
        .join(" ");
      const dash = DASHES[index] ? ` stroke-dasharray="${DASHES[index]}"` : "";
      const end = ends[index];
      return (
        `\n  <path class="line series-${index}" d="${d}"${dash}/>` +
        `\n  <circle class="dot-${index}" cx="${x(s.values.length - 1)}" cy="${y(s.values.at(-1))}" r="3.5"/>` +
        `\n  <text x="${right + 10}" y="${end.y}">${escape(end.text)} <tspan class="value">${escape(end.value)}</tspan></text>`
      );
    })
    .join("");
  return (
    header(spec, height) +
    grid +
    annotations(spec, top, x, () => bottom) +
    referenceLine(spec, left, right, y) +
    paths +
    xLabels +
    "\n</svg>\n"
  );
};

// ---------- Sankey: what flows from where to where ----------

const MAX_FLOW_NODES = 15;
const MAX_FLOW_COLUMNS = 5;
const NODE_WIDTH = 12;
const NODE_GAP = 14;
const LINE_HEIGHT = 15;
const BALANCE_TOLERANCE = 0.005; // rounding only: a node that leaks is missing a link

const flowNodes = (links) => [
  ...new Set(links.flatMap(({ source, target }) => [source, target])),
];

const flowTotals = (spec) => {
  const inflow = new Map();
  const outflow = new Map();
  for (const { source, target, value } of spec.links) {
    outflow.set(source, (outflow.get(source) ?? 0) + value);
    inflow.set(target, (inflow.get(target) ?? 0) + value);
  }
  return { inflow, outflow };
};

const flowColumns = (spec, nodes) => {
  const column = new Map(nodes.map((node) => [node, 0]));
  for (let pass = 0; pass <= nodes.length; pass++) {
    let moved = false;
    for (const { source, target } of spec.links)
      if (column.get(target) < column.get(source) + 1) {
        column.set(target, column.get(source) + 1);
        moved = true;
      }
    if (!moved) return column;
  }
  return null; // still moving after |nodes| passes: a cycle
};

const validateFlows = (spec, fail) => {
  if (!Array.isArray(spec.links) || spec.links.length === 0)
    fail("a sankey needs links: [{ source, target, value }]");
  for (const link of spec.links) {
    if (!link.source || !link.target || link.source === link.target)
      fail("each link needs a source and a different target");
    if (!(typeof link.value === "number" && link.value > 0))
      fail(`link ${link.source} → ${link.target} needs a positive value`);
  }
  const nodes = flowNodes(spec.links);
  if (nodes.length > MAX_FLOW_NODES)
    fail(
      `${nodes.length} nodes: at most ${MAX_FLOW_NODES}, group the small flows into Other`,
    );
  const column = flowColumns(spec, nodes);
  if (!column)
    fail(
      "the links loop: a Sankey diagram reads one way, draw a loop as a flowchart",
    );
  if (Math.max(...column.values()) + 1 > MAX_FLOW_COLUMNS)
    fail(`at most ${MAX_FLOW_COLUMNS} stages: split the flow`);
  const { inflow, outflow } = flowTotals(spec);
  for (const node of nodes) {
    const [inValue, outValue] = [inflow.get(node), outflow.get(node)];
    if (
      inValue &&
      outValue &&
      Math.abs(inValue - outValue) >
        BALANCE_TOLERANCE * Math.max(inValue, outValue)
    )
      fail(
        `${node} receives ${inValue} but sends ${outValue}: add the missing link (left over, loss) so every flow balances`,
      );
  }
  for (const name of [...(spec.focus ?? []), ...(spec.risk ?? [])])
    if (!nodes.includes(name))
      fail(`focus or risk node ${name} is not in the links`);
};

const flowRole = (spec, node) =>
  spec.risk?.includes(node)
    ? "risk"
    : spec.focus?.includes(node)
      ? "focus"
      : "";

const sankey = (spec, animate = false) => {
  const height = spec.height ?? 360;
  const nodes = flowNodes(spec.links);
  const { inflow, outflow } = flowTotals(spec);
  const value = (node) =>
    Math.max(inflow.get(node) ?? 0, outflow.get(node) ?? 0);
  const depth = flowColumns(spec, nodes);
  const last = Math.max(...depth.values());
  const column = (node) => depth.get(node); // a loss leaves at the stage it happens, beside the flow that goes on
  const columns = Array.from({ length: last + 1 }, (_, index) =>
    nodes.filter((node) => column(node) === index),
  );
  const total = columns[0].reduce((sum, node) => sum + value(node), 0);
  const label = (node) => {
    const share = spec.share
      ? ` · ${Math.round((value(node) / total) * 100)}%`
      : "";
    return { name: node, figure: `${format(value(node), spec.unit)}${share}` };
  };
  const labelWidth = (node) =>
    textWidth(`${label(node).name} ${label(node).figure}`);

  const top = plotTop(spec);
  const bottom = height - MARGIN;
  const left = MARGIN + Math.max(...columns[0].map(labelWidth)) + 10;
  const right =
    WIDTH - MARGIN - Math.max(...columns[last].map(labelWidth)) - 10;
  const scale = Math.min(
    ...columns.map(
      (list) =>
        (bottom - top - NODE_GAP * (list.length - 1)) /
        list.reduce((sum, node) => sum + value(node), 0),
    ),
  );
  const x = (index) =>
    left + ((right - left - NODE_WIDTH) * index) / Math.max(1, last);
  const box = new Map();
  for (const [index, list] of columns.entries()) {
    const used =
      list.reduce((sum, node) => sum + value(node) * scale, 0) +
      NODE_GAP * (list.length - 1);
    let y = top + (bottom - top - used) / 2;
    for (const node of list) {
      box.set(node, {
        x: x(index),
        y,
        height: value(node) * scale,
        out: 0,
        in: 0,
      });
      y += value(node) * scale + NODE_GAP;
    }
  }

  const byTargetY = [...spec.links].sort(
    (a, b) => box.get(a.target).y - box.get(b.target).y,
  );
  const sourceY = new Map(
    byTargetY.map((link) => {
      const from = box.get(link.source);
      const y = from.y + from.out;
      from.out += link.value * scale;
      return [link, y];
    }),
  );
  const links = [...spec.links]
    .sort((a, b) => box.get(a.source).y - box.get(b.source).y)
    .map((link) => {
      const [from, to] = [box.get(link.source), box.get(link.target)];
      const [x0, x1] = [from.x + NODE_WIDTH, to.x];
      const [y0, y1, band] = [
        sourceY.get(link),
        to.y + to.in,
        link.value * scale,
      ];
      to.in += band;
      const mid = (x0 + x1) / 2;
      const role = flowRole(spec, link.target) || flowRole(spec, link.source);
      const d =
        `M${x0},${y0.toFixed(1)} C${mid},${y0.toFixed(1)} ${mid},${y1.toFixed(1)} ${x1},${y1.toFixed(1)} ` +
        `L${x1},${(y1 + band).toFixed(1)} C${mid},${(y1 + band).toFixed(1)} ${mid},${(y0 + band).toFixed(1)} ${x0},${(y0 + band).toFixed(1)} Z`;
      return `\n  <path class="link${role ? `-${role}` : ""}" d="${d}"><title>${escape(`${link.source} → ${link.target}: ${format(link.value, spec.unit)}`)}</title></path>`;
    })
    .join("");

  const bars = nodes
    .map((node) => {
      const { x: nx, y, height: h } = box.get(node);
      const role = flowRole(spec, node);
      return `\n  <rect class="node${role ? `-${role}` : ""}" x="${nx}" y="${y.toFixed(1)}" width="${NODE_WIDTH}" height="${Math.max(1, h).toFixed(1)}" rx="2"/>`;
    })
    .join("");
  const room = x(1) - x(0) - NODE_WIDTH - 16; // a middle label sits between its node and the next stage
  const texts = columns
    .flatMap((list, index) => {
      const onLeft = index === 0;
      const stacked = index > 0 && index < last; // name over figure, so the label fits between two stages
      const widest = Math.max(
        ...list.map((node) =>
          Math.max(textWidth(label(node).name), textWidth(label(node).figure)),
        ),
      );
      if (stacked && widest > room)
        throw new Error(
          `the labels of stage ${index + 1} need ${Math.ceil(widest)} px between two stages, ${Math.floor(room)} px are left: shorten the names, drop "share" or remove a stage`,
        );
      const placed = spreadLabels(
        list.map((node) => ({
          node,
          y:
            box.get(node).y +
            box.get(node).height / 2 +
            (stacked ? 4 - LINE_HEIGHT / 2 : 4),
        })),
        top + 12,
        bottom - 4 - (stacked ? LINE_HEIGHT : 0),
        stacked ? LABEL_GAP + LINE_HEIGHT : LABEL_GAP,
      );
      return placed.map(({ node, y }) => {
        const tx = onLeft
          ? box.get(node).x - 8
          : box.get(node).x + NODE_WIDTH + 8;
        const { name, figure } = label(node);
        const classes = [onLeft ? "end" : "", animate ? "fade" : ""]
          .filter(Boolean)
          .join(" ");
        const delay = animate
          ? ` style="animation-delay: ${((WIPE_SECONDS * index) / Math.max(1, last)).toFixed(1)}s"`
          : "";
        const value = stacked
          ? `<tspan class="value" x="${tx}" dy="${LINE_HEIGHT}">${escape(figure)}</tspan>`
          : ` <tspan class="value">${escape(figure)}</tspan>`;
        return `\n  <text${classes ? ` class="${classes}"` : ""}${delay} x="${tx}" y="${y.toFixed(1)}">${escape(name)}${value}</text>`;
      });
    })
    .join("");
  const flows = animate
    ? `\n  <defs><clipPath id="reveal"><rect class="wipe" x="0" y="0" width="${WIDTH}" height="${height}"/></clipPath></defs>` +
      `\n  <g clip-path="url(#reveal)">${links.replace(/\n/g, "\n  ")}${bars.replace(/\n/g, "\n  ")}\n  </g>`
    : links + bars;
  return header(spec, height, animate) + flows + texts + "\n</svg>\n";
};

const flowTable = (spec) => {
  const total = flowNodes(spec.links)
    .filter((node) => !spec.links.some((link) => link.target === node))
    .reduce(
      (sum, node) =>
        sum +
        spec.links
          .filter((link) => link.source === node)
          .reduce((s, link) => s + link.value, 0),
      0,
    );
  return [
    "| From | To | Amount | Share of total |",
    "|---|---|---:|---:|",
    ...spec.links.map(
      (link) =>
        `| ${link.source} | ${link.target} | ${format(link.value, spec.unit)} | ${Math.round((link.value / total) * 100)}% |`,
    ),
  ].join("\n");
};

const MAX_MATRIX = 12;
const HEAT_STEPS = 4;
const CELL_HEIGHT = 28;
const MAX_CELL_WIDTH = 72;
const CELL_GAP = 2;
const CELL_PADDING = 6;

const matrixColumns = (spec) => spec.columns ?? spec.rows;

const validateMatrix = (spec, fail) => {
  const columns = matrixColumns(spec);
  if (
    !Array.isArray(spec.rows) ||
    !Array.isArray(columns) ||
    !Array.isArray(spec.values)
  )
    fail(
      "a heatmap needs rows, values and, when they differ from the rows, columns",
    );
  if (spec.rows.length === 0 || columns.length === 0)
    fail("a heatmap needs at least one row and one column");
  if (
    ["center", "min", "max"].some(
      (key) => spec[key] !== undefined && typeof spec[key] !== "number",
    )
  )
    fail("center, min and max must be numbers");
  if (spec.rows.length > MAX_MATRIX || columns.length > MAX_MATRIX)
    fail(
      `${spec.rows.length} × ${columns.length} cells: at most ${MAX_MATRIX} × ${MAX_MATRIX}, split into small multiples or keep a table`,
    );
  if (spec.values.length !== spec.rows.length)
    fail("values need one row per row label");
  for (const [index, row] of spec.values.entries())
    if (
      !Array.isArray(row) ||
      row.length !== columns.length ||
      !row.every((value) => typeof value === "number")
    )
      fail(`row ${spec.rows[index]} needs one value per column, all numbers`);
};

const heatScale = (spec) => {
  const values = spec.values.flat();
  if (spec.center === undefined) {
    const [low, high] = [
      spec.min ?? Math.min(...values),
      spec.max ?? Math.max(...values),
    ];
    const step = (value) =>
      high === low
        ? HEAT_STEPS
        : Math.ceil(((value - low) / (high - low)) * HEAT_STEPS);
    return {
      classOf: (value) =>
        step(value) > 0 ? `heat-high-${Math.min(HEAT_STEPS, step(value))}` : "",
      ends: [low, high],
    };
  }
  const bounds = [spec.min, spec.max]
    .filter((bound) => bound !== undefined)
    .map((bound) => Math.abs(bound - spec.center));
  const reach =
    Math.max(
      ...values.map((value) => Math.abs(value - spec.center)),
      ...bounds,
    ) || 1;
  const step = (value) =>
    Math.min(
      HEAT_STEPS,
      Math.ceil((Math.abs(value - spec.center) / reach) * HEAT_STEPS),
    );
  return {
    classOf: (value) =>
      value === spec.center
        ? ""
        : `heat-${value > spec.center ? "high" : "low"}-${step(value)}`,
    ends: [spec.center - reach, spec.center, spec.center + reach],
  };
};

const heatmap = (spec) => {
  const columns = matrixColumns(spec);
  const { classOf, ends } = heatScale(spec);
  const top = plotTop(spec) + 20;
  const left = MARGIN + Math.max(...spec.rows.map(textWidth)) + 10;
  if (WIDTH - MARGIN - left < (columns.length * MAX_CELL_WIDTH) / 2)
    throw new Error(
      `the row labels need ${Math.ceil(left - MARGIN)} px and leave too little room for ${columns.length} columns: shorten the row labels`,
    );
  const cellWidth = Math.min(
    MAX_CELL_WIDTH,
    (WIDTH - MARGIN - left) / columns.length,
  );
  const widest = Math.max(
    ...columns.map(textWidth),
    ...spec.values.flat().map((value) => textWidth(format(value, spec.unit))),
  );
  if (widest > cellWidth - CELL_PADDING)
    throw new Error(
      `a label or value needs ${Math.ceil(widest)} px, a cell is ${Math.floor(cellWidth)} px wide: shorten the labels or drop columns`,
    );
  const x = (index) => left + cellWidth * index;
  const y = (index) => top + CELL_HEIGHT * index;
  const headers = columns
    .map(
      (column, index) =>
        `\n  <text class="muted middle" x="${(x(index) + cellWidth / 2).toFixed(1)}" y="${top - 8}">${escape(column)}</text>`,
    )
    .join("");
  const cells = spec.values
    .map(
      (row, r) =>
        `\n  <text class="end" x="${left - 10}" y="${y(r) + CELL_HEIGHT / 2 + 4}">${escape(spec.rows[r])}</text>` +
        row
          .map((value, c) => {
            const cls = classOf(value);
            const cx = (x(c) + cellWidth / 2).toFixed(1);
            return (
              (cls
                ? `\n  <rect class="${cls}" x="${(x(c) + CELL_GAP / 2).toFixed(1)}" y="${y(r) + CELL_GAP / 2}" width="${(cellWidth - CELL_GAP).toFixed(1)}" height="${CELL_HEIGHT - CELL_GAP}" rx="2"/>`
                : "") +
              `\n  <text class="middle" x="${cx}" y="${y(r) + CELL_HEIGHT / 2 + 4}">${escape(format(value, spec.unit))}</text>`
            );
          })
          .join(""),
    )
    .join("");
  const legendY = y(spec.rows.length) + 20;
  const swatch = 20;
  const legendClasses =
    spec.center === undefined
      ? Array.from({ length: HEAT_STEPS }, (_, i) => `heat-high-${i + 1}`)
      : [
          ...Array.from(
            { length: HEAT_STEPS },
            (_, i) => `heat-low-${HEAT_STEPS - i}`,
          ),
          ...Array.from({ length: HEAT_STEPS }, (_, i) => `heat-high-${i + 1}`),
        ];
  const labels = ends.map((value) => format(value, spec.unit));
  const legendWidth = Math.max(
    swatch * legendClasses.length,
    ends.length * (Math.max(...labels.map(textWidth)) + 12),
  );
  const step = legendWidth / legendClasses.length;
  const swatches = legendClasses
    .map(
      (cls, i) =>
        `\n  <rect class="${cls}" x="${(left + step * i).toFixed(1)}" y="${legendY}" width="${(step - CELL_GAP).toFixed(1)}" height="12" rx="2"/>`,
    )
    .join("");
  const legendLabels = labels
    .map((label, i) => {
      const lx = (left + (legendWidth * i) / (ends.length - 1)).toFixed(1);
      const anchor = i === 0 ? "" : i === ends.length - 1 ? " end" : " middle";
      return `\n  <text class="muted${anchor}" x="${lx}" y="${legendY + 28}">${escape(label)}</text>`;
    })
    .join("");
  const height = legendY + 28 + MARGIN;
  return (
    header(spec, height) +
    headers +
    cells +
    swatches +
    legendLabels +
    "\n</svg>\n"
  );
};

const matrixTable = (spec) => {
  const columns = matrixColumns(spec);
  return [
    `| ${["", ...columns].join(" | ")} |`,
    `|${["---", ...columns.map(() => "---:")].join("|")}|`,
    ...spec.values.map(
      (row, index) =>
        `| ${[spec.rows[index], ...row.map((value) => format(value, spec.unit))].join(" | ")} |`,
    ),
  ].join("\n");
};

const MIN_AXES = 3;
const MAX_AXES = 8;
const MAX_SLICES = 8;
const MIN_SLICE_SHARE = 3;
const MAX_BANDS = 4;
const SLICE_GAP = 0.012;

const polar = (cx, cy, radius, angle) => [
  cx + radius * Math.sin(angle),
  cy - radius * Math.cos(angle),
];
const point = ([x, y]) => `${x.toFixed(1)},${y.toFixed(1)}`;
const anchorOf = (angle) =>
  Math.sin(angle) > 0.3 ? "" : Math.sin(angle) < -0.3 ? " end" : " middle";
const startOf = (x, anchor, width) =>
  anchor === "" ? x : anchor === " end" ? x - width : x - width / 2;

const ring = (cx, cy, inner, outer, from, to) => {
  const large = to - from > Math.PI ? 1 : 0;
  return (
    `M${point(polar(cx, cy, outer, from))} A${outer},${outer} 0 ${large} 1 ${point(polar(cx, cy, outer, to))}` +
    ` L${point(polar(cx, cy, inner, to))} A${inner},${inner} 0 ${large} 0 ${point(polar(cx, cy, inner, from))} Z`
  );
};

const fitsCanvas = (x, anchor, width) => {
  const start = startOf(x, anchor, width);
  if (start < MARGIN || start + width > WIDTH - MARGIN)
    throw new Error(
      `a label needs ${Math.ceil(width)} px and runs off the canvas: shorten it`,
    );
};

const validatePolar = (spec, fail) => {
  if (spec.type === "gauge") {
    const min = spec.min ?? 0;
    if (
      ![spec.value, spec.max, min].every((n) => typeof n === "number") ||
      spec.max <= min
    )
      fail("a gauge needs a number value and max above min");
    if (spec.value < min || spec.value > spec.max)
      fail("the value must sit between min and max");
    if (
      spec.target !== undefined &&
      (typeof spec.target !== "number" ||
        spec.target < min ||
        spec.target > spec.max)
    )
      fail("the target must be a number between min and max");
    const bands = spec.bands ?? [];
    if (bands.length > MAX_BANDS) fail(`at most ${MAX_BANDS} bands`);
    if (
      bands.length &&
      (!bands.every(
        (band, index) =>
          typeof band.to === "number" &&
          band.label &&
          band.to > (index ? bands[index - 1].to : min),
      ) ||
        bands.at(-1).to !== spec.max)
    )
      fail("bands must climb from min to max, each with a label");
    return;
  }
  if (
    !Array.isArray(spec.categories) ||
    !Array.isArray(spec.series) ||
    spec.series.length === 0
  )
    fail("categories and series are required");
  for (const series of spec.series)
    if (
      !Array.isArray(series.values) ||
      series.values.length !== spec.categories.length ||
      !series.values.every((v) => typeof v === "number")
    )
      fail(`series ${series.name} needs one number per category`);
  if (spec.type === "radar") {
    if (spec.categories.length < MIN_AXES || spec.categories.length > MAX_AXES)
      fail(
        `a radar takes ${MIN_AXES} to ${MAX_AXES} axes: past that, draw one barh per criterion`,
      );
    if (spec.series.length > SERIES_COUNT)
      fail(
        `at most ${SERIES_COUNT} series: past that, draw one barh per criterion`,
      );
    const max = spec.max ?? Math.max(...spec.series.flatMap((s) => s.values));
    if (
      typeof max !== "number" ||
      typeof (spec.min ?? 0) !== "number" ||
      max <= (spec.min ?? 0)
    )
      fail("max must be a number above min");
    if (
      spec.series.some((s) =>
        s.values.some((v) => v < (spec.min ?? 0) || v > max),
      )
    )
      fail("a value lies under min or above max");
    return;
  }
  if (spec.series.length > 1)
    fail("a donut takes one series: draw small multiples");
  if (spec.categories.length > MAX_SLICES)
    fail(`at most ${MAX_SLICES} slices: group the smallest into Others`);
  const values = spec.series[0].values;
  if (!values.every((v) => v > 0)) fail("every slice needs a value above 0");
  const total = values.reduce((sum, v) => sum + v, 0);
  const small = spec.categories.filter(
    (_, index) => (values[index] / total) * 100 < MIN_SLICE_SHARE,
  );
  if (small.length)
    fail(
      `${small.join(", ")} under ${MIN_SLICE_SHARE}% of the total: group them into Others`,
    );
  if (spec.unit === "%") {
    const sum = spec.series[0].values.reduce((total, v) => total + v, 0);
    if (Math.abs(sum - 100) > 0.5)
      fail(
        `the slices add up to ${Number(sum.toFixed(2))}%, not 100%: give counts with another unit, or complete the shares`,
      );
  }
};

const radar = (spec) => {
  const axes = spec.categories;
  const min = spec.min ?? 0;
  const max = spec.max ?? Math.max(...spec.series.flatMap((s) => s.values));
  const radius = 130;
  const top = plotTop(spec);
  const cx = MARGIN + 150 + radius;
  const cy = top + 40 + radius;
  const angle = (index) => (2 * Math.PI * index) / axes.length;
  const at = (value, index) =>
    polar(cx, cy, (radius * (value - min)) / (max - min || 1), angle(index));
  const rings = [0.25, 0.5, 0.75, 1]
    .map(
      (share) =>
        `\n  <polygon class="grid" fill="none" points="${axes.map((_, i) => point(polar(cx, cy, radius * share, angle(i)))).join(" ")}"/>`,
    )
    .join("");
  const spokes = axes
    .map(
      (_, i) =>
        `\n  <line class="grid" x1="${cx}" y1="${cy}" x2="${point(polar(cx, cy, radius, angle(i))).replace(",", '" y2="')}"/>`,
    )
    .join("");
  const labels = axes
    .map((axis, i) => {
      const [x, y] = polar(cx, cy, radius + 18, angle(i));
      const anchor = anchorOf(angle(i));
      const values = spec.series
        .map((s) => format(s.values[i], spec.unit))
        .join(" · ");
      fitsCanvas(x, anchor, Math.max(textWidth(axis), textWidth(values)));
      const dy =
        Math.cos(angle(i)) > 0.3 ? -14 : Math.cos(angle(i)) < -0.3 ? 10 : 0;
      return (
        `\n  <text class="${anchor.trim()}" x="${x.toFixed(1)}" y="${(y + dy).toFixed(1)}">${escape(axis)}</text>` +
        `\n  <text class="value${anchor}" x="${x.toFixed(1)}" y="${(y + dy + 16).toFixed(1)}">${escape(values)}</text>`
      );
    })
    .join("");
  const shapes = spec.series
    .map((s, index) => {
      const dash = DASHES[index] ? ` stroke-dasharray="${DASHES[index]}"` : "";
      const fill = spec.series.length === 1 ? " area-0" : "";
      const d = `M${s.values.map((v, i) => point(at(v, i))).join(" L")} Z`;
      const dots = s.values
        .map(
          (v, i) =>
            `\n  <circle class="dot-${index}" cx="${at(v, i)[0].toFixed(1)}" cy="${at(v, i)[1].toFixed(1)}" r="3.5"/>`,
        )
        .join("");
      return `\n  <path class="line series-${index}${fill}" d="${d}"${dash}/>${dots}`;
    })
    .join("");
  const legendX = cx + radius + 150;
  const legend = spec.series
    .map((s, index) => {
      const y = cy - 12 * spec.series.length + 24 * index;
      const dash = DASHES[index] ? ` stroke-dasharray="${DASHES[index]}"` : "";
      fitsCanvas(legendX + 34, "", textWidth(s.name));
      return (
        `\n  <line class="line series-${index}" x1="${legendX}" y1="${y - 4}" x2="${legendX + 26}" y2="${y - 4}"${dash}/>` +
        `\n  <text x="${legendX + 34}" y="${y}">${escape(s.name)}</text>`
      );
    })
    .join("");
  const order =
    spec.series.length > 1
      ? `\n  <text class="muted" x="${legendX}" y="${cy + 12 * spec.series.length + 12}">Values in this order</text>`
      : "";
  const height = cy + radius + 52 + MARGIN;
  return (
    header(spec, height) +
    rings +
    spokes +
    shapes +
    labels +
    legend +
    order +
    "\n</svg>\n"
  );
};

const donut = (spec) => {
  const values = spec.series[0].values;
  const total = values.reduce((sum, v) => sum + v, 0);
  const shareDecimals = values.every((v) => Number.isInteger((v / total) * 100))
    ? 0
    : values.some((v) => (v / total) * 100 < 10)
      ? 1
      : 0;
  const share = (v) => `${((v / total) * 100).toFixed(shareDecimals)}%`;
  const outer = 120;
  const inner = 72;
  const top = plotTop(spec);
  const cx = WIDTH / 2;
  const cy = top + 40 + outer;
  let start = 0;
  const slices = values.map((v, index) => {
    const from = start;
    start += (2 * Math.PI * v) / total;
    return { index, from, to: start, middle: (from + start) / 2 };
  });
  const arcs = slices
    .map(({ index, from, to }) => {
      const cls = spec.focus?.includes(spec.categories[index])
        ? "bar-focus"
        : "slice";
      return `\n  <path class="${cls}" d="${ring(cx, cy, inner, outer, from + SLICE_GAP, to - SLICE_GAP)}"/>`;
    })
    .join("");
  const labelled = slices.map(({ index, middle }) => {
    const [x, y] = polar(cx, cy, outer + 24, middle);
    const right = Math.sin(middle) >= 0;
    const value =
      spec.unit === "%"
        ? format(values[index], "%")
        : `${format(values[index], spec.unit)} · ${share(values[index])}`;
    return {
      index,
      middle,
      right,
      x,
      y: y + 4,
      text: spec.categories[index],
      value,
    };
  });
  for (const side of [true, false])
    spreadLabels(
      labelled.filter((label) => label.right === side),
      top + 16,
      cy + outer + 24,
    );
  const labels = labelled
    .map(({ middle, right, y, text, value }) => {
      const x = right ? cx + outer + 28 : cx - outer - 28;
      const anchor = right ? "" : " end";
      fitsCanvas(x, anchor, textWidth(`${text} ${value}`));
      const [ex, ey] = polar(cx, cy, outer + 4, middle);
      return (
        `\n  <polyline class="annotation" fill="none" points="${ex.toFixed(1)},${ey.toFixed(1)} ${(right ? x - 6 : x + 6).toFixed(1)},${(y - 4).toFixed(1)}"/>` +
        `\n  <text class="${anchor.trim()}" x="${x.toFixed(1)}" y="${y.toFixed(1)}">${escape(text)} <tspan class="value">${escape(value)}</tspan></text>`
      );
    })
    .join("");
  const center =
    `\n  <text class="muted middle" x="${cx}" y="${cy - 6}">${escape(spec.series[0].name)}</text>` +
    `\n  <text class="value middle" x="${cx}" y="${cy + 14}">${escape(spec.unit === "%" ? "100%" : format(total, spec.unit))}</text>`;
  const height = cy + outer + 40 + MARGIN;
  return header(spec, height) + arcs + labels + center + "\n</svg>\n";
};

const gauge = (spec) => {
  const min = spec.min ?? 0;
  const outer = 150;
  const inner = 118;
  const top = plotTop(spec);
  const cx = WIDTH / 2;
  const cy = top + 50 + outer;
  const angle = (value) =>
    -Math.PI / 2 + (Math.PI * (value - min)) / (spec.max - min);
  const bands = spec.bands ?? [{ to: spec.max }];
  const track = bands
    .map((band, index) => {
      const from = angle(index ? bands[index - 1].to : min);
      const to = angle(band.to);
      const gap = bands.length > 1 ? SLICE_GAP : 0;
      const label = band.label
        ? (() => {
            const middle = (from + to) / 2;
            const [x, y] = polar(cx, cy, outer + 16, middle);
            const anchor = anchorOf(middle);
            fitsCanvas(x, anchor, textWidth(band.label));
            return `\n  <text class="muted${anchor}" x="${x.toFixed(1)}" y="${(y - 2).toFixed(1)}">${escape(band.label)}</text>`;
          })()
        : "";
      return `\n  <path class="track" d="${ring(cx, cy, inner, outer, from + (index ? gap : 0), to - (index < bands.length - 1 ? gap : 0))}"/>${label}`;
    })
    .join("");
  const fill =
    spec.value > min
      ? `\n  <path class="bar-focus" d="${ring(cx, cy, inner + 6, outer - 6, angle(min), angle(spec.value))}"/>`
      : "";
  const target =
    spec.target === undefined
      ? ""
      : (() => {
          const a = angle(spec.target);
          const [x1, y1] = polar(cx, cy, inner - 10, a);
          const [x2, y2] = polar(cx, cy, outer + 6, a);
          const [lx, ly] = polar(cx, cy, inner - 18, a);
          const anchor =
            Math.sin(a) > 0.3 ? " end" : Math.sin(a) < -0.3 ? "" : " middle";
          return (
            `\n  <line class="reference" x1="${x1.toFixed(1)}" y1="${y1.toFixed(1)}" x2="${x2.toFixed(1)}" y2="${y2.toFixed(1)}"/>` +
            `\n  <text class="muted${anchor}" x="${lx.toFixed(1)}" y="${(ly + 4).toFixed(1)}">Target ${escape(format(spec.target, spec.unit))}</text>`
          );
        })();
  const ends =
    `\n  <text class="muted middle" x="${cx - (outer + inner) / 2}" y="${cy + 20}">${escape(format(min, spec.unit))}</text>` +
    `\n  <text class="muted middle" x="${cx + (outer + inner) / 2}" y="${cy + 20}">${escape(format(spec.max, spec.unit))}</text>`;
  const value = `\n  <text class="big middle" x="${cx}" y="${cy - 8}">${escape(format(spec.value, spec.unit))}</text>`;
  const height = cy + 36 + MARGIN;
  return (
    header(spec, height) + track + fill + target + ends + value + "\n</svg>\n"
  );
};

const measureTable = (spec) =>
  [
    `| Measure | Value${spec.target === undefined ? "" : " | Target"} |`,
    `|---|---:${spec.target === undefined ? "" : "|---:"}|`,
    `| ${spec.title} | ${format(spec.value, spec.unit)}${spec.target === undefined ? "" : ` | ${format(spec.target, spec.unit)}`} |`,
  ].join("\n");

const MAX_INNER = 6;
const MAX_OUTER = 16;
const MAX_CELL_ITEMS = 4;
const MAX_STACEY_ITEMS = 8;
const STACEY_ZONES = ["Simple", "Complicated", "Complex", "Chaos"];
const STACEY_RADII = [0.45, 0.8, 1.15];

const validateGrid = (spec, fail) => {
  if (spec.type === "sunburst") {
    const inner = spec.children;
    if (!Array.isArray(inner) || inner.length === 0 || inner.length > MAX_INNER)
      fail(`a sunburst takes 1 to ${MAX_INNER} inner slices`);
    for (const parent of inner) {
      if (
        !parent.name ||
        !Array.isArray(parent.children) ||
        parent.children.length === 0
      )
        fail(
          "every inner slice needs a name and children: a sunburst draws two levels",
        );
      for (const leaf of parent.children)
        if (
          !leaf.name ||
          typeof leaf.value !== "number" ||
          leaf.value <= 0 ||
          leaf.children
        )
          fail(
            `${parent.name}: a sunburst draws two levels, each outer slice a name and a value above 0`,
          );
    }
    const leaves = inner.flatMap((parent) => parent.children);
    if (leaves.length > MAX_OUTER)
      fail(`at most ${MAX_OUTER} outer slices: group the smallest into Others`);
    const total = leaves.reduce((sum, leaf) => sum + leaf.value, 0);
    const small = inner.flatMap((parent) =>
      parent.children
        .filter((leaf) => (leaf.value / total) * 100 < MIN_SLICE_SHARE)
        .map((leaf) => `${parent.name} · ${leaf.name}`),
    );
    if (small.length)
      fail(
        `${small.join(", ")} under ${MIN_SLICE_SHARE}% of the total: group them into Others`,
      );
    return;
  }
  if (spec.type === "ninebox") {
    if (
      ![spec.xLevels, spec.yLevels].every(
        (levels) => Array.isArray(levels) && levels.length === 3,
      )
    )
      fail("xLevels and yLevels need 3 levels each");
    if (
      !Array.isArray(spec.verdicts) ||
      spec.verdicts.length !== 3 ||
      !spec.verdicts.every(
        (row) =>
          Array.isArray(row) &&
          row.length === 3 &&
          row.every((v) => typeof v === "string" && v),
      )
    )
      fail(
        "verdicts must be 3 × 3, one word per cell, so colour never carries the verdict alone",
      );
    for (const item of spec.items ?? [])
      if (!spec.xLevels.includes(item.x) || !spec.yLevels.includes(item.y))
        fail(`${item.name}: x and y must be one of the levels`);
    for (const x of spec.xLevels)
      for (const y of spec.yLevels)
        if (
          (spec.items ?? []).filter((item) => item.x === x && item.y === y)
            .length > MAX_CELL_ITEMS
        )
          fail(`at most ${MAX_CELL_ITEMS} items per cell`);
    return;
  }
  for (const field of ["zones", "axisLabels"])
    if (
      spec[field] !== undefined &&
      (!Array.isArray(spec[field]) ||
        spec[field].length !== 4 ||
        !spec[field].every((text) => typeof text === "string" && text))
    )
      fail(`${field} must hold exactly 4 names`);
  if (
    !Array.isArray(spec.items) ||
    spec.items.length === 0 ||
    spec.items.length > MAX_STACEY_ITEMS
  )
    fail(`a Stacey matrix places 1 to ${MAX_STACEY_ITEMS} items`);
  for (const item of spec.items)
    if (
      ![item.certainty, item.agreement].every(
        (n) => typeof n === "number" && n >= 0 && n <= 1,
      )
    )
      fail(`${item.name}: certainty and agreement run from 0 to 1`);
};

const sunburst = (spec) => {
  const leaves = spec.children.flatMap((parent) =>
    parent.children.map((leaf) => ({ ...leaf, parent: parent.name })),
  );
  const total = leaves.reduce((sum, leaf) => sum + leaf.value, 0);
  const share = (value) => `${Math.round((value / total) * 100)}%`;
  const [hole, middle, outer] = [60, 125, 165];
  const top = plotTop(spec);
  const cx = WIDTH / 2;
  const cy = top + 40 + outer;
  const focused = (name) => spec.focus?.includes(name);
  let start = 0;
  const inner = spec.children.map((parent) => {
    const value = parent.children.reduce((sum, leaf) => sum + leaf.value, 0);
    const from = start;
    start += (2 * Math.PI * value) / total;
    return { name: parent.name, value, from, to: start };
  });
  start = 0;
  const outerSlices = leaves.map((leaf) => {
    const from = start;
    start += (2 * Math.PI * leaf.value) / total;
    return { ...leaf, from, to: start, mid: (from + start) / 2 };
  });
  const innerArcs = inner
    .map(({ name, value, from, to }) => {
      const mid = (from + to) / 2;
      const radius = (hole + middle) / 2;
      const room = radius * (to - from) - 8;
      if (Math.max(textWidth(name), textWidth(share(value))) > room)
        throw new Error(
          `${name} is too thin for its name (${Math.floor(room)} px): shorten the name or group the small slices`,
        );
      const [x, y] = polar(cx, cy, radius, mid);
      return (
        `\n  <path class="${focused(name) ? "tint-focus" : "tint"}" d="${ring(cx, cy, hole, middle, from + SLICE_GAP / 2, to - SLICE_GAP / 2)}"/>` +
        `\n  <text class="middle" x="${x.toFixed(1)}" y="${(y - 2).toFixed(1)}">${escape(name)}</text>` +
        `\n  <text class="value middle" x="${x.toFixed(1)}" y="${(y + 14).toFixed(1)}">${escape(share(value))}</text>`
      );
    })
    .join("");
  const outerArcs = outerSlices
    .map(
      ({ parent, from, to }) =>
        `\n  <path class="${focused(parent) ? "bar-focus" : "slice"}" d="${ring(cx, cy, middle + 3, outer, from + SLICE_GAP / 2, to - SLICE_GAP / 2)}"/>`,
    )
    .join("");
  const labelled = outerSlices.map((slice) => {
    const [, y] = polar(cx, cy, outer + 24, slice.mid);
    return { ...slice, right: Math.sin(slice.mid) >= 0, y: y + 4 };
  });
  for (const side of [true, false])
    spreadLabels(
      labelled.filter((label) => label.right === side),
      top + 16,
      cy + outer + 24,
    );
  const labels = labelled
    .map(({ name, value, mid, right, y }) => {
      const x = right ? cx + outer + 28 : cx - outer - 28;
      const anchor = right ? "" : " end";
      fitsCanvas(x, anchor, textWidth(`${name} ${share(value)}`));
      const [ex, ey] = polar(cx, cy, outer + 4, mid);
      return (
        `\n  <polyline class="annotation" fill="none" points="${ex.toFixed(1)},${ey.toFixed(1)} ${(right ? x - 6 : x + 6).toFixed(1)},${(y - 4).toFixed(1)}"/>` +
        `\n  <text class="${anchor.trim()}" x="${x.toFixed(1)}" y="${y.toFixed(1)}">${escape(name)} <tspan class="value">${escape(share(value))}</tspan></text>`
      );
    })
    .join("");
  const height = cy + outer + 40 + MARGIN;
  return header(spec, height) + innerArcs + outerArcs + labels + "\n</svg>\n";
};

const ninebox = (spec) => {
  const top = plotTop(spec) + 44;
  const left =
    MARGIN +
    Math.max(...spec.yLevels.map(textWidth), textWidth(spec.yTitle ?? "")) +
    14;
  const cellWidth = (WIDTH - MARGIN - left) / 3;
  const cellHeight = 84;
  const tone = (verdict) => spec.tones?.[verdict] ?? "neutral";
  const xTitle = spec.xTitle
    ? `\n  <text class="muted middle" x="${(left + (WIDTH - MARGIN)) / 2}" y="${top - 30}">${escape(spec.xTitle)} →</text>`
    : "";
  const yTitle = spec.yTitle
    ? `\n  <text class="muted end" x="${left - 10}" y="${top - 30}">${escape(spec.yTitle)} ↓</text>`
    : "";
  const xHeads = spec.xLevels
    .map(
      (level, c) =>
        `\n  <text class="middle" x="${(left + cellWidth * (c + 0.5)).toFixed(1)}" y="${top - 10}">${escape(level)}</text>`,
    )
    .join("");
  const cells = spec.yLevels
    .map((y, r) => {
      const rowTop = top + cellHeight * r;
      const head = `\n  <text class="end" x="${left - 10}" y="${rowTop + cellHeight / 2 + 4}">${escape(y)}</text>`;
      return (
        head +
        spec.xLevels
          .map((x, c) => {
            const cellLeft = left + cellWidth * c;
            const verdict = spec.verdicts[r][c];
            const names = (spec.items ?? [])
              .filter((item) => item.x === x && item.y === y)
              .map((item) => item.name);
            const lines = [];
            for (const name of names) {
              const last = lines.at(-1);
              if (last && textWidth(`${last}, ${name}`) <= cellWidth - 20)
                lines[lines.length - 1] = `${last}, ${name}`;
              else lines.push(name);
            }
            if (
              lines.length > 3 ||
              [verdict, ...lines].some(
                (line) => textWidth(line) > cellWidth - 20,
              )
            )
              throw new Error(
                `the cell ${y} × ${x} cannot hold its text: shorten the names`,
              );
            const items = lines
              .map(
                (line, i) =>
                  `\n  <text x="${(cellLeft + 12).toFixed(1)}" y="${rowTop + 42 + 16 * i}">${escape(line)}</text>`,
              )
              .join("");
            return (
              `\n  <rect class="tone-${tone(verdict)}" x="${(cellLeft + 2).toFixed(1)}" y="${rowTop + 2}" width="${(cellWidth - 4).toFixed(1)}" height="${cellHeight - 4}" rx="6"/>` +
              `\n  <text class="verdict value" x="${(cellLeft + 12).toFixed(1)}" y="${rowTop + 22}">${escape(verdict)}</text>${items}`
            );
          })
          .join("")
      );
    })
    .join("");
  const height = top + cellHeight * 3 + MARGIN + 8;
  return header(spec, height) + xTitle + yTitle + xHeads + cells + "\n</svg>\n";
};

const stacey = (spec) => {
  const side = 340;
  const top = plotTop(spec) + 16;
  const left = MARGIN + 150;
  const bottom = top + side;
  const px = (certainty) => left + side * certainty;
  const py = (agreement) => bottom - side * agreement;
  const zoneNames = spec.zones ?? STACEY_ZONES;
  const arc = (radius, sweep) => {
    const r = (side * radius).toFixed(1);
    return sweep
      ? `L${left},${(bottom - side * radius).toFixed(1)} A${r},${r} 0 0 1 ${(left + side * radius).toFixed(1)},${bottom}`
      : `L${(left + side * radius).toFixed(1)},${bottom} A${r},${r} 0 0 0 ${left},${(bottom - side * radius).toFixed(1)}`;
  };
  const band = (inner, outer) =>
    inner === 0
      ? `M${left},${bottom} ${arc(outer, true)} Z`
      : `M${left},${(bottom - side * inner).toFixed(1)} ${arc(outer, true).replace(/^L/, "L")} ${arc(inner, false)} Z`;
  const zones =
    `\n  <clipPath id="plot"><rect x="${left}" y="${top}" width="${side}" height="${side}"/></clipPath>` +
    `\n  <g clip-path="url(#plot)">` +
    `\n    <path class="zone-4" fill-rule="evenodd" d="M${left},${top} h${side} v${side} h${-side} Z M${left},${bottom} ${arc(STACEY_RADII[2], true)} Z"/>` +
    STACEY_RADII.map(
      (radius, i) =>
        `\n    <path class="zone-${i + 1}" d="${band(i ? STACEY_RADII[i - 1] : 0, radius)}"/>`,
    ).join("") +
    `\n  </g>\n  <rect class="axis" fill="none" x="${left}" y="${top}" width="${side}" height="${side}"/>`;
  const zoneTops = [STACEY_RADII[0], STACEY_RADII[1], 1];
  const zoneLabels = zoneNames
    .map((name, i) =>
      i === 3
        ? `\n  <text class="zone-name end" x="${left + side - 10}" y="${top + 22}">${escape(name)}</text>`
        : `\n  <text class="zone-name" x="${left + 10}" y="${(bottom - side * zoneTops[i] + 22).toFixed(1)}">${escape(name)}</text>`,
    )
    .join("");
  const dots = spec.items
    .map((item) => {
      const [x, y] = [px(item.certainty), py(item.agreement)];
      const leftSide = item.certainty > 0.65;
      const lx = leftSide ? x - 8 : x + 8;
      fitsCanvas(lx, leftSide ? " end" : "", textWidth(item.name));
      return (
        `\n  <circle class="dot-0" cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="5"/>` +
        `\n  <text class="${leftSide ? "end" : ""}" x="${lx.toFixed(1)}" y="${(y + 4).toFixed(1)}">${escape(item.name)}</text>`
      );
    })
    .join("");
  const [closeCertainty, farCertainty, closeAgreement, farAgreement] =
    spec.axisLabels ?? [
      "Close to certainty",
      "Far from certainty",
      "Close to agreement",
      "Far from agreement",
    ];
  const axes =
    `\n  <text class="muted" x="${left}" y="${bottom + 20}">${escape(closeCertainty)}</text>` +
    `\n  <text class="muted end" x="${left + side}" y="${bottom + 20}">${escape(farCertainty)}</text>` +
    `\n  <text class="muted middle" x="${left + side / 2}" y="${bottom + 40}">${escape(spec.xTitle ?? "Solutions · how")} →</text>` +
    `\n  <text class="muted end" x="${left - 10}" y="${bottom - 4}">${escape(closeAgreement)}</text>` +
    `\n  <text class="muted end" x="${left - 10}" y="${top + 12}">${escape(farAgreement)}</text>` +
    `\n  <text class="muted end" x="${left - 10}" y="${top + side / 2}">${escape(spec.yTitle ?? "Needs · what")} ↑</text>`;
  const height = bottom + 40 + MARGIN + 8;
  return header(spec, height) + zones + zoneLabels + dots + axes + "\n</svg>\n";
};

const gridTable = (spec) => {
  if (spec.type === "sunburst")
    return [
      "| Inner | Outer | Value |",
      "|---|---|---:|",
      ...spec.children.flatMap((parent) =>
        parent.children.map(
          (leaf) =>
            `| ${parent.name} | ${leaf.name} | ${format(leaf.value, spec.unit)} |`,
        ),
      ),
    ].join("\n");
  if (spec.type === "ninebox")
    return [
      `| ${spec.yTitle ?? ""} ↓ · ${spec.xTitle ?? ""} → | ${spec.xLevels.join(" | ")} |`,
      `|---|${spec.xLevels.map(() => "---").join("|")}|`,
      ...spec.yLevels.map(
        (y, r) =>
          `| **${y}** | ${spec.xLevels.map((x, c) => [`**${spec.verdicts[r][c]}**`, ...(spec.items ?? []).filter((i) => i.x === x && i.y === y).map((i) => i.name)].join(" · ")).join(" | ")} |`,
      ),
    ].join("\n");
  return [
    "| Item | Certainty | Agreement |",
    "|---|---:|---:|",
    ...spec.items.map(
      (item) => `| ${item.name} | ${item.certainty} | ${item.agreement} |`,
    ),
  ].join("\n");
};

const MAX_STEPS = 12;
const MAX_STAGES = 8;
const MAX_ROWS = 8;
const MAX_SLOPES = 10;
const MAX_TILES = 4;
const BIG_PX = 32 / 13;

const signed = (value, unit) =>
  `${value > 0 ? "+" : "−"}${format(Math.abs(value), unit)}`;
const exact = (value, unit = "") =>
  `${value.toLocaleString("en-US", { maximumFractionDigits: 2 })}${unit === "%" ? "%" : unit ? ` ${unit}` : ""}`;

const validateMeasures = (spec, fail) => {
  if (spec.type === "waterfall") {
    if (typeof spec.start?.value !== "number" || !spec.start.label || !spec.end)
      fail("a waterfall needs start (label, value) and an end label");
    if (
      !Array.isArray(spec.steps) ||
      spec.steps.length === 0 ||
      spec.steps.length > MAX_STEPS
    )
      fail(
        `1 to ${MAX_STEPS} steps: at most ${MAX_STEPS} steps, group the small ones`,
      );
    for (const step of spec.steps)
      if (typeof step.value !== "number" || step.value === 0)
        fail(`${step.label}: a step needs a value other than 0`);
    return;
  }
  if (spec.type === "bullet") {
    if (typeof spec.max !== "number" || spec.max <= 0)
      fail("a bullet chart needs a max above 0");
    if (
      !Array.isArray(spec.rows) ||
      spec.rows.length === 0 ||
      spec.rows.length > MAX_ROWS
    )
      fail(`1 to ${MAX_ROWS} rows`);
    for (const row of spec.rows)
      if (
        ![row.value, row.target].every(
          (n) => typeof n === "number" && n >= 0 && n <= spec.max,
        )
      )
        fail(`${row.label}: value and target must sit between 0 and max`);
    const bands = spec.bands ?? [];
    if (bands.length > 3) fail("at most 3 bands");
    if (
      bands.length &&
      (!bands.every(
        (band, i) =>
          band.label &&
          typeof band.to === "number" &&
          band.to > (i ? bands[i - 1].to : 0),
      ) ||
        bands.at(-1).to !== spec.max)
    )
      fail("bands must climb from 0 to max, each with a label");
    return;
  }
  if (spec.type === "kpi") {
    if (
      !Array.isArray(spec.tiles) ||
      spec.tiles.length === 0 ||
      spec.tiles.length > MAX_TILES
    )
      fail(`a KPI row takes 1 to ${MAX_TILES} tiles`);
    for (const tile of spec.tiles) {
      if (!tile.label || typeof tile.value !== "number")
        fail("every tile needs a label and a number value");
      if (
        tile.delta !== undefined &&
        (typeof tile.delta !== "number" || !tile.period)
      )
        fail(
          `${tile.label}: a delta needs a number and the period it compares with`,
        );
      if (tile.better !== undefined && !["up", "down"].includes(tile.better))
        fail(`${tile.label}: better must be up or down`);
    }
    return;
  }
  if (
    !Array.isArray(spec.categories) ||
    !Array.isArray(spec.series) ||
    spec.series.length === 0
  )
    fail("categories and series are required");
  if (spec.type === "slope" && spec.categories.length !== 2)
    fail("a slope chart compares two points: draw a line chart for more");
  for (const series of spec.series)
    if (
      !Array.isArray(series.values) ||
      series.values.length !== spec.categories.length ||
      !series.values.every((v) => typeof v === "number")
    )
      fail(`series ${series.name} needs one number per category`);
  if (spec.type === "slope") {
    if (spec.series.length > MAX_SLOPES) fail(`at most ${MAX_SLOPES} lines`);
    return;
  }
  if (spec.series.length > 1) fail("a funnel takes one series");
  if (spec.categories.length < 2 || spec.categories.length > MAX_STAGES)
    fail(`a funnel takes 2 to ${MAX_STAGES} stages`);
  const values = spec.series[0].values;
  if (values[0] <= 0) fail("the first stage needs a value above 0");
  values.forEach((value, i) => {
    if (i && (value > values[i - 1] || value < 0))
      fail(`${spec.categories[i]}: a stage cannot grow or fall under 0`);
  });
};

const waterfall = (spec) => {
  const height = spec.height ?? 340;
  const top = plotTop(spec) + 8;
  const bottom = height - MARGIN - 24;
  const columns = [
    { label: spec.start.label, from: 0, to: spec.start.value, total: true },
  ];
  let running = spec.start.value;
  for (const step of spec.steps) {
    columns.push({
      label: step.label,
      from: running,
      to: running + step.value,
      delta: step.value,
    });
    running += step.value;
  }
  columns.push({ label: spec.end, from: 0, to: running, total: true });
  const high = Math.max(...columns.map((c) => Math.max(c.from, c.to)));
  const lowest = Math.min(
    ...columns.map((c) => (c.total ? c.to : Math.min(c.from, c.to))),
  );
  const swing = high - lowest;
  const floor =
    lowest > 0 && swing < high / 2
      ? (ticks(0, lowest - swing * 0.6)
          .filter((t) => t <= lowest - swing * 0.6)
          .at(-1) ?? 0)
      : 0;
  const low = Math.min(floor, lowest);
  const y = (value) =>
    bottom - ((value - low) / (high - low || 1)) * (bottom - top - 20);
  const band = (WIDTH - 2 * MARGIN) / columns.length;
  const barWidth = Math.min(band * 0.6, 64);
  const x = (index) => MARGIN + band * index + band / 2;
  const bars = columns
    .map((column, index) => {
      if (textWidth(column.label) > band - 4)
        throw new Error(
          `${column.label} is wider than its ${Math.floor(band)} px column: shorten it`,
        );
      const [y1, y2] = [
        y(Math.max(column.from, column.to)),
        y(Math.max(floor, Math.min(column.from, column.to))),
      ];
      const cls = column.total ? "slice" : column.delta > 0 ? "rise" : "fall";
      const text = column.total
        ? format(column.to, spec.unit)
        : signed(column.delta, spec.unit);
      const link =
        index < columns.length - 1
          ? `\n  <line class="grid" x1="${(x(index) + barWidth / 2).toFixed(1)}" y1="${y(column.to).toFixed(1)}" x2="${(x(index + 1) - barWidth / 2).toFixed(1)}" y2="${y(column.to).toFixed(1)}"/>`
          : "";
      return (
        `\n  <rect class="${cls}" x="${(x(index) - barWidth / 2).toFixed(1)}" y="${y1.toFixed(1)}" width="${barWidth.toFixed(1)}" height="${Math.max(1, y2 - y1).toFixed(1)}" rx="2"/>` +
        `\n  <text class="value middle" x="${x(index).toFixed(1)}" y="${(y1 - 6).toFixed(1)}">${escape(text)}</text>` +
        `\n  <text class="muted middle" x="${x(index).toFixed(1)}" y="${bottom + 18}">${escape(column.label)}</text>${link}` +
        (column.total && floor > 0
          ? `\n  <path class="occluder" d="M${(x(index) - barWidth / 2 - 2).toFixed(1)},${(bottom - 14).toFixed(1)} l${barWidth + 4},-8 v6 l${-(barWidth + 4)},8 Z"/>`
          : "")
      );
    })
    .join("");
  const note =
    floor > 0
      ? `\n  <text class="muted end" x="${WIDTH - MARGIN}" y="${top - 6}">Axis starts at ${escape(format(floor, spec.unit))}, totals cut</text>`
      : "";
  return (
    header(spec, height) +
    bars +
    note +
    `\n  <line class="axis" x1="${MARGIN}" y1="${y(floor).toFixed(1)}" x2="${WIDTH - MARGIN}" y2="${y(floor).toFixed(1)}"/>` +
    "\n</svg>\n"
  );
};

const funnel = (spec) => {
  const values = spec.series[0].values;
  const top = plotTop(spec) + 8;
  const rowHeight = 46;
  const barHeight = 32;
  const labelWidth = Math.max(...spec.categories.map(textWidth)) + 12;
  const rows = values.map((value, i) => ({
    value: i
      ? `${format(value, spec.unit)} · ${Math.round((value / values[0]) * 100)}%`
      : format(value, spec.unit),
    step:
      i > 1
        ? `${values[i - 1] ? Math.round((value / values[i - 1]) * 100) : 0}% of ${spec.categories[i - 1]}`
        : "",
  }));
  const valueWidth =
    Math.max(
      ...rows.flatMap((row) => [textWidth(row.value), textWidth(row.step)]),
    ) + 12;
  const left = MARGIN + labelWidth;
  const right = WIDTH - MARGIN - valueWidth;
  if (right - left < 200)
    throw new Error(
      "the stage names and values leave under 200 px for the bars: shorten them",
    );
  const bars = values
    .map((value, i) => {
      const width = Math.max(2, ((right - left) * value) / values[0]);
      const rowTop = top + rowHeight * i;
      const cls = spec.focus?.includes(spec.categories[i])
        ? "bar-focus"
        : "bar";
      const step = rows[i].step
        ? `\n  <text class="muted" x="${right + 12}" y="${rowTop + barHeight / 2 + 16}">${escape(rows[i].step)}</text>`
        : "";
      return (
        `\n  <rect class="${cls}" x="${left}" y="${rowTop}" width="${width.toFixed(1)}" height="${barHeight}" rx="3"/>` +
        `\n  <text class="end" x="${left - 12}" y="${rowTop + barHeight / 2 + 4}">${escape(spec.categories[i])}</text>` +
        `\n  <text class="value" x="${right + 12}" y="${rowTop + barHeight / 2 + (rows[i].step ? -2 : 4)}">${escape(rows[i].value)}</text>${step}`
      );
    })
    .join("");
  const height = top + rowHeight * values.length + MARGIN;
  return header(spec, height) + bars + "\n</svg>\n";
};

const bullet = (spec) => {
  const bands = spec.bands ?? [];
  const top = plotTop(spec) + 4;
  const rowHeight = 44;
  const trackHeight = 22;
  const labelWidth =
    Math.max(...spec.rows.map((row) => textWidth(row.label))) + 12;
  const texts = spec.rows.map(
    (row) =>
      `${format(row.value, spec.unit)} · target ${format(row.target, spec.unit)}`,
  );
  const valueWidth = Math.max(...texts.map(textWidth)) + 12;
  const left = MARGIN + labelWidth;
  const right = WIDTH - MARGIN - valueWidth;
  const x = (value) => left + ((right - left) * value) / spec.max;
  const rows = spec.rows
    .map((row, r) => {
      const rowTop = top + rowHeight * r;
      const shades = (bands.length ? bands : [{ to: spec.max }])
        .map((band, i) => {
          const from = x(i ? bands[i - 1].to : 0);
          return `\n  <rect class="band-${i + 1}" x="${from.toFixed(1)}" y="${rowTop}" width="${(x(band.to) - from).toFixed(1)}" height="${trackHeight}"/>`;
        })
        .join("");
      const t = x(row.target);
      return (
        shades +
        `\n  <rect class="bar-focus" x="${left}" y="${rowTop + 7}" width="${Math.max(1, x(row.value) - left).toFixed(1)}" height="8"/>` +
        `\n  <line class="target" x1="${t.toFixed(1)}" y1="${rowTop - 5}" x2="${t.toFixed(1)}" y2="${rowTop + trackHeight + 5}"/>` +
        `\n  <text class="end" x="${left - 12}" y="${rowTop + 15}">${escape(row.label)}</text>` +
        `\n  <text class="value" x="${right + 12}" y="${rowTop + 15}">${escape(texts[r])}</text>`
      );
    })
    .join("");
  const axisY = top + rowHeight * spec.rows.length;
  const axis = ticks(0, spec.max)
    .filter((tick) => tick <= spec.max)
    .map(
      (tick) =>
        `\n  <text class="muted middle" x="${x(tick).toFixed(1)}" y="${axisY + 4}">${escape(exact(tick, spec.unit))}</text>`,
    )
    .join("");
  const key = bands
    .map(
      (band, i) =>
        `${band.label} ${i ? "from" : "under"} ${exact(i ? bands[i - 1].to : band.to, spec.unit)}`,
    )
    .join(" · ");
  const swatches = bands
    .map(
      (band, i) =>
        `\n  <rect class="band-${i + 1}" x="${left + 60 + 22 * i}" y="${axisY + 22}" width="18" height="12"/>`,
    )
    .join("");
  const legend =
    `\n  <line class="target" x1="${left}" y1="${axisY + 20}" x2="${left}" y2="${axisY + 34}"/>` +
    `\n  <text class="muted" x="${left + 8}" y="${axisY + 31}">Target</text>` +
    (bands.length
      ? `${swatches}\n  <text class="muted" x="${left + 66 + 22 * bands.length}" y="${axisY + 31}">${escape(key)}</text>`
      : "");
  if (bands.length)
    fitsCanvas(left + 66 + 22 * bands.length, "", textWidth(key));
  return (
    header(spec, axisY + 44 + MARGIN) + rows + axis + legend + "\n</svg>\n"
  );
};

const slope = (spec) => {
  const values = spec.series.flatMap((s) => s.values);
  const [min, max] = [Math.min(...values), Math.max(...values)];
  const top = plotTop(spec) + 32;
  const bottom = top + Math.max(200, spec.series.length * 26);
  const y = (value) =>
    bottom - ((value - min) / (max - min || 1)) * (bottom - top);
  const label = (s, i) =>
    i
      ? `${format(s.values[1], spec.unit)} ${s.name}`
      : `${s.name} ${format(s.values[0], spec.unit)}`;
  const sideWidth =
    Math.max(
      ...spec.series.flatMap((s) => [
        textWidth(label(s, 0)),
        textWidth(label(s, 1)),
      ]),
    ) + 14;
  const [x1, x2] = [MARGIN + sideWidth, WIDTH - MARGIN - sideWidth];
  if (x2 - x1 < 160)
    throw new Error(
      "the names leave under 160 px for the slopes: shorten them",
    );
  const focused = (s) => !spec.focus || spec.focus.includes(s.name);
  const ends = [0, 1].map((i) =>
    spreadLabels(
      spec.series.map((s) => ({ s, y: y(s.values[i]) + 4 })),
      top,
      bottom + 4,
    ),
  );
  const lines = spec.series
    .map((s) => {
      const [cls, dot] = focused(s)
        ? ["series-0", "dot-0"]
        : ["slope-other", "dot-other"];
      return (
        `\n  <line class="line ${cls}" x1="${x1}" y1="${y(s.values[0]).toFixed(1)}" x2="${x2}" y2="${y(s.values[1]).toFixed(1)}"/>` +
        `\n  <circle class="${dot}" cx="${x1}" cy="${y(s.values[0]).toFixed(1)}" r="4"/>` +
        `\n  <circle class="${dot}" cx="${x2}" cy="${y(s.values[1]).toFixed(1)}" r="4"/>`
      );
    })
    .join("");
  const labels = ends[0]
    .map(
      ({ s, y: ly }) =>
        `\n  <text class="end" x="${x1 - 10}" y="${ly.toFixed(1)}">${escape(s.name)} <tspan class="value">${escape(format(s.values[0], spec.unit))}</tspan></text>`,
    )
    .concat(
      ends[1].map(
        ({ s, y: ly }) =>
          `\n  <text x="${x2 + 10}" y="${ly.toFixed(1)}"><tspan class="value">${escape(format(s.values[1], spec.unit))}</tspan> ${escape(s.name)}</text>`,
      ),
    )
    .join("");
  const heads =
    `\n  <text class="muted middle" x="${x1}" y="${top - 18}">${escape(spec.categories[0])}</text>` +
    `\n  <text class="muted middle" x="${x2}" y="${top - 18}">${escape(spec.categories[1])}</text>` +
    `\n  <line class="grid" x1="${x1}" y1="${top - 8}" x2="${x1}" y2="${bottom + 8}"/>` +
    `\n  <line class="grid" x1="${x2}" y1="${top - 8}" x2="${x2}" y2="${bottom + 8}"/>`;
  return (
    header(spec, bottom + 24 + MARGIN) + heads + lines + labels + "\n</svg>\n"
  );
};

const kpi = (spec) => {
  const gap = 12;
  const count = spec.tiles.length;
  const tileWidth = (WIDTH - 2 * MARGIN - gap * (count - 1)) / count;
  const top = plotTop(spec);
  const tileHeight = 112;
  const tiles = spec.tiles
    .map((tile, i) => {
      const left = MARGIN + (tileWidth + gap) * i;
      const value = exact(tile.value, tile.unit);
      const delta =
        tile.delta === undefined
          ? ""
          : `${tile.delta > 0 ? "+" : tile.delta < 0 ? "−" : "±"}${exact(Math.abs(tile.delta), tile.deltaUnit)} vs ${tile.period}`;
      if (
        [
          textWidth(`${tile.label} better`) + 12,
          textWidth(value) * BIG_PX,
          textWidth(delta) + 18,
        ].some((w) => w > tileWidth - 24)
      )
        throw new Error(
          `${tile.label}: its text is wider than its ${Math.floor(tileWidth)} px tile: shorten it or use fewer tiles`,
        );
      const good =
        tile.delta === undefined || tile.delta === 0
          ? null
          : tile.delta > 0 === ((tile.better ?? "up") === "up");
      const [ax, ay] = [Number((left + 16).toFixed(1)), top + 90];
      const arrow =
        good === null
          ? ""
          : tile.delta > 0
            ? `\n  <path class="delta-${good ? "good" : "bad"}" d="M${ax},${ay} l5,-9 l5,9 Z"/>`
            : `\n  <path class="delta-${good ? "good" : "bad"}" d="M${ax},${ay - 9} l5,9 l5,-9 Z"/>`;
      const verdict =
        good === null
          ? ""
          : `\n  <text class="muted end" x="${(left + tileWidth - 16).toFixed(1)}" y="${top + 24}">${good ? "better" : "worse"}</text>`;
      return (
        `\n  <rect class="tile" x="${left.toFixed(1)}" y="${top}" width="${tileWidth.toFixed(1)}" height="${tileHeight}" rx="8"/>` +
        `\n  <text class="muted" x="${(left + 16).toFixed(1)}" y="${top + 24}">${escape(tile.label)}</text>` +
        `\n  <text class="big" x="${(left + 16).toFixed(1)}" y="${top + 64}">${escape(value)}</text>` +
        (delta
          ? `${arrow}\n  <text x="${(left + (good === null ? 16 : 32)).toFixed(1)}" y="${top + 90}">${escape(delta)}</text>${verdict}`
          : "")
      );
    })
    .join("");
  return header(spec, top + tileHeight + MARGIN) + tiles + "\n</svg>\n";
};

const measuresTable = (spec) => {
  if (spec.type === "waterfall") {
    let running = spec.start.value;
    return [
      "| Step | Change | Running total |",
      "|---|---:|---:|",
      `| ${spec.start.label} | | ${format(running, spec.unit)} |`,
      ...spec.steps.map(
        (step) =>
          `| ${step.label} | ${signed(step.value, spec.unit)} | ${format((running += step.value), spec.unit)} |`,
      ),
      `| ${spec.end} | | ${format(running, spec.unit)} |`,
    ].join("\n");
  }
  if (spec.type === "bullet")
    return [
      "| | Value | Target |",
      "|---|---:|---:|",
      ...spec.rows.map(
        (row) =>
          `| ${row.label} | ${format(row.value, spec.unit)} | ${format(row.target, spec.unit)} |`,
      ),
    ].join("\n");
  if (spec.type === "kpi")
    return [
      "| Measure | Value | Change |",
      "|---|---:|---:|",
      ...spec.tiles.map(
        (tile) =>
          `| ${tile.label} | ${exact(tile.value, tile.unit)} | ${tile.delta === undefined ? "" : `${tile.delta > 0 ? "+" : ""}${exact(tile.delta, tile.deltaUnit)} vs ${tile.period}`} |`,
      ),
    ].join("\n");
  return null;
};

const MAX_POINTS = 50;
const MAX_LABELLED = 15;
const MAX_BUBBLE = 24;
const MAX_GROUPS = 8;
const MIN_BOX_VALUES = 5;
const MAX_DAYS = 366;
const MAX_TILES_MAP = 12;
const DAY_MS = 86400000;

const isoDay = (time) => new Date(time).toISOString().slice(0, 10);
const quantile = (sorted, q) => {
  const at = (sorted.length - 1) * q;
  const low = Math.floor(at);
  return (
    sorted[low] +
    (sorted[Math.min(low + 1, sorted.length - 1)] - sorted[low]) * (at - low)
  );
};

const validateDistribution = (spec, fail) => {
  if (spec.type === "scatter") {
    if (
      !Array.isArray(spec.points) ||
      spec.points.length === 0 ||
      spec.points.length > MAX_POINTS
    )
      fail(
        `1 to ${MAX_POINTS} points: at most ${MAX_POINTS} points, aggregate the rest`,
      );
    for (const point of spec.points)
      if (
        !point.name ||
        ![point.x, point.y].every((n) => typeof n === "number")
      )
        fail("every point needs a name and number x and y");
    const sized = spec.points.filter((point) => point.size !== undefined);
    if (sized.length && sized.length !== spec.points.length)
      fail("give a size to every point or none");
    if (
      sized.some((point) => typeof point.size !== "number" || point.size <= 0)
    )
      fail("a size must be a number above 0");
    if (
      new Set(spec.points.map((point) => point.name)).size !==
      spec.points.length
    )
      fail("point names must be unique");
    return;
  }
  if (spec.type === "box") {
    if (
      !Array.isArray(spec.groups) ||
      spec.groups.length === 0 ||
      spec.groups.length > MAX_GROUPS
    )
      fail(`1 to ${MAX_GROUPS} groups`);
    for (const group of spec.groups)
      if (
        !Array.isArray(group.values) ||
        group.values.length < MIN_BOX_VALUES ||
        !group.values.every((v) => typeof v === "number")
      )
        fail(
          `${group.name}: a box needs at least ${MIN_BOX_VALUES} values: draw the dots instead`,
        );
    return;
  }
  if (spec.type === "calendar") {
    const [from, to] = [Date.parse(spec.from), Date.parse(spec.to)];
    if (
      !/^\d{4}-\d\d-\d\d$/.test(spec.from ?? "") ||
      !/^\d{4}-\d\d-\d\d$/.test(spec.to ?? "") ||
      !(to >= from)
    )
      fail("from and to must be dates YYYY-MM-DD, from first");
    if ((to - from) / DAY_MS + 1 > MAX_DAYS)
      fail(`at most ${MAX_DAYS} days: draw one calendar per year`);
    if (typeof spec.values !== "object" || spec.values === null)
      fail("values maps each date to a number");
    for (const [date, value] of Object.entries(spec.values)) {
      if (!/^\d{4}-\d\d-\d\d$/.test(date) || isoDay(Date.parse(date)) !== date)
        fail(`${date}: a date must be a real day written YYYY-MM-DD`);
      if (typeof value !== "number" || value < 0)
        fail(`${date}: a value must be a number from 0`);
      const time = Date.parse(date);
      if (!(time >= from && time <= to))
        fail(`${date} lies outside from and to`);
    }
    return;
  }
  if (
    !Array.isArray(spec.children) ||
    spec.children.length === 0 ||
    spec.children.length > MAX_TILES_MAP
  )
    fail(`1 to ${MAX_TILES_MAP} tiles: group the smallest into Others`);
  if (
    !spec.children.every(
      (child) =>
        child.name && typeof child.value === "number" && child.value > 0,
    )
  )
    fail("every tile needs a name and a value above 0");
  const total = spec.children.reduce((sum, child) => sum + child.value, 0);
  const small = spec.children
    .filter((child) => (child.value / total) * 100 < MIN_SLICE_SHARE)
    .map((child) => child.name);
  if (small.length)
    fail(
      `${small.join(", ")} under ${MIN_SLICE_SHARE}% of the total: group them into Others`,
    );
};

const scatter = (spec) => {
  const xs = ticks(
    Math.min(...spec.points.map((p) => p.x)),
    Math.max(...spec.points.map((p) => p.x)),
  );
  const ys = ticks(
    Math.min(...spec.points.map((p) => p.y)),
    Math.max(...spec.points.map((p) => p.y)),
  );
  const top = plotTop(spec) + 16;
  const left =
    MARGIN + Math.max(...ys.map((v) => textWidth(exact(v, spec.yUnit)))) + 12;
  const right = WIDTH - MARGIN - 8;
  const bottom = top + 300;
  const maxSize = Math.max(...spec.points.map((p) => p.size ?? 0));
  const radius = (p) =>
    p.size === undefined ? 5 : MAX_BUBBLE * Math.sqrt(p.size / maxSize);
  const pad = Math.max(...spec.points.map(radius)) + 4;
  const x = (v) =>
    left +
    pad +
    ((v - xs[0]) / (xs.at(-1) - xs[0] || 1)) * (right - left - 2 * pad);
  const y = (v) =>
    bottom -
    pad -
    ((v - ys[0]) / (ys.at(-1) - ys[0] || 1)) * (bottom - top - 2 * pad);
  const grid =
    xs
      .map(
        (v) =>
          `\n  <line class="grid" x1="${x(v).toFixed(1)}" y1="${top}" x2="${x(v).toFixed(1)}" y2="${bottom}"/>` +
          `\n  <text class="muted middle" x="${x(v).toFixed(1)}" y="${bottom + 18}">${escape(exact(v, spec.xUnit))}</text>`,
      )
      .join("") +
    ys
      .map(
        (v) =>
          `\n  <line class="grid" x1="${left}" y1="${y(v).toFixed(1)}" x2="${right}" y2="${y(v).toFixed(1)}"/>` +
          `\n  <text class="muted end" x="${left - 8}" y="${(y(v) + 4).toFixed(1)}">${escape(exact(v, spec.yUnit))}</text>`,
      )
      .join("");
  const labelled =
    spec.points.length <= MAX_LABELLED
      ? spec.points
      : spec.points.filter((p) => spec.focus?.includes(p.name));
  const order = [...spec.points].sort((a, b) => (b.size ?? 0) - (a.size ?? 0));
  const dots = order
    .map(
      (p) =>
        `\n  <circle class="${spec.focus?.includes(p.name) ? "point-focus" : "point"}" cx="${x(p.x).toFixed(1)}" cy="${y(p.y).toFixed(1)}" r="${radius(p).toFixed(2)}"/>`,
    )
    .join("");
  const bubbles = spec.points.map((p) => ({
    name: p.name,
    x1: x(p.x) - radius(p),
    x2: x(p.x) + radius(p),
    y1: y(p.y) - radius(p),
    y2: y(p.y) + radius(p),
  }));
  const placed = [];
  const overlaps = (a, b) =>
    a.x1 < b.x2 && b.x1 < a.x2 && a.y1 < b.y2 && b.y1 < a.y2;
  const labels = labelled
    .map((p) => {
      const r = radius(p);
      const width = textWidth(p.name);
      const [cx, cy] = [x(p.x), y(p.y)];
      const boxes = [
        { after: true, x1: cx + r + 4, x2: cx + r + 4 + width },
        { after: false, x1: cx - r - 4 - width, x2: cx - r - 4 },
      ]
        .map((box) => ({ ...box, y1: cy - 8, y2: cy + 8, name: p.name }))
        .filter((box) => box.x1 >= MARGIN && box.x2 <= WIDTH - MARGIN);
      const obstacles = [
        ...placed,
        ...bubbles.filter((bubble) => bubble.name !== p.name),
      ];
      const box = boxes.find(
        (candidate) => !obstacles.some((other) => overlaps(candidate, other)),
      );
      if (!box) {
        const other = obstacles.find((o) =>
          boxes.some((candidate) => overlaps(candidate, o)),
        );
        throw new Error(
          `${p.name} and ${other?.name ?? "the canvas edge"} names overlap: name only the focus, or spread the points`,
        );
      }
      placed.push(box);
      return `\n  <text class="${box.after ? "" : "end"}" x="${(box.after ? box.x1 : box.x2).toFixed(1)}" y="${(cy + 4).toFixed(1)}">${escape(p.name)}</text>`;
    })
    .join("");
  const titles =
    `\n  <text class="muted middle" x="${(left + right) / 2}" y="${bottom + 38}">${escape(spec.xTitle ?? "")} →</text>` +
    `\n  <text class="muted" x="${left}" y="${top - 10}">↑ ${escape(spec.yTitle ?? "")}</text>`;
  const sizeNote = maxSize
    ? `\n  <text class="muted end" x="${right}" y="${top - 10}">${escape(spec.sizeTitle ?? "Area: size")}</text>`
    : "";
  return (
    header(spec, bottom + 48 + MARGIN) +
    grid +
    dots +
    labels +
    titles +
    sizeNote +
    "\n</svg>\n"
  );
};

const box = (spec) => {
  const stats = spec.groups.map((group) => {
    const sorted = [...group.values].sort((a, b) => a - b);
    const [q1, median, q3] = [0.25, 0.5, 0.75].map((q) => quantile(sorted, q));
    const reach = 1.5 * (q3 - q1);
    const inside = sorted.filter((v) => v >= q1 - reach && v <= q3 + reach);
    return {
      name: group.name,
      n: sorted.length,
      q1,
      median,
      q3,
      low: inside[0],
      high: inside.at(-1),
      outliers: sorted.filter((v) => v < q1 - reach || v > q3 + reach),
    };
  });
  const all = spec.groups.flatMap((group) => group.values);
  const scale = ticks(Math.min(0, ...all), Math.max(...all));
  const notes = stats.map(
    (s) => `median ${exact(s.median, spec.unit)} · n = ${s.n}`,
  );
  const labelWidth = Math.max(...stats.map((s) => textWidth(s.name))) + 12;
  const left = MARGIN + labelWidth;
  const right = WIDTH - MARGIN - Math.max(...notes.map(textWidth)) - 16;
  const top = plotTop(spec) + 8;
  const rowHeight = 44;
  const x = (v) =>
    left + ((v - scale[0]) / (scale.at(-1) - scale[0] || 1)) * (right - left);
  const rows = stats
    .map((s, i) => {
      const mid = top + rowHeight * i + 16;
      const outliers = s.outliers
        .map(
          (v) =>
            `\n  <circle class="outlier" cx="${x(v).toFixed(1)}" cy="${mid}" r="3.5"/>`,
        )
        .join("");
      return (
        `\n  <line class="axis" x1="${x(s.low).toFixed(1)}" y1="${mid}" x2="${x(s.high).toFixed(1)}" y2="${mid}"/>` +
        `\n  <line class="axis" x1="${x(s.low).toFixed(1)}" y1="${mid - 7}" x2="${x(s.low).toFixed(1)}" y2="${mid + 7}"/>` +
        `\n  <line class="axis" x1="${x(s.high).toFixed(1)}" y1="${mid - 7}" x2="${x(s.high).toFixed(1)}" y2="${mid + 7}"/>` +
        `\n  <rect class="box" x="${x(s.q1).toFixed(1)}" y="${mid - 12}" width="${Math.max(1, x(s.q3) - x(s.q1)).toFixed(1)}" height="24" rx="2"/>` +
        `\n  <line class="median" x1="${x(s.median).toFixed(1)}" y1="${mid - 12}" x2="${x(s.median).toFixed(1)}" y2="${mid + 12}"/>${outliers}` +
        `\n  <text class="end" x="${left - 12}" y="${mid + 4}">${escape(s.name)}</text>` +
        `\n  <text class="value" x="${right + 16}" y="${mid + 4}">${escape(notes[i])}</text>`
      );
    })
    .join("");
  const axisY = top + rowHeight * stats.length;
  const axis = scale
    .map(
      (v) =>
        `\n  <text class="muted middle" x="${x(v).toFixed(1)}" y="${axisY + 4}">${escape(exact(v, spec.unit))}</text>`,
    )
    .join("");
  const key = `\n  <text class="muted" x="${left}" y="${axisY + 26}">Box: middle half · line: median · whiskers: 1.5 × box · rings: outliers</text>`;
  fitsCanvas(
    left,
    "",
    (textWidth(
      "Box: middle half · line: median · whiskers: 1.5 × box · rings: outliers",
    ) *
      12) /
      13,
  );
  return header(spec, axisY + 36 + MARGIN) + rows + axis + key + "\n</svg>\n";
};

const calendar = (spec) => {
  const from = Date.parse(spec.from);
  const count = (Date.parse(spec.to) - from) / DAY_MS + 1;
  const weekday = (time) => (new Date(time).getUTCDay() + 6) % 7;
  const weeks = Math.ceil((weekday(from) + count) / 7);
  const step = Math.min(16, Math.floor((WIDTH - 2 * MARGIN - 34) / weeks));
  const size = step - 2;
  const left = MARGIN + 34;
  const top = plotTop(spec) + 40;
  const known = Object.values(spec.values);
  const max = Math.max(1, ...known);
  const whole = known.every(Number.isInteger);
  const tops = whole
    ? [...new Set([1, 2, 3].map((l) => Math.ceil((max * l) / 3)))]
    : [max / 3, (2 * max) / 3, max];
  const shift = 3 - tops.length;
  const level = (value) => {
    if (value === 0) return 0;
    const index = tops.findIndex((t) => value <= t);
    return (index === -1 ? tops.length - 1 : index) + 1 + shift;
  };
  const cells = [];
  const starts = [];
  for (let day = 0; day < count; day++) {
    const time = from + day * DAY_MS;
    const date = isoDay(time);
    const column = Math.floor((weekday(from) + day) / 7);
    const value = spec.values[date];
    const cls = value === undefined ? "cal-none" : `cal-${level(value)}`;
    if (date.endsWith("-01") || day === 0)
      starts.push({
        column,
        name: new Date(time).toLocaleString("en-US", {
          month: "short",
          timeZone: "UTC",
        }),
      });
    cells.push(
      `\n  <rect class="${cls}" x="${left + column * step}" y="${top + weekday(time) * step}" width="${size}" height="${size}" rx="2"><title>${date}: ${value === undefined ? "no data" : exact(value, spec.unit)}</title></rect>`,
    );
  }
  const months = starts
    .filter(
      (start, i) =>
        i === starts.length - 1 || starts[i + 1].column - start.column >= 3,
    )
    .map(
      ({ column, name }) =>
        `\n  <text class="muted" x="${left + column * step}" y="${top - 8}">${name}</text>`,
    );
  const days = ["Mon", "Wed", "Fri"]
    .map(
      (name, i) =>
        `\n  <text class="muted end" x="${left - 6}" y="${top + 2 * i * step + size - 1}">${name}</text>`,
    )
    .join("");
  const [busiest] = Object.entries(spec.values).sort((a, b) => b[1] - a[1]);
  const total = known.reduce((sum, v) => sum + v, 0);
  const summary = busiest
    ? `Busiest day ${busiest[0]}: ${exact(busiest[1], spec.unit)} · total ${exact(total, spec.unit)}`
    : "No data";
  const legendY = top + 7 * step + 22;
  const ranges = tops.map((t, i) => {
    if (!i && !whole)
      return { level: 1 + shift, text: `up to ${exact(t, spec.unit)}` };
    const start = i ? tops[i - 1] + (whole ? 1 : 0) : 1;
    return {
      level: i + 1 + shift,
      text:
        start === t
          ? exact(t, spec.unit)
          : `${exact(start, spec.unit)} to ${exact(t, spec.unit)}`,
    };
  });
  let cursor = left;
  const legend = [{ level: 0, text: "0" }, ...ranges]
    .map(({ level: l, text }) => {
      const item = `\n  <rect class="cal-${l}" x="${cursor}" y="${legendY - 10}" width="12" height="12" rx="2"/>\n  <text class="muted" x="${cursor + 16}" y="${legendY}">${escape(text)}</text>`;
      cursor += 16 + textWidth(text) + 14;
      return item;
    })
    .join("");
  if (cursor > WIDTH - MARGIN)
    throw new Error("the legend runs off the canvas: use a shorter unit");
  return (
    header(spec, legendY + 12 + MARGIN) +
    `\n  <text class="value" x="${left}" y="${top - 26}">${escape(summary)}</text>` +
    months.join("") +
    days +
    cells.join("") +
    legend +
    "\n</svg>\n"
  );
};

const squarify = (items, x, y, w, h) => {
  const out = [];
  let rest = [...items];
  let [rx, ry, rw, rh] = [x, y, w, h];
  const worst = (row, side) => {
    const sum = row.reduce((s, i) => s + i.area, 0);
    return Math.max(
      ...row.map((i) =>
        Math.max(
          (side * side * i.area) / (sum * sum),
          (sum * sum) / (side * side * i.area),
        ),
      ),
    );
  };
  while (rest.length) {
    const side = Math.min(rw, rh);
    let row = [rest[0]];
    let i = 1;
    while (
      i < rest.length &&
      worst([...row, rest[i]], side) <= worst(row, side)
    )
      row.push(rest[i++]);
    rest = rest.slice(row.length);
    const sum = row.reduce((s, item) => s + item.area, 0);
    if (rw >= rh) {
      const width = sum / rh;
      let cy = ry;
      for (const item of row) {
        out.push({ ...item, x: rx, y: cy, w: width, h: item.area / width });
        cy += item.area / width;
      }
      rx += width;
      rw -= width;
    } else {
      const height = sum / rw;
      let cx = rx;
      for (const item of row) {
        out.push({ ...item, x: cx, y: ry, w: item.area / height, h: height });
        cx += item.area / height;
      }
      ry += height;
      rh -= height;
    }
  }
  return out;
};

const treemap = (spec) => {
  const total = spec.children.reduce((sum, child) => sum + child.value, 0);
  const top = plotTop(spec) + 4;
  const [w, h] = [WIDTH - 2 * MARGIN, spec.height ?? 320];
  const items = [...spec.children]
    .sort((a, b) => b.value - a.value)
    .map((child) => ({ ...child, area: (child.value / total) * w * h }));
  const tiles = squarify(items, MARGIN, top, w, h)
    .map((tile) => {
      const value = `${format(tile.value, spec.unit)} · ${Math.round((tile.value / total) * 100)}%`;
      if (
        tile.w < Math.max(textWidth(tile.name), textWidth(value)) + 16 ||
        tile.h < 44
      )
        throw new Error(
          `${tile.name}: its ${Math.floor(tile.w)} × ${Math.floor(tile.h)} px tile cannot hold its name and value: group it into Others`,
        );
      return (
        `\n  <rect class="${spec.focus?.includes(tile.name) ? "tile-focus" : "tile-other"}" x="${(tile.x + 1).toFixed(1)}" y="${(tile.y + 1).toFixed(1)}" width="${(tile.w - 2).toFixed(1)}" height="${(tile.h - 2).toFixed(1)}" rx="4"/>` +
        `\n  <text x="${(tile.x + 10).toFixed(1)}" y="${(tile.y + 22).toFixed(1)}">${escape(tile.name)}</text>` +
        `\n  <text class="value" x="${(tile.x + 10).toFixed(1)}" y="${(tile.y + 38).toFixed(1)}">${escape(value)}</text>`
      );
    })
    .join("");
  return header(spec, top + h + MARGIN) + tiles + "\n</svg>\n";
};

const distributionTable = (spec) => {
  if (spec.type === "scatter")
    return [
      `| | ${spec.xTitle ?? "x"} | ${spec.yTitle ?? "y"} |${spec.points[0].size === undefined ? "" : ` ${spec.sizeTitle ?? "Size"} |`}`,
      `|---|---:|---:|${spec.points[0].size === undefined ? "" : "---:|"}`,
      ...spec.points.map(
        (p) =>
          `| ${p.name} | ${exact(p.x, spec.xUnit)} | ${exact(p.y, spec.yUnit)} |${p.size === undefined ? "" : ` ${exact(p.size)} |`}`,
      ),
    ].join("\n");
  if (spec.type === "box")
    return [
      "| | n | Min | Q1 | Median | Q3 | Max |",
      "|---|---:|---:|---:|---:|---:|---:|",
      ...spec.groups.map((group) => {
        const sorted = [...group.values].sort((a, b) => a - b);
        return `| ${group.name} | ${sorted.length} | ${[sorted[0], quantile(sorted, 0.25), quantile(sorted, 0.5), quantile(sorted, 0.75), sorted.at(-1)].map((v) => exact(v, spec.unit)).join(" | ")} |`;
      }),
    ].join("\n");
  if (spec.type === "calendar")
    return [
      "| Date | Value |",
      "|---|---:|",
      ...Object.entries(spec.values)
        .sort()
        .map(([date, value]) => `| ${date} | ${exact(value, spec.unit)} |`),
    ].join("\n");
  if (spec.type === "treemap") {
    const total = spec.children.reduce((sum, child) => sum + child.value, 0);
    return [
      "| | Value | Share |",
      "|---|---:|---:|",
      ...spec.children.map(
        (child) =>
          `| ${child.name} | ${format(child.value, spec.unit)} | ${Math.round((child.value / total) * 100)}% |`,
      ),
    ].join("\n");
  }
  return null;
};

const ES_KINDS = {
  command: "Command",
  event: "Event",
  policy: "Policy",
  readModel: "Read model",
  system: "System",
  hotspot: "Hotspot",
};
const ES_CLASS = {
  command: "es-command",
  event: "es-event",
  policy: "es-policy",
  readModel: "es-read",
  system: "es-system",
  hotspot: "es-hotspot",
};
const ES_NEXT = {
  command: ["event"],
  event: ["event", "policy", "command"],
  policy: ["command"],
};
const MAX_NOTES = 15;
const NOTE_W = 116;
const NOTE_H = 88;
const NOTE_GAP = 26;
const NOTE_LINES = 4;
const SYSTEM_H = 40;
const PERSON_H = 58;

const wrapNote = (text, lines = NOTE_LINES) => {
  const out = [];
  for (const word of String(text).split(/\s+/)) {
    const last = out.at(-1);
    if (last !== undefined && textWidth(`${last} ${word}`) <= NOTE_W - 16)
      out[out.length - 1] = `${last} ${word}`;
    else out.push(word);
  }
  if (out.length > lines || out.some((line) => textWidth(line) > NOTE_W - 16))
    throw new Error(
      `"${text}" does not fit on a sticky note: keep it under ${lines} short lines`,
    );
  return out;
};

const validateStorm = (spec, fail) => {
  if (
    !Array.isArray(spec.flow) ||
    spec.flow.length === 0 ||
    spec.flow.length > MAX_NOTES
  )
    fail(
      `a timeline takes 1 to ${MAX_NOTES} notes: at most ${MAX_NOTES} notes, split it by pivotal event`,
    );
  spec.flow.forEach((step, i) => {
    if (!ES_NEXT[step.kind] || !step.text)
      fail(`step ${i + 1}: kind must be command, event or policy, with a text`);
    if ((step.actor || step.readModel) && step.kind !== "command")
      fail(`${step.text}: actor and readModel go on a command`);
    if (step.system && step.kind === "policy")
      fail(`${step.text}: a system goes on a command or an event`);
    if (step.readModel && step.hotspot)
      fail(`${step.text}: one note above a step, a read model or a hotspot`);
    if (step.actor && textWidth(String(step.actor)) > NOTE_W)
      fail(
        `${step.actor}: an actor name must fit under its note, ${Math.floor(NOTE_W / CHAR_PX)} characters at most`,
      );
    const next = spec.flow[i + 1];
    if (next && !ES_NEXT[step.kind].includes(next.kind))
      fail(
        `${step.kind} → ${next.kind} breaks the grammar: ${step.kind} is followed by ${ES_NEXT[step.kind].join(" or ")}`,
      );
    try {
      wrapNote(step.text);
      for (const above of [step.readModel, step.hotspot].filter(Boolean))
        wrapNote(above);
      if (step.system) wrapNote(step.system, 1);
    } catch ({ message }) {
      fail(message);
    }
  });
};

const stickyNote = (kind, x, y, text, height = NOTE_H) => {
  const lines = wrapNote(text, height === SYSTEM_H ? 1 : NOTE_LINES);
  const body =
    `\n  <rect class="${ES_CLASS[kind]}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${NOTE_W}" height="${height}" rx="3"/>` +
    `\n  <text class="es-tag" x="${(x + 8).toFixed(1)}" y="${(y + 15).toFixed(1)}">${ES_KINDS[kind]}</text>` +
    lines
      .map(
        (line, i) =>
          `\n  <text x="${(x + 8).toFixed(1)}" y="${(y + 32 + 15 * i).toFixed(1)}">${escape(line)}</text>`,
      )
      .join("");
  return kind === "hotspot"
    ? `\n  <g transform="rotate(-4 ${(x + NOTE_W / 2).toFixed(1)} ${(y + height / 2).toFixed(1)})">${body}\n  </g>`
    : body;
};

const person = (cx, top, name) =>
  `\n  <g class="es-person"><circle cx="${cx.toFixed(1)}" cy="${top + 8}" r="7"/><path d="M${cx.toFixed(1)},${top + 15} v16 M${(cx - 11).toFixed(1)},${top + 22} h22 M${cx.toFixed(1)},${top + 31} l-9,12 M${cx.toFixed(1)},${top + 31} l9,12"/></g>` +
  (name
    ? `\n  <text class="middle" x="${cx.toFixed(1)}" y="${top + PERSON_H - 2}">${escape(name)}</text>`
    : "");

const arrow = (x1, x2, y) =>
  `\n  <line class="es-arrow" x1="${x1.toFixed(1)}" y1="${y}" x2="${(x2 - 6).toFixed(1)}" y2="${y}"/>` +
  `\n  <path class="es-head" d="M${(x2 - 7).toFixed(1)},${y - 5} L${x2.toFixed(1)},${y} L${(x2 - 7).toFixed(1)},${y + 5} Z"/>`;

const eventstorming = (spec) => {
  const perBand = Math.floor(
    (WIDTH - 2 * MARGIN + NOTE_GAP) / (NOTE_W + NOTE_GAP),
  );
  const hasAbove = spec.flow.some((s) => s.readModel || s.hotspot);
  const hasActor = spec.flow.some((s) => s.actor);
  const hasSystem = spec.flow.some((s) => s.system);
  const aboveH = hasAbove ? NOTE_H + 14 : 0;
  const actorH = hasActor ? PERSON_H + 10 : 0;
  const systemH = hasSystem ? SYSTEM_H + 14 : 0;
  const bandH = aboveH + actorH + NOTE_H + systemH;
  const top = plotTop(spec) + 8;
  const bands = Math.ceil(spec.flow.length / perBand);
  const parts = spec.flow.map((step, i) => {
    const band = Math.floor(i / perBand);
    const column = i % perBand;
    const x = MARGIN + column * (NOTE_W + NOTE_GAP);
    const bandTop = top + band * (bandH + 28);
    const mainY = bandTop + aboveH + actorH;
    const mid = x + NOTE_W / 2;
    let out = stickyNote(step.kind, x, mainY, step.text);
    if (step.actor)
      out +=
        person(mid, bandTop + aboveH, step.actor) +
        `\n  <line class="annotation" x1="${mid.toFixed(1)}" y1="${mainY - 8}" x2="${mid.toFixed(1)}" y2="${mainY}"/>`;
    const above = step.readModel
      ? "readModel"
      : step.hotspot
        ? "hotspot"
        : null;
    if (above) {
      out += stickyNote(above, x, bandTop, step[above]);
      out += `\n  <line class="annotation" x1="${mid.toFixed(1)}" y1="${bandTop + NOTE_H}" x2="${mid.toFixed(1)}" y2="${(step.actor ? bandTop + aboveH : mainY).toFixed(1)}"/>`;
    }
    if (step.system) {
      const sy = mainY + NOTE_H + 14;
      out +=
        `\n  <line class="annotation" x1="${mid.toFixed(1)}" y1="${mainY + NOTE_H}" x2="${mid.toFixed(1)}" y2="${sy}"/>` +
        stickyNote("system", x, sy, step.system, SYSTEM_H);
    }
    const next = spec.flow[i + 1];
    const y = mainY + NOTE_H / 2;
    if (next && column < perBand - 1)
      out += arrow(x + NOTE_W, x + NOTE_W + NOTE_GAP, y);
    else if (next) out += arrow(x + NOTE_W, WIDTH - MARGIN + 6, y);
    if (i && column === 0) out += arrow(MARGIN - 10, MARGIN, y);
    return out;
  });
  const used = Object.keys(ES_KINDS).filter((kind) =>
    spec.flow.some(
      (s) =>
        s.kind === kind ||
        (kind !== "command" &&
          kind !== "event" &&
          kind !== "policy" &&
          s[kind]),
    ),
  );
  const legendY = top + bands * (bandH + 28) + 4;
  let cursor = MARGIN;
  const legend =
    used
      .map((kind) => {
        const item = `\n  <rect class="${ES_CLASS[kind]}" x="${cursor}" y="${legendY}" width="22" height="16" rx="2"/>\n  <text x="${cursor + 28}" y="${legendY + 12}">${ES_KINDS[kind]}</text>`;
        cursor += 28 + textWidth(ES_KINDS[kind]) + 24;
        return item;
      })
      .join("") +
    (hasActor
      ? `\n  <g transform="translate(${cursor + 8} ${legendY - 6}) scale(0.5)">${person(0, 0, "")}\n  </g>\n  <text x="${cursor + 22}" y="${legendY + 12}">Actor</text>`
      : "");
  if (cursor + 70 > WIDTH - MARGIN)
    throw new Error("the legend runs off the canvas");
  return (
    header(spec, legendY + 16 + MARGIN) + parts.join("") + legend + "\n</svg>\n"
  );
};

const cell = (text) => String(text ?? "").replace(/\|/g, "\\|");

const stormTable = (spec) =>
  [
    "| Step | Kind | Text | Actor | Read model | System | Hotspot |",
    "|---:|---|---|---|---|---|---|",
    ...spec.flow.map(
      (s, i) =>
        `| ${i + 1} | ${ES_KINDS[s.kind]} | ${[s.text, s.actor, s.readModel, s.system, s.hotspot].map(cell).join(" | ")} |`,
    ),
  ].join("\n");

const RENDERERS = {
  bar: verticalBars,
  barh: horizontalBars,
  line: lines,
  sankey,
  heatmap,
  radar,
  donut,
  gauge,
  sunburst,
  ninebox,
  stacey,
  waterfall,
  funnel,
  bullet,
  slope,
  kpi,
  scatter,
  box,
  calendar,
  treemap,
  eventstorming,
};

const table = (spec) =>
  spec.type === "sankey"
    ? flowTable(spec)
    : spec.type === "heatmap"
      ? matrixTable(spec)
      : spec.type === "gauge"
        ? measureTable(spec)
        : ["sunburst", "ninebox", "stacey"].includes(spec.type)
          ? gridTable(spec)
          : (measuresTable(spec) ??
            distributionTable(spec) ??
            (spec.type === "eventstorming" ? stormTable(spec) : null) ??
            [
              `| ${["", ...spec.series.map((s) => s.name)].join(" | ")} |`,
              `|${["---", ...spec.series.map(() => "---:")].join("|")}|`,
              ...spec.categories.map(
                (category, index) =>
                  `| ${[category, ...spec.series.map((s) => format(s.values[index], spec.unit))].join(" | ")} |`,
              ),
            ].join("\n"));

const args = process.argv.slice(2);
const printTable = args.includes("--table");
const animate = args.includes("--animate");
const webp = args.includes("--webp");
let browser;
const paths = args.filter((arg) => !arg.startsWith("--"));
if (paths.length === 0) {
  console.error(
    "usage: chart.mjs <chart.json>... [--table] [--animate] [--webp]",
  );
  process.exit(2);
}
for (const path of paths) {
  const spec = JSON.parse(readFileSync(path, "utf8"));
  try {
    validate(spec, path);
  } catch ({ message }) {
    console.error(message);
    process.exit(1);
  }
  const figures =
    spec.type === "sankey"
      ? spec.links.map((link) => link.value)
      : spec.type === "heatmap"
        ? spec.values.flat()
        : spec.type === "gauge"
          ? [
              spec.value,
              spec.max,
              spec.min ?? 0,
              ...(spec.target === undefined ? [] : [spec.target]),
            ]
          : spec.type === "sunburst"
            ? spec.children.flatMap((parent) =>
                parent.children.map((leaf) => leaf.value),
              )
            : [
                  "ninebox",
                  "stacey",
                  "kpi",
                  "scatter",
                  "box",
                  "calendar",
                  "eventstorming",
                ].includes(spec.type)
              ? [0]
              : spec.type === "treemap"
                ? spec.children.map((child) => child.value)
                : spec.type === "waterfall"
                  ? [spec.start.value, ...spec.steps.map((step) => step.value)]
                  : spec.type === "bullet"
                    ? [
                        spec.max,
                        ...spec.rows.flatMap((row) => [row.value, row.target]),
                        ...(spec.bands ?? []).map((band) => band.to),
                      ]
                    : spec.series.flatMap((s) => s.values);
  decimals = Math.max(
    ...figures.map((v) => (String(v).split(".")[1] ?? "").length),
  );
  const out = path.replace(/\.json$/, ".svg");
  try {
    writeFileSync(out, RENDERERS[spec.type](spec));
  } catch ({ message }) {
    console.error(`${path}: ${message}`);
    process.exit(1);
  }
  console.log(`Wrote ${out}`);
  if (webp) {
    try {
      browser ??= await launchBrowser();
      for (const written of await writeWebp(
        readFileSync(out, "utf8"),
        out.replace(/\.svg$/, ""),
        browser,
      ))
        console.log(`Wrote ${written}`);
    } catch ({ message }) {
      console.error(`${path}: ${message}`);
      await browser?.close();
      process.exit(1);
    }
  }
  if (animate) {
    if (spec.type !== "sankey") {
      console.error(
        `${path}: only a sankey animates; a ${spec.type} chart stays still`,
      );
      process.exit(1);
    }
    const animated = path.replace(/\.json$/, "-animated.svg");
    writeFileSync(animated, RENDERERS.sankey(spec, true));
    console.log(
      `Wrote ${animated} (website or slide only: a doc embeds the still SVG)`,
    );
  }
  if (printTable) console.log(`\n${table(spec)}\n`);
}
await browser?.close();
