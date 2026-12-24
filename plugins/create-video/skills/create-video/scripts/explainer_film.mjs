import { spawn, spawnSync } from "node:child_process";
import { createHash } from "node:crypto";
import {
  existsSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  statSync,
  writeFileSync,
} from "node:fs";
import { dirname, join, resolve } from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { FORMATS } from "./assemble_edit.mjs";
import { resolveFfmpegBinary } from "./render_html_video.mjs";

const HERE = dirname(fileURLToPath(import.meta.url));
const TEMPLATE = join(HERE, "..", "templates", "explainer-film.html");
const LONG_SEC = 240; // from here on, chapters and open questions are expected
const MIN_CHAPTER_SEC = 10; // YouTube refuses shorter chapters
const MIN_CHAPTERS = 3;
const MIN_MATCH = 0.6;
const GREETING =
  /^(salut|bonjour|bonsoir|coucou|hello|hey|hi|welcome|bienvenue|dans cette vid[ée]o|aujourd'hui,? (on|je|nous) (va|vais|allons)|in this video|today,? (we|i))(?![\p{L}])/iu;
const FIGURE = /\d/;
const USAGE = `Usage: node explainer_film.mjs check <film.json>
       node explainer_film.mjs build <film.json> [--format shorts]
       node explainer_film.mjs render <film.json> <output.mp4> [--chapter 2] [--format shorts] [--fps 30] [--jobs 2]
       node explainer_film.mjs publish <film.json>`;

function need(condition, message) {
  if (!condition) {
    throw new Error(message);
  }
}

// "26,1 %", "31 132" and "vraiment ?" are one word: they are said in one go.
export function splitWords(text) {
  return text
    .trim()
    .replace(/(\d)\s(?=\d{3}(?!\d))/g, "$1\u00a0")
    .replace(/\s+([?!:;»%€$])/g, "\u00a0$1")
    .replace(/«\s+/g, "«\u00a0")
    .split(/[ \n\t]+/)
    .filter(Boolean);
}

const plain = (word) =>
  word
    .toLowerCase()
    .normalize("NFD")
    .replace(/[^\p{L}\p{N}]/gu, "");

// Rough speech times: long words and figures last longer, punctuation pauses.
export function draftTimes(words) {
  let t = 0;
  return words.map((word) => {
    const digits = word.match(/\d/g)?.length ?? 0;
    const start = t;
    const end = start + 0.12 + 0.042 * word.length + 0.16 * digits;
    t = end + (/[.!?…]$/.test(word) ? 0.3 : /[,:;]$/.test(word) ? 0.15 : 0);
    return { word, start, end };
  });
}

// Puts the times of the recording on the words of the script. A transcript has
// mistakes and other spellings, so words are aligned, not searched one by one.
export function alignWords(script, spoken) {
  const a = script.map(plain);
  const b = spoken.map((w) => plain(w.word));
  const width = b.length + 1;
  const score = new Int32Array((a.length + 1) * width);
  for (let i = a.length - 1; i >= 0; i -= 1) {
    for (let j = b.length - 1; j >= 0; j -= 1) {
      const same = a[i] === b[j] && a[i] !== "";
      score[i * width + j] = Math.max(
        same ? 1 + score[(i + 1) * width + j + 1] : 0,
        score[(i + 1) * width + j],
        score[i * width + j + 1],
      );
    }
  }
  const times = Array.from({ length: a.length }, () => null);
  let matched = 0;
  for (let i = 0, j = 0; i < a.length && j < b.length;) {
    const here = score[i * width + j];
    if (
      a[i] === b[j] &&
      a[i] !== "" &&
      here === 1 + score[(i + 1) * width + j + 1]
    ) {
      times[i] = [spoken[j].start, spoken[j].end];
      matched += 1;
      i += 1;
      j += 1;
    } else if (here === score[(i + 1) * width + j]) {
      i += 1;
    } else {
      j += 1;
    }
  }
  const last = spoken.at(-1)?.end ?? 0;
  for (let i = 0; i < times.length; i += 1) {
    if (times[i]) {
      continue;
    }
    let next = i;
    while (next < times.length && !times[next]) {
      next += 1;
    }
    const from = i ? times[i - 1][1] : 0;
    const to = Math.max(from, times[next]?.[0] ?? last);
    const step = (to - from) / (next - i);
    for (let k = i; k < next; k += 1) {
      times[k] = [from + step * (k - i), from + step * (k - i + 1)];
    }
  }
  return {
    match: a.length ? matched / a.length : 0,
    words: script.map((word, i) => ({
      word,
      start: times[i][0],
      end: times[i][1],
    })),
  };
}

// Boxes of an explanation thread, side by side ones included.
const rowsOf = (show) => (show.nodes ?? []).map((row) => [row].flat());

// Thread boxes that wait for no word come one after the other.
function timeThread(scene) {
  rowsOf(scene.show).forEach((row, r) =>
    row.forEach((node, i) => {
      if (node.at === undefined) {
        node.at = scene.start + 0.25 + r * 0.6 + i * 0.35;
        scene.cues.push(node.at);
      }
    }),
  );
}

function findPhrase(words, phrase, from, to) {
  const wanted = splitWords(phrase).map(plain);
  for (let i = from; i + wanted.length <= to; i += 1) {
    if (wanted.every((w, k) => plain(words[i + k]) === w)) {
      return i;
    }
  }
  return -1;
}

export function readVoice(path) {
  const voice = JSON.parse(
    readFileSync(path, "utf8")
      .replace(/^\s*window\.VOICE\s*=\s*/, "")
      .replace(/;\s*$/, ""),
  );
  need(voice.words?.length, `${path} holds no word times`);
  return voice;
}

export function loadFilm(path) {
  need(existsSync(path), `file not found: ${path}`);
  const film = JSON.parse(readFileSync(path, "utf8"));
  film.dir = dirname(resolve(path));
  film.format ??= "youtube";
  need(
    FORMATS[film.format],
    `"format" must be one of ${Object.keys(FORMATS).join(", ")}`,
  );
  need(film.title, '"title" is missing');
  need(film.chapters?.length, '"chapters" is empty');
  film.sources ??= {};
  film.chapters.forEach((chapter, c) => {
    need(chapter.scenes?.length, `chapter ${c + 1} has no scenes`);
    chapter.scenes.forEach((scene, s) => {
      const name = `scene ${c + 1}.${s + 1}`;
      need(scene.say?.trim(), `${name}: "say" is empty`);
      need(scene.show?.type, `${name}: "show" needs a "type"`);
    });
  });
  return film;
}

// Times of every scene and of every element that waits for a phrase ("on").
export function timeFilm(film) {
  const scenes = film.chapters.flatMap((chapter, c) =>
    chapter.scenes.map((scene, s) => ({
      ...scene,
      chapter: c,
      name: `scene ${c + 1}.${s + 1}`,
      show: structuredClone(scene.show),
    })),
  );
  const script = [];
  for (const scene of scenes) {
    scene.first = script.length;
    script.push(...splitWords(scene.say));
    scene.last = script.length;
  }
  let words;
  let match = null;
  let duration;
  if (film.voice) {
    const voice = readVoice(join(film.dir, film.voice));
    ({ words, match } = alignWords(script, voice.words));
    need(
      match >= MIN_MATCH,
      `only ${Math.round(match * 100)} % of the script is heard in ${film.voice}: is it the right recording?`,
    );
    duration = voice.duration;
  } else {
    words = draftTimes(script);
    duration = words.at(-1).end + 0.5;
  }
  scenes.forEach((scene, i) => {
    scene.start = i ? Math.max(0, words[scene.first].start - 0.08) : 0;
    if (i) {
      scenes[i - 1].end = scene.start;
    }
    scene.end = duration;
  });
  const missing = [];
  for (const scene of scenes) {
    scene.cues = [scene.start];
    const visit = (node) => {
      if (!node || typeof node !== "object") {
        return;
      }
      if (typeof node.on === "string") {
        const at = findPhrase(script, node.on, scene.first, scene.last);
        if (at < 0) {
          missing.push(`${scene.name}: "${node.on}" is not said in this scene`);
        } else {
          node.at = Math.max(scene.start, words[at].start - 0.08);
          scene.cues.push(node.at);
        }
      }
      Object.values(node).forEach(visit);
    };
    visit(scene.show);
    if (scene.show.type === "thread") {
      timeThread(scene);
    }
  }
  need(!missing.length, missing.join("\n"));
  return { scenes, words, script, duration, match };
}

function sentences(text) {
  return text.split(/(?<=[.!?…])\s+/).filter((s) => /[\p{L}\d]/u.test(s));
}

function checkSources(film, scenes, errors, warnings) {
  for (const [id, source] of Object.entries(film.sources)) {
    if (!source.title || !source.url) {
      errors.push(`source "${id}" needs a "title" and a "url"`);
    }
    if (!source.checked) {
      warnings.push(
        `source "${id}" has no "checked" date: open it, then write the day you read it`,
      );
    }
  }
  for (const scene of scenes) {
    const { show, name } = scene;
    const ids = [scene.source ?? []].flat();
    for (const id of ids) {
      if (!film.sources[id]) {
        errors.push(`${name}: unknown source "${id}"`);
      }
    }
    const drawn = JSON.stringify({ ...show, src: undefined, at: undefined });
    const figure =
      FIGURE.test(scene.say) ||
      FIGURE.test(
        drawn.replace(
          /"(at|from|zoom|focus|tap|fps|count|bbox|lon|lat|decimals|src|icon|url)":(\[[^\]]*\]|"[^"]*"|[^,}]*)/g,
          "",
        ),
      );
    if (figure && !ids.length && !scene.example) {
      errors.push(
        `${name}: a figure without a source. Add "source", or "example": true to label it as an example`,
      );
    }
    const pictures =
      ["image", "clip"].includes(show.type) ||
      rowsOf(show)
        .flat()
        .some((node) => node.src);
    if (pictures && !show.credit) {
      errors.push(`${name}: "${show.type}" needs a "credit" (author, licence)`);
    }
  }
}

const CONTENTS = ["title", "text", "stamp", "value", "items", "src", "show"];

function checkThread({ name, show }, errors, warnings) {
  const rows = rowsOf(show);
  if (!rows.length) {
    errors.push(`${name}: "thread" needs "nodes"`);
  }
  let last = -Infinity;
  rows.forEach((row, r) => {
    const from = row[0]?.from;
    if (row.length > 3) {
      errors.push(`${name}: ${row.length} boxes side by side, 3 at most`);
    }
    if (from && r && !rows[r - 1][from - 1]) {
      errors.push(`${name}: "from": ${from}, but the row before is shorter`);
    }
    for (const node of row) {
      const label = node.title ?? node.text ?? node.stamp ?? node.label ?? "";
      if (!CONTENTS.some((key) => node[key] !== undefined)) {
        errors.push(`${name}: a box needs one of ${CONTENTS.join(", ")}`);
      }
      if (["image", "clip", "thread"].includes(node.show?.type)) {
        errors.push(
          `${name}: "${node.show.type}" does not fit in a box. For a picture, use "src"`,
        );
      }
      if (node.at < last) {
        errors.push(
          `${name}: "${label}" is said before the box above it. Keep the order of the words`,
        );
      }
      last = node.at;
      if (label.length > 42) {
        warnings.push(
          `${name}: "${label}" is long for a box. The voice says the sentence, the box keeps 2 to 5 words`,
        );
      }
    }
  });
}

function checkLoops(film, timed, long, errors, warnings) {
  const loops = film.loops ?? [];
  if (long && !loops.length) {
    warnings.push(
      'no open question: add "loops" ({ "open", "close" }), so that something pulls the viewer to the next chapter',
    );
  }
  for (const { open, close } of loops) {
    const from = findPhrase(timed.script, open ?? "", 0, timed.script.length);
    const to = findPhrase(timed.script, close ?? "", 0, timed.script.length);
    if (!open || from < 0) {
      errors.push(`loop: "${open}" is not in the script`);
    } else if (!close || to < 0) {
      errors.push(`loop "${open}" is never closed`);
    } else if (to <= from) {
      errors.push(`loop "${open}" is closed before it opens`);
    }
  }
}

export function checkFilm(film, timed = timeFilm(film)) {
  const errors = [];
  const warnings = [];
  const { scenes, duration } = timed;
  const long = duration >= LONG_SEC;
  const maxStill = long ? 8 : 4;

  if (!film.promise) {
    warnings.push(
      '"promise" is missing: one sentence, what the viewer knows at the end. The title, the hook and the ending must keep it',
    );
  }
  if (film.targetSec && Math.abs(duration / film.targetSec - 1) > 0.1) {
    warnings.push(
      `the script lasts about ${Math.round(duration)} s for a target of ${film.targetSec} s`,
    );
  }
  if (GREETING.test(scenes[0].say.trim())) {
    errors.push(
      "scene 1.1 opens with a greeting or an announcement: start with the tension",
    );
  }
  const firstChange =
    scenes[0].show.type === "thread"
      ? Math.min(scenes[0].end, ...scenes[0].cues.filter((cue) => cue > 1))
      : scenes[0].end;
  if (firstChange > (long ? 15 : 5)) {
    warnings.push(
      `the first picture stays ${firstChange.toFixed(1)} s: change it sooner`,
    );
  }
  const opening = scenes[0].show;
  if (opening.type === "thread") {
    if (rowsOf(opening)[0]?.[0]?.on) {
      errors.push(
        'scene 1.1: the first frame is empty. Remove "on" from the first box',
      );
    }
  } else if (
    !opening.heading &&
    !["title", "image", "clip", "document"].includes(opening.type)
  ) {
    errors.push(
      'scene 1.1: the first frame is empty. Add a "heading", or open on a title, an image or a clip',
    );
  }
  checkSources(film, scenes, errors, warnings);
  checkLoops(film, timed, long, errors, warnings);
  scenes
    .filter((scene) => scene.show.type === "thread")
    .forEach((scene) => checkThread(scene, errors, warnings));

  scenes.forEach((scene, i) => {
    const cues = [...scene.cues, scene.end].sort((a, b) => a - b);
    const still = Math.max(...cues.slice(1).map((cue, k) => cue - cues[k]));
    if (still > maxStill) {
      warnings.push(
        `${scene.name}: ${still.toFixed(1)} s without a change. Split it, or reveal an element on a word with "on"`,
      );
    }
    if (
      i > 1 &&
      scene.show.type !== "thread" &&
      scenes[i - 1].show.type === scene.show.type &&
      scenes[i - 2].show.type === scene.show.type
    ) {
      warnings.push(`${scene.name}: third "${scene.show.type}" in a row`);
    }
    for (const sentence of sentences(scene.say)) {
      const count = splitWords(sentence).length;
      if (count > 28) {
        warnings.push(
          `${scene.name}: a sentence of ${count} words is hard to say in one breath`,
        );
      }
    }
  });

  const starts = chapterStarts(film, scenes);
  if (long && film.chapters.length < MIN_CHAPTERS) {
    errors.push(
      `a film of ${Math.round(duration / 60)} min needs at least ${MIN_CHAPTERS} chapters`,
    );
  }
  film.chapters.forEach((chapter, c) => {
    const length = (starts[c + 1] ?? duration) - starts[c];
    if (long && !chapter.title) {
      errors.push(`chapter ${c + 1} has no title`);
    }
    if (long && length < MIN_CHAPTER_SEC) {
      errors.push(
        `chapter ${c + 1} lasts ${length.toFixed(1)} s: YouTube needs ${MIN_CHAPTER_SEC} s`,
      );
    }
    if (long && c && !["but", "therefore"].includes(chapter.link)) {
      warnings.push(
        `chapter ${c + 1}: "link" must be "but" or "therefore". If only "and then" fits, move or cut the chapter`,
      );
    }
  });
  if (timed.match !== null && timed.match < 0.85) {
    warnings.push(
      `${Math.round(timed.match * 100)} % of the script is heard in the voice: update the script to what is really said`,
    );
  }
  return { errors, warnings, duration };
}

function chapterStarts(film, scenes) {
  return film.chapters.map(
    (_, c) => scenes.find((scene) => scene.chapter === c).start,
  );
}

const shortSource = (source) =>
  [source.short ?? source.title, source.date].filter(Boolean).join(", ");

// Thread scenes that follow each other are one map: the camera never cuts.
function joinThreads(scenes) {
  const joined = [];
  for (const scene of scenes) {
    const last = joined.at(-1);
    if (scene.show.type !== "thread") {
      joined.push(scene);
      continue;
    }
    const note = { at: scene.start, text: scene.note };
    if (last?.show.type === "thread") {
      last.end = scene.end;
      last.show.nodes.push(...scene.show.nodes);
      last.show.notes.push(note);
    } else {
      const show = { ...scene.show, notes: [note] };
      joined.push({ ...scene, show, note: "" });
    }
  }
  return joined;
}

// Data of the page for the whole film or one chapter, with times from zero.
export function pageData(film, timed, { chapter, format, fps = 30 } = {}) {
  const starts = chapterStarts(film, timed.scenes);
  const snap = (t) => Math.round(t * fps) / fps;
  const from = chapter ? snap(starts[chapter - 1]) : 0;
  const to = snap(
    chapter ? (starts[chapter] ?? timed.duration) : timed.duration,
  );
  const size = format ?? film.format;
  const move = (t) => Math.round((t - from) * 1000) / 1000;
  const asset = (src) => {
    const path = resolve(film.dir, src);
    need(existsSync(path), `file not found: ${src}`);
    return pathToFileURL(path).href;
  };
  const scenes = timed.scenes
    .filter((scene) => !chapter || scene.chapter === chapter - 1)
    .map((scene) => {
      const show = structuredClone(scene.show);
      const visit = (node) => {
        if (node && typeof node === "object") {
          if (typeof node.at === "number") {
            node.at = move(node.at);
          }
          Object.values(node).forEach(visit);
          for (const key of ["src", "frames"]) {
            if (node[key]) {
              node[key] = asset(node[key]);
            }
          }
          if (node.icon?.includes(".")) {
            node.icon = asset(node.icon);
          }
          if (typeof node.geo === "string") {
            node.geo = JSON.parse(
              readFileSync(resolve(film.dir, node.geo), "utf8"),
            );
          }
        }
      };
      visit(show);
      const label = [scene.source ?? []]
        .flat()
        .map((id) => shortSource(film.sources[id]));
      return {
        start: Math.max(0, move(scene.start)),
        end: Math.min(move(to), move(scene.end)),
        show,
        enter: scene.enter,
        note: [
          ...(scene.example
            ? [
                film.lang?.startsWith("fr")
                  ? "Exemple illustratif"
                  : "Illustrative example",
              ]
            : []),
          ...(show.credit ? [show.credit] : []),
          ...(label.length
            ? [
                `Source : ${label.join(" · ")}`.replace(
                  "Source :",
                  film.lang?.startsWith("fr") ? "Source :" : "Source:",
                ),
              ]
            : []),
        ].join(" · "),
      };
    });
  return {
    lang: film.lang ?? "en",
    theme: film.theme ?? {},
    // A short is watched muted; a long film gets a subtitle file instead.
    captions: film.captions ?? size !== "youtube",
    draft: timed.match === null,
    duration: move(to),
    chapter: chapter ? film.chapters[chapter - 1].title : film.title,
    scenes: joinThreads(scenes),
    words: timed.words
      .filter((w) => w.end > from && w.start < to)
      .map((w) => ({ word: w.word, start: move(w.start), end: move(w.end) })),
  };
}

function writePage(film, data, name) {
  const folder = join(film.dir, "film-build");
  mkdirSync(folder, { recursive: true });
  const html = readFileSync(
    film.template ? join(film.dir, film.template) : TEMPLATE,
    "utf8",
  );
  const json = JSON.stringify(data).replace(/</g, "\\u003c");
  need(
    html.includes('<script src="film.js"></script>'),
    "the template no longer loads film.js",
  );
  const page = html.replace(
    '<script src="film.js"></script>',
    () => `<script>window.FILM = ${json};</script>`,
  );
  const path = join(folder, `${name}.html`);
  writeFileSync(path, page);
  return { path, page };
}

export function buildPage(film, timed, options = {}) {
  const data = pageData(film, timed, options);
  const name = `${options.format ?? film.format}-${options.chapter ? `chapter-${options.chapter}` : "film"}`;
  return { data, ...writePage(film, data, name) };
}

function pageHash(page, data, size, fps) {
  const hash = createHash("sha256").update(page).update(`${size}@${fps}`);
  // The files shown are not in the page: a new version must change the name.
  const files = JSON.stringify(data.scenes).match(/file:\/\/[^"]+/g) ?? [];
  for (const file of files) {
    const { size: bytes, mtimeMs } = statSync(fileURLToPath(file));
    hash.update(`${bytes}:${mtimeMs}`);
  }
  return hash.digest("hex").slice(0, 16);
}

function renderPart(part, [width, height], fps) {
  return new Promise((done, fail) => {
    const child = spawn(
      process.execPath,
      [
        join(HERE, "render_html_video.mjs"),
        part.page,
        part.out,
        "--width",
        width,
        "--height",
        height,
        "--fps",
        fps,
        "--duration",
        part.duration.toFixed(4),
        "--mode",
        "ffmpeg",
        "--codec",
        "h264",
        "--profile",
        "quality",
      ].map(String),
      { stdio: ["ignore", "ignore", "pipe"] },
    );
    let log = "";
    child.stderr.on("data", (chunk) => (log += chunk));
    child.on("error", fail);
    child.on("close", (code) =>
      code === 0
        ? done(log.match(/^WARN .*restarted$/gm))
        : fail(
            new Error(`chapter ${part.chapter}: ${log.trim().slice(0, 800)}`),
          ),
    );
  });
}

function ffmpeg(args) {
  const result = spawnSync(
    resolveFfmpegBinary().binary ?? "ffmpeg",
    ["-y", "-hide_banner", "-loglevel", "error", ...args],
    { encoding: "utf8" },
  );
  need(
    result.status === 0,
    `ffmpeg failed: ${String(result.stderr ?? result.error)
      .trim()
      .slice(-800)}`,
  );
}

// Voice first, music under it and ducked, one sound at the start of the scenes
// that ask for it, -14 LUFS.
export function audioArgs(film, from, duration, scenes = []) {
  const inputs = [];
  const chains = [];
  const mix = [];
  const stereo = "aresample=48000,aformat=channel_layouts=stereo";
  // Input 0 is the picture. Returns the label of the new sound input.
  const add = (...args) => {
    inputs.push(...args);
    return `[${inputs.filter((arg) => arg === "-i").length}:a]${stereo}`;
  };
  if (film.voice) {
    const file = join(film.dir, film.voice.replace(/\.js$/, ".wav"));
    const voice = add("-ss", String(from), "-t", String(duration), "-i", file);
    chains.push(film.music ? `${voice},asplit[v][k]` : `${voice}[v]`);
    mix.push("[v]");
  }
  if (film.music) {
    const file = join(film.dir, film.music);
    const music = add("-stream_loop", "-1", "-t", String(duration), "-i", file);
    const fade = `afade=t=out:st=${Math.max(0, duration - 1.5).toFixed(3)}:d=1.5`;
    if (film.voice) {
      chains.push(
        `${music},volume=0.22,${fade}[m]`,
        "[m][k]sidechaincompress=threshold=0.03:ratio=6:attack=15:release=300[d]",
      );
      mix.push("[d]");
    } else {
      chains.push(`${music},${fade}[m]`);
      mix.push("[m]");
    }
  }
  // "sound" of a scene plays when it starts; in a thread, each box may have one.
  const sounds = scenes.flatMap((scene) => [
    { at: scene.start, file: scene.sound },
    ...(scene.show ? rowsOf(scene.show).flat() : []).map((node) => ({
      at: node.at,
      file: node.sound ?? scene.show.sound,
    })),
  ]);
  sounds.forEach(({ at: start, file }, i) => {
    const at = start - from;
    if (file && at > -0.02 && at < duration) {
      const delay = Math.max(0, Math.round(at * 1000));
      const sound = add("-i", join(film.dir, file));
      chains.push(`${sound},volume=0.35,adelay=${delay}:all=1[s${i}]`);
      mix.push(`[s${i}]`);
    }
  });
  if (!mix.length) {
    return null;
  }
  const loud = `loudnorm=I=-14:TP=-1.5:LRA=11,aresample=48000,apad=whole_dur=${duration}`;
  chains.push(
    `${mix.join("")}amix=inputs=${mix.length}:normalize=0,${loud}[a]`,
  );
  return { inputs, graph: chains.join(";") };
}

export async function renderFilm(
  film,
  output,
  { chapter, format, fps = 30, jobs = 2 } = {},
) {
  const timed = timeFilm(film);
  const { errors } = checkFilm(film, timed);
  need(!errors.length, `fix the script first:\n${errors.join("\n")}`);
  const size = FORMATS[format ?? film.format];
  const chapters = chapter ? [chapter] : film.chapters.map((_, c) => c + 1);
  const parts = chapters.map((number) => {
    const { data, path, page } = buildPage(film, timed, {
      chapter: number,
      format,
      fps,
    });
    const hash = pageHash(page, data, size, fps);
    return {
      chapter: number,
      page: path,
      duration: data.duration,
      out: join(film.dir, "film-build", `part-${number}-${hash}.mp4`),
    };
  });
  const todo = parts.filter((part) => !existsSync(part.out));
  console.log(
    `${parts.length - todo.length} chapter(s) already rendered, ${todo.length} to render`,
  );
  const queue = [...todo];
  const work = async () => {
    for (let part = queue.shift(); part; part = queue.shift()) {
      const temporary = part.out.replace(/\.mp4$/, ".tmp.mp4");
      const restarts = await renderPart({ ...part, out: temporary }, size, fps);
      restarts?.forEach((line) => console.warn(line));
      ffmpeg(["-i", temporary, "-c", "copy", part.out]);
      console.log(`chapter ${part.chapter}: ${part.duration.toFixed(1)} s`);
    }
  };
  await Promise.all(Array.from({ length: Math.min(jobs, todo.length) }, work));

  const list = join(film.dir, "film-build", "parts.txt");
  writeFileSync(
    list,
    parts
      .map(
        (part) =>
          `file '${part.out.replace(/\\/g, "/").replace(/'/g, "'\\''")}'\n`,
      )
      .join(""),
  );
  const duration = parts.reduce((sum, part) => sum + part.duration, 0);
  const from = chapter
    ? Math.round(chapterStarts(film, timed.scenes)[chapter - 1] * fps) / fps
    : 0;
  const audio = audioArgs(film, from, duration, timed.scenes);
  const video = ["-f", "concat", "-safe", "0", "-i", list];
  ffmpeg(
    audio
      ? [
          ...video,
          ...audio.inputs,
          "-filter_complex",
          audio.graph,
          "-map",
          "0:v",
          "-map",
          "[a]",
          "-c:v",
          "copy",
          "-c:a",
          "aac",
          "-b:a",
          "192k",
          "-t",
          duration.toFixed(4),
          "-movflags",
          "+faststart",
          output,
        ]
      : [...video, "-c", "copy", "-movflags", "+faststart", output],
  );
  return { duration, rendered: todo.length };
}

const clock = (t) => {
  const s = Math.floor(t);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, "0");
  const ss = String(s % 60).padStart(2, "0");
  return s >= 3600 ? `${Math.floor(s / 3600)}:${mm}:${ss}` : `${mm}:${ss}`;
};

const srtTime = (t) => {
  const ms = Math.round(t * 1000);
  const two = (n) => String(Math.floor(n)).padStart(2, "0");
  return `${two(ms / 3600000)}:${two((ms / 60000) % 60)}:${two((ms / 1000) % 60)},${String(ms % 1000).padStart(3, "0")}`;
};

export function subtitles(words) {
  const lines = [];
  for (const word of words) {
    const last = lines.at(-1);
    const text = last ? [...last, word].map((w) => w.word).join(" ") : "";
    const cut =
      !last ||
      text.length > 76 ||
      /[.!?…]$/.test(last.at(-1).word) ||
      word.end - last[0].start > 6;
    if (cut) {
      lines.push([word]);
    } else {
      last.push(word);
    }
  }
  return lines
    .map((line, i) => {
      const next = lines[i + 1]?.[0].start ?? Infinity;
      const end = Math.min(
        next,
        Math.max(line.at(-1).end + 0.2, line[0].start + 1),
      );
      const text = line.map((w) => w.word).join(" ");
      const middle =
        text.length > 42
          ? text.lastIndexOf(" ", Math.ceil(text.length / 2) + 4)
          : -1;
      return `${i + 1}\n${srtTime(line[0].start)} --> ${srtTime(end)}\n${middle > 0 ? `${text.slice(0, middle)}\n${text.slice(middle + 1)}` : text}\n`;
    })
    .join("\n");
}

export function description(film, timed) {
  const starts = chapterStarts(film, timed.scenes);
  const used = new Set(
    timed.scenes.flatMap((scene) => [scene.source ?? []].flat()),
  );
  const credits = [
    ...new Set(timed.scenes.map((scene) => scene.show.credit).filter(Boolean)),
  ];
  const blocks = [film.title, film.promise];
  const valid =
    film.chapters.length >= MIN_CHAPTERS &&
    starts.every(
      (start, c) =>
        (starts[c + 1] ?? timed.duration) - start >= MIN_CHAPTER_SEC,
    );
  if (valid) {
    blocks.push(
      film.chapters
        .map((chapter, c) => `${clock(starts[c])} ${chapter.title}`)
        .join("\n"),
    );
  }
  if (used.size) {
    blocks.push(
      `Sources\n${[...used].map((id) => `- ${[film.sources[id].title, film.sources[id].date].filter(Boolean).join(", ")}: ${film.sources[id].url}`).join("\n")}`,
    );
  }
  if (credits.length) {
    blocks.push(`Images\n${credits.map((credit) => `- ${credit}`).join("\n")}`);
  }
  return `${blocks.filter(Boolean).join("\n\n")}\n`;
}

function parseArgs(argv) {
  const options = {};
  const files = [];
  for (let i = 0; i < argv.length; i += 1) {
    const flag = argv[i];
    if (!flag.startsWith("--")) {
      files.push(flag);
      continue;
    }
    const value = argv[(i += 1)];
    if (flag === "--format") {
      need(
        FORMATS[value],
        `--format must be one of ${Object.keys(FORMATS).join(", ")}`,
      );
      options.format = value;
    } else if (["--chapter", "--fps", "--jobs"].includes(flag)) {
      need(
        Number.isInteger(+value) && +value > 0,
        `${flag} must be a positive integer`,
      );
      options[flag.slice(2)] = +value;
    } else {
      throw new Error(`unknown option ${flag}\n${USAGE}`);
    }
  }
  return { files, options };
}

export async function main(argv) {
  const [command, ...rest] = argv;
  const { files, options } = parseArgs(rest);
  need(
    ["check", "build", "render", "publish"].includes(command) && files[0],
    USAGE,
  );
  const film = loadFilm(files[0]);
  need(
    !options.chapter || options.chapter <= film.chapters.length,
    `there is no chapter ${options.chapter}`,
  );
  if (command === "render") {
    need(files[1]?.endsWith(".mp4"), USAGE);
    const { duration } = await renderFilm(film, files[1], options);
    console.log(`VIDEO ${files[1]} (${duration.toFixed(1)} s)`);
    return 0;
  }
  const timed = timeFilm(film);
  if (command === "build") {
    const { path, data } = buildPage(film, timed, options);
    const [width, height] = FORMATS[options.format ?? film.format];
    console.log(
      `PAGE ${path}\nuse --width ${width} --height ${height} --duration ${Math.ceil(data.duration)}`,
    );
    return 0;
  }
  if (command === "publish") {
    writeFileSync(join(film.dir, "description.txt"), description(film, timed));
    writeFileSync(join(film.dir, "subtitles.srt"), subtitles(timed.words));
    console.log(
      `WROTE description.txt and subtitles.srt${film.voice ? "" : " (estimated times: run again with the final voice)"}`,
    );
    return 0;
  }
  const { errors, warnings, duration } = checkFilm(film, timed);
  errors.forEach((message) => console.log(`ERROR ${message}`));
  warnings.forEach((message) => console.log(`WARN ${message}`));
  chapterStarts(film, timed.scenes).forEach((start, c) =>
    console.log(
      `${clock(start)} ${film.chapters[c].title ?? `chapter ${c + 1}`}`,
    ),
  );
  console.log(
    `${errors.length ? "FAILED" : "OK"} ${timed.script.length} words, ${clock(duration)}${film.voice ? "" : " (estimated)"}, ${timed.scenes.length} scenes`,
  );
  return errors.length ? 1 : 0;
}

if (
  process.argv[1] &&
  realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
) {
  main(process.argv.slice(2)).then(
    (code) => (process.exitCode = code),
    (error) => {
      console.error(error.message);
      process.exitCode = 1;
    },
  );
}
