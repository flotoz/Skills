import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, symlinkSync, unlinkSync } from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const SCRIPTS_DIR = join(
  dirname(fileURLToPath(import.meta.url)),
  "../../skills/create-video/scripts",
);

// Some installers link the skill folder instead of copying it.
describe("scripts reached through a linked folder", () => {
  let dir;
  let link;
  before(() => {
    dir = mkdtempSync(join(tmpdir(), "linked-"));
    link = join(dir, "scripts");
    symlinkSync(SCRIPTS_DIR, link, "junction");
  });
  after(() => {
    unlinkSync(link);
    rmSync(dir, { recursive: true, force: true });
  });

  for (const script of [
    "assemble_edit.mjs",
    "check_drift.mjs",
    "check_series.mjs",
    "check_video_plan.mjs",
    "find_beats.mjs",
    "find_media.mjs",
    "make_thumbnails.mjs",
    "production_bible.mjs",
    "rank_outliers.mjs",
    "render_html_video.mjs",
    "voice_track.mjs",
    "whisper_to_ass.mjs",
  ]) {
    it(`${script} runs and rejects a call without arguments`, () => {
      const run = spawnSync(process.execPath, [join(link, script)], {
        encoding: "utf8",
      });
      assert.notEqual(run.status, 0);
      assert.notEqual(`${run.stdout}${run.stderr}`.trim(), "");
    });
  }
});
