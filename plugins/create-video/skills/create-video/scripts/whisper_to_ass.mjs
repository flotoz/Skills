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
const NO_SPACE_SCRIPT =
  /[\p{Script=Han}\p{Script=Hiragana}\p{Script=Katakana}\p{Script=Thai}]/u;
const CLOSING_MARK = /^\s*[.,;:!?…%»”)\]]+\s*$/; // French puts a space before some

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

// Whisper writes a space before each word. A piece without one goes on with the
// word before it: "l" then "'IA" is one word. Files without any such space
// (WhisperX) already hold whole words.
function joinPieces(pieces) {
  const textOf = (piece) => String(piece.word ?? piece.text ?? "");
  const spaced = pieces.some((piece) => /^\s/.test(textOf(piece)));
  const words = [];
  for (const piece of pieces) {
    const text = textOf(piece);
    if (!text.trim()) {
      continue;
    }
    const goesOn = spaced && !/^\s/.test(text) && !NO_SPACE_SCRIPT.test(text);
    const last = words.at(-1);
    if (last && (goesOn || CLOSING_MARK.test(text))) {
      last.word += text;
      last.end = piece.end ?? last.end;
    } else {
      words.push({ word: text, start: piece.start, end: piece.end });
    }
  }
  return words;
}

// "[_BEG_]" and the like are marks of whisper.cpp, not speech.
const tokensToPieces = (tokens) =>
  tokens
    .filter(
      ({ text = "", offsets }) => offsets && !/^\[_.*\]$/.test(text.trim()),
    )
    .map(({ text, offsets }) => ({
      word: text,
      start: offsets.from / 1000,
      end: offsets.to / 1000,
    }));

// Lines in milliseconds. Lines of one word, or of one piece of a word, follow each
// other in one segment, so that joinPieces sees the neighbours: " vulgar", "isation".
function linesToSegments(lines) {
  const segments = [];
  let pieces;
  for (const { text, from, to, tokens } of lines) {
    const said = String(text ?? "");
    const line = { text: said.trim(), start: from / 1000, end: to / 1000 };
    if (!line.text) {
      continue;
    }
    const words = Array.isArray(tokens)
      ? tokensToPieces(tokens)
      : [{ word: said, start: line.start, end: line.end }];
    if (/\s/.test(line.text)) {
      pieces = undefined;
      segments.push(Array.isArray(tokens) ? { ...line, words } : line);
    } else if (pieces) {
      pieces.push(...words);
    } else {
      pieces = words;
      segments.push({ words: pieces });
    }
  }
  return segments;
}

// One shape, in seconds, for the files of the usual tools: Whisper,
// faster-whisper, WhisperX, whisper.cpp, and the line by line JSON of
// Auto-Editor and of the whisper filter of FFmpeg.
export function parseTranscript(raw) {
  const text = raw.replace(UTF8_BOM_PATTERN, "").trim();
  let data;
  try {
    data = JSON.parse(text);
  } catch (error) {
    const lines = text.split(/\r?\n/).filter((line) => line.trim());
    if (lines.length < 2) {
      throw error;
    }
    try {
      data = { lines: lines.map((line) => JSON.parse(line)) };
    } catch {
      throw error;
    }
  }
  if (data && "text" in data && "start" in data && "end" in data) {
    data = { lines: [data] }; // a single line is valid JSON by itself
  }
  if (Array.isArray(data?.lines)) {
    return {
      segments: linesToSegments(
        data.lines.map(({ text: said, start, end }) => ({
          text: said,
          from: start,
          to: end,
        })),
      ),
    };
  }
  if (Array.isArray(data?.transcription)) {
    return {
      segments: linesToSegments(
        data.transcription.map(({ text: said, offsets, tokens }) => ({
          text: said,
          from: offsets?.from,
          to: offsets?.to,
          tokens,
        })),
      ),
    };
  }
  if (!data?.segments && Array.isArray(data?.words)) {
    return { segments: [{ words: data.words }] };
  }
  return data;
}

export function extractWords(transcript) {
  const words = [];
  if (!transcript || typeof transcript !== "object") {
    return words;
  }
  const segments = Array.isArray(transcript.segments)
    ? transcript.segments
    : Array.isArray(transcript)
      ? transcript
      : [];
  for (const segment of segments) {
    if (Array.isArray(segment?.words) && segment.words.length > 0) {
      for (const w of joinPieces(segment.words)) {
        const token = escapeAssText(w.word);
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
    data = parseTranscript(readFileSync(parsed.inputPath, "utf8"));
  } catch (error) {
    console.error(
      `Failed to read JSON from ${parsed.inputPath}: ${error.message}`,
    );
    return EXIT_FAILURE;
  }
  const count = extractWords(data).length;
  if (count === 0) {
    console.error(
      `No word found in ${parsed.inputPath}: nothing written. Make the transcript with scripts/transcribe.py`,
    );
    return EXIT_FAILURE;
  }
  const ass = buildAssSubtitles(data, parsed);
  writeFileSync(parsed.outputPath, ass, "utf8");
  console.log(
    `ASS   wrote ${parsed.outputPath} (${count} words, ${parsed.preset}, font: ${parsed.font})`,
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
