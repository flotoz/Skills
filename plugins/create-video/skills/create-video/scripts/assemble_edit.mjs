import { spawnSync } from "node:child_process";
import {
  copyFileSync,
  existsSync,
  mkdtempSync,
  readFileSync,
  realpathSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, extname, join, resolve } from "node:path";
import { pathToFileURL } from "node:url";

export const FORMATS = {
  youtube: [1920, 1080],
  shorts: [1080, 1920],
  portrait: [1080, 1350],
  square: [1080, 1080],
  cinema: [1920, 804],
};
const RATE = 48000;
const CHANNELS = 2;
const EDGE_FADE = 0.015; // hides the click of a cut
const MAX_BUFFER = 2 ** 31 - 1;
const IMAGES = new Set([".jpg", ".jpeg", ".png", ".webp"]);
// Same colours for photos, overlays and footage, and players told which ones.
const BT709 =
  "scale=out_color_matrix=bt709:out_range=tv,format=yuv420p,setparams=color_primaries=bt709:color_trc=bt709:colorspace=bt709:range=tv";
const USAGE =
  "Usage: node assemble_edit.mjs <edit.json> <output.mp4> [--preview]\n       node assemble_edit.mjs <edit.json> --check";

const isImage = (path) => IMAGES.has(extname(path).toLowerCase());

function need(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

function run(binary, args, options = {}) {
  const result = spawnSync(binary, args, {
    maxBuffer: MAX_BUFFER,
    ...options,
  });
  if (result.error || result.status !== 0) {
    const details = String(result.error ?? result.stderr).trim();
    throw new Error(`${binary} failed: ${details.slice(-900)}`);
  }
  return result;
}

const ffmpeg = (args, options, binary = "ffmpeg") =>
  run(binary, ["-y", "-hide_banner", "-loglevel", "error", ...args], options);

// Many system builds lack libass; the pinned ffmpeg-static has it.
function bundledFfmpeg() {
  try {
    return createRequire(import.meta.url)("ffmpeg-static");
  } catch {
    return undefined;
  }
}

export function probe(path) {
  const { stdout } = run("ffprobe", [
    "-v",
    "error",
    "-show_entries",
    "format=duration:stream=codec_type,color_transfer",
    "-of",
    "json",
    path,
  ]);
  const { format, streams = [] } = JSON.parse(stdout);
  const video = streams.find((s) => s.codec_type === "video");
  return {
    duration: Number(format?.duration) || 0,
    hasVideo: Boolean(video),
    hasAudio: streams.some((s) => s.codec_type === "audio"),
    hdr: /smpte2084|arib-std-b67/.test(video?.color_transfer ?? ""),
  };
}

// Turns the edit into frames on the output timeline, and refuses what cannot work.
export function planTimeline(edit, info) {
  const fps = edit.fps ?? 30;
  need(
    FORMATS[edit.format],
    `format must be one of: ${Object.keys(FORMATS).join(", ")}`,
  );
  need(fps > 0 && fps <= 120, "fps must be between 1 and 120");
  need(edit.clips?.length > 0, "clips is empty");
  const warnings = [];
  const clips = [];
  edit.clips.forEach((clip, i) => {
    const name = `clip ${i + 1} (${clip.src})`;
    const image = isImage(clip.src);
    const source = info(clip.src);
    const { ramp } = clip;
    need(
      !ramp || (ramp.length === 2 && ramp.every((v) => v > 0)),
      `${name}: ramp is [start speed, end speed], above 0`,
    );
    const speed = ramp ? (ramp[0] + ramp[1]) / 2 : (clip.speed ?? 1);
    const hold = Math.round((clip.hold ?? 0) * fps);
    need(hold >= 0, `${name}: hold must be 0 or more`);
    const from = clip.in ?? 0;
    need(speed > 0, `${name}: speed must be above 0`);
    need(from >= 0, `${name}: in must be 0 or more`);
    need(image || source.hasVideo, `${name}: no video stream`);

    const previous = clips.at(-1);
    const type = clip.transition?.type ?? "cut";
    need(/^[a-z]+$/.test(type), `${name}: bad transition type`);
    const overlap =
      type === "cut" || !previous
        ? 0
        : Math.round((clip.transition.duration ?? 0.4) * fps);
    need(overlap >= 0, `${name}: bad transition duration`);
    const start = previous ? previous.end - overlap : 0;

    need(
      (clip.out === undefined) !== (clip.until === undefined),
      `${name}: give either out (source time) or until (output time)`,
    );
    const frames =
      clip.until === undefined
        ? Math.round(((clip.out - from) / speed) * fps) + hold
        : Math.round(clip.until * fps) - start;
    need(frames > overlap, `${name}: shorter than its transition, or empty`);
    if (previous && previous.overlap + overlap > previous.frames) {
      throw new Error(`${name}: transition overlaps the one before`);
    }
    need(frames > hold, `${name}: nothing is left to play before the hold`);
    const out = from + ((frames - hold) / fps) * speed;
    need(
      image || out <= source.duration + 1 / fps,
      `${name}: needs ${out.toFixed(2)}s of source, the file has ${source.duration.toFixed(2)}s`,
    );
    const lead = clip.audioLead ?? 0;
    const tail = clip.audioTail ?? 0;
    need(
      lead >= 0 && tail >= 0,
      `${name}: audioLead and audioTail are 0 or more`,
    );
    need(
      lead * speed <= from + 1e-6 && lead <= start / fps + 1e-6,
      `${name}: no sound that early for audioLead ${lead}`,
    );
    const audible = !image && source.hasAudio && (clip.volume ?? 1) > 0;
    const keepsSound = !ramp && speed >= 0.5 && speed <= 2;
    if (audible && !keepsSound) {
      warnings.push(
        `${name}: sound dropped at speed ${ramp?.join(" to ") ?? speed}`,
      );
    }
    if (source.hdr) {
      warnings.push(
        `${name}: HDR source, colours will look flat: convert it to SDR first`,
      );
    }
    const cutWord = (clip.words ?? []).find((w) =>
      [
        [from - lead * speed, "in"],
        [out + tail * speed, "out"],
      ].some(([t]) => t > w.start + 0.02 && t < w.end - 0.02),
    );
    if (audible && cutWord) {
      warnings.push(`${name}: cuts inside the word "${cutWord.word.trim()}"`);
    }
    if (frames / fps < 0.25) {
      warnings.push(`${name}: under 0.25 s on screen`);
    }
    clips.push({
      ...clip,
      image,
      speed,
      from,
      out,
      lead,
      tail,
      type,
      overlap,
      start,
      frames,
      hold,
      end: start + frames,
      audible: audible && keepsSound,
    });
  });

  const total = clips.at(-1).end;
  // With "clip": 3, "at" counts from the start of the third clip.
  const anchor = (item) => {
    if (item.clip === undefined) {
      return item;
    }
    const clip = clips[item.clip - 1];
    need(clip, `${item.src}: there is no clip ${item.clip}`);
    return { ...item, at: clip.start / fps + (item.at ?? 0) };
  };
  const overlays = (edit.overlays ?? []).map(anchor);
  const sfx = (edit.sfx ?? []).map(anchor);
  for (const [i, item] of overlays.entries()) {
    const name = `overlay ${i + 1} (${item.src})`;
    need(item.at >= 0 && item.duration > 0, `${name}: needs at and duration`);
    if ((item.at + item.duration) * fps > total + 1) {
      warnings.push(`${name}: goes past the end`);
    }
    const source = info(item.src);
    need(
      isImage(item.src) ||
        (item.in ?? 0) + item.duration <= source.duration + 1 / fps,
      `${name}: the file is only ${source.duration.toFixed(2)}s long`,
    );
    const [x, y, w, h] = item.box ?? [0, 0, 1, 1];
    need(
      x >= 0 && y >= 0 && w > 0 && h > 0 && x + w <= 1.001 && y + h <= 1.001,
      `${name}: box is [x, y, width, height], from 0 to 1`,
    );
  }
  for (const sound of sfx) {
    need(sound.at >= 0, `sfx ${sound.src}: needs at`);
    info(sound.src);
  }
  if (edit.music) {
    const source = info(edit.music.src);
    if ((edit.music.in ?? 0) + total / fps > source.duration + 0.05) {
      warnings.push("music ends before the video");
    }
  }
  return { fps, total, clips, overlays, sfx, warnings };
}

export function fitFilter(fit, [w, h], focus = [0.5, 0.5]) {
  if (fit === "contain") {
    return `scale=${w}:${h}:force_original_aspect_ratio=decrease:force_divisible_by=2,pad=${w}:${h}:(ow-iw)/2:(oh-ih)/2`;
  }
  const cover = `scale=${w}:${h}:force_original_aspect_ratio=increase:force_divisible_by=2`;
  if (fit === "blur") {
    return `split[bg][fg];[bg]${cover},crop=${w}:${h},boxblur=24:2,eq=brightness=-0.12[bg];[fg]scale=${w}:${h}:force_original_aspect_ratio=decrease:force_divisible_by=2[fg];[bg][fg]overlay=(W-w)/2:(H-h)/2`;
  }
  need(fit === undefined || fit === "crop", `unknown fit: ${fit}`);
  return `${cover},crop=${w}:${h}:(iw-ow)*${focus[0]}:(ih-oh)*${focus[1]}`;
}

// Seconds on screen of a source that goes from speed a to speed b.
export function rampTime([a, b], length) {
  if (Math.abs(b - a) < 1e-6) {
    return `(PTS-STARTPTS)/${a}`;
  }
  const d = b - a;
  return `((sqrt(${a * a}+${(2 * d) / length}*(PTS-STARTPTS)*TB)-${a})*${length / d})/TB`;
}

// Accents on one moment: "at" is in seconds from the start of the shot.
const EFFECTS = {
  flash: ({ at, amount }) =>
    `eq=brightness='${0.55 * amount}*exp(-9*(t-${at}))*gte(t,${at})':eval=frame`,
  glitch: ({ at, end, amount }) => {
    const shift = Math.round(14 * amount);
    return `rgbashift=rh=${shift}:bh=-${shift}:gv=${Math.round(shift / 3)}:enable='between(t,${at},${end})*lt(mod(t*11,2),1.2)'`;
  },
  shake: ({ at, end, amount }, [w, h]) => {
    const [bigW, bigH] = [w, h].map((v) => Math.round((v * 1.06) / 2) * 2);
    const fade = `${amount}*between(t,${at},${end})*(1-(t-${at})/${end - at})`;
    return `scale=${bigW}:${bigH},crop=${w}:${h}:'(iw-ow)/2*(1+sin(t*71)*${fade})':'(ih-oh)/2*(1+cos(t*53)*${fade})'`;
  },
  punch: ({ at, amount }, [w, h], fps) =>
    `scale=${w * 2}:${h * 2},zoompan=z='1+${0.16 * amount}*exp(-6*(on/${fps}-${at}))*gte(on/${fps},${at})':x='(iw-iw/zoom)/2':y='(ih-ih/zoom)/2':d=1:s=${w}x${h}:fps=${fps}`,
};

export function effectFilter(effect, size, fps) {
  const { type, at = 0, duration = 0.4, amount = 1 } = effect;
  need(
    EFFECTS[type],
    `unknown effect "${type}": use ${Object.keys(EFFECTS).join(", ")}`,
  );
  need(
    at >= 0 && duration > 0 && amount > 0 && amount <= 1,
    `effect ${type}: at from 0, duration above 0, amount up to 1`,
  );
  return EFFECTS[type]({ at, end: at + duration, amount }, size, fps);
}

function clipFilter(clip, size, fps) {
  const [w, h] = size;
  const [fx, fy] = clip.focus ?? [0.5, 0.5];
  const played = clip.frames - clip.hold;
  const steps = [
    ...(clip.stabilize
      ? [`vidstabtransform=input=${clip.stabilize}:smoothing=15:optzoom=1`]
      : []),
    clip.ramp
      ? `setpts='${rampTime(clip.ramp, played / fps)}'`
      : `setpts=(PTS-STARTPTS)/${clip.speed}`,
    // "smooth" invents the pictures that a slowed shot lacks.
    clip.smooth
      ? `minterpolate=fps=${fps}:mi_mode=mci:mc_mode=aobmc:vsbmc=1`
      : `fps=${fps}`,
    fitFilter(clip.fit, size, [fx, fy]),
  ];
  if (clip.hold) {
    steps.push(
      `trim=end_frame=${played}`,
      `tpad=stop_mode=clone:stop_duration=${clip.hold / fps}`,
    );
  }
  if (clip.zoom) {
    const [a, b] = clip.zoom;
    need(a >= 1 && b >= 1, `${clip.src}: zoom values start at 1`);
    steps.push(
      `scale=${w * 2}:${h * 2}`,
      `zoompan=z='${a}+(${b - a})*on/${clip.frames}':x='(iw-iw/zoom)*${fx}':y='(ih-ih/zoom)*${fy}':d=1:s=${w}x${h}:fps=${fps}`,
    );
  }
  for (const effect of clip.effects ?? []) {
    steps.push(effectFilter(effect, size, fps));
  }
  if (clip.filter) {
    steps.push(clip.filter);
  }
  steps.push("tpad=stop_mode=clone:stop_duration=1", "setsar=1", BT709);
  return steps.join(",");
}

// First pass of the stabiliser: it writes the movements of the camera.
function readMovement(clip, i, folder, path) {
  const binary = bundledFfmpeg();
  need(
    binary,
    "stabilize needs the pinned FFmpeg: run npm ci in the scripts folder of the skill",
  );
  const file = `motion${i}.trf`;
  const length = String(clip.out - clip.from + 0.5);
  ffmpeg(
    [
      "-ss",
      String(clip.from),
      "-t",
      length,
      "-i",
      path(clip.src),
      "-vf",
      `vidstabdetect=shakiness=6:result=${file}`,
      "-f",
      "null",
      "-",
    ],
    { cwd: folder },
    binary,
  );
  return { file, binary };
}

function renderClips(plan, size, folder, preview, path) {
  return plan.clips.map((clip, i) => {
    const file = `clip${i}.mp4`;
    const input = clip.image
      ? ["-loop", "1", "-framerate", String(plan.fps)]
      : ["-ss", String(clip.from)];
    const motion =
      clip.stabilize && !clip.image
        ? readMovement(clip, i, folder, path)
        : undefined;
    ffmpeg(
      [
        ...input,
        "-i",
        path(clip.src),
        "-an",
        "-sn",
        "-filter_complex",
        clipFilter({ ...clip, stabilize: motion?.file }, size, plan.fps),
        "-frames:v",
        String(clip.frames),
        "-c:v",
        "libx264",
        "-crf",
        preview ? "23" : "10",
        "-preset",
        "veryfast",
        file,
      ],
      { cwd: folder },
      motion?.binary,
    );
    return file;
  });
}

// Hard cuts are joined without encoding again; only transitions are filtered.
export function groupRuns(clips) {
  const runs = [];
  clips.forEach((clip, i) => {
    if (i === 0 || clip.overlap > 0) {
      runs.push({
        type: clip.type,
        overlap: clip.overlap,
        start: clip.start,
        items: [],
      });
    }
    runs.at(-1).items.push(i);
  });
  return runs;
}

// Green or blue screen of an overlay.
function keyFilter({ src, key }) {
  if (!key) {
    return "";
  }
  need(/^#[0-9a-f]{6}$/i.test(key), `${src}: key is a colour such as #00ff00`);
  const value = Number.parseInt(key.slice(1), 16);
  const type = (value & 255) > ((value >> 8) & 255) ? "blue" : "green";
  return `chromakey=0x${key.slice(1)}:0.17:0.06,despill=${type},`;
}

// Slides an overlay in from an edge, fast then slow.
export function entrance({ src, enter, at }, x, y) {
  const left = `pow(max(0,1-(t-${at})/0.4),3)`;
  const paths = {
    left: [`${x}-(${x}+w)*${left}`, y],
    right: [`${x}+(W-${x})*${left}`, y],
    top: [x, `${y}-(${y}+h)*${left}`],
    bottom: [x, `${y}+(H-${y})*${left}`],
  };
  need(
    !enter || paths[enter],
    `${src}: enter is one of ${Object.keys(paths).join(", ")}`,
  );
  return (paths[enter] ?? [x, y]).map((v) => `'${v}'`).join(":");
}

function joinPicture(edit, plan, size, folder, files, preview, path) {
  const { fps, total } = plan;
  const args = [];
  const graph = [];
  const runs = groupRuns(plan.clips);
  runs.forEach((group, i) => {
    const list = `run${i}.txt`;
    writeFileSync(
      join(folder, list),
      group.items.map((n) => `file '${files[n]}'\n`).join(""),
    );
    args.push("-f", "concat", "-safe", "0", "-i", list);
    graph.push(`[${i}:v]fps=${fps},settb=1/${fps}[r${i}]`);
  });
  let last = "r0";
  runs.slice(1).forEach((group, i) => {
    graph.push(
      `[${last}][r${i + 1}]xfade=transition=${group.type}:duration=${group.overlap / fps}:offset=${group.start / fps}[j${i + 1}]`,
    );
    last = `j${i + 1}`;
  });
  plan.overlays.forEach((item, i) => {
    const [x, y, w, h] = item.box ?? [0, 0, 1, 1];
    const box = [w * size[0], h * size[1]].map((v) => Math.round(v / 2) * 2);
    args.push(
      ...(isImage(item.src)
        ? ["-loop", "1", "-framerate", String(fps)]
        : ["-ss", String(item.in ?? 0)]),
      "-t",
      String(item.duration),
      "-i",
      path(item.src),
    );
    const fade = Math.min(item.fade ?? 0, item.duration / 2);
    const fades = fade
      ? `,fade=t=in:d=${fade}:alpha=1,fade=t=out:st=${item.duration - fade}:d=${fade}:alpha=1`
      : "";
    graph.push(
      `[${runs.length + i}:v]setpts=PTS-STARTPTS,fps=${fps},${keyFilter(item)}format=rgba,${fitFilter(item.fit, box, item.focus)}${fades},setpts=PTS+${item.at}/TB[o${i}]`,
      `[${last}][o${i}]overlay=${entrance(item, Math.round(x * size[0]), Math.round(y * size[1]))}:eof_action=pass[v${i}]`,
    );
    last = `v${i}`;
  });
  if (edit.captions) {
    const file = `captions${extname(edit.captions)}`;
    copyFileSync(path(edit.captions), join(folder, file));
    graph.push(`[${last}]subtitles=${file}[cap]`);
    last = "cap";
  }
  graph.push(`[${last}]${BT709}[out]`);
  const encode = (binary) =>
    ffmpeg(
      [
        ...args,
        "-filter_complex",
        graph.join(";"),
        "-map",
        "[out]",
        "-frames:v",
        String(total),
        "-c:v",
        "libx264",
        "-crf",
        preview ? "27" : "18",
        "-preset",
        preview ? "ultrafast" : "medium",
        "picture.mp4",
      ],
      { cwd: folder },
      binary,
    );
  try {
    encode();
  } catch (error) {
    if (!edit.captions || !/subtitles=/.test(error.message)) {
      throw error;
    }
    const bundled = bundledFfmpeg();
    need(
      bundled,
      "this FFmpeg cannot burn subtitles (built without libass): run npm ci in the scripts folder of the skill, or lay over a transparent caption page",
    );
    encode(bundled);
  }
}

// Keeps the silence of a sound track that starts after the picture.
function decode(path, from, duration, filter = "anull") {
  const { stdout } = ffmpeg([
    "-ss",
    String(from),
    "-t",
    String(duration),
    "-i",
    path,
    "-vn",
    "-af",
    `aresample=async=1:first_pts=0,${filter}`,
    "-ac",
    String(CHANNELS),
    "-ar",
    String(RATE),
    "-f",
    "f32le",
    "-",
  ]);
  return new Float32Array(
    stdout.buffer.slice(
      stdout.byteOffset,
      stdout.byteOffset + stdout.length - (stdout.length % 8),
    ),
  );
}

// Adds a sound to a bus with a fade at each end.
export function place(bus, sound, at, { volume = 1, fadeIn, fadeOut } = {}) {
  const first = Math.round(at * RATE);
  const count = sound.length / CHANNELS;
  const inLength = Math.max(1, (fadeIn ?? EDGE_FADE) * RATE);
  const outLength = Math.max(1, (fadeOut ?? EDGE_FADE) * RATE);
  for (let i = 0; i < count; i += 1) {
    const slot = (first + i) * CHANNELS;
    if (slot < 0 || slot >= bus.length) {
      continue;
    }
    const gain =
      volume * Math.min(1, i / inLength, (count - 1 - i) / outLength);
    bus[slot] += sound[i * CHANNELS] * gain;
    bus[slot + 1] += sound[i * CHANNELS + 1] * gain;
  }
}

// Lowers the music while the voice bus is active.
export function duck(music, voice, amount = 0.3) {
  const block = RATE / 100;
  let gain = 1;
  let hold = 0;
  for (let at = 0; at < music.length; at += block * CHANNELS) {
    const end = Math.min(at + block * CHANNELS, music.length);
    let peak = 0;
    for (let i = at; i < end; i += 1) {
      peak = Math.max(peak, Math.abs(voice[i]));
    }
    hold = peak > 0.02 ? 35 : hold - 1;
    const target = hold > 0 ? amount : 1;
    const next = gain + (target - gain) * (target < gain ? 0.25 : 0.04);
    for (let i = at; i < end; i += 1) {
      music[i] *= gain + ((next - gain) * (i - at)) / (end - at);
    }
    gain = next;
  }
}

function mixSound(edit, plan, folder, path) {
  const seconds = plan.total / plan.fps;
  const size = Math.round(seconds * RATE) * CHANNELS;
  const voice = new Float32Array(size);
  const ambience = new Float32Array(size);
  plan.clips.forEach((clip, i) => {
    if (!clip.audible) {
      return;
    }
    const played = clip.frames - clip.hold;
    const length = played / plan.fps + clip.lead + clip.tail;
    const next = plan.clips[i + 1];
    place(
      clip.ambience ? ambience : voice,
      decode(
        path(clip.src),
        clip.from - clip.lead * clip.speed,
        length * clip.speed,
        `${clip.denoise ? "highpass=f=80,afftdn=nr=12:nf=-35:tn=1," : ""}atempo=${clip.speed}`,
      ),
      clip.start / plan.fps - clip.lead,
      {
        volume: clip.volume,
        fadeIn: clip.overlap / plan.fps || undefined,
        fadeOut: next?.overlap / plan.fps || undefined,
      },
    );
  });
  const bus = new Float32Array(size);
  if (edit.music) {
    const { src, volume = 0.3, fadeOut = 1.5 } = edit.music;
    const music = decode(path(src), edit.music.in ?? 0, seconds);
    place(bus, music, 0, { volume, fadeOut });
    if (edit.music.duck !== false) {
      duck(bus, voice);
    }
  }
  for (const {
    src,
    at,
    volume,
    in: from = 0,
    duration = seconds,
  } of plan.sfx) {
    const length = Math.min(duration, seconds - at);
    if (length > 0) {
      place(bus, decode(path(src), from, length), at, { volume });
    }
  }
  let loudest = 0;
  for (let i = 0; i < size; i += 1) {
    bus[i] += voice[i] + ambience[i];
    loudest = Math.max(loudest, Math.abs(bus[i]));
  }
  if (loudest < 1e-4) {
    return false;
  }
  const raw = ["-f", "f32le", "-ar", String(RATE), "-ac", String(CHANNELS)];
  const input = Buffer.from(bus.buffer);
  const target = `loudnorm=I=${edit.loudness ?? -14}:TP=-1.5:LRA=11`;
  const { stderr } = run(
    "ffmpeg",
    [
      "-hide_banner",
      "-nostats",
      ...raw,
      "-i",
      "-",
      "-af",
      `${target}:print_format=json`,
      "-f",
      "null",
      "-",
    ],
    { input },
  );
  const text = String(stderr);
  const seen = JSON.parse(
    text.slice(text.lastIndexOf("{"), text.lastIndexOf("}") + 1),
  );
  const measured = Number.isFinite(Number(seen.input_i))
    ? `:measured_I=${seen.input_i}:measured_TP=${seen.input_tp}:measured_LRA=${seen.input_lra}:measured_thresh=${seen.input_thresh}:offset=${seen.target_offset}`
    : "";
  ffmpeg(
    [
      ...raw,
      "-i",
      "-",
      "-af",
      `${target}${measured}`,
      "-ar",
      String(RATE),
      "sound.wav",
    ],
    { cwd: folder, input },
  );
  return true;
}

function describe(plan) {
  const time = (frame) => (frame / plan.fps).toFixed(2).padStart(7);
  return [
    ...plan.clips.map(
      (c, i) =>
        `${String(i + 1).padStart(3)} ${time(c.start)} -> ${time(c.end)}  ${c.type}${c.overlap ? ` ${(c.overlap / plan.fps).toFixed(2)}s` : ""}  ${c.src} ${c.image ? "" : `[${c.from.toFixed(2)}-${c.out.toFixed(2)}]`}${c.speed === 1 ? "" : ` x${c.speed}`}${c.note ? `  # ${c.note}` : ""}`,
    ),
    `TOTAL ${(plan.total / plan.fps).toFixed(2)}s, ${plan.clips.length} shots, ${(plan.total / plan.fps / plan.clips.length).toFixed(1)}s per shot`,
    ...plan.warnings.map((w) => `WARN  ${w}`),
  ].join("\n");
}

export function runCli(argv) {
  const flags = argv.filter((a) => a.startsWith("--"));
  const [editPath, output, ...rest] = argv.filter((a) => !a.startsWith("--"));
  const check = flags.includes("--check");
  const known = flags.every((f) => ["--check", "--preview"].includes(f));
  if (!editPath || (!output && !check) || rest.length > 0 || !known) {
    console.error(USAGE);
    return 1;
  }
  let folder;
  try {
    need(existsSync(editPath), `file not found: ${editPath}`);
    const edit = JSON.parse(
      readFileSync(editPath, "utf8").replace(/^\uFEFF/, ""),
    );
    const base = dirname(resolve(editPath));
    const path = (src) => resolve(base, src);
    const cache = new Map();
    const info = (src) => {
      const full = path(src);
      if (!cache.has(full)) {
        need(existsSync(full), `file not found: ${src}`);
        cache.set(full, probe(full));
      }
      return cache.get(full);
    };
    if (output) {
      const target = resolve(output).toLowerCase();
      need(extname(target) === ".mp4", "the output must be an .mp4 file");
      const sources = [edit.clips, edit.overlays, edit.sfx, edit.music]
        .flatMap((items) => items ?? [])
        .map((item) => path(item.src));
      need(
        !sources.some((file) => file.toLowerCase() === target),
        "the output would overwrite a source file",
      );
    }
    const plan = planTimeline(edit, info);
    console.log(describe(plan));
    if (check) {
      return 0;
    }
    const preview = flags.includes("--preview");
    const size = FORMATS[edit.format].map((v) =>
      preview ? Math.round(v / 4) * 2 : v,
    );
    folder = mkdtempSync(join(tmpdir(), "edit-"));
    const files = renderClips(plan, size, folder, preview, path);
    joinPicture(edit, plan, size, folder, files, preview, path);
    const sound = mixSound(edit, plan, folder, path);
    ffmpeg([
      "-i",
      join(folder, "picture.mp4"),
      ...(sound ? ["-i", join(folder, "sound.wav")] : []),
      "-c:v",
      "copy",
      "-c:a",
      "aac",
      "-b:a",
      "192k",
      "-movflags",
      "+faststart",
      resolve(output),
    ]);
    const made = probe(resolve(output)).duration;
    need(
      Math.abs(made - plan.total / plan.fps) < 0.1,
      `the file lasts ${made.toFixed(2)}s instead of ${(plan.total / plan.fps).toFixed(2)}s`,
    );
    console.log(
      `OK    ${size.join("x")}${sound ? "" : ", silent"} -> ${output}`,
    );
    return 0;
  } catch (error) {
    console.error(`FAIL  ${error.message}`);
    return 1;
  } finally {
    if (folder) {
      rmSync(folder, { recursive: true, force: true });
    }
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
) {
  process.exitCode = runCli(process.argv.slice(2));
}
