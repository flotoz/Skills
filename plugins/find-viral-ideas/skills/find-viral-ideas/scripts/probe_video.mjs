#!/usr/bin/env node
// Measures a local video and draws two contact sheets, so that an agent can look at it.
//
//   node probe_video.mjs <video> --out <folder>
//
// Prints size, length, first cut, black, little or no motion, silence and loudness. Writes, in a new
// subfolder of --out, opening.png (one frame every half second, first 3 s) and overview.png
// (up to 12 frames over the whole length). It never replaces a file.
// Needs ffmpeg and ffprobe on the PATH. The video is only read; nothing is sent.
// Exit code: 0 when done, 1 when a tool is missing or the file unreadable, 2 on bad usage.
import { spawnSync } from "node:child_process";
import { existsSync, mkdirSync, mkdtempSync, realpathSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

function run(tool, args) {
  const { status, stdout, stderr, error } = spawnSync(tool, args, {
    encoding: "utf8",
    maxBuffer: 256 * 1024 * 1024,
  });
  if (error?.code === "ENOENT")
    throw new Error(`${tool} is missing: install FFmpeg, or send captures.`);
  if (error) throw error;
  if (status !== 0)
    throw new Error(`${tool} failed: ${stderr.trim().split("\n").at(-1)}`);
  return { stdout, stderr };
}

const numbers = (text, pattern) =>
  [...text.matchAll(pattern)].map((match) => match.slice(1).map(Number));

// silencedetect sees only the sound that exists: a track that stops early is silent too.
function withMuteEnd(silence, soundEnd, duration) {
  if (soundEnd === null || duration - soundEnd < 0.4) return silence;
  const last = silence.at(-1);
  return last && last[1] >= soundEnd - 0.2
    ? [...silence.slice(0, -1), [last[0], duration]]
    : [...silence, [soundEnd, duration]];
}

// The same for a track that starts after the picture.
function withMuteStart(silence, soundStart) {
  if (soundStart < 0.4) return silence;
  const [first, ...rest] = silence;
  return first && first[0] <= soundStart + 0.2
    ? [[0, first[1]], ...rest]
    : [[0, soundStart], ...silence];
}

// MKV and WebM give the length of a stream only in a tag: 00:00:03.000000000.
export function streamLength({ duration, tags = {} }) {
  if (duration) return Number(duration);
  const tag = Object.keys(tags).find((name) => /^duration/i.test(name));
  return tag
    ? tags[tag].split(":").reduce((sum, part) => sum * 60 + Number(part), 0)
    : undefined;
}

// Reads the log lines of the blackdetect, silencedetect, ebur128 and showinfo filters.
export function parseLog(log, duration, soundStart = 0) {
  const frozen = numbers(log, /freeze_start: ([\d.]+)/g).flat();
  const moving = numbers(log, /freeze_end: ([\d.]+)/g).flat();
  const starts = numbers(log, /silence_start: (-?[\d.]+)/g).flat();
  const ends = numbers(log, /silence_end: (-?[\d.]+)/g).flat();
  // ebur128 logs the time it has reached: the last one is the end of the sound.
  const soundEnd =
    numbers(log, / t: *([\d.]+) /g)
      .flat()
      .at(-1) ?? null;
  const loudness = log.match(/Integrated loudness:\s+I:\s+(-?[\d.]+) LUFS/);
  return {
    cuts: numbers(log, /showinfo.*? pts_time:([\d.]+)/g).flat(),
    black: numbers(log, /black_start:([\d.]+) black_end:([\d.]+)/g),
    frozen: frozen.map((start, i) => [start, moving[i] ?? duration]),
    silence: withMuteStart(
      withMuteEnd(
        starts.map((start, i) => [Math.max(0, start), ends[i] ?? duration]),
        soundEnd,
        duration,
      ),
      soundStart,
    ),
    soundEnd,
    loudness: loudness ? Number(loudness[1]) : null,
  };
}

const seconds = (value) => `${value.toFixed(1)} s`;
const ranges = (list) =>
  list
    .map(([start, end]) => `${seconds(start)} to ${seconds(end)}`)
    .join(", ") || "none";

export function report({ width, height, fps, duration, audio, measures }) {
  const { cuts, black, frozen, silence, soundEnd, loudness } = measures;
  const early = cuts.filter((time) => time <= 3).length;
  const shape =
    width === height ? "square" : width < height ? "vertical" : "horizontal";
  return [
    `Picture: ${width}x${height} (${shape}, ${(width / height).toFixed(2)}:1), ${fps.toFixed(0)} fps`,
    `Length: ${seconds(duration)}${soundEnd - duration > 0.5 ? `, but the sound lasts ${seconds(soundEnd)}` : ""}`,
    `Cuts: ${cuts.length} found, ${early} in the first 3 s, first at ${cuts.length ? seconds(cuts[0]) : "none"} (hard cuts only)`,
    `Black: ${ranges(black)}`,
    `Little or no motion (1 s or more): ${ranges(frozen)}`,
    audio
      ? `Silence: ${ranges(silence)}`
      : "Sound: no audio track, the video is mute",
    ...(audio
      ? [
          `Loudness: ${loudness === null || loudness <= -70 ? "too quiet to measure" : `${loudness} LUFS`}`,
        ]
      : []),
  ].join("\n");
}

export function probe(file, out) {
  const { streams, format } = JSON.parse(
    run("ffprobe", [
      "-v",
      "error",
      "-show_streams",
      "-show_format",
      "-of",
      "json",
      file,
    ]).stdout,
  );
  const video = streams.find(
    ({ codec_type, disposition }) =>
      codec_type === "video" && !disposition?.attached_pic,
  );
  // The picture's own length: the sound can last longer, and the container counts both.
  const duration = video && (streamLength(video) || Number(format.duration));
  if (!video || !(duration > 0)) throw new Error("no video in this file");
  const audio = streams.find(({ codec_type }) => codec_type === "audio");
  const soundStart =
    Number(audio?.start_time || 0) - Number(video.start_time || 0);
  const rotation = Math.abs(
    Number(
      video.side_data_list?.find((data) => "rotation" in data)?.rotation ?? 0,
    ),
  );
  const turned = rotation % 180 === 90;
  const [top, bottom] = video.avg_frame_rate.split("/").map(Number);
  const stream = `0:${video.index}`;

  // -nostdin: a file name can never answer a prompt. "file:" keeps it from being read as an option or URL.
  const base = ["-hide_banner", "-nostdin", "-n", "-i", file];
  const { stderr } = run("ffmpeg", [
    ...base,
    "-map",
    stream,
    "-vf",
    "scale=320:-2,freezedetect=n=-70dB:d=1,blackdetect=d=0.1,select='gt(scene,0.3)',showinfo",
    ...(audio
      ? ["-map", "0:a:0", "-af", "silencedetect=n=-45dB:d=0.4,ebur128"]
      : []),
    "-f",
    "null",
    "-",
  ]);

  mkdirSync(out, { recursive: true });
  const folder = mkdtempSync(join(out, "probe-"));
  const sheet = (name, filter) => {
    const path = join(folder, name);
    run("ffmpeg", [
      ...base,
      "-map",
      stream,
      "-vf",
      filter,
      "-frames:v",
      "1",
      "-update",
      "1",
      path,
    ]);
    if (!existsSync(path)) throw new Error(`${name} was not written`);
    return path;
  };
  const cell =
    "scale=300:300:force_original_aspect_ratio=decrease,pad=300:300:-1:-1:gray";
  const sheets = [
    sheet(
      "opening.png",
      `fps=2:round=up,trim=end=3,${cell},tile=6x1:color=magenta`,
    ),
    sheet(
      "overview.png",
      `fps=${12 / duration}:round=up,${cell},tile=6x2:color=magenta`,
    ),
  ];
  return {
    width: turned ? video.height : video.width,
    height: turned ? video.width : video.height,
    fps: bottom ? top / bottom : 0,
    duration,
    audio: Boolean(audio),
    measures: parseLog(stderr, duration, soundStart),
    sheets,
  };
}

function main() {
  const args = process.argv.slice(2);
  const at = args.indexOf("--out");
  const out = at >= 0 ? args.splice(at, 2)[1] : undefined;
  if (args.length !== 1 || !out) {
    console.error("Usage: node probe_video.mjs <video> --out <folder>");
    process.exitCode = 2;
    return;
  }
  try {
    if (!existsSync(args[0])) throw new Error(`file not found: ${args[0]}`);
    const result = probe(`file:${resolve(args[0])}`, resolve(out));
    console.log(report(result));
    console.log(
      `Look at: ${result.sheets[0]} (0 to 3 s, every 0.5 s, left to right)\nLook at: ${result.sheets[1]} (whole length, 12 frames at most)\nMagenta cells are empty: they are not part of the video.`,
    );
  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;
  }
}

if (
  process.argv[1] &&
  realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
)
  main();
