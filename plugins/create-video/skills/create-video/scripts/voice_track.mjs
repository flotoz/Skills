import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { pathToFileURL } from "node:url";
import { resolveFfmpegBinary } from "./render_html_video.mjs";
import { extractWords } from "./whisper_to_ass.mjs";

export const RATE = 48000;
const VIDEO_FPS = 30;
const WINDOW_SEC = 0.01;
const SILENCE_RATIO = 0.03; // about 30 dB under the usual loud speech
const JPEG_SEAM = Buffer.from([0xff, 0xd9, 0xff, 0xd8]); // end, then start
const MAX_BUFFER = 1024 * 1024 * 1024;
const USAGE =
  "Usage: node voice_track.mjs <voice.wav|take.mp4> <transcript.json> <output-base> [--tighten 0.25] [--frames <folder>]\n       node voice_track.mjs <clip.mp4> --frames <folder>";

function windowLevels(pcm, size) {
  const levels = [];
  for (let at = 0; at < pcm.length; at += size) {
    const end = Math.min(at + size, pcm.length);
    let sum = 0;
    for (let i = at; i < end; i += 1) {
      sum += pcm[i] * pcm[i];
    }
    levels.push(Math.sqrt(sum / (end - at)));
  }
  return levels;
}

// Level of loud speech: a clap or a knock is too short to count.
function loudLevel(levels) {
  const sorted = [...levels].sort((a, b) => a - b);
  return sorted[Math.floor(sorted.length * 0.95)] ?? 0;
}

// Parts of the recording to keep, in seconds: pauses are cut down to maxPause.
export function keptRanges(pcm, maxPause) {
  const duration = pcm.length / RATE;
  const levels = windowLevels(pcm, Math.round(RATE * WINDOW_SEC));
  const loud = loudLevel(levels);
  if (!(maxPause > 0) || loud === 0) {
    return [[0, duration]];
  }
  const ranges = [];
  let from = 0;
  let quietSince = null;
  levels.forEach((level, i) => {
    const time = i * WINDOW_SEC;
    if (level < loud * SILENCE_RATIO) {
      quietSince ??= time;
      return;
    }
    if (quietSince !== null && time - quietSince > maxPause) {
      if (quietSince > 0) {
        ranges.push([from, quietSince + maxPause / 2]);
      }
      from = time - maxPause / 2;
    }
    quietSince = null;
  });
  const end =
    quietSince !== null && duration - quietSince > maxPause
      ? quietSince + maxPause
      : duration;
  ranges.push([from, end]);
  return ranges;
}

export function toCutTime(ranges, time) {
  let before = 0;
  for (const [from, to] of ranges) {
    if (time < from) {
      return before;
    }
    if (time <= to) {
      return before + time - from;
    }
    before += to - from;
  }
  return before;
}

export function remapWords(words, ranges) {
  const round = (value) => Math.round(value * 1000) / 1000;
  return words.map(({ word, start, end }) => ({
    word,
    start: round(toCutTime(ranges, start)),
    end: round(toCutTime(ranges, end)),
  }));
}

// Some speech engines report times that drift away from the audio they write.
export function assertWordsFit(words, duration) {
  const last = words.reduce((max, { start }) => Math.max(max, start), 0);
  if (last > duration) {
    throw new Error(
      `word times go past the end of the audio (${last.toFixed(1)}s > ${duration.toFixed(1)}s): transcribe the final audio again with word times`,
    );
  }
}

export function assertNoWordCut(before, after) {
  const lost = before.findIndex(
    ({ start, end }, i) => end > start && after[i].end <= after[i].start,
  );
  if (lost !== -1) {
    throw new Error(
      `--tighten would remove the word "${before[lost].word}" at ${before[lost].start.toFixed(2)}s: raise it, or check the word times`,
    );
  }
}

// Without word times, extractWords spreads the words evenly: fine for a
// subtitle, wrong for cuts.
export function assertWordTimes(transcript) {
  const segments = transcript?.segments ?? transcript;
  const bare =
    Array.isArray(segments) &&
    segments.some(
      ({ text, words } = {}) => String(text ?? "").trim() && !words?.length,
    );
  if (bare) {
    throw new Error(
      "the transcript has sentences without word times: export it again with word times",
    );
  }
}

// Loudness of each video frame, from 0 to 1, to drive a mouth or a meter.
export function measureLevels(pcm, fps) {
  const levels = windowLevels(pcm, Math.round(RATE / fps));
  const top = loudLevel(levels) || 1;
  return levels.map(
    (level) => Math.round(Math.min(1, level / top) * 100) / 100,
  );
}

function ffmpeg(args, input) {
  const { binary, error } = resolveFfmpegBinary();
  if (!binary) {
    throw new Error(error);
  }
  const result = spawnSync(binary, ["-y", "-loglevel", "error", ...args], {
    input,
    maxBuffer: MAX_BUFFER,
  });
  if (result.error || result.status !== 0) {
    throw new Error(String(result.error ?? result.stderr));
  }
  return result.stdout;
}

// Time of the first picture or sound of a file.
function firstTime(path, filter) {
  const { binary } = resolveFfmpegBinary();
  const { stderr } = spawnSync(
    binary,
    ["-hide_banner", "-t", "10", "-i", path, ...filter, "-f", "null", "-"],
    { maxBuffer: MAX_BUFFER },
  );
  return Number(/pts_time:\s*(-?[\d.]+)/.exec(String(stderr))?.[1] ?? 10);
}

function assertInSync(path) {
  const picture = firstTime(path, ["-an", "-vf", "showinfo"]);
  const sound = firstTime(path, ["-vn", "-af", "ashowinfo"]);
  if (Math.abs(sound - picture) > 1 / VIDEO_FPS) {
    throw new Error(
      `sound and picture do not start together (${sound.toFixed(2)}s and ${picture.toFixed(2)}s): export the take again with both from 0, then transcribe that file`,
    );
  }
}

function decode(path) {
  const raw = ffmpeg([
    "-i",
    path,
    "-vn",
    "-ac",
    "1",
    "-ar",
    String(RATE),
    "-f",
    "s16le",
    "-",
  ]);
  return new Int16Array(
    raw.buffer.slice(
      raw.byteOffset,
      raw.byteOffset + raw.length - (raw.length % 2),
    ),
  );
}

function cut(pcm, ranges) {
  const parts = ranges.map(([from, to]) =>
    pcm.slice(Math.round(from * RATE), Math.round(to * RATE)),
  );
  const out = new Int16Array(parts.reduce((sum, part) => sum + part.length, 0));
  let at = 0;
  for (const part of parts) {
    out.set(part, at);
    at += part.length;
  }
  return out;
}

// Pictures for the page: Chromium builds without H.264 cannot play an MP4.
function exportFrames(path, folder) {
  mkdirSync(folder, { recursive: true });
  if (readdirSync(folder).length > 0) {
    throw new Error(`folder is not empty: ${folder}`);
  }
  // Split here: Windows .cmd wrappers of ffmpeg break the "%04d" of a file name.
  const stream = ffmpeg([
    "-i",
    path,
    "-vf",
    `fps=${VIDEO_FPS}`,
    "-q:v",
    "3",
    "-f",
    "image2pipe",
    "-c:v",
    "mjpeg",
    "-",
  ]);
  let count = 0;
  for (let from = 0; from < stream.length;) {
    const next = stream.indexOf(JPEG_SEAM, from);
    const to = next === -1 ? stream.length : next + 2;
    count += 1;
    writeFileSync(
      join(folder, `${String(count).padStart(4, "0")}.jpg`),
      stream.subarray(from, to),
    );
    from = to;
  }
  return count;
}

function takeFlag(args, name) {
  const at = args.indexOf(name);
  return at === -1 ? undefined : (args.splice(at, 2)[1] ?? "");
}

export function runCli(argv) {
  const files = [...argv];
  const maxPause = Number(takeFlag(files, "--tighten") ?? 0);
  const frames = takeFlag(files, "--frames");
  const [voicePath, transcriptPath, outBase] = files;
  const clipOnly = files.length === 1 && frames;
  if ((files.length !== 3 && !clipOnly) || !(maxPause >= 0) || frames === "") {
    console.error(USAGE);
    return 1;
  }
  for (const path of clipOnly ? [voicePath] : [voicePath, transcriptPath]) {
    if (!existsSync(path)) {
      console.error(`FAIL  file not found: ${path}`);
      return 1;
    }
  }
  const same = (a, b) => resolve(a).toLowerCase() === resolve(b).toLowerCase();
  if (
    !clipOnly &&
    [voicePath, transcriptPath].some(
      (path) => same(path, `${outBase}.wav`) || same(path, `${outBase}.js`),
    )
  ) {
    console.error(
      "FAIL  the output would overwrite a source file: choose another <output-base>",
    );
    return 1;
  }
  try {
    if (clipOnly) {
      const count = exportFrames(voicePath, frames);
      console.log(`FRAMES ${count} at ${VIDEO_FPS} fps -> ${frames}`);
      return 0;
    }
    const transcript = JSON.parse(
      readFileSync(transcriptPath, "utf8").replace(/^\uFEFF/, ""),
    );
    assertWordTimes(transcript);
    const words = extractWords(transcript);
    if (words.length === 0) {
      throw new Error("no word found: export the transcript with word times");
    }
    if (frames !== undefined) {
      assertInSync(voicePath);
    }
    const pcm = decode(voicePath);
    assertWordsFit(words, pcm.length / RATE);
    const ranges = keptRanges(pcm, maxPause);
    const cutWords = remapWords(words, ranges);
    assertNoWordCut(words, cutWords);
    const tight = cut(pcm, ranges);
    const voice = {
      duration: tight.length / RATE,
      fps: VIDEO_FPS,
      ranges,
      words: cutWords,
      levels: measureLevels(tight, VIDEO_FPS),
    };
    if (frames !== undefined) {
      voice.take = {
        frames: relative(dirname(outBase), frames).replaceAll("\\", "/"),
        fps: VIDEO_FPS,
        count: exportFrames(voicePath, frames),
      };
    }
    ffmpeg(
      [
        "-f",
        "s16le",
        "-ar",
        String(RATE),
        "-ac",
        "1",
        "-i",
        "-",
        `${outBase}.wav`,
      ],
      Buffer.from(tight.buffer),
    );
    writeFileSync(
      `${outBase}.js`,
      `window.VOICE = ${JSON.stringify(voice)};\n`,
    );
    console.log(
      `VOICE ${voice.duration.toFixed(2)}s (was ${(pcm.length / RATE).toFixed(2)}s), ${voice.words.length} words -> ${outBase}.js, ${outBase}.wav`,
    );
    return 0;
  } catch (error) {
    console.error(`FAIL  ${error.message}`);
    return 1;
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
) {
  process.exitCode = runCli(process.argv.slice(2));
}
