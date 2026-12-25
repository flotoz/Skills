import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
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
import { resolveFfmpegBinary } from "../../skills/create-video/scripts/render_html_video.mjs";
import {
  RATE,
  assertNoWordCut,
  assertWordTimes,
  assertWordsFit,
  keptRanges,
  measureLevels,
  remapWords,
  runCli,
  toCutTime,
} from "../../skills/create-video/scripts/voice_track.mjs";

// 1 s of tone, 2 s of silence, 1 s of tone.
function toneGapTone() {
  const pcm = new Int16Array(RATE * 4);
  for (let i = 0; i < pcm.length; i += 1) {
    const second = i / RATE;
    const loud = second < 1 || second >= 3;
    pcm[i] = loud ? Math.sin(second * 2 * Math.PI * 220) * 12000 : 0;
  }
  return pcm;
}

describe("voice_track", () => {
  it("shortens a long pause and keeps the speech whole", () => {
    const ranges = keptRanges(toneGapTone(), 0.3);
    assert.equal(ranges.length, 2);
    const total = ranges.reduce((sum, [from, to]) => sum + to - from, 0);
    assert.ok(Math.abs(total - 2.3) < 0.05, String(total));
    assert.ok(ranges[0][1] >= 1 && ranges[1][0] <= 3);
  });

  it("keeps everything without a limit or without a long pause", () => {
    assert.deepEqual(keptRanges(toneGapTone(), 0), [[0, 4]]);
    assert.deepEqual(keptRanges(toneGapTone(), 5), [[0, 4]]);
    assert.deepEqual(keptRanges(new Int16Array(RATE), 0.2), [[0, 1]]);
  });

  it("moves the word times with the cuts", () => {
    const ranges = [
      [0, 1.15],
      [2.85, 4],
    ];
    assert.ok(Math.abs(toCutTime(ranges, 3) - 1.3) < 1e-9);
    const words = remapWords(
      [
        { word: "one", start: 0.2, end: 0.8 },
        { word: "two", start: 3, end: 3.5 },
      ],
      ranges,
    );
    assert.equal(words[0].start, 0.2);
    assert.equal(words[1].start, 1.3);
    assert.equal(words[1].end, 1.8);
  });

  it("measures speech between 0 and 1 for each frame", () => {
    const levels = measureLevels(toneGapTone(), 30);
    assert.equal(levels.length, 120);
    assert.ok(levels[10] > 0.8 && levels[60] === 0 && levels[100] > 0.8);
  });

  it("refuses word times that do not belong to the recording", () => {
    const words = [{ word: "late", start: 5, end: 5.4 }];
    assert.throws(() => assertWordsFit(words, 4), /past the end/);
    assert.doesNotThrow(() => assertWordsFit(words, 5.5));
  });

  it("keeps quiet speech after a loud knock", () => {
    const pcm = new Int16Array(RATE * 5);
    for (let i = 0; i < pcm.length; i += 1) {
      const knock = i < RATE * 0.03;
      pcm[i] = Math.sin((i / RATE) * 2 * Math.PI * 220) * (knock ? 32000 : 800);
    }
    assert.deepEqual(keptRanges(pcm, 0.2), [[0, 5]]);
  });

  it("refuses to cut a whole word away", () => {
    const words = [{ word: "lost", start: 1.5, end: 1.9 }];
    const ranges = [
      [0, 1],
      [2, 3],
    ];
    assert.throws(
      () => assertNoWordCut(words, remapWords(words, ranges)),
      /"lost" at 1\.50s/,
    );
    assert.doesNotThrow(() => assertNoWordCut(words, words));
  });

  it("refuses a transcript without word times", () => {
    const bare = { start: 0, end: 4, text: " one two" };
    assert.throws(() => assertWordTimes({ segments: [bare] }), /word times/);
    assert.throws(() => assertWordTimes([bare]), /word times/);
    const timed = { ...bare, words: [{ word: "one", start: 0, end: 1 }] };
    assert.doesNotThrow(() =>
      assertWordTimes({ segments: [timed, { text: " " }] }),
    );
  });

  it("refuses a missing file or a bad option with exit code 1", () => {
    assert.equal(runCli(["none.wav", "none.json", "out"]), 1);
    assert.equal(runCli(["a.wav"]), 1);
    assert.equal(runCli(["a.wav", "b.json", "out", "--tighten", "x"]), 1);
  });

  it(
    "writes a page script and a cut WAV",
    { skip: !resolveFfmpegBinary().binary },
    () => {
      const dir = mkdtempSync(join(tmpdir(), "voice-"));
      try {
        const raw = join(dir, "raw.wav");
        const made = spawnSync(
          resolveFfmpegBinary().binary,
          [
            "-loglevel",
            "error",
            "-f",
            "s16le",
            "-ar",
            String(RATE),
            "-ac",
            "1",
            "-i",
            "-",
            raw,
          ],
          { input: Buffer.from(toneGapTone().buffer) },
        );
        assert.equal(made.status, 0);
        const words = join(dir, "words.json");
        writeFileSync(
          words,
          JSON.stringify({
            segments: [
              {
                words: [
                  { word: " one", start: 0, end: 1 },
                  { word: " two", start: 3, end: 4 },
                ],
              },
            ],
          }),
        );
        const clip = join(dir, "clip.mkv");
        const filmed = spawnSync(resolveFfmpegBinary().binary, [
          "-loglevel",
          "error",
          "-f",
          "lavfi",
          "-i",
          "color=s=64x64:r=30:d=4",
          "-i",
          raw,
          clip,
        ]);
        assert.equal(filmed.status, 0);
        const page = join(dir, "page");
        const pictures = join(dir, "take");
        assert.equal(runCli([clip, words, page, "--frames", pictures]), 0);
        assert.match(
          readFileSync(`${page}.js`, "utf8"),
          /"take":\{"frames":"take","fps":30,"count":120\}/,
        );
        assert.ok(existsSync(join(pictures, "0120.jpg")));
        assert.equal(runCli([clip, "--frames", pictures]), 1);
        assert.equal(runCli([clip, "--frames", join(dir, "clip")]), 0);

        const original = readFileSync(raw);
        assert.equal(runCli([raw, words, join(dir, "RAW")]), 1);
        assert.deepEqual(readFileSync(raw), original);

        const late = join(dir, "late.mkv");
        const shifted = spawnSync(resolveFfmpegBinary().binary, [
          "-loglevel",
          "error",
          "-f",
          "lavfi",
          "-i",
          "color=s=64x64:r=30:d=4",
          "-itsoffset",
          "0.5",
          "-i",
          raw,
          late,
        ]);
        assert.equal(shifted.status, 0);
        const lateArgs = [late, words, join(dir, "late")];
        assert.equal(runCli([...lateArgs, "--frames", join(dir, "l")]), 1);
        assert.ok(!existsSync(join(dir, "late.wav")));

        const out = join(dir, "voice");
        assert.equal(runCli([raw, words, out, "--tighten", "0.3"]), 0);
        assert.ok(existsSync(`${out}.wav`));
        const source = readFileSync(`${out}.js`, "utf8");
        const voice = JSON.parse(
          source.replace("window.VOICE = ", "").replace(/;\s*$/, ""),
        );
        assert.ok(Math.abs(voice.duration - 2.3) < 0.05);
        assert.equal(voice.words[1].word, "two");
        assert.ok(voice.words[1].start < 1.35);
        assert.equal(voice.levels.length, Math.ceil(voice.duration * 30));
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    },
  );
});
