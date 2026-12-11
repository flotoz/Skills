#!/usr/bin/env node
// Render a 3D scene spec (JSON) with three.js cameras as an SVG, plus optional
// WebP exports. Style "diagram" (default): flat palette tints over an occluder,
// following the GitHub light and dark themes, numbered callouts on the right.
// Style "showcase": opaque colours with continuous shading on a transparent
// background, for a website, an icon or a slide. Solids are low-poly prisms,
// cones, spheres and rounded slabs.
// The spec is the source; the outputs are written next to it.
// Usage: node scene.mjs <scene.json>...
// Needs: npm ci --prefix .agents/skills/illustrate-it/scripts (and, for WebP, npx --prefix … playwright install chromium-headless-shell)
import { readFileSync, writeFileSync } from "node:fs";
import { basename, dirname, join } from "node:path";
import { lint } from "./check-illustration.mjs";

let THREE;
try {
  THREE = await import("three");
} catch {
  console.error(
    "three is missing: run npm ci --prefix .agents/skills/illustrate-it/scripts",
  );
  process.exit(2);
}
const {
  Box3,
  Matrix4,
  OrthographicCamera,
  PerspectiveCamera,
  Vector3,
  MathUtils,
} = THREE;

const MARGIN = 16;
const LABEL_COLUMN = 208;
const LABEL_GAP = 24;
const PIN_RADIUS = 11;
const ISOMETRIC_ELEVATION = 35.264; // arctan(1/√2): the three axes foreshortened equally
const COLOURS = {
  neutral: "8B949E",
  blue: "0072B2",
  green: "009E73",
  yellow: "B07D00",
  pink: "CC79A7",
  vermillion: "D55E00",
};
const SHADES = ["0D", "26", "40"]; // lit, side, shadow: tints ≤ 40 keep the theme text readable
const SHAPES = new Set([
  "box",
  "rounded",
  "cylinder",
  "cone",
  "pyramid",
  "sphere",
  "plane",
]);
const STYLES = new Set(["diagram", "showcase"]);
const CAMERAS = new Set(["isometric", "perspective"]);
const HEX = /^#[0-9a-fA-F]{6}$/;
const FORMATS = new Set(["svg", "webp"]);
const LIGHT = new Vector3(-0.4, 1, 0.6).normalize();

const escape = (text) =>
  String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
const round = (value) => Math.round(value * 10) / 10;

const validate = (spec, path) => {
  const fail = (message) => {
    throw new Error(`${path}: ${message}`);
  };
  if (!spec.title || !spec.description)
    fail("title and description (what it shows) are required");
  if (!Array.isArray(spec.objects) || spec.objects.length === 0)
    fail("objects is required");
  for (const object of spec.objects) {
    if (!SHAPES.has(object.shape))
      fail(`${object.name}: shape must be one of ${[...SHAPES].join(", ")}`);
    if (!Array.isArray(object.size) || object.size.length !== 3)
      fail(`${object.name}: size is [width, height, depth]`);
    if (!Array.isArray(object.at) || object.at.length !== 3)
      fail(`${object.name}: at is [x, y, z], the base centre`);
    const named = object.colour === undefined || COLOURS[object.colour];
    if (!named && !(spec.style === "showcase" && HEX.test(object.colour)))
      fail(
        `${object.name}: colour must be one of ${Object.keys(COLOURS).join(", ")}${spec.style === "showcase" ? ", or #RRGGBB" : ""}`,
      );
  }
  if (!STYLES.has(spec.style ?? "diagram"))
    fail("style must be diagram or showcase");
  if (!CAMERAS.has(spec.camera?.type ?? "isometric"))
    fail("camera.type must be isometric or perspective");
  if (spec.style === "showcase" && (spec.callouts ?? []).length > 0)
    fail("a showcase has no callouts: name the parts in the page");
  if ((spec.callouts ?? []).length > 9)
    fail("at most 9 callouts: split the scene");
  for (const format of spec.outputs ?? ["svg"])
    if (!FORMATS.has(format)) fail(`output ${format}: use svg or webp`);
};

// ---------- Geometry: polygons in object space, y up, base on y = 0 ----------

const ring = (count, width, depth, y, phase = 0) =>
  Array.from({ length: count }, (_, i) => {
    const angle = phase + (i / count) * Math.PI * 2;
    return new Vector3(
      (Math.cos(angle) * width) / 2,
      y,
      (-Math.sin(angle) * depth) / 2,
    );
  });

const rectangle = (width, depth, y) => [
  new Vector3(-width / 2, y, depth / 2),
  new Vector3(width / 2, y, depth / 2),
  new Vector3(width / 2, y, -depth / 2),
  new Vector3(-width / 2, y, -depth / 2),
];

// A prism, or a pointed solid when apex is set: bottom, sides, top; every face counter-clockwise from outside.
const extrude = (base, height, apex) => {
  const top = base.map((p) => new Vector3(p.x, height, p.z));
  const faces = [[...base].reverse()];
  base.forEach((p, i) => {
    const next = base[(i + 1) % base.length];
    faces.push(
      apex
        ? [p, next, new Vector3(0, height, 0)]
        : [p, next, top[(i + 1) % base.length], top[i]],
    );
  });
  if (!apex) faces.push(top);
  return faces;
};

const roundedRectangle = (width, depth, radius, y, cornerSegments) => {
  const r = Math.max(Math.min(radius, width / 2, depth / 2), 1e-3);
  const centres = [
    [width / 2 - r, -(depth / 2 - r)],
    [-(width / 2 - r), -(depth / 2 - r)],
    [-(width / 2 - r), depth / 2 - r],
    [width / 2 - r, depth / 2 - r],
  ];
  return centres.flatMap(([cx, cz], corner) =>
    Array.from({ length: cornerSegments }, (_, i) => {
      const angle = (corner + i / cornerSegments) * (Math.PI / 2);
      return new Vector3(cx + r * Math.cos(angle), y, cz - r * Math.sin(angle));
    }),
  );
};

// A slab with rounded corners in plan and a quarter-round bevel on its top and bottom edges: stacked rings, one per bevel step.
const rounded = (width, height, depth, radius, bevel, segments) => {
  const b = Math.min(bevel, height / 2, width / 2, depth / 2);
  const steps = b > 0 ? Math.max(2, Math.round(segments / 4)) : 0;
  const cornerSegments = Math.max(2, Math.round(segments / 4));
  const lower = Array.from({ length: steps + 1 }, (_, j) => {
    const theta = steps ? (j / steps) * (Math.PI / 2) : Math.PI / 2;
    return [b * (1 - Math.sin(theta)), b - b * Math.cos(theta)];
  });
  const upper = [...lower].reverse().map(([inset, y]) => [inset, height - y]);
  const layers = [...lower, ...upper].map(([inset, y]) =>
    roundedRectangle(
      width - 2 * inset,
      depth - 2 * inset,
      radius - inset,
      y,
      cornerSegments,
    ),
  );
  const faces = [[...layers[0]].reverse()];
  for (let l = 0; l < layers.length - 1; l++) {
    const [low, high] = [layers[l], layers[l + 1]];
    if (high[0].y - low[0].y < 1e-6) continue;
    low.forEach((p, i) =>
      faces.push([
        p,
        low[(i + 1) % low.length],
        high[(i + 1) % high.length],
        high[i],
      ]),
    );
  }
  faces.push(layers.at(-1));
  return faces;
};

const sphere = (width, height, depth, segments) => {
  const rings = Math.max(4, Math.round(segments / 2));
  const point = (lat, lon) => {
    const theta = (lat / rings) * Math.PI;
    const phi = (lon / segments) * Math.PI * 2;
    return new Vector3(
      (Math.sin(theta) * Math.cos(phi) * width) / 2,
      height / 2 + (Math.cos(theta) * height) / 2,
      (-Math.sin(theta) * Math.sin(phi) * depth) / 2,
    );
  };
  const faces = [];
  for (let lat = 0; lat < rings; lat++)
    for (let lon = 0; lon < segments; lon++) {
      const quad = [
        point(lat, lon),
        point(lat + 1, lon),
        point(lat + 1, lon + 1),
        point(lat, lon + 1),
      ];
      faces.push(
        lat === 0
          ? quad.slice(1)
          : lat === rings - 1
            ? [quad[0], quad[1], quad[3]]
            : quad,
      );
    }
  return faces;
};

const facesOf = ({
  shape,
  size: [width, height, depth],
  segments = 16,
  radius = Math.min(width, depth) / 4,
  bevel = height / 4,
}) => {
  switch (shape) {
    case "box":
      return extrude(rectangle(width, depth, 0), height, false);
    case "rounded":
      return rounded(width, height, depth, radius, bevel, segments);
    case "pyramid":
      return extrude(rectangle(width, depth, 0), height, true);
    case "cylinder":
      return extrude(ring(segments, width, depth, 0), height, false);
    case "cone":
      return extrude(ring(segments, width, depth, 0), height, true);
    case "sphere":
      return sphere(width, height, depth, segments);
    case "plane":
      return [rectangle(width, depth, 0)];
  }
};

// ---------- Camera and projection ----------

const sceneCentre = (objects) => {
  const points = objects.flatMap((o) => [
    new Vector3(...o.at),
    new Vector3(...o.at).add(new Vector3(0, o.size[1], 0)),
  ]);
  return points
    .reduce((sum, p) => sum.add(p), new Vector3())
    .divideScalar(points.length);
};

const cameraFor = (spec, centre) => {
  const azimuth = MathUtils.degToRad(spec.camera?.azimuth ?? 45);
  const elevation = MathUtils.degToRad(
    spec.camera?.elevation ?? ISOMETRIC_ELEVATION,
  );
  const direction = new Vector3(
    Math.cos(elevation) * Math.sin(azimuth),
    Math.sin(elevation),
    Math.cos(elevation) * Math.cos(azimuth),
  );
  const distance = spec.camera?.distance ?? 100;
  const camera =
    spec.camera?.type === "perspective"
      ? new PerspectiveCamera(spec.camera?.fov ?? 35, 1, 0.1, 10_000)
      : new OrthographicCamera(-1, 1, 1, -1, 0.1, 10_000);
  camera.position.copy(centre).addScaledVector(direction, distance);
  camera.lookAt(centre);
  camera.updateMatrixWorld();
  camera.updateProjectionMatrix();
  return { camera, direction };
};

const project = (camera, point) => {
  const p = point.clone().project(camera);
  return { x: p.x, y: -p.y };
};

const polygonsOf = (spec, camera, direction) => {
  const perspective = spec.camera?.type === "perspective";
  const depthOf = (point) =>
    perspective
      ? camera.position.distanceTo(point)
      : -point.clone().dot(direction);
  const solids = spec.objects.map((object, index) => {
    const matrix = new Matrix4()
      .makeRotationY(MathUtils.degToRad(object.rotate ?? 0))
      .setPosition(new Vector3(...object.at));
    const colour = object.colour ?? "neutral";
    const worldFaces = facesOf(object).map((face) =>
      face.map((p) => p.clone().applyMatrix4(matrix)),
    );
    const faces = worldFaces.flatMap((world) => {
      const normal = new Vector3()
        .subVectors(world[1], world[0])
        .cross(new Vector3().subVectors(world[2], world[0]))
        .normalize();
      const centroid = world
        .reduce((sum, p) => sum.add(p), new Vector3())
        .divideScalar(world.length);
      const toCamera = perspective
        ? new Vector3().subVectors(camera.position, centroid)
        : direction;
      if (object.shape !== "plane" && normal.dot(toCamera) <= 0) return [];
      const light = normal.dot(LIGHT);
      const shade = light > 0.6 ? 0 : light > 0 ? 1 : 2;
      return [
        {
          points: world.map((p) => project(camera, p)),
          depth: depthOf(centroid),
          className: `${colour}-${shade}`,
          colour,
          light,
          solid: index,
        },
      ];
    });
    faces.sort((a, b) => b.depth - a.depth);
    const box = new Box3().setFromPoints(worldFaces.flat());
    const centre = box.getCenter(new Vector3());
    const corners = [0, 1].flatMap((i) =>
      [0, 1].flatMap((j) =>
        [0, 1].map((k) =>
          project(
            camera,
            new Vector3(
              [box.min, box.max][i].x,
              [box.min, box.max][j].y,
              [box.min, box.max][k].z,
            ),
          ),
        ),
      ),
    );
    const screen = {
      minX: Math.min(...corners.map((c) => c.x)),
      maxX: Math.max(...corners.map((c) => c.x)),
      minY: Math.min(...corners.map((c) => c.y)),
      maxY: Math.max(...corners.map((c) => c.y)),
    };
    return { name: object.name, box, screen, depth: depthOf(centre), faces };
  });
  return paintOrder(
    solids,
    perspective ? camera.position : direction,
    perspective,
  ).flatMap((object) => object.faces);
};

// Painter's order for solids that do not interpenetrate: A is behind B when, on one axis, A ends where B starts
// on the camera side. Only pairs that overlap on screen are ordered; the centre depth breaks ties and cycles.
const behind = (a, b, eye, perspective) =>
  ["x", "y", "z"].some((axis) => {
    const side = perspective
      ? eye[axis] >= b.box.max[axis]
        ? 1
        : eye[axis] <= b.box.min[axis]
          ? -1
          : 0
      : Math.sign(eye[axis]);
    return (
      (side > 0 && a.box.max[axis] <= b.box.min[axis] + 1e-6) ||
      (side < 0 && a.box.min[axis] >= b.box.max[axis] - 1e-6)
    );
  });

const overlap = (a, b) =>
  a.screen.minX < b.screen.maxX &&
  b.screen.minX < a.screen.maxX &&
  a.screen.minY < b.screen.maxY &&
  b.screen.minY < a.screen.maxY;

const paintOrder = (solids, eye, perspective) => {
  const before = new Map(solids.map((s) => [s, new Set()]));
  for (const a of solids)
    for (const b of solids)
      if (
        a !== b &&
        overlap(a, b) &&
        behind(a, b, eye, perspective) &&
        !behind(b, a, eye, perspective)
      )
        before.get(b).add(a);
  const order = [];
  const pending = new Set(solids);
  while (pending.size > 0) {
    const ready = [...pending].filter((s) =>
      [...before.get(s)].every((d) => !pending.has(d)),
    );
    const next = (ready.length > 0 ? ready : [...pending]).sort(
      (a, b) => b.depth - a.depth,
    )[0];
    if (ready.length === 0)
      console.warn(
        `scene: ${next.name} is in a depth cycle: split it or move it apart`,
      );
    order.push(next);
    pending.delete(next);
  }
  return order;
};

// ---------- SVG ----------

const style = (used) => {
  const tints = [...used]
    .map((className) => {
      const [colour, shade] = className.split("-");
      return `    .${className} { fill: #${COLOURS[colour]}${SHADES[shade]}; stroke: #${COLOURS[colour]}; }`;
    })
    .join("\n");
  return `
    .canvas { fill: #ffffff; stroke: #d1d9e0; stroke-width: 1; }
    .occluder { fill: #ffffff; }
    polygon { stroke-width: 1.5; stroke-linejoin: round; }
${tints}
    text { font: 13px -apple-system, "Segoe UI", Helvetica, Arial, sans-serif; fill: #1f2328; }
    .number { font-size: 12px; font-weight: 600; text-anchor: middle; }
    .pin { stroke: #0072B2; stroke-width: 2; }
    .line { stroke: #59636e; stroke-width: 1; fill: none; }
    @media (prefers-color-scheme: dark) {
      .canvas { fill: #0d1117; stroke: #3d444d; } .occluder { fill: #0d1117; }
      text { fill: #e6edf3; } .line { stroke: #9198a1; }
    }`;
};

// Showcase: the face colour moves from a shadow (55 %) to a highlight (mixed 22 % with white) with its light.
const hexOf = (colour) =>
  HEX.test(colour) ? colour.slice(1) : COLOURS[colour];
const SHADE_LEVELS = 24; // enough for a smooth curve, few enough that faces share a colour
const MIN_FACE_AREA = 0.5; // px²: smaller faces are invisible and only weigh on the file
const shadeOf = (colour, light) => {
  const t = Math.round(((light + 1) / 2) * SHADE_LEVELS) / SHADE_LEVELS;
  const channels = [0, 2, 4].map((i) =>
    parseInt(hexOf(colour).slice(i, i + 2), 16),
  );
  return `#${channels
    .map((c) => {
      const dark = c * 0.55;
      const bright = c + (255 - c) * 0.22;
      return Math.round(dark + (bright - dark) * t)
        .toString(16)
        .padStart(2, "0");
    })
    .join("")}`;
};

const renderShowcase = (spec) => {
  const width = spec.width ?? 720;
  const centre = sceneCentre(spec.objects);
  const { camera, direction } = cameraFor(spec, centre);
  const polygons = polygonsOf(spec, camera, direction);
  const all = polygons.flatMap((p) => p.points);
  const [minX, maxX] = [
    Math.min(...all.map((p) => p.x)),
    Math.max(...all.map((p) => p.x)),
  ];
  const [minY, maxY] = [
    Math.min(...all.map((p) => p.y)),
    Math.max(...all.map((p) => p.y)),
  ];
  const scale = (width - 2 * MARGIN) / (maxX - minX || 1);
  const height = Math.round((maxY - minY) * scale + 2 * MARGIN);
  const half = (value) => Math.round(value * 2) / 2; // half-pixel precision: invisible, and a third lighter than tenths
  const toPixel = ({ x, y }) => ({
    x: half(MARGIN + (x - minX) * scale),
    y: half(MARGIN + (y - minY) * scale),
  });
  const area = (pixels) =>
    Math.abs(
      pixels.reduce(
        (sum, p, i) =>
          sum +
          p.x * pixels[(i + 1) % pixels.length].y -
          pixels[(i + 1) % pixels.length].x * p.y,
        0,
      ),
    ) / 2;
  // The visible faces of one convex solid never overlap: within a solid, faces of one shade merge into one path.
  const solids = [];
  for (const { points, colour, light, solid } of polygons) {
    const pixels = points.map(toPixel);
    if (area(pixels) < MIN_FACE_AREA) continue;
    if (solids.at(-1)?.solid !== solid)
      solids.push({ solid, paths: new Map() });
    const fill = shadeOf(colour, light);
    const paths = solids.at(-1).paths;
    paths.set(
      fill,
      `${paths.get(fill) ?? ""}M${pixels.map((p) => `${p.x} ${p.y}`).join("L")}Z`,
    );
  }
  const shapes = solids.flatMap(({ paths }) =>
    [...paths].map(
      ([fill, d]) => `  <path fill="${fill}" stroke="${fill}" d="${d}"/>`,
    ),
  );
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="t" aria-describedby="d">
  <!-- Generated by .agents/skills/illustrate-it/scripts/scene.mjs from the .json next to it: edit the spec, not this file. -->
  <title id="t">${escape(spec.title)}</title>
  <desc id="d">${escape(spec.description)}</desc>
  <style>
    path { stroke-width: 0.6; stroke-linejoin: round; }
  </style>
${shapes.join("\n")}
</svg>
`;
};

const render = (spec) => {
  const width = spec.width ?? 720;
  const centre = sceneCentre(spec.objects);
  const { camera, direction } = cameraFor(spec, centre);
  const polygons = polygonsOf(spec, camera, direction);
  const anchors = (spec.callouts ?? []).map((callout, i) => ({
    ...callout,
    n: i + 1,
    ...project(camera, new Vector3(...callout.at)),
  }));

  const all = [...polygons.flatMap((p) => p.points), ...anchors];
  const [minX, maxX] = [
    Math.min(...all.map((p) => p.x)),
    Math.max(...all.map((p) => p.x)),
  ];
  const [minY, maxY] = [
    Math.min(...all.map((p) => p.y)),
    Math.max(...all.map((p) => p.y)),
  ];
  const drawWidth =
    width - 2 * MARGIN - (anchors.length ? LABEL_COLUMN : 0) - 2 * PIN_RADIUS;
  const scale = drawWidth / (maxX - minX || 1);
  const height = Math.max(
    Math.round((maxY - minY) * scale + 2 * MARGIN + 2 * PIN_RADIUS),
    anchors.length * LABEL_GAP + 2 * MARGIN,
  );
  const offsetY = (height - (maxY - minY) * scale) / 2;
  const toPixel = ({ x, y }) => ({
    x: round(MARGIN + PIN_RADIUS + (x - minX) * scale),
    y: round(offsetY + (y - minY) * scale),
  });

  const shapes = polygons.map(({ points, className }) => {
    const list = points
      .map(toPixel)
      .map((p) => `${p.x},${p.y}`)
      .join(" ");
    return `  <polygon class="occluder" points="${list}"/>\n  <polygon class="${className}" points="${list}"/>`;
  });

  const labelX = width - MARGIN - LABEL_COLUMN + 24;
  const placed = anchors
    .map((a) => ({ ...a, pixel: toPixel(a) }))
    .sort((a, b) => a.pixel.y - b.pixel.y);
  let previous = -Infinity;
  for (const anchor of placed) {
    anchor.labelY = Math.max(anchor.pixel.y, previous + LABEL_GAP, MARGIN + 8);
    previous = anchor.labelY;
  }
  const overflow = previous - (height - MARGIN);
  if (overflow > 0) placed.forEach((a) => (a.labelY -= overflow));
  const callouts = placed.map(({ n, label, pixel, labelY }) =>
    [
      `  <path class="line" d="M${pixel.x + PIN_RADIUS},${pixel.y} L${labelX - 8},${round(labelY)}"/>`,
      `  <circle class="occluder pin" cx="${pixel.x}" cy="${pixel.y}" r="${PIN_RADIUS}"/>`,
      `  <text class="number" x="${pixel.x}" y="${pixel.y + 4}">${n}</text>`,
      `  <text x="${labelX}" y="${round(labelY + 4)}">${n}  ${escape(label)}</text>`,
    ].join("\n"),
  );

  const used = new Set(polygons.map((p) => p.className));
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${width} ${height}" role="img" aria-labelledby="t" aria-describedby="d">
  <!-- Generated by .agents/skills/illustrate-it/scripts/scene.mjs from the .json next to it: edit the spec, not this file. -->
  <title id="t">${escape(spec.title)}</title>
  <desc id="d">${escape(spec.description)}</desc>
  <style>${style(used)}
  </style>
  <rect class="canvas" x="0.5" y="0.5" width="${width - 1}" height="${height - 1}" rx="8"/>
${[...shapes, ...callouts].join("\n")}
</svg>
`;
};

// ---------- Raster exports ----------

const DARK_BLOCK =
  /@media\s*\(prefers-color-scheme:\s*dark\)\s*\{([\s\S]*?)\n\s*\}/;
const themed = (svg, theme) =>
  svg.replace(DARK_BLOCK, theme === "dark" ? "$1" : "");

// Chromium draws the themed SVG on a canvas at `scale` and encodes it: no native image library to ship.
const WEBP_QUALITY = 0.9;

// One headless browser for every scene of the run, started on the first WebP.
let browser;
const pageForRaster = async () => {
  if (!browser) {
    const { chromium } = await import("playwright");
    browser = await chromium.launch();
  }
  return browser.newPage();
};

const exportRaster = async (svg, base, spec) => {
  if (!(spec.outputs ?? ["svg"]).includes("webp")) return [];
  const page = await pageForRaster();
  const viewBox = svg
    .match(/viewBox="([^"]+)"/)[1]
    .split(" ")
    .map(Number);
  const scale = spec.scale ?? 2;
  const written = [];
  try {
    const themes =
      spec.style === "showcase" ? [null] : (spec.themes ?? ["light", "dark"]);
    for (const theme of themes) {
      const encoded = await page.evaluate(
        async ({ source, width, height, quality }) => {
          const image = new Image();
          image.src = `data:image/svg+xml;base64,${btoa(unescape(encodeURIComponent(source)))}`;
          await image.decode();
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          canvas
            .getContext("2d")
            .drawImage(image, 0, 0, canvas.width, canvas.height);
          return canvas.toDataURL("image/webp", quality).split(",")[1];
        },
        {
          source: theme ? themed(svg, theme) : svg,
          width: viewBox[2] * scale,
          height: viewBox[3] * scale,
          quality: WEBP_QUALITY,
        },
      );
      const path = theme ? `${base}-${theme}.webp` : `${base}.webp`;
      writeFileSync(path, Buffer.from(encoded, "base64"));
      written.push(path);
    }
  } finally {
    await page.close();
  }
  return written;
};

// ---------- Entry point ----------

const paths = process.argv.slice(2);
if (paths.length === 0) {
  console.error("usage: scene.mjs <scene.json>...");
  process.exit(2);
}
let failures = 0;
try {
  for (const path of paths) {
    const spec = JSON.parse(readFileSync(path, "utf8"));
    validate(spec, path);
    const base = join(dirname(path), basename(path, ".json"));
    const showcase = spec.style === "showcase";
    const svg = showcase ? renderShowcase(spec) : render(spec);
    writeFileSync(`${base}.svg`, svg);
    console.log(`OK    ${base}.svg`);
    for (const written of await exportRaster(svg, base, spec))
      console.log(`OK    ${written}`);
    const problems = showcase ? [] : lint(`${base}.svg`);
    problems.forEach((problem) => console.error(problem));
    failures += problems.length;
  }
} finally {
  await browser?.close();
}
if (failures > 0) process.exit(1);
