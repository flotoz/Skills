import { readFileSync, realpathSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const PRESETS = new Map([
  [
    "shorts",
    {
      playResX: 1080,
      playResY: 1920,
      fontSize: 64,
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
      marginL: 80,
      marginR: 80,
      marginV: 130,
    },
  ],
]);

const DEFAULT_FONT = "Inter";
const DEFAULT_MAX_WORDS = 3;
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

export function groupWordPhrases(words, maxWords = DEFAULT_MAX_WORDS) {
  const phrases = [];
  let bucket = [];
  for (const item of words) {
    const prev = bucket[bucket.length - 1];
    const hasPause = prev && item.start - prev.end > 0.6;
    const prevEndedSentence = prev && /[.!?]$/.test(prev.word);
    if (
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

export function buildAssSubtitles(
  whisperJson,
  {
    preset = "shorts",
    font = DEFAULT_FONT,
    maxWords = DEFAULT_MAX_WORDS,
    accentColor = DEFAULT_ACCENT_ASS,
  } = {},
) {
  const cfg = PRESETS.get(preset) ?? PRESETS.get("shorts");
  const words = extractWords(whisperJson);
  const phrases = groupWordPhrases(words, maxWords);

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
    `Style: Caption,${font},${cfg.fontSize},${DEFAULT_PRIMARY_ASS},${accentColor},${DEFAULT_OUTLINE_ASS},&H96000000,-1,0,0,0,100,100,0,0,1,4,2,2,${cfg.marginL},${cfg.marginR},${cfg.marginV},1`,
    "",
    "[Events]",
    "Format: Layer, Start, End, Style, Name, MarginL, MarginR, MarginV, Effect, Text",
  ];

  const dialogues = [];
  for (const phrase of phrases) {
    for (let activeIdx = 0; activeIdx < phrase.length; activeIdx += 1) {
      const current = phrase[activeIdx];
      const next = phrase[activeIdx + 1];
      const start = current.start;
      const end = Math.max(
        start + 0.05,
        next ? Math.min(current.end, next.start) : current.end,
      );
      const rendered = phrase
        .map((entry, idx) =>
          idx === activeIdx
            ? `{\\c${accentColor}}${entry.word}{\\c${DEFAULT_PRIMARY_ASS}}`
            : entry.word,
        )
        .join(" ");
      dialogues.push(
        `Dialogue: 0,${formatAssTime(start)},${formatAssTime(end)},Caption,,0,0,0,,${rendered}`,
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
        "Usage: node whisper_to_ass.mjs <transcript.json> <captions.ass> [--preset shorts|1080p] [--font Inter] [--max-words 3]",
    };
  }
  if (!PRESETS.has(options.preset)) {
    return {
      error: `Invalid --preset "${options.preset}"; expected shorts or 1080p`,
    };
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
