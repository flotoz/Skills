import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const PRESETS = new Map([
  [
    "shorts",
    {
      playResX: 1080,
      playResY: 1920,
      fontSize: 72,
      maxChars: 20,
      marginL: 90,
      marginR: 170,
      marginV: 420,
    },
  ],
  [
    "1080p",
    {
      playResX: 1920,
      playResY: 1080,
      fontSize: 54,
      maxChars: 42,
      marginL: 80,
      marginR: 80,
      marginV: 130,
    },
  ],
]);

const DEFAULT_FONT = "Inter";
const DEFAULT_MAX_WORDS = 3;
const HOLD_SEC = 0.35; // a phrase stays a moment after its last word
// highlight: the spoken word is coloured. pop: the phrase also jumps in.
// word: one large word at a time. clean: no colour, for a sober film.
const STYLES = new Set(["highlight", "pop", "word", "clean"]);
const DEFAULT_ACCENT_ASS = "&H0000D4FF"; // Warm gold/amber in ASS BGR
const DEFAULT_PRIMARY_ASS = "&H00FFFFFF";
const DEFAULT_OUTLINE_ASS = "&H00000000";
const MIN_WORDS = 1;
const MAX_WORDS = 6;
const EXIT_SUCCESS = 0;
const EXIT_FAILURE = 1;
const CLI_ARGS_START = 2;
const ARGV_SCRIPT_INDEX = 1;
const UTF8_BOM_PATTERN = /^\uFEFF/;

function formatAssTime(seconds) {
  const clamped = Math.max(0, Number.isFinite(seconds) ? seconds : 0);
  const totalCentis = Math.round(clamped * 100);
  const hours = Math.floor(totalCentis / 360000);
  const minutes = Math.floor((totalCentis % 360000) / 6000);
  const secs = Math.floor((totalCentis % 6000) / 100);
  const centis = totalCentis % 100;
  return `${hours}:${String(minutes).padStart(2, "0")}:${String(secs).padStart(2, "0")}.${String(centis).padStart(2, "0")}`;
}

function escapeAssText(text) {
  return String(text ?? "")
    .replace(/\\/g, "\\\\")
    .replace(/\{/g, "\\{")
    .replace(/\}/g, "\\}")
    .replace(/\r?\n/g, " ")
    .trim();
}

export function extractWords(whisperJson) {
  const words = [];
  if (!whisperJson || typeof whisperJson !== "object") {
    return words;
  }
  const segments = Array.isArray(whisperJson.segments)
    ? whisperJson.segments
    : Array.isArray(whisperJson)
      ? whisperJson
      : [];
  for (const segment of segments) {
    if (Array.isArray(segment?.words) && segment.words.length > 0) {
      for (const w of segment.words) {
        const token = escapeAssText(w.word ?? w.text);
        if (!token) {
          continue;
        }
        words.push({
          word: token,
          start: Number(w.start ?? segment.start ?? 0),
          end: Number(w.end ?? segment.end ?? 0),
        });
      }
      continue;
    }
    const text = escapeAssText(segment?.text);
    if (!text) {
      continue;
    }
    const tokens = text.split(/\s+/).filter(Boolean);
    const start = Number(segment.start ?? 0);
    const end = Number(segment.end ?? start + tokens.length * 0.35);
    const step = tokens.length > 0 ? (end - start) / tokens.length : 0;
    for (let i = 0; i < tokens.length; i += 1) {
      words.push({
        word: tokens[i],
        start: start + i * step,
        end: start + (i + 1) * step,
      });
    }
  }
  return words;
}

export function groupWordPhrases(
  words,
  maxWords = DEFAULT_MAX_WORDS,
  maxChars = Infinity,
) {
  const phrases = [];
  let bucket = [];
  for (const item of words) {
    const prev = bucket[bucket.length - 1];
    const hasPause = prev && item.start - prev.end > 0.6;
    const prevEndedSentence = prev && /[.!?]$/.test(prev.word);
    const length = [...bucket, item].map((w) => w.word).join(" ").length;
    const tooLong = bucket.length > 0 && length > maxChars;
    if (
      tooLong ||
      bucket.length >= maxWords ||
      (bucket.length > 0 && (hasPause || prevEndedSentence))
    ) {
      phrases.push(bucket);
      bucket = [];
    }
    bucket.push(item);
  }
  if (bucket.length > 0) {
    phrases.push(bucket);
  }
  return phrases;
}

const plainWord = (word) => word.toLowerCase().replace(/[^\p{L}\p{N}%]/gu, "");

export function buildAssSubtitles(
  whisperJson,
  {
    preset = "shorts",
    font = DEFAULT_FONT,
    maxWords = DEFAULT_MAX_WORDS,
    accentColor = DEFAULT_ACCENT_ASS,
    style = "highlight",
    keyWords = [],
  } = {},
) {
  const cfg = PRESETS.get(preset) ?? PRESETS.get("shorts");
  const words = extractWords(whisperJson);
  const phrases = groupWordPhrases(
    words,
    style === "word" ? 1 : maxWords,
    cfg.maxChars,
  );
  const fontSize = Math.round(cfg.fontSize * (style === "word" ? 1.4 : 1));
  const keys = new Set(keyWords.map(plainWord));

  const header = [
    "[Script Info]",
    "ScriptType: v4.00+",
    `PlayResX: ${cfg.playResX}`,
    `PlayResY: ${cfg.playResY}`,
    "WrapStyle: 2",
    "ScaledBorderAndShadow: yes",
    "",
    "[V4+ Styles]",
    "Format: Name, Fontname, Fontsize, PrimaryColour, SecondaryColour, OutlineColour, BackColour, Bold, Italic, Underline, StrikeOut, ScaleX, ScaleY, Spacing, Angle, BorderStyle, Outline, Shadow, Alignment, MarginL, MarginR, MarginV, Encoding",
    `Style: Caption,${font},${fontSize},${DEFAULT_PRIMARY_ASS},${accentColor},${DEFAULT_OUTLINE_ASS},&H96000000,-1,0,0,0,100,100,0,0,1,4,2,2,${cfg.marginL},${cfg.marginR},${cfg.marginV},1`,
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  ];

  const dialogues = [];
  for (const [p, phrase] of phrases.entries()) {
    const following = phrases[p + 1]?.[0].start ?? Infinity;
    for (let activeIdx = 0; activeIdx < phrase.length; activeIdx += 1) {
      const current = phrase[activeIdx];
      const next = phrase[activeIdx + 1];
      const start = current.start;
      // Up to the next word: a phrase that blinks between words tires the eye.
      const end = Math.max(
        start + 0.05,
        next ? next.start : Math.min(current.end + HOLD_SEC, following),
      );
      // A long word is made smaller instead of leaving the frame.
      const room = cfg.maxChars / (style === "word" ? 1.4 : 1);
      const long = phrase.map((w) => w.word).join(" ").length;
      const fit =
        long > room ? `{\\fs${Math.floor((fontSize * room) / long)}}` : "";
      const entrance =
        style !== "clean" && style !== "highlight" && activeIdx === 0
          ? "{\\fscx82\\fscy82\\t(0,110,\\fscx100\\fscy100)}"
          : "";
      const rendered = phrase
        .map((entry, idx) =>
          keys.has(plainWord(entry.word)) ||
          (idx === activeIdx && ["highlight", "pop"].includes(style))
            ? `{\\c${accentColor}}${entry.word}{\\c${DEFAULT_PRIMARY_ASS}}`
            : entry.word,
        )
        .join(" ");
      dialogues.push(
        `Dialogue: 0,${formatAssTime(start)},${formatAssTime(end)},Caption,,0,0,0,,${fit}${entrance}${rendered}`,
      );
    }
  }
  return `${[...header, ...dialogues].join("\n")}\n`;
}

export function parseCliArgs(argv) {
  const options = {
    inputPath: undefined,
    outputPath: undefined,
    preset: "shorts",
    font: DEFAULT_FONT,
    maxWords: DEFAULT_MAX_WORDS,
    style: "highlight",
    keyWords: [],
  };
  const positionals = [];
  for (let i = 0; i < argv.length; i += 1) {
    const token = argv[i];
    if (token === "--preset") {
      options.preset = argv[i + 1];
      i += 1;
      continue;
    }
    if (token === "--font") {
      options.font = argv[i + 1];
      i += 1;
      continue;
    }
    if (token === "--max-words") {
      options.maxWords = Number(argv[i + 1]);
      i += 1;
      continue;
    }
    if (token === "--style") {
      options.style = argv[i + 1];
      i += 1;
      continue;
    }
    if (token === "--key") {
      options.keyWords = (argv[i + 1] ?? "").split(",").filter(Boolean);
      i += 1;
      continue;
    }
    if (token.startsWith("--")) {
      return { error: `Unknown flag: ${token}` };
    }
    positionals.push(token);
  }
  options.inputPath = positionals[0];
  options.outputPath = positionals[1];
  if (!options.inputPath || !options.outputPath) {
    return {
      error:
        "Usage: node whisper_to_ass.mjs <transcript.json> <captions.ass> [--preset shorts|1080p] [--font Inter] [--max-words 3] [--style highlight|pop|word|clean] [--key word,word]",
    };
  }
  if (!PRESETS.has(options.preset)) {
    return {
      error: `Invalid --preset "${options.preset}"; expected shorts or 1080p`,
    };
  }
  if (!STYLES.has(options.style)) {
    return { error: `--style must be one of: ${[...STYLES].join(", ")}` };
  }
  if (
    !Number.isInteger(options.maxWords) ||
    options.maxWords < MIN_WORDS ||
    options.maxWords > MAX_WORDS
  ) {
    return {
      error: `--max-words must be an integer between ${MIN_WORDS} and ${MAX_WORDS}`,
    };
  }
  return options;
}

export function runCli(argv) {
  const parsed = parseCliArgs(argv);
  if (parsed.error) {
    console.error(parsed.error);
    return EXIT_FAILURE;
  }
  let data;
  try {
    const raw = readFileSync(parsed.inputPath, "utf8").replace(
      UTF8_BOM_PATTERN,
      "",
    );
    data = JSON.parse(raw);
  } catch (error) {
    console.error(
      `Failed to read JSON from ${parsed.inputPath}: ${error.message}`,
    );
    return EXIT_FAILURE;
  }
  const ass = buildAssSubtitles(data, parsed);
  writeFileSync(parsed.outputPath, ass, "utf8");
  console.log(
    `ASS   wrote ${parsed.outputPath} (${parsed.preset}, font: ${parsed.font})`,
  );
  return EXIT_SUCCESS;
}

if (
  process.argv[ARGV_SCRIPT_INDEX] &&
  import.meta.url ===
    pathToFileURL(realpathSync(process.argv[ARGV_SCRIPT_INDEX])).href
) {
  process.exit(runCli(process.argv.slice(CLI_ARGS_START)));
}
