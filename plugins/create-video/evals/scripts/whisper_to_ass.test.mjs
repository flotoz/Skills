import { strict as assert } from "node:assert";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
  buildAssSubtitles,
  extractWords,
  groupWordPhrases,
  parseCliArgs,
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
});
