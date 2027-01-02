import assert from "node:assert/strict";
import { spawnSync } from "node:child_process";
import { dirname, join } from "node:path";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const python = ["python3", "python"].find(
  (name) => spawnSync(name, ["--version"]).status === 0,
);

describe("Python scripts", () => {
  it("pass their own tests, without their packages", { skip: !python }, () => {
    const run = spawnSync(python, ["-B", join(here, "test_voice_scripts.py")], {
      encoding: "utf8",
    });
    assert.equal(run.status, 0, run.stderr);
  });
});
