#!/usr/bin/env node
// Render an architecture spec (JSON) as a presentation-grade SVG that follows
// the GitHub light and dark themes: one colour and one icon per role, zones,
// a hot path, a legend. ELK places the nodes and routes the edges, so the spec
// holds no coordinate. A geometry lint (overlaps, crossings, edges through a
// node, colliding labels) runs on the layout, then check-illustration.mjs on the
// SVG. For a slide, a website or a chat: a doc keeps its Mermaid fence.
// Usage: node arch.mjs <architecture.json>...
// Needs: npm ci --prefix .agents/skills/illustrate-it/scripts (and, for WebP, npx --prefix … playwright install chromium-headless-shell)
import { readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { pathToFileURL } from "node:url";
import ELK from "elkjs/lib/elk.bundled.js";
import { lint } from "./check-illustration.mjs";

const MARGIN = 24;
const MIN_WIDTH = 720;
const GRID = 8;
const NAME_CHAR_PX = 7.8;
const MONO_CHAR_PX = 7.3;
const TAG_CHAR_PX = 8.4;
const NARROW_PX = 4;
const WIDE_PX = 12;
const DOUBLE_WIDTH =
  /[\u1100-\u115f\u2e80-\ua4cf\uac00-\ud7a3\uf900-\ufaff\ufe30-\ufe4f\uff00-\uff60\uffe0-\uffe6]|\p{Extended_Pictographic}/u;
const ICON = 24;
const PAD = 16;
const ICON_GAP = 12;
const TEXT_X = PAD + ICON + ICON_GAP;
const NODE_HEIGHT = 56;
const FOCUS_HEIGHT = 72;
const MIN_NODE_WIDTH = 136;
const PILL_WIDTH = 52;
const PILL_HEIGHT = 20;
const LABEL_HEIGHT = 16;
const CORNER = 6;
const MAX_NODES = 15;
const MAX_NAME_CHARS = 24;
const MAX_EDGE_LABEL_CHARS = 28;
const MAX_BENDS = 2;
const MAX_ASPECT = 3;
const LEGEND_ROW = 28;
const FORMATS = new Set(["svg", "webp"]);
const THEMES = new Set(["light", "dark"]);
const MAX_SCALE = 4;
const ZONE_LABEL_BASELINE = 26;
const ZONE_LABEL_HEIGHT = 16;

export const ROLES = {
  gateway: { stroke: "#8B949E", fill: "#8B949E1A", icon: "shield" },
  compute: { stroke: "#0072B2", fill: "#0072B226", icon: "chip" },
  data: { stroke: "#009E73", fill: "#009E7326", icon: "database" },
  messaging: { stroke: "#B07D00", fill: "#B07D0026", icon: "queue" },
  external: { stroke: "#CC79A7", fill: "#CC79A726", icon: "user", dash: "5 3" },
};

const ZONES = {
  region: {
    radius: 12,
    css: "fill: #8B949E0D; stroke: #8B949E; stroke-width: 1; stroke-dasharray: 8 4;",
  },
  group: {
    radius: 8,
    css: "fill: none; stroke: #8B949E; stroke-width: 1; stroke-dasharray: 3 3;",
  },
  security: {
    radius: 8,
    css: "fill: none; stroke: #D55E00; stroke-width: 1.5; stroke-dasharray: 4 4;",
  },
};

const EDGES = {
  hot: { legend: "hot path" },
  sync: { legend: "sync call" },
  async: { legend: "async" },
};

const ICONS = {
  user: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 7 0 0 1 16 0"/>',
  shield:
    '<path d="M12 3l8 3v6c0 5-4 8-8 9c-4-1-8-4-8-9V6z"/><path d="M8.5 12l2.5 2.5l4.5-5"/>',
  chip: '<rect x="5" y="5" width="14" height="14" rx="3"/><rect x="9" y="9" width="6" height="6" rx="1"/><path d="M9 2v3M15 2v3M9 19v3M15 19v3M2 9h3M2 15h3M19 9h3M19 15h3"/>',
  database:
    '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M4 12c0 1.7 3.6 3 8 3s8-1.3 8-3"/>',
  cache:
    '<ellipse cx="12" cy="5" rx="8" ry="3"/><path d="M4 5v14c0 1.7 3.6 3 8 3s8-1.3 8-3V5"/><path d="M13 9l-3 5h4l-3 5"/>',
  queue:
    '<rect x="2" y="6" width="20" height="12" rx="3"/><path d="M7.5 6v12M12 6v12M16.5 6v12"/>',
  export:
    '<rect x="3" y="4" width="12" height="16" rx="2"/><path d="M10 12h11M17 8l4 4l-4 4"/>',
  globe:
    '<circle cx="12" cy="12" r="9"/><path d="M3 12h18"/><path d="M12 3c3 3 3 15 0 18c-3-3-3-15 0-18"/>',
  key: '<circle cx="8" cy="15" r="4"/><path d="M11 12l9-9M17 6l3 3M14 9l2 2"/>',
  function:
    '<rect x="3" y="3" width="18" height="18" rx="4"/><path d="M9 7l6 10M12 12l-3 5"/>',
  file: '<path d="M6 3h8l4 4v14H6z"/><path d="M14 3v4h4"/>',
};

const escape = (text) =>
  String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const snap = (value) => Math.ceil(value / GRID) * GRID;

export const textWidth = (text, style) =>
  [...String(text)].reduce((width, char) => {
    if (DOUBLE_WIDTH.test(char))
      return width + 2 * (style === "mono" ? MONO_CHAR_PX : NAME_CHAR_PX);
    if (style === "mono") return width + MONO_CHAR_PX;
    if (style === "tag")
      return width + (/[MW]/i.test(char) ? WIDE_PX : TAG_CHAR_PX);
    if (/[MWmw@%]/.test(char)) return width + WIDE_PX;
    if (/[A-Z0-9]/.test(char)) return width + TAG_CHAR_PX + 0.6;
    if (/[ilj.,:;'|!()\[\] ]/.test(char)) return width + NARROW_PX;
    return width + NAME_CHAR_PX;
  }, 0);

// ---------- Spec ----------

export const validate = (spec, path = "spec") => {
  const fail = (message) => {
    throw new Error(`${path}: ${message}`);
  };
  if (!spec.title || !spec.description)
    fail("title and description (the claim) are required");
  if (!Array.isArray(spec.nodes) || spec.nodes.length === 0)
    fail("nodes are required");
  if (spec.nodes.length > MAX_NODES)
    fail(
      `${spec.nodes.length} nodes: at most ${MAX_NODES}, draw an overview plus one detail per area`,
    );
  if (spec.direction && !["RIGHT", "DOWN"].includes(spec.direction))
    fail("direction must be RIGHT or DOWN");
  const zones = new Map((spec.zones ?? []).map((zone) => [zone.id, zone]));
  const ids = new Set();
  for (const item of [...(spec.zones ?? []), ...spec.nodes]) {
    if (!item.id || !item.label)
      fail("every node and zone needs an id and a label");
    if (ids.has(item.id)) fail(`duplicate id ${item.id}`);
    ids.add(item.id);
  }
  for (const zone of zones.values()) {
    if (!ZONES[zone.kind ?? "region"])
      fail(`zone ${zone.id}: kind must be ${Object.keys(ZONES).join(", ")}`);
    if (zone.parent && !zones.has(zone.parent))
      fail(`zone ${zone.id}: unknown parent ${zone.parent}`);
    const ancestors = new Set([zone.id]);
    for (let parent = zone.parent; parent; parent = zones.get(parent)?.parent) {
      if (ancestors.has(parent))
        fail(`zone ${zone.id}: its parents loop back through ${parent}`);
      ancestors.add(parent);
    }
  }
  const focused = spec.nodes.filter((node) => node.focus);
  if (focused.length > 1)
    fail("one focus at most: two focuses are zero focuses");
  for (const node of spec.nodes) {
    if (!ROLES[node.role])
      fail(`node ${node.id}: role must be ${Object.keys(ROLES).join(", ")}`);
    if (node.zone && !zones.has(node.zone))
      fail(`node ${node.id}: unknown zone ${node.zone}`);
    if (node.icon && !ICONS[node.icon])
      fail(`node ${node.id}: icon must be ${Object.keys(ICONS).join(", ")}`);
    for (const text of [node.label, node.tech ?? ""])
      if (text.length > MAX_NAME_CHARS)
        fail(`node ${node.id}: "${text}" is over ${MAX_NAME_CHARS} characters`);
  }
  const nodeIds = new Set(spec.nodes.map((node) => node.id));
  for (const edge of spec.edges ?? []) {
    if (!nodeIds.has(edge.from) || !nodeIds.has(edge.to))
      fail(`edge ${edge.from} → ${edge.to}: both ends must be nodes`);
    if (edge.kind && !EDGES[edge.kind])
      fail(
        `edge ${edge.from} → ${edge.to}: kind must be ${Object.keys(EDGES).join(", ")}`,
      );
    if (!edge.label)
      fail(
        `edge ${edge.from} → ${edge.to}: give it a verb, never leave it unlabelled`,
      );
    if (edge.label.length > MAX_EDGE_LABEL_CHARS)
      fail(
        `edge ${edge.from} → ${edge.to}: label over ${MAX_EDGE_LABEL_CHARS} characters`,
      );
  }
  for (const format of spec.outputs ?? ["svg"])
    if (!FORMATS.has(format)) fail(`output ${format}: use svg or webp`);
  for (const theme of spec.themes ?? [])
    if (!THEMES.has(theme)) fail(`theme ${theme}: use light or dark`);
  if (
    spec.scale !== undefined &&
    !(
      typeof spec.scale === "number" &&
      spec.scale > 0 &&
      spec.scale <= MAX_SCALE
    )
  )
    fail(`scale ${spec.scale}: use a number above 0 and at most ${MAX_SCALE}`);
};

// ---------- Layout ----------

const cornerOf = (node, height) =>
  node.role === "external" ? height / 2 : CORNER;

const pillInset = (radius) =>
  Math.max(
    PAD / 2,
    radius - Math.sqrt(radius ** 2 - (radius - PAD / 2) ** 2) + PAD / 4,
  );

const nodeSize = (node) => {
  const height = node.focus ? FOCUS_HEIGHT : NODE_HEIGHT;
  const text = Math.max(
    textWidth(node.label, "name"),
    textWidth(node.tech ?? "", "mono"),
  );
  const pill = node.focus
    ? PILL_WIDTH / 2 + pillInset(cornerOf(node, height))
    : 0;
  return {
    width: Math.max(MIN_NODE_WIDTH, snap(TEXT_X + text + PAD + pill)),
    height,
  };
};

const zoneLabelWidth = (zone) =>
  textWidth(zone.label.toUpperCase(), "tag") + 2 * PAD;

const zoneLabelBox = (zone, box) => ({
  x: box.x + PAD,
  y: box.y + ZONE_LABEL_BASELINE - ZONE_LABEL_HEIGHT + 4,
  width: zoneLabelWidth(zone) - 2 * PAD,
  height: ZONE_LABEL_HEIGHT,
});

const elkGraph = (spec) => {
  const zones = spec.zones ?? [];
  const sharedWidth = (zone, role) =>
    Math.max(
      ...spec.nodes
        .filter((node) => (node.zone ?? null) === zone && node.role === role)
        .map((node) => nodeSize(node).width),
    );
  const build = (parent) => [
    ...zones
      .filter((zone) => (zone.parent ?? null) === parent)
      .map((zone) => ({
        id: zone.id,
        layoutOptions: {
          "elk.padding": "[top=48,left=24,bottom=24,right=24]",
          "elk.nodeSize.constraints": "MINIMUM_SIZE",
          "elk.nodeSize.minimum": `(${snap(zoneLabelWidth(zone))}, 0)`,
        },
        children: build(zone.id),
      })),
    ...spec.nodes
      .filter((node) => (node.zone ?? null) === parent)
      .map((node) => ({
        id: node.id,
        ...nodeSize(node),
        width: sharedWidth(parent, node.role),
      })),
  ];
  return {
    id: "root",
    layoutOptions: {
      "elk.algorithm": "layered",
      "elk.direction": spec.direction ?? "RIGHT",
      "elk.edgeRouting": "ORTHOGONAL",
      "elk.hierarchyHandling": "INCLUDE_CHILDREN",
      "elk.spacing.nodeNode": "40",
      "elk.layered.spacing.nodeNodeBetweenLayers": "48",
      "elk.spacing.edgeNode": "16",
      "elk.spacing.edgeEdge": "16",
      "elk.spacing.edgeLabel": "6",
      "elk.layered.spacing.edgeNodeBetweenLayers": "24",
      "elk.edgeLabels.inline": "false",
      "elk.layered.nodePlacement.strategy": "NETWORK_SIMPLEX",
      "elk.padding": "[top=0,left=0,bottom=0,right=0]",
    },
    children: build(null),
    edges: (spec.edges ?? []).map((edge, index) => ({
      id: `e${index}`,
      sources: [edge.from],
      targets: [edge.to],
      labels: [
        {
          text: edge.label,
          width: Math.ceil(textWidth(edge.label, "mono")) + 8,
          height: LABEL_HEIGHT,
        },
      ],
    })),
  };
};

export const layout = async (spec) => {
  const result = await new ELK().layout(elkGraph(spec));
  const boxes = new Map([
    ["root", { x: 0, y: 0, width: result.width, height: result.height }],
  ]);
  const visit = (parent, offset) =>
    (parent.children ?? []).forEach((child) => {
      const box = {
        x: offset.x + child.x,
        y: offset.y + child.y,
        width: child.width,
        height: child.height,
      };
      boxes.set(child.id, box);
      visit(child, box);
    });
  visit(result, { x: 0, y: 0 });
  const edges = result.edges.map((edge, index) => {
    const origin = boxes.get(edge.container ?? "root");
    const shift = (point) => ({ x: origin.x + point.x, y: origin.y + point.y });
    const section = edge.sections[0];
    const label = edge.labels?.[0];
    return {
      ...spec.edges[index],
      points: [
        section.startPoint,
        ...(section.bendPoints ?? []),
        section.endPoint,
      ].map(shift),
      label: label && {
        text: label.text,
        ...shift(label),
        width: label.width,
        height: label.height,
      },
    };
  });
  return { width: result.width, height: result.height, boxes, edges };
};

// ---------- Geometry lint ----------

const orientation = (a, b, c) =>
  Math.sign((b.x - a.x) * (c.y - a.y) - (b.y - a.y) * (c.x - a.x));

export const segmentsCross = ([a, b], [c, d]) => {
  const touches = [a, b].some((p) =>
    [c, d].some((q) => Math.abs(p.x - q.x) < 1 && Math.abs(p.y - q.y) < 1),
  );
  if (touches) return false;
  return (
    orientation(a, b, c) * orientation(a, b, d) < 0 &&
    orientation(c, d, a) * orientation(c, d, b) < 0
  );
};

const inset = (box, by) => ({
  x: box.x + by,
  y: box.y + by,
  width: box.width - 2 * by,
  height: box.height - 2 * by,
});

export const boxesOverlap = (a, b) =>
  a.x < b.x + b.width &&
  b.x < a.x + a.width &&
  a.y < b.y + b.height &&
  b.y < a.y + a.height;

const segmentHitsBox = ([a, b], box) => {
  const segmentBox = {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(b.x - a.x) || 0.1,
    height: Math.abs(b.y - a.y) || 0.1,
  };
  return boxesOverlap(segmentBox, box);
};

const segments = (points) =>
  points.slice(1).map((point, index) => [points[index], point]);

export const geometryProblems = (spec, placed) => {
  const problems = [];
  const report = (code, message, fix) =>
    problems.push(`${code} ${message} — ${fix}`);
  const nodes = spec.nodes.map((node) => ({
    ...node,
    box: placed.boxes.get(node.id),
  }));
  nodes.forEach((a, i) =>
    nodes.slice(i + 1).forEach((b) => {
      if (boxesOverlap(a.box, b.box))
        report(
          "ARCH-NODE-OVERLAP",
          `${a.id} overlaps ${b.id}`,
          "split the zone or the diagram",
        );
    }),
  );
  const titles = (spec.zones ?? []).map((zone) => ({
    zone,
    box: zoneLabelBox(zone, placed.boxes.get(zone.id)),
  }));
  placed.edges.forEach((edge, i) => {
    const name = `${edge.from} → ${edge.to}`;
    for (const { zone, box } of titles) {
      if (segments(edge.points).some((segment) => segmentHitsBox(segment, box)))
        report(
          "ARCH-EDGE-THROUGH-ZONE-LABEL",
          `${name} runs through the title of ${zone.id}`,
          "reorder the nodes or the zones",
        );
      if (edge.label && boxesOverlap(edge.label, box))
        report(
          "ARCH-LABEL-OVERLAP",
          `label "${edge.label.text}" covers the title of ${zone.id}`,
          "shorten the label",
        );
    }
    if (edge.points.length - 2 > MAX_BENDS)
      report(
        "ARCH-BENDS",
        `${name} bends ${edge.points.length - 2} times`,
        `keep at most ${MAX_BENDS}: move a node into the zone it talks to, or flip the direction`,
      );
    for (const node of nodes) {
      if ([edge.from, edge.to].includes(node.id)) continue;
      if (
        segments(edge.points).some((segment) =>
          segmentHitsBox(segment, inset(node.box, 1)),
        )
      )
        report(
          "ARCH-EDGE-THROUGH-NODE",
          `${name} runs through ${node.id}`,
          "reorder the nodes or the zones",
        );
      if (edge.label && boxesOverlap(edge.label, node.box))
        report(
          "ARCH-LABEL-OVERLAP",
          `label "${edge.label.text}" covers ${node.id}`,
          "shorten the label",
        );
    }
    placed.edges.slice(i + 1).forEach((other) => {
      const crossings = segments(edge.points).filter((s) =>
        segments(other.points).some((t) => segmentsCross(s, t)),
      ).length;
      if (crossings > 0)
        report(
          "ARCH-EDGE-CROSSING",
          `${name} crosses ${other.from} → ${other.to}`,
          "reorder the nodes, move one across a zone, or split the diagram",
        );
      for (const [labelled, crossed] of [
        [edge, other],
        [other, edge],
      ])
        if (
          labelled.label &&
          segments(crossed.points).some((segment) =>
            segmentHitsBox(segment, labelled.label),
          )
        )
          report(
            "ARCH-LABEL-ON-EDGE",
            `label "${labelled.label.text}" sits on ${crossed.from} → ${crossed.to}`,
            "shorten the label or reorder the nodes",
          );
      if (edge.label && other.label && boxesOverlap(edge.label, other.label))
        report(
          "ARCH-LABEL-OVERLAP",
          `labels "${edge.label.text}" and "${other.label.text}" collide`,
          "shorten one label",
        );
    });
  });
  const canvas = canvasOf(spec, placed);
  if (
    canvas.width > MAX_ASPECT * canvas.height ||
    canvas.height > MAX_ASPECT * canvas.width
  )
    report(
      "ARCH-ASPECT",
      `${canvas.width}×${canvas.height} px is over ${MAX_ASPECT}:1`,
      "wrap a long chain into a zone, flip the direction, or split the diagram",
    );
  return problems;
};

// ---------- SVG ----------

const STYLE = (spec) => `
    .canvas { fill: #ffffff; stroke: #d1d9e0; stroke-width: 1; }
    .grid { fill: none; stroke: #d1d9e0; stroke-width: 0.5; }
    .occluder { fill: #ffffff; }
    text { font: 13px -apple-system, "Segoe UI", Helvetica, Arial, sans-serif; fill: #1f2328; }
    .name { font-weight: 600; }
    .tag { font-size: 12px; font-weight: 600; letter-spacing: 0.5px; }
    .pill { fill: #0072B240; stroke: #0072B2; stroke-width: 1; }
    .mono { font: 12px ui-monospace, SFMono-Regular, Menlo, Consolas, monospace; fill: #59636e; }
    .on-tint { fill: #1f2328; }
    .hot-label { fill: #0072B2; }
    .zone-label { font-size: 12px; font-weight: 600; letter-spacing: 1px; fill: #59636e; }
    .separator { fill: none; stroke: #8B949E; stroke-width: 1; }
${Object.entries(ZONES)
  .map(([kind, zone]) => `    .z-${kind} { ${zone.css} }`)
  .join("\n")}
${Object.entries(ROLES)
  .map(
    ([role, r]) =>
      `    .r-${role} { fill: ${r.fill}; stroke: ${r.stroke}; stroke-width: 1.5;${r.dash ? ` stroke-dasharray: ${r.dash};` : ""} } .i-${role} { stroke: ${r.stroke}; }`,
  )
  .join("\n")}
    .focus { stroke-width: 2.5; }
    .icon { fill: none; stroke-width: 1.75; stroke-linecap: round; stroke-linejoin: round; }
    .e-sync { fill: none; stroke: #59636e; stroke-width: 1.5; }
    .e-async { fill: none; stroke: #59636e; stroke-width: 1.5; stroke-dasharray: 5 4; }
    .e-hot { fill: none; stroke: #0072B2; stroke-width: 2.5; }
    .head { fill: #59636e; } .head-hot { fill: #0072B2; }
    @media (prefers-color-scheme: dark) {
      .canvas { fill: #0d1117; stroke: #3d444d; } .grid { stroke: #3d444d; } .occluder { fill: #0d1117; }
      text { fill: #e6edf3; } .on-tint { fill: #e6edf3; } .hot-label { fill: #e6edf3; }
      .mono, .zone-label { fill: #9198a1; }
      .e-sync, .e-async { stroke: #9198a1; } .head { fill: #9198a1; }
    }`;

const roundedPath = (points) => {
  const parts = [`M${points[0].x} ${points[0].y}`];
  for (let i = 1; i < points.length - 1; i++) {
    const [prev, at, next] = [points[i - 1], points[i], points[i + 1]];
    const r = Math.min(
      CORNER,
      Math.hypot(at.x - prev.x, at.y - prev.y) / 2,
      Math.hypot(next.x - at.x, next.y - at.y) / 2,
    );
    const toward = (from, to) => ({
      x: at.x + Math.sign(to.x - from.x) * r,
      y: at.y + Math.sign(to.y - from.y) * r,
    });
    const before = toward(at, prev);
    const after = toward(at, next);
    parts.push(
      `L${before.x} ${before.y}`,
      `Q${at.x} ${at.y} ${after.x} ${after.y}`,
    );
  }
  const last = points.at(-1);
  parts.push(`L${last.x} ${last.y}`);
  return parts.join(" ");
};

const renderNode = (node, box) => {
  const role = ROLES[node.role];
  const radius = cornerOf(node, box.height);
  const pillX = box.x + box.width - pillInset(radius) - PILL_WIDTH;
  const shape = `x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}" rx="${radius}"`;
  const iconY = box.y + (box.height - ICON) / 2;
  const textX = box.x + TEXT_X;
  const top = node.focus ? box.y + 16 : box.y;
  const middle = top + (box.y + box.height - top) / 2;
  const lines = [
    node.focus &&
      `<rect class="pill" x="${pillX}" y="${box.y + PAD / 2}" width="${PILL_WIDTH}" height="${PILL_HEIGHT}" rx="${PILL_HEIGHT / 2}"/><text class="tag on-tint" x="${pillX + PILL_WIDTH / 2}" y="${box.y + PAD / 2 + 14}" text-anchor="middle">focus</text>`,
    node.tech
      ? `<text class="name on-tint" x="${textX}" y="${middle - 2}">${escape(node.label)}</text><text class="mono" x="${textX}" y="${middle + 16}">${escape(node.tech)}</text>`
      : `<text class="name on-tint" x="${textX}" y="${middle + 5}">${escape(node.label)}</text>`,
  ].filter(Boolean);
  return [
    `  <g>`,
    `    <rect class="occluder" ${shape}/>`,
    `    <rect class="r-${node.role}${node.focus ? " focus" : ""}" ${shape}/>`,
    `    <g class="icon i-${node.role}" transform="translate(${box.x + PAD} ${iconY})">${ICONS[node.icon ?? role.icon]}</g>`,
    ...lines.map((line) => `    ${line}`),
    `  </g>`,
  ].join("\n");
};

const legendItems = (spec) => {
  const roles = Object.keys(ROLES).filter((role) =>
    spec.nodes.some((node) => node.role === role),
  );
  const kinds = Object.keys(EDGES).filter((kind) =>
    (spec.edges ?? []).some((edge) => (edge.kind ?? "sync") === kind),
  );
  return [
    ...roles.map((role) => ({
      width: 24 + textWidth(role, "mono"),
      draw: (x, y) =>
        `<rect class="r-${role}" x="${x}" y="${y - 11}" width="14" height="14" rx="3"/><text class="mono" x="${x + 20}" y="${y}">${role}</text>`,
    })),
    ...kinds.map((kind) => ({
      width: 56 + textWidth(EDGES[kind].legend, "mono"),
      draw: (x, y) =>
        `<path class="e-${kind}" d="M${x} ${y - 4}H${x + 40}" marker-end="url(#${kind === "hot" ? "arrow-hot" : "arrow"})"/><text class="mono" x="${x + 48}" y="${y}">${EDGES[kind].legend}</text>`,
    })),
  ];
};

export const canvasOf = (spec, placed) => {
  const width = Math.max(MIN_WIDTH, snap(placed.width + 2 * MARGIN));
  const rows = [[]];
  let cursor = 0;
  for (const item of legendItems(spec)) {
    if (cursor + item.width > width - 2 * MARGIN && rows.at(-1).length > 0) {
      rows.push([]);
      cursor = 0;
    }
    rows.at(-1).push({ ...item, x: MARGIN + cursor });
    cursor += item.width + 24;
  }
  const legendTop = snap(placed.height + 2 * MARGIN);
  return {
    width,
    height: legendTop + 16 + rows.length * LEGEND_ROW + 8,
    legendTop,
    rows,
  };
};

export const render = (spec, placed) => {
  const { width, height, legendTop, rows } = canvasOf(spec, placed);
  const offsetX = (width - placed.width) / 2;
  const at = (box) => ({ ...box, x: box.x + offsetX, y: box.y + MARGIN });
  const zones = (spec.zones ?? []).map((zone) => {
    const box = at(placed.boxes.get(zone.id));
    const kind = zone.kind ?? "region";
    return `  <rect class="z-${kind}" x="${box.x}" y="${box.y}" width="${box.width}" height="${box.height}" rx="${ZONES[kind].radius}"/>\n  <text class="zone-label" x="${box.x + PAD}" y="${box.y + ZONE_LABEL_BASELINE}">${escape(zone.label.toUpperCase())}</text>`;
  });
  const edges = placed.edges.map((edge) => {
    const kind = edge.kind ?? "sync";
    const points = edge.points.map((point) => ({
      x: point.x + offsetX,
      y: point.y + MARGIN,
    }));
    return `  <path class="e-${kind}" d="${roundedPath(points)}" marker-end="url(#${kind === "hot" ? "arrow-hot" : "arrow"})"/>`;
  });
  const labels = placed.edges.map((edge) => {
    const box = at(edge.label);
    return `  <text class="mono${edge.kind === "hot" ? " hot-label" : ""}" x="${box.x + box.width / 2}" y="${box.y + 12}" text-anchor="middle">${escape(box.text)}</text>`;
  });
  const nodes = spec.nodes.map((node) =>
    renderNode(node, at(placed.boxes.get(node.id))),
  );
  const legend = rows.flatMap((row, r) =>
    row.map(
      (item) => `  ${item.draw(item.x, legendTop + 16 + 18 + r * LEGEND_ROW)}`,
    ),
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="t" aria-describedby="d">
  <!-- Generated by arch.mjs from its JSON spec: edit the spec, never this file. -->
  <title id="t">${escape(spec.title)}</title>
  <desc id="d">${escape(spec.description)}</desc>
  <style>${STYLE(spec)}
  </style>
  <defs>
    <pattern id="grid" width="24" height="24" patternUnits="userSpaceOnUse"><path class="grid" d="M24 0H0V24"/></pattern>
    <marker id="arrow" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="7" markerHeight="7" orient="auto-start-reverse"><path class="head" d="M0,0 L10,5 L0,10 z"/></marker>
    <marker id="arrow-hot" viewBox="0 0 10 10" refX="9" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse"><path class="head-hot" d="M0,0 L10,5 L0,10 z"/></marker>
  </defs>
  <rect class="canvas" x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="8"/>
  <rect x="1" y="1" width="${width - 2}" height="${legendTop - 1}" fill="url(#grid)"/>
${zones.join("\n")}
${edges.join("\n")}
${labels.join("\n")}
${nodes.join("\n")}
  <path class="separator" d="M${MARGIN} ${legendTop}H${width - MARGIN}"/>
${legend.join("\n")}
</svg>
`;
};

// ---------- WebP ----------

const DARK_BLOCK =
  /@media\s*\(prefers-color-scheme:\s*dark\)\s*\{([\s\S]*?)\n\s*\}/;
const themed = (svg, theme) =>
  svg.replace(DARK_BLOCK, theme === "dark" ? "$1" : "");
const WEBP_QUALITY = 0.9;

const exportRaster = async (svg, base, spec, browser) => {
  const page = await browser.newPage();
  const viewBox = svg
    .match(/viewBox="([^"]+)"/)[1]
    .split(" ")
    .map(Number);
  const scale = spec.scale ?? 2;
  const written = [];
  try {
    for (const theme of spec.themes ?? ["light", "dark"]) {
      const encoded = await page.evaluate(
        async ({ source, width, height, quality }) => {
          const image = new Image();
          image.src = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(source)))}`;
          await image.decode();
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          canvas.getContext("2d").drawImage(image, 0, 0, width, height);
          return canvas.toDataURL("image/webp", quality).split(",")[1];
        },
        {
          source: themed(svg, theme),
          width: viewBox[2] * scale,
          height: viewBox[3] * scale,
          quality: WEBP_QUALITY,
        },
      );
      const path = `${base}-${theme}.webp`;
      writeFileSync(path, Buffer.from(encoded, "base64"));
      written.push(path);
    }
  } finally {
    await page.close();
  }
  return written;
};

// ---------- Entry point ----------

const main = async (paths) => {
  if (paths.length === 0) {
    console.error("usage: arch.mjs <architecture.json>...");
    process.exit(2);
  }
  let failures = 0;
  let browser;
  try {
    for (const path of paths) {
      const spec = JSON.parse(readFileSync(path, "utf8"));
      validate(spec, path);
      const placed = await layout(spec);
      const base = join(dirname(path), basename(path, ".json"));
      writeFileSync(`${base}.svg`, render(spec, placed));
      console.log(`OK    ${base}.svg`);
      if ((spec.outputs ?? ["svg"]).includes("webp")) {
        browser ??= await (await import("playwright")).chromium.launch();
        for (const written of await exportRaster(
          readFileSync(`${base}.svg`, "utf8"),
          base,
          spec,
          browser,
        ))
          console.log(`OK    ${written}`);
      }
      const problems = [
        ...geometryProblems(spec, placed).map(
          (problem) => `${path}: ${problem}`,
        ),
        ...lint(`${base}.svg`),
      ];
      problems.forEach((problem) => console.error(problem));
      failures += problems.length;
    }
  } finally {
    await browser?.close();
  }
  if (failures > 0) process.exit(1);
};

if (import.meta.url === pathToFileURL(process.argv[1]).href)
  await main(process.argv.slice(2));
