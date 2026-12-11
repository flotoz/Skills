#!/usr/bin/env node
// Record a browser session as a WebM video at a human pace: a JSON spec lists the
// steps (go to a page, click, type, scroll, show a chapter or a caption), and Playwright
// plays them in Chromium with GPU rasterisation on. Playwright's screencast writes a VP9
// WebM with a seek index, draws the cursor moving from one action to the next, and shows
// the chapters and captions. The spec is the source; the video is written next to it.
// Usage: node record.mjs <recording.json>...
// Needs: npm ci --prefix .agents/skills/illustrate-it/scripts and npx --prefix … playwright install chromium
import { readFileSync, statSync } from "node:fs";
import { basename, dirname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

const PACES = { slow: 1.5, human: 1, brisk: 0.7 };
const TYPE_DELAY_MS = 90; // a steady typist: about 11 characters a second
const STEP_PAUSE_MS = 700; // time to see the result of a step before the next one
const START_PAUSE_MS = 1000;
const END_PAUSE_MS = 1500;
const ACTION_HINT_MS = 600; // how long the cursor and the target highlight stay after an action
const SCROLL_STEP_PX = 120;
const SCROLL_STEP_MS = 60;
const CHAPTER_MS = 2000;
const CAPTION_MS = 2500;
const FPS = 25;
const MAX_STEPS = 40;
const DEFAULT_VIEWPORT = { width: 1280, height: 720 };
const ACTIONS = {
  goto: ["url"],
  click: ["selector"],
  hover: ["selector"],
  type: ["selector", "text"],
  press: ["key"],
  select: ["selector", "value"],
  scroll: ["by"],
  wait: [],
  chapter: ["title"],
  caption: ["text"],
};
// Rasterise on the GPU even where Chromium blocks it by default, so motion stays smooth in the video.
const GPU_ARGS = [
  "--ignore-gpu-blocklist",
  "--enable-gpu-rasterization",
  "--enable-zero-copy",
];
const CAPTION_STYLE =
  "position:fixed;left:50%;bottom:32px;transform:translateX(-50%);max-width:80%;padding:12px 20px;border-radius:10px;" +
  "background:rgba(13,17,23,.88);color:#fff;font:600 18px -apple-system,'Segoe UI',Helvetica,Arial,sans-serif";

const validate = (spec, path) => {
  const fail = (message) => {
    throw new Error(`${path}: ${message}`);
  };
  if (!spec.title || !spec.description)
    fail("title and description (what the video shows) are required");
  if (!spec.url)
    fail(
      "url is required: an http(s) address, or a file path relative to the spec",
    );
  if (spec.pace && !PACES[spec.pace])
    fail(`pace must be one of ${Object.keys(PACES).join(", ")}`);
  if (!Array.isArray(spec.steps) || spec.steps.length === 0)
    fail("steps is required");
  if (spec.steps.length > MAX_STEPS)
    fail(
      `at most ${MAX_STEPS} steps: split the video, nobody watches a long one`,
    );
  spec.steps.forEach((step, index) => {
    const needed = ACTIONS[step.action];
    if (!needed)
      fail(
        `step ${index + 1}: action must be one of ${Object.keys(ACTIONS).join(", ")}`,
      );
    for (const field of needed)
      if (step[field] === undefined)
        fail(`step ${index + 1} (${step.action}): ${field} is required`);
  });
};

const resolveUrl = (url, specPath) =>
  /^(https?|file):/.test(url)
    ? url
    : pathToFileURL(resolve(dirname(specPath), url)).href;

const escapeHtml = (text) =>
  String(text)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;");

const play = async (page, step, pace, specPath) => {
  const target = step.selector && page.locator(step.selector).first();
  switch (step.action) {
    case "goto":
      await page.goto(resolveUrl(step.url, specPath));
      break;
    case "hover":
      await target.hover();
      break;
    case "click":
      await target.click({ delay: 80 });
      break;
    case "type":
      await target.click();
      await target.pressSequentially(String(step.text), {
        delay: TYPE_DELAY_MS * pace,
      });
      break;
    case "press":
      await page.keyboard.press(step.key);
      break;
    case "select":
      await target.selectOption(String(step.value));
      break;
    case "scroll":
      for (let done = 0; done < Math.abs(step.by); done += SCROLL_STEP_PX) {
        await page.mouse.wheel(
          0,
          Math.sign(step.by) *
            Math.min(SCROLL_STEP_PX, Math.abs(step.by) - done),
        );
        await page.waitForTimeout(SCROLL_STEP_MS * pace);
      }
      break;
    case "wait":
      if (step.selector) await target.waitFor();
      else await page.waitForTimeout(step.ms ?? STEP_PAUSE_MS);
      break;
    // showChapter and showOverlay resolve once their duration has elapsed: no extra wait.
    case "chapter":
      await page.screencast.showChapter(String(step.title), {
        description: step.description,
        duration: (step.ms ?? CHAPTER_MS) * pace,
      });
      break;
    case "caption":
      await page.screencast.showOverlay(
        `<div style="${CAPTION_STYLE}">${escapeHtml(step.text)}</div>`,
        { duration: (step.ms ?? CAPTION_MS) * pace },
      );
      break;
  }
};

const record = async (chromium, path) => {
  const spec = JSON.parse(readFileSync(path, "utf8"));
  validate(spec, path);
  const pace = PACES[spec.pace ?? "human"];
  const viewport = spec.viewport ?? DEFAULT_VIEWPORT;
  const output = join(dirname(path), `${basename(path, ".json")}.webm`);
  const browser = await chromium.launch({ args: GPU_ARGS });
  try {
    const page = await browser.newPage({ viewport });
    await page.goto(resolveUrl(spec.url, path));
    await page.screencast.start({ path: output, size: viewport, fps: FPS });
    await page.screencast.showActions({
      cursor: "pointer",
      duration: ACTION_HINT_MS * pace,
    });
    await page.waitForTimeout(START_PAUSE_MS * pace);
    for (const step of spec.steps) {
      await play(page, step, pace, path);
      await page.waitForTimeout(STEP_PAUSE_MS * pace);
    }
    await page.waitForTimeout(END_PAUSE_MS * pace);
    await page.screencast.stop();
  } finally {
    await browser.close();
  }
  return output;
};

const paths = process.argv.slice(2);
if (paths.length === 0) {
  console.error("usage: record.mjs <recording.json>...");
  process.exit(2);
}
let chromium;
try {
  ({ chromium } = await import("playwright"));
} catch {
  console.error(
    "playwright is missing: run npm ci --prefix .agents/skills/illustrate-it/scripts",
  );
  process.exit(2);
}
for (const path of paths) {
  const output = await record(chromium, path);
  console.log(
    `OK    ${output} (${Math.round(statSync(output).size / 1024)} KB)`,
  );
}
