import { spawnSync } from "node:child_process";
import { existsSync, realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";

const RATE = 11025;
const HOP = 110; // about 10 ms
const MIN_BPM = 70;
const MAX_BPM = 170;
const USAGE = "Usage: node find_beats.mjs <music> [--every 1]";

// How much louder each 10 ms step is than the one before.
export function onsets(pcm) {
  const levels = [];
  for (let at = 0; at + HOP <= pcm.length; at += HOP) {
    let sum = 0;
    for (let i = at; i < at + HOP; i += 1) {
      sum += pcm[i] * pcm[i];
    }
    levels.push(Math.log1p(1000 * Math.sqrt(sum / HOP)));
  }
  return levels.map((v, i) => Math.max(0, v - (levels[i - 1] ?? v)));
}

function gridScore(rise, period, phase) {
  let sum = 0;
  let count = 0;
  for (let at = phase; at < rise.length; at += period) {
    const i = Math.round(at);
    sum += Math.max(rise[i - 1] ?? 0, rise[i] ?? 0, rise[i + 1] ?? 0);
    count += 1;
  }
  return sum / count;
}

export function findBeats(pcm) {
  const rise = onsets(pcm);
  const step = HOP / RATE;
  const mean = rise.reduce((a, b) => a + b, 0) / rise.length || 1;
  let best = { score: 0 };
  for (let bpm = MIN_BPM; bpm <= MAX_BPM; bpm += 0.25) {
    const period = 60 / bpm / step;
    for (let phase = 0; phase < period; phase += 1) {
      const score = gridScore(rise, period, phase);
      if (score > best.score * 1.02) {
        best = { score, bpm, period, phase };
      }
    }
  }
  // Every second beat of a fast track scores as well as every beat: keep them all.
  const half = best.period / 2;
  if (
    best.bpm * 2 <= MAX_BPM &&
    gridScore(rise, half, best.phase % half) > best.score * 0.7
  ) {
    best = {
      ...best,
      bpm: best.bpm * 2,
      period: half,
      phase: best.phase % half,
    };
  }
  const beats = [];
  for (let at = best.phase; at < rise.length; at += best.period) {
    beats.push(Math.round(at * step * 1000) / 1000);
  }
  return { bpm: best.bpm, beats, strength: best.score / mean };
}

export function runCli(argv) {
  const [music, flag, value, ...rest] = argv;
  const every = flag === "--every" ? Number(value) : 1;
  const badFlag = flag !== undefined && flag !== "--every";
  if (!music || badFlag || rest.length || !(every >= 1)) {
    console.error(USAGE);
    return 1;
  }
  if (!existsSync(music)) {
    console.error(`FAIL  file not found: ${music}`);
    return 1;
  }
  const made = spawnSync(
    "ffmpeg",
    [
      "-loglevel",
      "error",
      "-i",
      music,
      "-vn",
      "-ac",
      "1",
      "-ar",
      String(RATE),
      "-f",
      "f32le",
      "-",
    ],
    { maxBuffer: 2 ** 30 },
  );
  if (made.error || made.status !== 0 || made.stdout.length < RATE * 4 * 4) {
    console.error(
      `FAIL  ${made.error?.message ?? (String(made.stderr).trim() || "needs at least 4 s of sound")}`,
    );
    return 1;
  }
  const bytes = made.stdout;
  const pcm = new Float32Array(
    bytes.buffer.slice(
      bytes.byteOffset,
      bytes.byteOffset + bytes.length - (bytes.length % 4),
    ),
  );
  const { bpm, beats, strength } = findBeats(pcm);
  if (!bpm || strength < 3) {
    console.error(
      "FAIL  no clear beat found: cut on the phrases of the music by ear",
    );
    return 1;
  }
  console.log(`BPM ${bpm} (strength ${strength.toFixed(1)})`);
  console.log(beats.filter((_, i) => i % every === 0).join(" "));
  return 0;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
) {
  process.exitCode = runCli(process.argv.slice(2));
}
