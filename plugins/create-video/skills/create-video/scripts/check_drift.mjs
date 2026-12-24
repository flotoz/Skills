import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, realpathSync, rmSync } from "node:fs";
import { basename, extname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { resolveFfmpegBinary } from "./render_html_video.mjs";

const BOARD_WIDTH = 1536;
const SHEET_HEIGHT = 864;
const DEFAULT_FRAMES = 4;
const MIN_FRAMES = 2;
const MAX_FRAMES = 6;
const END_MARGIN_SEC = 0.25;
const END_MARGIN_RATIO = 0.05;
const SECONDS_PER_MINUTE = 60;
const SECONDS_PER_HOUR = 3600;
const EXIT_SUCCESS = 0;
const EXIT_FAILURE = 1;
const VALUE_FLAGS = new Map([
  ["--sheet", "sheet"],
  ["--out-dir", "outDir"],
  ["--frames", "frames"],
]);

const USAGE =
  "Usage: node check_drift.mjs --sheet approved-sheet.png [--out-dir drift] [--frames 2..6] <clip> [<clip>...]";

function boardName(clip) {
  return `${basename(clip, extname(clip))}-drift.png`;
}

export function parseCliArgs(argv) {
  const options = { clips: [], outDir: "drift", frames: DEFAULT_FRAMES };
  for (let index = 0; index < argv.length; index += 1) {
    const token = argv[index];
    if (!token.startsWith("--")) {
      options.clips.push(token);
      continue;
    }
    const key = VALUE_FLAGS.get(token);
    if (!key) {
      return { error: `Unknown option ${token}\n${USAGE}` };
    }
    index += 1;
    const value = argv[index];
    if (!value || value.startsWith("--")) {
      return { error: `${token} requires a value\n${USAGE}` };
    }
    options[key] = key === "frames" ? Number(value) : value;
  }
  if (!options.sheet) {
    return { error: `--sheet is required\n${USAGE}` };
  }
  if (options.clips.length === 0) {
    return { error: `At least one clip is required\n${USAGE}` };
  }
  if (
    !Number.isInteger(options.frames) ||
    options.frames < MIN_FRAMES ||
    options.frames > MAX_FRAMES
  ) {
    return {
      error: `--frames must be an integer between ${MIN_FRAMES} and ${MAX_FRAMES}`,
    };
  }
  const names = new Set(
    options.clips.map((clip) => boardName(clip).toLowerCase()),
  );
  if (names.size !== options.clips.length) {
    return {
      error: "Two clips would write the same board; give them distinct names",
    };
  }
  return options;
}

// Prefers the last "time=" of a video-only pass: the container duration also
// counts audio that can outlast the picture.
export function parseDurationSec(ffmpegOutput) {
  const match =
    [...ffmpegOutput.matchAll(/time=(\d+):(\d+):(\d+(?:\.\d+)?)/g)].at(-1) ??
    /Duration: (\d+):(\d+):(\d+(?:\.\d+)?)/.exec(ffmpegOutput);
  if (!match) {
    return undefined;
  }
  const [, hours, minutes, seconds] = match.map(Number);
  return hours * SECONDS_PER_HOUR + minutes * SECONDS_PER_MINUTE + seconds;
}

// Stops short of the end: containers often outlast their last video frame.
export function sampleTimes(durationSec, count) {
  const margin = Math.max(END_MARGIN_SEC, durationSec * END_MARGIN_RATIO);
  const last = Math.max(0, durationSec - margin);
  return Array.from({ length: count }, (_, index) =>
    Number(((last * index) / (count - 1)).toFixed(2)),
  );
}

export function buildBoardArgs(sheet, clip, output, times) {
  const cellWidth = Math.floor(BOARD_WIDTH / times.length / 2) * 2;
  const cells = times.map(
    (_, index) =>
      `[${index + 1}:v]scale=${cellWidth}:-2,setsar=1,format=rgb24[f${index}]`,
  );
  const labels = times.map((_, index) => `[f${index}]`).join("");
  const filter = [
    `[0:v]scale=${BOARD_WIDTH}:${SHEET_HEIGHT}:force_original_aspect_ratio=decrease,pad=${BOARD_WIDTH}:${SHEET_HEIGHT}:(ow-iw)/2:(oh-ih)/2,setsar=1,format=rgb24[sheet]`,
    ...cells,
    `${labels}hstack=inputs=${times.length},pad=${BOARD_WIDTH}:ih:(ow-iw)/2:0[row]`,
    "[sheet][row]vstack=inputs=2[board]",
  ].join(";");
  return [
    "-y",
    "-v",
    "error",
    "-i",
    sheet,
    ...times.flatMap((time) => ["-ss", String(time), "-i", clip]),
    "-filter_complex",
    filter,
    "-map",
    "[board]",
    "-frames:v",
    "1",
    output,
  ];
}

function writeBoard(binary, sheet, clip, output, frames) {
  const pass = spawnSync(
    binary,
    ["-hide_banner", "-i", clip].concat([
      "-map",
      "0:v:0",
      "-c",
      "copy",
      "-f",
      "null",
      "-",
    ]),
    { encoding: "utf8" },
  );
  const duration = parseDurationSec(pass.stderr ?? "");
  if (pass.status !== 0 || !duration) {
    return { error: "cannot read its video duration" };
  }
  const times = sampleTimes(duration, frames);
  rmSync(output, { force: true });
  const run = spawnSync(binary, buildBoardArgs(sheet, clip, output, times), {
    encoding: "utf8",
  });
  if (run.status !== 0 || !existsSync(output)) {
    return { error: (run.stderr ?? "").trim() || "ffmpeg wrote no board" };
  }
  return { times };
}

export function runCli(argv) {
  const options = parseCliArgs(argv);
  if (options.error) {
    console.error(options.error);
    return EXIT_FAILURE;
  }
  const missing = [options.sheet, ...options.clips].filter(
    (path) => !existsSync(path),
  );
  if (missing.length > 0) {
    console.error(`File not found: ${missing.join(", ")}`);
    return EXIT_FAILURE;
  }
  const outDir = resolve(options.outDir);
  const inputs = new Set(
    [options.sheet, ...options.clips].map((path) =>
      resolve(path).toLowerCase(),
    ),
  );
  const clash = options.clips
    .map((clip) => join(outDir, boardName(clip)))
    .find((output) => inputs.has(output.toLowerCase()));
  if (clash) {
    console.error(
      `Board would overwrite an input: ${clash}. Choose another --out-dir`,
    );
    return EXIT_FAILURE;
  }
  const { binary, error } = resolveFfmpegBinary();
  if (!binary) {
    console.error(error);
    return EXIT_FAILURE;
  }
  mkdirSync(outDir, { recursive: true });
  let exitCode = EXIT_SUCCESS;
  for (const clip of options.clips) {
    const output = join(outDir, boardName(clip));
    const result = writeBoard(
      binary,
      resolve(options.sheet),
      resolve(clip),
      output,
      options.frames,
    );
    if (result.error) {
      console.error(`FAIL  ${clip}: ${result.error}`);
      exitCode = EXIT_FAILURE;
    } else {
      console.log(
        `BOARD ${output} (sheet on top; ${clip} at ${result.times.join("s, ")}s)`,
      );
    }
  }
  return exitCode;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
) {
  process.exit(runCli(process.argv.slice(2)));
}
