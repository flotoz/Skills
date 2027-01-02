#!/usr/bin/env node
// Renders up to three thumbnails to compare, and a sheet that shows them at the
// size of a phone list, with the duration badge of the player.
import {
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { loadPlaywright } from "./render_html_video.mjs";

const USAGE =
  "Usage: node make_thumbnails.mjs <thumbnails.json> <output-folder>";
const TEMPLATE = fileURLToPath(
  new URL("../templates/thumbnail.html", import.meta.url),
);
// Laid out on the first size, written at three times that: 3840x2160 or 2160x3840.
const SIZES = { youtube: [1280, 720], shorts: [720, 1280] };
const SCALE = 3;
const LAYOUTS = ["picture", "figure", "compare"];
const MAX_VARIANTS = 3;
const MAX_WORDS = 5;
const SMALL_WIDTH = 168; // about the width of a suggested video
const MIN_SMALL_PX = 9;

const wordsOf = (text = "") => text.match(/[\p{L}\d]+/gu) ?? [];
const need = (ok, message) => {
  if (!ok) {
    throw new Error(message);
  }
};

const textOf = (variant) =>
  variant.layout === "compare"
    ? variant.sides.map((side) => side.label).join(" ")
    : variant.text;

export function checkThumbnails(spec, dir) {
  const warnings = [];
  need(SIZES[(spec.format ??= "youtube")], `"format" is youtube or shorts`);
  need(spec.title?.trim(), '"title" is missing: the words must not repeat it');
  need(
    spec.variants?.length && spec.variants.length <= MAX_VARIANTS,
    `"variants" holds 1 to ${MAX_VARIANTS} thumbnails`,
  );
  spec.variants.forEach((variant, i) => {
    const name = `variant ${i + 1}`;
    need(
      LAYOUTS.includes(variant.layout),
      `${name}: "layout" is one of ${LAYOUTS.join(", ")}`,
    );
    if (variant.layout === "compare") {
      need(
        variant.sides?.length === 2 &&
          variant.sides.every((side) => side.label && (side.src || side.value)),
        `${name}: "sides" holds two sides, each with a "label" and a "src" or a "value"`,
      );
    } else {
      need(variant.text?.trim(), `${name}: "text" is empty`);
    }
    need(
      variant.layout !== "figure" || variant.value,
      `${name}: "value" is missing`,
    );
    need(
      variant.layout !== "picture" || variant.src,
      `${name}: "src" is missing: a picture of the subject`,
    );
    for (const part of [variant, ...(variant.sides ?? [])]) {
      if (part.src) {
        need(
          existsSync(resolve(dir, part.src)),
          `${name}: picture not found: ${part.src}`,
        );
        need(
          part.credit ?? variant.credit,
          `${name}: "${part.src}" needs a "credit" (author, licence)`,
        );
      }
    }
    const words = wordsOf(textOf(variant));
    if (words.length > MAX_WORDS) {
      warnings.push(
        `${name}: ${words.length} words, keep ${MAX_WORDS} at most`,
      );
    }
    const title = new Set(wordsOf((variant.title ?? spec.title).toLowerCase()));
    const long = words.map((w) => w.toLowerCase()).filter((w) => w.length > 3);
    if (long.length > 1 && long.every((word) => title.has(word))) {
      warnings.push(`${name}: its words repeat the title, say something else`);
    }
  });
  if (
    spec.variants.length > 1 &&
    new Set(spec.variants.map((v) => `${v.layout} ${v.src ?? ""}`)).size === 1
  ) {
    warnings.push(
      "the variants show the same thing: a test needs different ideas, not other words",
    );
  }
  return warnings;
}

function toPage(spec, variant, dir) {
  const url = (part) =>
    part.src
      ? { ...part, src: pathToFileURL(resolve(dir, part.src)).href }
      : part;
  return {
    ...url(variant),
    theme: { ...spec.theme, ...variant.theme },
    ...(variant.sides ? { sides: variant.sides.map(url) } : {}),
  };
}

// Words too small for a phone, out of the frame, or under the duration badge. The
// badge keeps its size: on a small thumbnail it hides a quarter of the width.
function inspectPage(badge) {
  const all = [...document.querySelectorAll(".fit")].map((node) => {
    const range = document.createRange();
    range.selectNodeContents(node);
    const box = range.getBoundingClientRect();
    return {
      text: node.textContent,
      size: Number.parseFloat(getComputedStyle(node).fontSize),
      outside:
        box.left < 0 ||
        box.top < 0 ||
        box.right > innerWidth ||
        box.bottom > innerHeight,
      badge:
        badge &&
        [...range.getClientRects()].some(
          (r) => r.right > innerWidth * 0.73 && r.bottom > innerHeight * 0.78,
        ),
    };
  });
  const broken = [...document.images]
    .filter((image) => !image.naturalWidth)
    .map((image) => image.src);
  return { all, broken };
}

async function render(spec, dir, out) {
  const [width, height] = SIZES[spec.format];
  const { chromium } = await loadPlaywright();
  const browser = await chromium.launch();
  const errors = [];
  const files = [];
  try {
    for (const [i, variant] of spec.variants.entries()) {
      const page = await browser.newPage({
        viewport: { width, height },
        deviceScaleFactor: SCALE,
      });
      await page.addInitScript(
        (data) => (window.THUMB = data),
        toPage(spec, variant, dir),
      );
      await page.goto(pathToFileURL(TEMPLATE).href, { waitUntil: "load" });
      await page.evaluate(() => window.__ready);
      const { all, broken } = await page.evaluate(
        inspectPage,
        spec.format === "youtube",
      );
      const name = `thumbnail-${"abc"[i]}`;
      broken.forEach((src) =>
        errors.push(`${name}: picture not readable: ${src}`),
      );
      for (const { text, size, outside, badge } of all) {
        if (outside) {
          errors.push(`${name}: "${text}" leaves the frame`);
        }
        if (badge) {
          errors.push(`${name}: "${text}" is under the duration badge`);
        }
        const small = (size * SMALL_WIDTH) / width;
        if (small < MIN_SMALL_PX) {
          errors.push(
            `${name}: "${text}" is too small in a list, use fewer words`,
          );
        }
      }
      const file = join(out, `${name}.png`);
      await page.screenshot({ path: file });
      files.push(file);
      await page.close();
    }
    await sheet(browser, files, spec, join(out, "thumbnails-sheet.png"));
  } finally {
    await browser.close();
  }
  return { errors, files };
}

async function sheet(browser, files, spec, path) {
  const [w, h] = SIZES[spec.format];
  const large = spec.format === "youtube" ? 480 : 270;
  const image = (file, width) =>
    `<figure style="width:${width}px;height:${Math.round((width * h) / w)}px"><img src="data:image/png;base64,${readFileSync(file).toString("base64")}">${spec.format === "youtube" ? `<i>${spec.duration ?? "10:24"}</i>` : ""}</figure>`;
  const row = (width) =>
    `<div>${files.map((file) => image(file, width)).join("")}</div>`;
  const page = await browser.newPage({
    viewport: { width: files.length * (large + 24) + 24, height: 200 },
    deviceScaleFactor: 2,
  });
  await page.setContent(
    `<!doctype html><style>body{margin:0;padding:12px;background:#fff}div{display:flex}figure{position:relative;margin:12px}img{width:100%;height:100%;border-radius:8px}i{position:absolute;right:5px;bottom:5px;padding:1px 4px;border-radius:4px;background:#000c;color:#fff;font:500 12px system-ui}</style>${row(large)}${row(SMALL_WIDTH)}`,
  );
  await page.screenshot({ path, fullPage: true });
}

export async function main(argv) {
  const [input, out] = argv;
  if (argv.length !== 2) {
    console.error(USAGE);
    return 1;
  }
  try {
    need(existsSync(input), `file not found: ${input}`);
    const spec = JSON.parse(readFileSync(input, "utf8").replace(/^\uFEFF/, ""));
    const dir = dirname(resolve(input));
    checkThumbnails(spec, dir).forEach((text) => console.log(`WARN  ${text}`));
    mkdirSync(out, { recursive: true });
    const { errors, files } = await render(spec, dir, out);
    const credits = spec.variants
      .flatMap((v) => [v.credit, ...(v.sides ?? []).map((side) => side.credit)])
      .filter(Boolean);
    if (credits.length) {
      writeFileSync(
        join(out, "thumbnail-credits.txt"),
        `${[...new Set(credits)].join("\n")}\n`,
      );
    }
    errors.forEach((text) => console.log(`ERROR ${text}`));
    console.log(
      `${errors.length ? "FAILED" : "OK"} ${files.length} thumbnail(s) and thumbnails-sheet.png -> ${out}`,
    );
    return errors.length ? 1 : 0;
  } catch (error) {
    console.error(`FAIL  ${error.message}`);
    return 1;
  }
}

if (
  process.argv[1] &&
  realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
) {
  process.exitCode = await main(process.argv.slice(2));
}
