import { strict as assert } from "node:assert";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
  buildAssSubtitles,
  extractWords,
  groupWordPhrases,
  parseCliArgs,
  parseTranscript,
  runCli,
} from "../../skills/create-video/scripts/whisper_to_ass.mjs";

describe("whisper_to_ass", () => {
  it("groups word timestamps into readable 2-4 word phrases and locks a single font in safe zone", () => {
    const sample = {
      segments: [
        {
          start: 0,
          end: 2.0,
          words: [
            { word: "Stop", start: 0.0, end: 0.3 },
            { word: "changing", start: 0.3, end: 0.7 },
            { word: "fonts.", start: 0.7, end: 1.1 },
            { word: "Keep", start: 1.2, end: 1.5 },
            { word: "one", start: 1.5, end: 1.7 },
            { word: "style.", start: 1.7, end: 2.0 },
          ],
        },
      ],
    };
    const words = extractWords(sample);
    assert.equal(words.length, 6);
    const phrases = groupWordPhrases(words, 3);
    assert.equal(phrases.length, 2);

    const ass = buildAssSubtitles(sample, { preset: "shorts", font: "Inter" });
    assert.match(ass, /PlayResX: 1080/);
    assert.match(ass, /PlayResY: 1920/);
    assert.match(ass, /Style: Caption,Inter,72,.*90,170,420,1/);
    assert.match(
      ass,
      /\{\\c&H0000D4FF\}Stop\{\\c&H00FFFFFF\} changing fonts\./,
    );
  });

  it("keeps a phrase on screen between words, fits long words and colours keys", () => {
    const words = [
      { word: "Anticonstitutionnellement", start: 0, end: 0.4 },
      { word: "secret", start: 0.8, end: 1 },
    ];
    const captions = buildAssSubtitles(
      { segments: [{ words }] },
      { style: "word", keyWords: ["Secret"] },
    );
    const [long, key] = captions.match(/^Dialogue.*$/gm);
    assert.match(long, /\\fs\d+/);
    assert.match(key, /\{\\c&H0000D4FF\}secret/);
    const clean = buildAssSubtitles(
      { segments: [{ words: words.slice(1) }] },
      { style: "clean" },
    );
    assert.match(clean, /0:00:01\.35.*,,secret$/m);
    assert.ok(parseCliArgs(["a", "b", "--style", "neon"]).error);
  });

  it("handles segment-only transcripts without word timestamps and runs CLI cleanly", () => {
    const dir = mkdtempSync(join(tmpdir(), "whisper-ass-test-"));
    try {
      const jsonPath = join(dir, "transcript.json");
      const assPath = join(dir, "captions.ass");
      writeFileSync(
        jsonPath,
        JSON.stringify({
          segments: [{ start: 0, end: 1.5, text: "Clean captions win." }],
        }),
        "utf8",
      );
      assert.ok(parseCliArgs(["only-one.json"]).error.includes("Usage:"));
      assert.ok(
        parseCliArgs([
          "in.json",
          "out.ass",
          "--preset",
          "cinema",
        ]).error.includes("Invalid --preset"),
      );
      const code = runCli([
        jsonPath,
        assPath,
        "--preset",
        "1080p",
        "--max-words",
        "3",
      ]);
      assert.equal(code, 0);
      const content = readFileSync(assPath, "utf8");
      assert.match(content, /PlayResX: 1920/);
      assert.match(content, /Clean/);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  // Shapes copied from real outputs of each tool.
  const read = (data) =>
    extractWords(
      parseTranscript(typeof data === "string" ? data : JSON.stringify(data)),
    );

  it("reads whisper.cpp: tokens become words, marks go, milliseconds become seconds", () => {
    const token = (text, from, to) => ({ text, offsets: { from, to } });
    const words = read({
      transcription: [
        {
          offsets: { from: 0, to: 1400 },
          text: " que l'IA code ?",
          tokens: [
            token("[_BEG_]", 0, 0),
            token(" que", 490, 700),
            token(" l", 700, 770),
            token("'", 770, 840),
            token("IA", 840, 910),
            token(" code", 1070, 1220),
            token(" ?", 1300, 1300),
            token("[_TT_125]", 1400, 1400),
          ],
        },
      ],
    });
    assert.deepEqual(words, [
      { word: "que", start: 0.49, end: 0.7 },
      { word: "l'IA", start: 0.7, end: 0.91 },
      { word: "code ?", start: 1.07, end: 1.3 },
    ]);
    const chinese = read({
      transcription: [
        {
          offsets: { from: 0, to: 400 },
          text: "你好",
          tokens: [token("你", 0, 200), token("好", 200, 400)],
        },
      ],
    });
    assert.equal(chinese.length, 2);
  });

  it("reads one word per line of whisper.cpp, Auto-Editor and a bare word list", () => {
    const expected = [
      { word: "On", start: 0.09, end: 0.15 },
      { word: "te", start: 0.15, end: 0.3 },
    ];
    assert.deepEqual(
      read({
        transcription: [
          { offsets: { from: 0, to: 90 }, text: "" },
          { offsets: { from: 90, to: 150 }, text: " On" },
          { offsets: { from: 150, to: 300 }, text: " te" },
        ],
      }),
      expected,
    );
    const lines =
      '{"start":90,"end":150,"text":"On"}\n{"start":150,"end":300,"text":"te"}\n';
    assert.deepEqual(read(lines), expected);
    assert.deepEqual(read(lines.split("\n")[0]), expected.slice(0, 1));
    assert.deepEqual(read({ text: "On te", words: expected }), expected);
    assert.throws(() => parseTranscript("not json"), SyntaxError);
    assert.throws(() => parseTranscript("not\njson"), SyntaxError);
  });

  it("joins the pieces of a word that whisper.cpp puts on several lines", () => {
    const lines = [" la", " vulgar", "isation", " de", " l", "'", "IA", " ?"];
    const transcription = lines.map((text, i) => ({
      offsets: { from: i * 100, to: i * 100 + 100 },
      text,
    }));
    const expected = ["la", "vulgarisation", "de", "l'IA ?"];
    const spoken = (data) => read(data).map(({ word }) => word);
    assert.deepEqual(spoken({ transcription }), expected);
    const withTokens = transcription.map((line) => ({
      ...line,
      tokens: [{ text: line.text, offsets: line.offsets }],
    }));
    assert.deepEqual(spoken({ transcription: withTokens }), expected);
    assert.equal(read({ transcription })[1].end, 0.3);
  });

  it("joins the two halves of a French elision, and leaves whole words alone", () => {
    const word = (text, start, end) => ({ word: text, start, end });
    const segments = (words) => read({ segments: [{ words }] });
    assert.deepEqual(
      segments([
        word(" que", 0, 0.2),
        word(" l", 0.2, 0.3),
        word("'IA", 0.3, 0.5),
        word(" code", 0.5, 0.8),
        word(" ?", 0.8, 0.8),
      ]),
      [word("que", 0, 0.2), word("l'IA", 0.2, 0.5), word("code ?", 0.5, 0.8)],
    );
    assert.equal(
      segments([word("whole", 0, 1), word("words", 1, 2)]).length,
      2,
    );
  });

  it("fails and writes nothing when the transcript holds no word", () => {
    const dir = mkdtempSync(join(tmpdir(), "whisper-ass-empty-"));
    try {
      const input = join(dir, "unknown.json");
      const output = join(dir, "captions.ass");
      writeFileSync(input, JSON.stringify({ results: [{ said: "hello" }] }));
      assert.equal(runCli([input, output]), 1);
      assert.equal(existsSync(output), false);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
