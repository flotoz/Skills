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
import {
  buildBoardArgs,
  parseCliArgs,
  parseDurationSec,
  runCli,
  sampleTimes,
} from "../../skills/create-video/scripts/check_drift.mjs";
import { resolveFfmpegBinary } from "../../skills/create-video/scripts/render_html_video.mjs";

const { binary } = resolveFfmpegBinary();

describe("check_drift", () => {
  it("parses arguments and rejects missing, unknown or colliding inputs", () => {
    const ok = parseCliArgs(["--sheet", "s.png", "a.mp4", "b.mp4"]);
    assert.equal(ok.error, undefined);
    assert.equal(ok.clips.length, 2);
    assert.equal(ok.frames, 4);

    assert.match(parseCliArgs(["a.mp4"]).error, /--sheet/);
    assert.match(parseCliArgs(["--sheet", "s.png"]).error, /clip/);
    assert.match(parseCliArgs(["--sheet", "--frames"]).error, /--sheet/);
    assert.match(parseCliArgs(["--sheet", "s.png", "--x", "a"]).error, /--x/);
    assert.match(
      parseCliArgs(["--sheet", "s.png", "--frames", "1", "a.mp4"]).error,
      /--frames/,
    );
    assert.match(
      parseCliArgs(["--sheet", "s.png", "x/a.mp4", "y/A.webm"]).error,
      /same board/,
    );
  });

  it("reads the duration and samples from first frame to just before the end", () => {
    assert.equal(parseDurationSec("  Duration: 00:01:02.50, start"), 62.5);
    assert.equal(parseDurationSec("Duration: N/A"), undefined);
    assert.equal(
      parseDurationSec(
        "Duration: 00:00:05.00\nframe=9 time=00:00:01.00\rframe=48 time=00:00:02.00",
      ),
      2,
    );
    const times = sampleTimes(8, 4);
    assert.equal(times.length, 4);
    assert.equal(times[0], 0);
    assert.ok(times[3] > 7 && times[3] < 8);
    assert.ok(sampleTimes(0.1, 3).every((time) => time >= 0));
  });

  it("puts the sheet and every sampled frame in one filter graph", () => {
    const args = buildBoardArgs("s.png", "a.mp4", "o.png", [0, 1, 2]);
    assert.equal(args.filter((arg) => arg === "-i").length, 4);
    assert.match(args.join(" "), /hstack=inputs=3/);
    assert.match(args.join(" "), /vstack=inputs=2/);
  });

  it(
    "writes one board per clip, fails on an unreadable clip and never overwrites the sheet",
    { skip: !binary && "ffmpeg not available" },
    () => {
      const dir = mkdtempSync(join(tmpdir(), "drift-"));
      try {
        const sheet = join(dir, "sheet.png");
        const clip = join(dir, "shot 1.mp4");
        const broken = join(dir, "broken.mp4");
        const make = (args) =>
          assert.equal(spawnSync(binary, ["-y", ...args]).status, 0);
        make([
          "-f",
          "lavfi",
          "-i",
          "testsrc=s=640x360",
          "-frames:v",
          "1",
          sheet,
        ]);
        make(["-f", "lavfi", "-i", "testsrc=s=360x640:d=2:r=24", clip]);
        const longAudio = join(dir, "long-audio.mp4");
        make([
          "-f",
          "lavfi",
          "-i",
          "testsrc=s=320x180:d=2:r=24",
          "-f",
          "lavfi",
          "-i",
          "sine=d=5",
          longAudio,
        ]);
        writeFileSync(broken, "not a video");

        assert.equal(runCli(["--sheet", sheet, "--out-dir", dir, clip]), 0);
        const board = join(dir, "shot 1-drift.png");
        assert.ok(existsSync(board));
        assert.equal(readFileSync(board).readUInt32BE(16), 1536);
        assert.equal(
          runCli(["--sheet", sheet, "--out-dir", dir, longAudio]),
          0,
        );

        assert.equal(
          runCli(["--sheet", sheet, "--out-dir", dir, broken, clip]),
          1,
        );

        // The board of "shot 1.mp4" would land on this sheet.
        const sheetBytes = readFileSync(board);
        assert.equal(runCli(["--sheet", board, "--out-dir", dir, clip]), 1);
        assert.ok(readFileSync(board).equals(sheetBytes));
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    },
  );
});
