import { spawn, spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdtempSync,
  realpathSync,
  rmSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { extname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

import { installSeekHook, rememberAnimations } from "./seek_bridge.mjs";

const require = createRequire(import.meta.url);

export async function loadPlaywright() {
  try {
    return await import("playwright");
  } catch {
    const helperPath = resolve(
      new URL(
        "../../../scripts/load_playwright.js",
        import.meta.url,
      ).pathname.replace(/^\/([A-Za-z]:)/, "$1"),
    );
    if (existsSync(helperPath)) {
      return require(helperPath).loadPlaywright();
    }
    throw new Error(
      "playwright not found: run `npm ci` then `npx playwright install chromium` in the folder of this script (see references/engines.md, section 1)",
    );
  }
}

const STALL_LIMIT_MS = 45000; // far above the slowest honest frame
const CLOSE_LIMIT_MS = 5000;
const QUICK_STALL_MS = 10000; // enough for a page that draws quickly
const STALL_FACTOR = 20;
const MAX_RESTARTS = 3;
const FRAMES_PER_RESTART = 200;
// Without --disable-gpu-vsync and --disable-frame-rate-limit: no faster here, and
// captures then froze at random in long renders.
export const GPU_BASE_ARGS = [
  "--ignore-gpu-blocklist",
  "--enable-gpu-rasterization",
  "--enable-zero-copy",
  "--enable-webgl",
  "--enable-accelerated-2d-canvas",
  "--use-gl=angle",
  "--disable-background-timer-throttling",
  "--disable-renderer-backgrounding",
  "--font-render-hinting=none",
];

export const RESOLUTION_PRESETS = new Map([
  ["480p", { width: 854, height: 480 }],
  ["720p", { width: 1280, height: 720 }],
  ["1080p", { width: 1920, height: 1080 }],
  ["1440p", { width: 2560, height: 1440 }],
  ["2k", { width: 2560, height: 1440 }],
  ["2160p", { width: 3840, height: 2160 }],
  ["4k", { width: 3840, height: 2160 }],
  ["shorts", { width: 1080, height: 1920 }],
  ["1080p-vertical", { width: 1080, height: 1920 }],
  ["square", { width: 1080, height: 1080 }],
  ["portrait", { width: 1080, height: 1350 }],
  ["cinema", { width: 1920, height: 804 }],
  ["ultrawide", { width: 2560, height: 1080 }],
  ["4:3", { width: 1440, height: 1080 }],
  ["panoramic", { width: 1920, height: 360 }],
  ["16:3", { width: 1920, height: 360 }],
]);

export const ENCODING_PROFILES = new Map([
  [
    "web",
    {
      fps: 30,
      h264Crf: "23",
      vp9Crf: "30",
      vp9CpuUsed: "4",
      av1Crf: "32",
      av1Preset: "6",
      gopFactor: 2,
    },
  ],
  [
    "quality",
    {
      fps: 60,
      h264Crf: "16",
      vp9Crf: "24",
      vp9CpuUsed: "2",
      av1Crf: "26",
      av1Preset: "4",
      gopFactor: 2,
    },
  ],
  [
    "youtube",
    {
      fps: 60,
      h264Crf: "16",
      vp9Crf: "24",
      vp9CpuUsed: "2",
      av1Crf: "26",
      av1Preset: "4",
      gopFactor: 0.5,
      bFrames: "2",
    },
  ],
]);

// .mov keeps a transparent page transparent (ProRes 4444), to lay over footage.
const ALPHA_EXTENSION = ".mov";
const ALLOWED_EXTENSIONS = new Set([".webm", ".mp4", ALPHA_EXTENSION]);
const VALID_MODES = new Set(["auto", "ffmpeg", "record-video"]);
const VALID_CODECS = new Set(["auto", "h264", "vp9", "av1"]);
const NUMERIC_FLAGS = new Map([
  ["--width", "width"],
  ["--height", "height"],
  ["--fps", "fps"],
  ["--duration", "durationSec"],
  ["--scale", "scale"],
  ["--frames", "contactFrames"],
]);
const STRING_FLAGS = new Map([
  ["--mode", "mode"],
  ["--preset", "preset"],
  ["--profile", "profile"],
  ["--codec", "codec"],
  ["--contact-sheet", "contactSheet"],
]);
const BOOLEAN_FLAGS = new Set(["--lint"]);
const MAX_FONT_FAMILIES = 2;
const OVERFLOW_TOLERANCE_PX = 2;
const OVERLAP_TOLERANCE_PX = 4;

const DEFAULT_WIDTH = 1920;
const DEFAULT_HEIGHT = 1080;
const DEFAULT_DURATION_SEC = 5;
const DEFAULT_SCALE = 1;
const DEFAULT_CONTACT_FRAMES = 6;
const MIN_CONTACT_FRAMES = 2;
const MAX_CONTACT_FRAMES = 16;
const MAX_LISTED_FRAMES = 48;
const CONTACT_TILE_WIDTH = 420;
const CONTACT_GAP = 8;
const CONTACT_MAX_COLS = 3;
const MIN_SCALE = 1;
const MAX_SCALE = 4;
const MIN_GOP = 1;
const MS_PER_SECOND = 1000;
const RECORD_SETTLE_MS = 180;
const ZERO = 0;
const STEP_ONE = 1;
const NEXT_OFFSET = 1;
const EVEN_DIVISOR = 2;
const FIRST_INDEX = 0;
const SECOND_INDEX = 1;
const MAX_POSITIONALS = 2;
const ARGV_SCRIPT_INDEX = 1;
const CLI_ARGS_START = 2;
const EXIT_SUCCESS = 0;
const EXIT_FAILURE = 1;
const TIMESTAMP_DECIMALS = 2;
const USAGE =
  "Usage: node render_html_video.mjs <input.html> [output.webm|mp4|mov] [--contact-sheet sheet.png] [--lint] [--frames 6] [--preset 480p|720p|1080p|1440p|4k|shorts|square|portrait|cinema|ultrawide|4:3|16:3] [--profile web|quality|youtube] [--codec auto|h264|vp9|av1] [--width N] [--height N] [--fps 24|30|60] [--duration 5] [--scale 1..4] [--mode auto|ffmpeg|record-video]";

function isPositiveFinite(value) {
  return Number.isFinite(value) && value > ZERO;
}

function isEvenInteger(value) {
  return Number.isInteger(value) && value % EVEN_DIVISOR === ZERO;
}

function isMissingFlagValue(value) {
  return value === undefined || value.startsWith("--");
}

function parseFlagToken(argv, index, state) {
  const token = argv[index];
  if (state.seenFlags.has(token)) {
    return { error: `Duplicate flag: ${token}` };
  }
  state.seenFlags.add(token);
  if (BOOLEAN_FLAGS.has(token)) {
    state.options.lint = true;
    return { nextIndex: index };
  }
  const stringField = STRING_FLAGS.get(token);
  if (stringField) {
    const raw = argv[index + NEXT_OFFSET];
    if (isMissingFlagValue(raw)) {
      return { error: `${token} requires a value` };
    }
    state.options[stringField] =
      token === "--contact-sheet" ? raw : raw.toLowerCase();
    return { nextIndex: index + STEP_ONE };
  }
  const numericField = NUMERIC_FLAGS.get(token);
  if (!numericField) {
    return { error: `Unknown flag: ${token}` };
  }
  const raw = argv[index + NEXT_OFFSET];
  if (isMissingFlagValue(raw)) {
    return { error: `${token} requires a numeric value` };
  }
  state.options[numericField] = Number(raw);
  return { nextIndex: index + STEP_ONE };
}

function applyDefaults(options) {
  const preset = options.preset
    ? RESOLUTION_PRESETS.get(options.preset)
    : undefined;
  const profile = ENCODING_PROFILES.get(options.profile);
  options.width = options.width ?? preset?.width ?? DEFAULT_WIDTH;
  options.height = options.height ?? preset?.height ?? DEFAULT_HEIGHT;
  options.fps =
    options.fps ?? profile?.fps ?? ENCODING_PROFILES.get("quality").fps;
  return options;
}

export function parseOptions(argv) {
  const state = {
    seenFlags: new Set(),
    options: {
      inputPath: undefined,
      outputPath: undefined,
      preset: undefined,
      profile: "quality",
      codec: "auto",
      width: undefined,
      height: undefined,
      fps: undefined,
      durationSec: DEFAULT_DURATION_SEC,
      scale: DEFAULT_SCALE,
      contactSheet: undefined,
      contactFrames: DEFAULT_CONTACT_FRAMES,
      lint: false,
      mode: "auto",
      parseError: undefined,
    },
  };
  const positionals = [];
  for (let index = ZERO; index < argv.length; index += STEP_ONE) {
    const token = argv[index];
    if (token.startsWith("--")) {
      const parsed = parseFlagToken(argv, index, state);
      if (parsed.error) {
        state.options.parseError = parsed.error;
        return applyDefaults(state.options);
      }
      index = parsed.nextIndex;
      continue;
    }
    positionals.push(token);
  }
  if (positionals.length > MAX_POSITIONALS) {
    state.options.parseError = `Unexpected argument: ${positionals[MAX_POSITIONALS]}`;
    return applyDefaults(state.options);
  }
  state.options.inputPath = positionals[FIRST_INDEX];
  state.options.outputPath = positionals[SECOND_INDEX];
  return applyDefaults(state.options);
}

export function resolveFfmpegBinary(
  probeRunner = spawnSync,
  staticResolver = () => require("ffmpeg-static"),
) {
  const probe = probeRunner("ffmpeg", ["-version"], { stdio: "ignore" });
  if (!probe.error && probe.status === EXIT_SUCCESS) {
    return { binary: "ffmpeg" };
  }
  try {
    const staticPath = staticResolver();
    if (typeof staticPath === "string" && staticPath.length > ZERO) {
      const staticProbe = probeRunner(staticPath, ["-version"], {
        stdio: "ignore",
      });
      if (!staticProbe.error && staticProbe.status === EXIT_SUCCESS) {
        return { binary: staticPath };
      }
    }
  } catch {
    return { error: ensureFfmpegAvailable(probeRunner) };
  }
  return { error: ensureFfmpegAvailable(probeRunner) };
}

export function ensureFfmpegAvailable(probeRunner = spawnSync) {
  const probe = probeRunner("ffmpeg", ["-version"], { stdio: "ignore" });
  if (probe.error && probe.error.code === "ENOENT") {
    return "ffmpeg not found on PATH (install ffmpeg, run `npm ci --prefix .agents/skills/create-video/scripts`, or use --mode record-video for .webm).";
  }
  if (probe.error) {
    return `Failed to invoke ffmpeg: ${probe.error.message}`;
  }
  if (probe.status !== EXIT_SUCCESS) {
    return `ffmpeg probe exited unexpectedly (${probe.status ?? probe.signal ?? "unknown"}).`;
  }
  return undefined;
}

export function validateOptions(options) {
  if (options.parseError) {
    return options.parseError;
  }
  if (!options.inputPath || !existsSync(options.inputPath)) {
    return USAGE;
  }
  if (!options.outputPath && !options.contactSheet && !options.lint) {
    return USAGE;
  }
  if (
    options.contactSheet &&
    extname(options.contactSheet).toLowerCase() !== ".png"
  ) {
    return `--contact-sheet output must be a .png file (received "${options.contactSheet}")`;
  }
  if (
    !Number.isInteger(options.contactFrames) ||
    options.contactFrames < MIN_CONTACT_FRAMES ||
    options.contactFrames > MAX_CONTACT_FRAMES
  ) {
    return `--frames must be an integer between ${MIN_CONTACT_FRAMES} and ${MAX_CONTACT_FRAMES}`;
  }
  if (options.preset !== undefined && !RESOLUTION_PRESETS.has(options.preset)) {
    return `Invalid --preset "${options.preset}"; expected one of: ${[...RESOLUTION_PRESETS.keys()].join(", ")}`;
  }
  if (!ENCODING_PROFILES.has(options.profile)) {
    return `Invalid --profile "${options.profile}"; expected web, quality, or youtube`;
  }
  if (!VALID_CODECS.has(options.codec)) {
    return `Invalid --codec "${options.codec}"; expected auto, h264, vp9, or av1`;
  }
  if (options.outputPath) {
    const extension = extname(options.outputPath).toLowerCase();
    if (!ALLOWED_EXTENSIONS.has(extension)) {
      return `Output extension must be .webm, .mp4 or .mov (received "${extension || "none"}")`;
    }
    if (options.mode === "record-video" && extension !== ".webm") {
      return "--mode record-video only supports .webm output";
    }
  }
  if (!VALID_MODES.has(options.mode)) {
    return `Invalid --mode "${options.mode}"; expected auto, ffmpeg, or record-video`;
  }
  if (!isPositiveFinite(options.width) || !isPositiveFinite(options.height)) {
    return "--width and --height must be positive numbers";
  }
  if (!isEvenInteger(options.width) || !isEvenInteger(options.height)) {
    return "--width and --height must be even integers for yuv420p compatibility";
  }
  if (
    !isPositiveFinite(options.fps) ||
    !isPositiveFinite(options.durationSec)
  ) {
    return "--fps and --duration must be positive numbers";
  }
  if (
    !isPositiveFinite(options.scale) ||
    options.scale < MIN_SCALE ||
    options.scale > MAX_SCALE
  ) {
    return `--scale must be between ${MIN_SCALE} and ${MAX_SCALE}`;
  }
  return undefined;
}

function resolveCodec(outputPath, requestedCodec) {
  if (requestedCodec !== "auto") {
    return requestedCodec;
  }
  return extname(outputPath).toLowerCase() === ".webm" ? "vp9" : "h264";
}

export function buildFfmpegArgs(
  outputPath,
  fps,
  profileName = "quality",
  requestedCodec = "auto",
) {
  const profile =
    ENCODING_PROFILES.get(profileName) ?? ENCODING_PROFILES.get("quality");
  const codec = resolveCodec(outputPath, requestedCodec);
  const gop = String(Math.max(MIN_GOP, Math.round(fps * profile.gopFactor)));
  const isMp4 = extname(outputPath).toLowerCase() === ".mp4";
  if (extname(outputPath).toLowerCase() === ALPHA_EXTENSION) {
    return [
      "-y",
      "-f",
      "image2pipe",
      "-vcodec",
      "png",
      "-r",
      String(fps),
      "-i",
      "-",
      "-vf",
      "scale=out_color_matrix=bt709:out_range=tv,setparams=color_primaries=bt709:color_trc=bt709",
      "-colorspace",
      "bt709",
      "-an",
      "-c:v",
      "prores_ks",
      "-profile:v",
      "4444",
      "-pix_fmt",
      "yuva444p10le",
      outputPath,
    ];
  }
  const baseArgs = [
    "-y",
    "-f",
    "image2pipe",
    "-vcodec",
    "png",
    "-r",
    String(fps),
    "-i",
    "-",
    // Without this FFmpeg converts with BT.601 and HD players show other colours.
    "-vf",
    // setparams: FFmpeg 9 no longer writes the two -color_ flags by themselves.
    "scale=out_color_matrix=bt709:out_range=tv,setparams=color_primaries=bt709:color_trc=bt709",
    "-colorspace",
    "bt709",
    "-color_primaries",
    "bt709",
    "-color_trc",
    "bt709",
    "-color_range",
    "tv",
  ];
  const faststart = isMp4 ? ["-movflags", "+faststart"] : [];

  if (codec === "av1") {
    return [
      ...baseArgs,
      "-an",
      "-c:v",
      "libsvtav1",
      "-crf",
      profile.av1Crf,
      "-preset",
      profile.av1Preset,
      "-svtav1-params",
      "tune=0",
      "-g",
      gop,
      "-pix_fmt",
      "yuv420p",
      ...faststart,
      outputPath,
    ];
  }
  if (codec === "vp9") {
    return [
      ...baseArgs,
      "-an",
      "-c:v",
      "libvpx-vp9",
      "-crf",
      profile.vp9Crf,
      "-b:v",
      "0",
      "-deadline",
      "good",
      "-cpu-used",
      profile.vp9CpuUsed,
      "-row-mt",
      "1",
      "-g",
      gop,
      "-pix_fmt",
      "yuv420p",
      outputPath,
    ];
  }
  const bFrames = profile.bFrames ? ["-bf", profile.bFrames] : [];
  return [
    ...baseArgs,
    "-an",
    "-c:v",
    "libx264",
    "-crf",
    profile.h264Crf,
    "-preset",
    "slow",
    "-profile:v",
    "high",
    ...bFrames,
    "-g",
    gop,
    "-pix_fmt",
    "yuv420p",
    ...faststart,
    outputPath,
  ];
}

function waitForProcess(child) {
  return new Promise((done, fail) => {
    child.once("error", fail);
    child.once("close", (code) => {
      if (code === EXIT_SUCCESS) {
        done();
        return;
      }
      fail(new Error(`ffmpeg exited with code ${code}`));
    });
  });
}

function writeFrame(ffmpeg, buffer) {
  if (ffmpeg.stdin.destroyed || ffmpeg.exitCode !== null) {
    return Promise.reject(
      new Error("ffmpeg stdin closed before all frames were written"),
    );
  }
  if (ffmpeg.stdin.write(buffer)) {
    return Promise.resolve();
  }
  return new Promise((done, fail) => {
    const cleanup = () => {
      ffmpeg.stdin.off("drain", onDrain);
      ffmpeg.stdin.off("error", onFail);
      ffmpeg.off("close", onClose);
      ffmpeg.off("error", onFail);
    };
    const onDrain = () => {
      cleanup();
      done();
    };
    const onFail = (error) => {
      cleanup();
      fail(error);
    };
    const onClose = () => {
      cleanup();
      fail(new Error("ffmpeg exited while draining frame"));
    };
    ffmpeg.stdin.once("drain", onDrain);
    ffmpeg.stdin.once("error", onFail);
    ffmpeg.once("close", onClose);
    ffmpeg.once("error", onFail);
  });
}

function startFfmpeg(options, binary) {
  const args = buildFfmpegArgs(
    options.outputPath,
    options.fps,
    options.profile,
    options.codec,
  );
  const ffmpeg = spawn(binary, args, { stdio: ["pipe", "ignore", "pipe"] });
  ffmpeg.stdin.on("error", () => {});
  let stderr = "";
  ffmpeg.stderr.on("data", (chunk) => {
    stderr += chunk.toString();
  });
  const done = waitForProcess(ffmpeg);
  done.catch(() => {});
  return { ffmpeg, done, readStderr: () => stderr.trim() };
}

async function preparePage(page, inputPath) {
  const errors = [];
  page.on("pageerror", (error) => errors.push(error.message));
  await page.addInitScript(rememberAnimations);
  await page.goto(pathToFileURL(resolve(inputPath)).href, {
    waitUntil: "networkidle",
  });
  await page.evaluate(async () => {
    if (document.fonts && document.fonts.ready) {
      await document.fonts.ready;
    }
  });
  const { hook, error, warnings } = await page.evaluate(installSeekHook);
  // A page that its script did not finish building must not pass for a film.
  if (error || (hook !== "page" && errors.length > ZERO)) {
    throw new Error(
      errors.length > ZERO
        ? `The page failed to load: ${errors[FIRST_INDEX]}`
        : error,
    );
  }
  if (hook !== "page") {
    console.log(`TIME  the renderer moves ${hook}`);
    for (const warning of warnings) {
      console.warn(`WARN  ${warning}`);
    }
  }
}

async function warnIfDraft(page) {
  if (await page.evaluate(() => window.__videoDraft === true)) {
    console.warn(
      "WARN  the page uses estimated word times: it did not load the voice (voice.js), so this is a draft",
    );
  }
}

// PNG either way; the DevTools call trades file size for a faster encoder,
// but it cannot return a transparent background.
async function frameGrabber(page, omitBackground) {
  if (omitBackground) {
    return () => page.screenshot({ type: "png", omitBackground });
  }
  const session = await page.context().newCDPSession(page);
  return async () => {
    const { data } = await session.send("Page.captureScreenshot", {
      format: "png",
      optimizeForSpeed: true,
    });
    return Buffer.from(data, "base64");
  };
}

// Runs one step of the browser, or fails when it no longer answers.
export async function withLimit(step, limitMs) {
  let timer;
  try {
    return await Promise.race([
      step(),
      new Promise((_, fail) => {
        timer = setTimeout(
          () => fail(new Error("the browser stopped answering")),
          limitMs,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}

// A page draws any instant from its time alone, so a browser that freezes in a
// long render is replaced and the film goes on from the same frame.
export async function pipeFrames(
  open,
  write,
  { totalFrames, fps, limitMs = STALL_LIMIT_MS },
) {
  let session = await open();
  let restarts = 0;
  let slowest = 0;
  // A page whose whole picture is in its markup (no canvas, no video, no CSS
  // animation) says so: a frame with the same markup is not captured again.
  let markup;
  let png;
  const step = async (elapsedMs) => {
    const now = await session.show(elapsedMs);
    if (!png || now === null || now !== markup) {
      png = await session.grab();
      markup = now;
    }
  };
  try {
    for (let frame = ZERO; frame < totalFrames; frame += STEP_ONE) {
      const elapsedMs = (frame / fps) * MS_PER_SECOND;
      // The first frames tell how slow this page is; then a freeze shows sooner.
      const patience =
        frame < STALL_FACTOR
          ? limitMs
          : Math.min(limitMs, Math.max(QUICK_STALL_MS, slowest * STALL_FACTOR));
      const started = Date.now();
      try {
        await withLimit(() => step(elapsedMs), patience);
        slowest = Math.max(slowest, Date.now() - started);
      } catch (error) {
        restarts += 1;
        if (restarts > MAX_RESTARTS + frame / FRAMES_PER_RESTART) {
          throw error;
        }
        console.warn(
          `WARN  frame ${frame}: ${error.message}; browser restarted`,
        );
        await session.close();
        session = await open();
        png = undefined;
        await withLimit(() => step(elapsedMs), limitMs);
      }
      await write(png);
    }
  } finally {
    await session.close();
  }
}

async function openForFrames(options, chromium) {
  const browser = await chromium.launch({ args: GPU_BASE_ARGS });
  const close = () =>
    withLimit(() => browser.close(), CLOSE_LIMIT_MS).catch(() => {});
  try {
    const context = await browser.newContext({
      viewport: { width: options.width, height: options.height },
      deviceScaleFactor: options.scale,
    });
    const page = await context.newPage();
    await preparePage(page, options.inputPath);
    const alpha = extname(options.outputPath).toLowerCase() === ALPHA_EXTENSION;
    return {
      page,
      close,
      grab: await frameGrabber(page, alpha),
      show: (ms) =>
        page.evaluate(async (time) => {
          await window.__setVideoTime(time);
          return window.__videoMarkupOnly === true
            ? document.documentElement.outerHTML
            : null;
        }, ms),
    };
  } catch (error) {
    await close();
    throw error;
  }
}

async function renderViaFfmpeg(options, binary) {
  const { chromium } = await loadPlaywright();
  const totalFrames = Math.ceil(options.durationSec * options.fps);
  let encoder;
  const open = async () => {
    const session = await openForFrames(options, chromium);
    if (!encoder) {
      await warnIfDraft(session.page);
      encoder = startFfmpeg(options, binary);
    }
    return session;
  };
  try {
    await pipeFrames(open, (png) => writeFrame(encoder.ffmpeg, png), {
      totalFrames,
      fps: options.fps,
    });
    encoder.ffmpeg.stdin.end();
    await encoder.done;
    return { frames: totalFrames, mode: "ffmpeg" };
  } catch (error) {
    if (encoder) {
      encoder.ffmpeg.kill("SIGTERM");
      await encoder.done.catch(() => {});
    }
    const details = encoder ? encoder.readStderr() : "";
    throw new Error(details ? `${error.message}\n${details}` : error.message);
  }
}

async function renderViaRecordVideo(options) {
  const { chromium } = await loadPlaywright();
  const tempDir = mkdtempSync(join(tmpdir(), "pw-video-"));
  const durationMs = options.durationSec * MS_PER_SECOND;
  const browser = await chromium.launch({ args: GPU_BASE_ARGS });
  try {
    const context = await browser.newContext({
      viewport: { width: options.width, height: options.height },
      deviceScaleFactor: options.scale,
      recordVideo: {
        dir: tempDir,
        size: { width: options.width, height: options.height },
      },
    });
    const page = await context.newPage();
    await preparePage(page, options.inputPath);
    await warnIfDraft(page);
    const video = page.video();
    const frames = await page.evaluate(async (targetMs) => {
      const start = performance.now();
      let count = 0;
      await new Promise((done) => {
        const tick = (now) => {
          const elapsed = now - start;
          window.__setVideoTime(elapsed);
          count += 1;
          if (elapsed >= targetMs) {
            done();
            return;
          }
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      });
      return count;
    }, durationMs);
    await page.waitForTimeout(RECORD_SETTLE_MS);
    await context.close();
    copyFileSync(await video.path(), options.outputPath);
    return { frames, mode: "record-video" };
  } finally {
    await browser.close();
    rmSync(tempDir, { recursive: true, force: true });
  }
}

export function resolveRenderMode(options, ffmpegError) {
  if (options.mode === "record-video") {
    return { mode: "record-video" };
  }
  if (!ffmpegError) {
    return { mode: "ffmpeg" };
  }
  if (
    options.mode === "auto" &&
    extname(options.outputPath).toLowerCase() === ".webm"
  ) {
    return {
      mode: "record-video",
      warning: `${ffmpegError} Falling back to real-time Playwright recordVideo (paced with VSync; install FFmpeg for exact 30/60 FPS).`,
    };
  }
  return { error: ffmpegError };
}

async function renderContactSheet(options) {
  const { chromium } = await loadPlaywright();
  const browser = await chromium.launch({ args: GPU_BASE_ARGS });
  try {
    const page = await browser.newPage({
      viewport: { width: options.width, height: options.height },
      deviceScaleFactor: DEFAULT_SCALE,
    });
    await preparePage(page, options.inputPath);
    const totalMs = options.durationSec * MS_PER_SECOND;
    const listed = await page.evaluate(() => window.__videoCheckTimes);
    const tiles = [];
    const times = sheetTimes(options.contactFrames, totalMs, listed);
    if (listed?.length > MAX_LISTED_FRAMES) {
      console.warn(
        `WARN  the sheet shows ${times.length} of the ${listed.length} instants listed by the page`,
      );
    }
    for (const ms of times) {
      await page.evaluate((elapsed) => window.__setVideoTime(elapsed), ms);
      const png = await page.screenshot({ type: "png" });
      const label = `${(ms / MS_PER_SECOND).toFixed(TIMESTAMP_DECIMALS)}s`;
      tiles.push(
        `<figure><img src="data:image/png;base64,${png.toString("base64")}" /><figcaption>${label}</figcaption></figure>`,
      );
    }
    const cols = Math.min(CONTACT_MAX_COLS, tiles.length);
    const rows = Math.ceil(tiles.length / cols);
    const tileHeight = Math.round(
      (CONTACT_TILE_WIDTH * options.height) / options.width,
    );
    const sheetWidth =
      cols * CONTACT_TILE_WIDTH + (cols + STEP_ONE) * CONTACT_GAP;
    const sheetHeight = rows * tileHeight + (rows + STEP_ONE) * CONTACT_GAP;
    const sheetPage = await browser.newPage({
      viewport: { width: sheetWidth, height: sheetHeight },
    });
    await sheetPage.setContent(
      `<!doctype html><style>body{margin:0;background:#05070c;color:#f8fafc;font:700 13px system-ui;display:grid;grid-template-columns:repeat(${cols},${CONTACT_TILE_WIDTH}px);gap:${CONTACT_GAP}px;padding:${CONTACT_GAP}px}figure{margin:0;position:relative;width:${CONTACT_TILE_WIDTH}px;height:${tileHeight}px;overflow:hidden}img{width:100%;height:100%;display:block;border:1px solid #334155}figcaption{position:absolute;left:6px;bottom:6px;background:rgba(4,6,12,.84);padding:2px 7px;border-radius:3px}</style>${tiles.join("")}`,
    );
    await sheetPage.screenshot({ path: options.contactSheet });
    return tiles.length;
  } finally {
    await browser.close();
  }
}

export function getSafeZoneInsets(width, height) {
  const ratio = width / height;
  if (ratio < 0.7) {
    return {
      top: Math.round((height / 1920) * 220),
      bottom: Math.round((height / 1920) * 380),
      left: Math.round((width / 1080) * 80),
      right: Math.round((width / 1080) * 160),
    };
  }
  if (ratio <= 1.1) {
    return {
      top: Math.round((height / 1080) * 120),
      bottom: Math.round((height / 1080) * 120),
      left: Math.round((width / 1080) * 80),
      right: Math.round((width / 1080) * 80),
    };
  }
  return {
    top: Math.round((height / 1080) * 60),
    bottom: Math.round((height / 1080) * 120),
    left: Math.round((width / 1920) * 60),
    right: Math.round((width / 1920) * 60),
  };
}

export function getMinFontSizePx(width, height) {
  const ratio = width / height;
  if (ratio < 0.7) {
    return Math.max(16, Math.round((height / 1920) * 44));
  }
  return Math.max(12, Math.round((height / 1080) * 24));
}

function normalizePrimaryFont(fontFamily) {
  if (typeof fontFamily !== "string") {
    return "";
  }
  const primary = fontFamily.split(",")[FIRST_INDEX] ?? "";
  return primary.replace(/^["'\s]+|["'\s]+$/g, "").toLowerCase();
}

function isMonospaceFont(fontFamily) {
  return /mono|consolas|courier|fira code|jetbrains/i.test(fontFamily ?? "");
}

function rectsOverlap(a, b) {
  const overlapX = Math.min(a.right, b.right) - Math.max(a.left, b.left);
  const overlapY = Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top);
  return overlapX > OVERLAP_TOLERANCE_PX && overlapY > OVERLAP_TOLERANCE_PX;
}

export function lintFrameSnapshots(
  snapshots,
  { width, height, maxFontFamilies = MAX_FONT_FAMILIES },
) {
  const safe = getSafeZoneInsets(width, height);
  const minFont = getMinFontSizePx(width, height);
  const issues = [];
  const fontFamilies = new Set();

  for (const frame of snapshots) {
    const stamp = `${(frame.timeMs / MS_PER_SECOND).toFixed(TIMESTAMP_DECIMALS)}s`;
    const boxes = [];
    for (const el of frame.elements ?? []) {
      const label = (el.text ?? "").trim().slice(0, 32);
      const rect = el.rect;
      if (!rect || rect.width <= ZERO || rect.height <= ZERO) {
        continue;
      }
      if (!isMonospaceFont(el.fontFamily)) {
        const primary = normalizePrimaryFont(el.fontFamily);
        if (primary) {
          fontFamilies.add(primary);
        }
      }
      if (
        el.scrollWidth > el.clientWidth + OVERFLOW_TOLERANCE_PX ||
        el.scrollHeight >
          el.clientHeight + (el.leadingSpill ?? ZERO) + OVERFLOW_TOLERANCE_PX ||
        rect.left < -OVERFLOW_TOLERANCE_PX ||
        rect.top < -OVERFLOW_TOLERANCE_PX ||
        rect.right > width + OVERFLOW_TOLERANCE_PX ||
        rect.bottom > height + OVERFLOW_TOLERANCE_PX
      ) {
        issues.push(`[${stamp}] clipped/overflow text "${label}"`);
      }
      if (
        rect.top < safe.top ||
        rect.bottom > height - safe.bottom ||
        rect.left < safe.left ||
        rect.right > width - safe.right
      ) {
        issues.push(
          `[${stamp}] safe-zone violation for "${label}" (margins T:${safe.top} B:${safe.bottom} L:${safe.left} R:${safe.right})`,
        );
      }
      if (typeof el.fontSize === "number" && el.fontSize < minFont) {
        issues.push(
          `[${stamp}] font too small (${Math.round(el.fontSize)}px < ${minFont}px) for "${label}"`,
        );
      }
      boxes.push({ label, rects: el.textRects ?? [rect] });
    }
    for (let i = ZERO; i < boxes.length; i += STEP_ONE) {
      for (let j = i + STEP_ONE; j < boxes.length; j += STEP_ONE) {
        if (
          boxes[i].rects.some((a) =>
            boxes[j].rects.some((b) => rectsOverlap(a, b)),
          )
        ) {
          issues.push(
            `[${stamp}] overlapping text "${boxes[i].label}" and "${boxes[j].label}"`,
          );
        }
      }
    }
  }

  if (fontFamilies.size > maxFontFamilies) {
    issues.push(
      `font-family drift: ${fontFamilies.size} non-monospace families used (${[...fontFamilies].join(", ")}); lock to <= ${maxFontFamilies} across all scenes`,
    );
  }
  return {
    passed: issues.length === ZERO,
    issues,
    fontFamilies: [...fontFamilies],
  };
}

// Even samples miss short overlaps: a page can list the instants that matter,
// in milliseconds, in window.__videoCheckTimes.
export function lintTimes(count, totalMs, extra = []) {
  const even = Array.from(
    { length: count },
    (_, index) => (index / (count - STEP_ONE)) * totalMs,
  );
  const listed = (Array.isArray(extra) ? extra : []).filter(
    (ms) => Number.isFinite(ms) && ms >= ZERO && ms <= totalMs,
  );
  return [...new Set([...even, ...listed])].sort((a, b) => a - b);
}

// A sheet shows the listed instants when there are enough of them.
export function sheetTimes(count, totalMs, extra = []) {
  const listed = lintTimes(MIN_CONTACT_FRAMES, totalMs, extra).slice(0, -1);
  if (listed.length <= count) {
    return lintTimes(count, totalMs);
  }
  // A long film: spread the tiles over the listed instants.
  const step = Math.max(STEP_ONE, listed.length / MAX_LISTED_FRAMES);
  return Array.from(
    { length: Math.min(listed.length, MAX_LISTED_FRAMES) },
    (_, index) => listed[Math.floor(index * step)],
  );
}

async function runDomLint(options) {
  const { chromium } = await loadPlaywright();
  const browser = await chromium.launch({ args: GPU_BASE_ARGS });
  try {
    const page = await browser.newPage({
      viewport: { width: options.width, height: options.height },
      deviceScaleFactor: DEFAULT_SCALE,
    });
    await preparePage(page, options.inputPath);
    const totalMs = options.durationSec * MS_PER_SECOND;
    const snapshots = [];
    const listed = await page.evaluate(() => window.__videoCheckTimes);
    const times = lintTimes(options.contactFrames, totalMs, listed);
    for (const ms of times) {
      await page.evaluate((elapsed) => window.__setVideoTime(elapsed), ms);
      const elements = await page.evaluate(() => {
        const results = [];
        const isInline = (node) =>
          window.getComputedStyle(node).display === "inline";
        // Lines of an element's own text, cut to the line height: glyph boxes
        // are taller than tight lines, and would touch the next line.
        const textLines = (node) => {
          let block = node;
          while (block.parentElement && isInline(block)) {
            block = block.parentElement;
          }
          const scale = block.offsetHeight
            ? block.getBoundingClientRect().height / block.offsetHeight
            : 1;
          const lineHeight = Number.parseFloat(
            window.getComputedStyle(node).lineHeight,
          );
          const lines = [];
          let spill = 0;
          for (const child of node.childNodes) {
            if (child.nodeType !== Node.TEXT_NODE || !child.textContent.trim())
              continue;
            const range = document.createRange();
            range.selectNodeContents(child);
            for (const box of range.getClientRects()) {
              const extra = Number.isNaN(lineHeight)
                ? 0
                : Math.max(0, (box.height - lineHeight * scale) / 2);
              spill = Math.max(spill, extra / scale);
              lines.push({
                left: box.left,
                right: box.right,
                top: box.top + extra,
                bottom: box.bottom - extra,
              });
            }
          }
          return { lines, spill };
        };
        for (const node of document.querySelectorAll("body *")) {
          const style = window.getComputedStyle(node);
          if (
            style.display === "none" ||
            style.visibility === "hidden" ||
            Number.parseFloat(style.opacity) < 0.05 ||
            // Already read, on its way out of the frame.
            node.closest("[data-leaving]")
          ) {
            continue;
          }
          const directText = [...node.childNodes]
            .filter((child) => child.nodeType === Node.TEXT_NODE)
            .map((child) => child.textContent.trim())
            .join(" ")
            .trim();
          if (!directText) {
            continue;
          }
          const rect = node.getBoundingClientRect();
          const { lines, spill } = textLines(node);
          const inlineSpills = [...node.querySelectorAll("*")]
            .filter(isInline)
            .map((child) => textLines(child).spill);
          results.push({
            // One box is wrong for text that wraps around other elements.
            ...(lines.length > 0 && (isInline(node) || node.children.length > 0)
              ? { textRects: lines }
              : {}),
            // Visible glyphs past a tight line box are not cut.
            leadingSpill:
              style.overflowY === "visible"
                ? Math.ceil(Math.max(spill, ...inlineSpills))
                : 0,
            text: directText,
            rect: {
              left: rect.left,
              top: rect.top,
              right: rect.right,
              bottom: rect.bottom,
              width: rect.width,
              height: rect.height,
            },
            scrollWidth: node.scrollWidth,
            clientWidth: node.clientWidth,
            scrollHeight: node.scrollHeight,
            clientHeight: node.clientHeight,
            fontSize: Number.parseFloat(style.fontSize),
            fontFamily: style.fontFamily,
          });
        }
        return results;
      });
      snapshots.push({ timeMs: ms, elements });
    }
    const result = lintFrameSnapshots(snapshots, {
      width: options.width,
      height: options.height,
    });
    const lastMs = Math.max(ZERO, ...(Array.isArray(listed) ? listed : []));
    if (lastMs > totalMs) {
      result.passed = false;
      result.issues.push(
        `the page goes on after --duration ${options.durationSec}: use at least ${Math.ceil(lastMs / 100) / 10}`,
      );
    }
    return { ...result, checked: times.length };
  } finally {
    await browser.close();
  }
}

async function main(argv) {
  const options = parseOptions(argv);
  const validationError = validateOptions(options);
  if (validationError) {
    console.error(validationError);
    return EXIT_FAILURE;
  }
  let lintFailed = false;
  if (options.lint) {
    const lintResult = await runDomLint(options);
    if (!lintResult.passed) {
      for (const issue of lintResult.issues) {
        console.error(`LINT  ${issue}`);
      }
      if (!options.contactSheet) {
        return EXIT_FAILURE;
      }
      lintFailed = true;
    } else {
      console.log(
        `LINT  OK (${lintResult.checked} keyframes, fonts: ${lintResult.fontFamilies.join(", ") || "none"})`,
      );
    }
    if (!options.contactSheet && !options.outputPath) {
      return EXIT_SUCCESS;
    }
  }
  if (options.contactSheet) {
    const count = await renderContactSheet(options);
    console.log(`SHEET rendered ${count} keyframes -> ${options.contactSheet}`);
    if (lintFailed) {
      console.error("LINT  failed: fix the issues above, no video rendered");
      return EXIT_FAILURE;
    }
    if (!options.outputPath) {
      return EXIT_SUCCESS;
    }
  }
  const ffmpegLookup =
    options.mode === "record-video"
      ? { binary: undefined, error: undefined }
      : resolveFfmpegBinary();
  const resolved = resolveRenderMode(options, ffmpegLookup.error);
  if (resolved.error) {
    console.error(`ERROR ${resolved.error}`);
    return EXIT_FAILURE;
  }
  if (resolved.warning) {
    console.warn(`WARN  ${resolved.warning}`);
  }
  const result =
    resolved.mode === "ffmpeg"
      ? await renderViaFfmpeg(options, ffmpegLookup.binary)
      : await renderViaRecordVideo(options);
  console.log(
    `OK    rendered ${result.frames} frames (${result.mode}, ${options.width}x${options.height}@${options.fps}fps, ${options.profile}) -> ${options.outputPath}`,
  );
  return EXIT_SUCCESS;
}

if (
  process.argv[ARGV_SCRIPT_INDEX] &&
  import.meta.url ===
    pathToFileURL(realpathSync(process.argv[ARGV_SCRIPT_INDEX])).href
) {
  main(process.argv.slice(CLI_ARGS_START))
    .then((code) => process.exit(code))
    .catch((error) => {
      console.error(`ERROR ${error.message}`);
      process.exit(EXIT_FAILURE);
    });
}
