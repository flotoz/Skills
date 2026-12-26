import { strict as assert } from "node:assert";
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
  generateSrt,
  parseCliArgs,
  runCli,
  validateVideoPlan,
} from "../../skills/create-video/scripts/check_video_plan.mjs";

function buildValidPlan(overrides = {}) {
  return {
    title: "Amdahl Law Explained",
    destination: "web-article",
    aspectRatio: "16:9",
    fps: 30,
    format: "webm",
    engine: "html-playwright",
    targetDurationSec: 9,
    subtitles: true,
    estimatedCostUsd: 0,
    scenes: [
      {
        id: "hook",
        durationSec: 3,
        visual: "Hero title card",
        narration: "AI writes code fast.",
      },
      {
        id: "body",
        durationSec: 6,
        visual: "Amdahl curve SVG",
        narration: "The rest of the week still caps delivery.",
      },
    ],
    ...overrides,
  };
}

describe("validateVideoPlan", () => {
  it("accepts a valid local web-article WebM plan", () => {
    const result = validateVideoPlan(buildValidPlan());
    assert.equal(result.valid, true);
    assert.deepEqual(result.errors, []);
    assert.deepEqual(result.warnings, []);
  });

  it("rejects non-object plans", () => {
    const result = validateVideoPlan(null);
    assert.equal(result.valid, false);
    assert.match(result.errors[0], /JSON object/);
  });

  it("rejects mp4 format for web-article destination", () => {
    const result = validateVideoPlan(buildValidPlan({ format: "mp4" }));
    assert.equal(result.valid, false);
    assert.ok(
      result.errors.some((err) => err.includes('requires format "webm"')),
    );
  });

  it("rejects incompatible aspect ratios and does not crash on Object.prototype destination keys", () => {
    const reels = validateVideoPlan(
      buildValidPlan({
        destination: "reels",
        aspectRatio: "16:9",
        format: "mp4",
      }),
    );
    assert.equal(reels.valid, false);
    assert.ok(
      reels.errors.some((err) => err.includes("requires aspectRatio in: 9:16")),
    );
    const linkedin = validateVideoPlan(
      buildValidPlan({
        destination: "linkedin",
        aspectRatio: "16:9",
        format: "mp4",
      }),
    );
    assert.equal(linkedin.valid, false);
    assert.ok(
      linkedin.errors.some((err) =>
        err.includes("requires aspectRatio in: 1:1, 4:5"),
      ),
    );
    const protoKey = validateVideoPlan(
      buildValidPlan({ destination: "constructor", aspectRatio: "16:9" }),
    );
    assert.equal(protoKey.valid, false);
    assert.ok(
      protoKey.errors.some((err) => err.includes("destination must be one of")),
    );
  });

  it("blocks paid or unapproved external generative plans even at zero cost", () => {
    const paid = validateVideoPlan(
      buildValidPlan({
        destination: "youtube",
        format: "mp4",
        engine: "genai-i2v",
        styleAnchor: "Warm morning oak workbench",
        estimatedCostUsd: 4.5,
      }),
    );
    assert.equal(paid.valid, false);
    assert.ok(paid.errors.some((err) => err.includes("apiApproved: true")));

    const freeCloud = validateVideoPlan(
      buildValidPlan({
        destination: "youtube",
        format: "mp4",
        engine: "genai-i2v",
        styleAnchor: "Warm morning oak workbench",
        estimatedCostUsd: 0,
      }),
    );
    assert.equal(freeCloud.valid, false);
    assert.ok(freeCloud.errors.some((err) => err.includes("localOnly: true")));

    const missingCost = validateVideoPlan(
      buildValidPlan({
        destination: "youtube",
        format: "mp4",
        engine: "genai-i2v",
        styleAnchor: "Warm morning oak workbench",
        estimatedCostUsd: undefined,
      }),
    );
    assert.equal(missingCost.valid, false);
    assert.ok(
      missingCost.errors.some((err) =>
        err.includes("requires estimatedCostUsd"),
      ),
    );

    const perSceneGenai = validateVideoPlan(
      buildValidPlan({
        engine: "html-playwright",
        estimatedCostUsd: 0,
        scenes: [
          { id: "hook", durationSec: 3, visual: "Title card" },
          {
            id: "broll",
            durationSec: 6,
            visual: "Hero shot",
            engine: "genai-t2v",
          },
        ],
      }),
    );
    assert.equal(perSceneGenai.valid, false);
    assert.ok(
      perSceneGenai.errors.some((err) => err.includes("apiApproved: true")),
    );
  });

  it("allows generative plans when apiApproved is true or localOnly is true with zero cost", () => {
    const approved = validateVideoPlan(
      buildValidPlan({
        destination: "youtube",
        format: "mp4",
        engine: "genai-i2v",
        styleAnchor: "Warm morning oak workbench",
        estimatedCostUsd: 4.5,
        apiApproved: true,
      }),
    );
    assert.equal(approved.valid, true);

    const localGpu = validateVideoPlan(
      buildValidPlan({
        destination: "youtube",
        format: "mp4",
        engine: "genai-i2v",
        styleAnchor: "Warm morning oak workbench",
        estimatedCostUsd: 0,
        localOnly: true,
      }),
    );
    assert.equal(localGpu.valid, true);
  });

  it("allows agentNative generation at zero cost but still gates metered native tools", () => {
    const nativePlan = {
      destination: "youtube",
      format: "mp4",
      engine: "genai-i2v",
      styleAnchor: "Warm morning greenhouse",
      agentNative: true,
    };
    const included = validateVideoPlan(
      buildValidPlan({ ...nativePlan, estimatedCostUsd: 0 }),
    );
    assert.equal(included.valid, true);

    const metered = validateVideoPlan(
      buildValidPlan({ ...nativePlan, estimatedCostUsd: 2 }),
    );
    assert.equal(metered.valid, false);
    assert.ok(metered.errors.some((err) => err.includes("apiApproved: true")));
  });

  it("does not let a plan-wide agentNative flag cover a scene with its own generative engine", () => {
    const planWith = (scene) =>
      buildValidPlan({
        engine: "hybrid",
        styleAnchor: "Warm morning greenhouse",
        estimatedCostUsd: 0,
        agentNative: true,
        targetDurationSec: 6,
        scenes: [
          { id: "native", durationSec: 3, visual: "Hero enters" },
          {
            id: "broll",
            durationSec: 3,
            visual: "City",
            engine: "genai-t2v",
            ...scene,
          },
        ],
      });
    const external = validateVideoPlan(planWith({}));
    assert.equal(external.valid, false);
    assert.ok(external.errors.some((err) => err.includes("apiApproved: true")));
    assert.equal(
      validateVideoPlan(planWith({ agentNative: true })).valid,
      true,
    );
  });

  it("rejects duplicate scene ids, invalid scene engines, and duration mismatch", () => {
    const result = validateVideoPlan(
      buildValidPlan({
        targetDurationSec: 20,
        scenes: [
          { id: "dup", durationSec: 3, visual: "First", engine: "genai-tv2" },
          { id: "dup", durationSec: 3, visual: "Second" },
        ],
      }),
    );
    assert.equal(result.valid, false);
    assert.ok(result.errors.some((err) => err.includes("duplicated")));
    assert.ok(result.errors.some((err) => err.includes("genai-tv2")));
    assert.ok(
      result.errors.some((err) =>
        err.includes("differs from targetDurationSec"),
      ),
    );
  });

  it("warns on fast narration, hook over 3s, missing subtitles, missing styleAnchor, and generative shots over 8s", () => {
    const result = validateVideoPlan(
      buildValidPlan({
        destination: "youtube",
        format: "mp4",
        engine: "genai-t2v",
        targetDurationSec: 13,
        subtitles: false,
        estimatedCostUsd: 0,
        localOnly: true,
        scenes: [
          {
            id: "intro",
            durationSec: 4,
            visual: "Wide shot",
            narration:
              "one two three four five six seven eight nine ten eleven twelve thirteen fourteen",
          },
          { id: "long-shot", durationSec: 9, visual: "Continuous dolly" },
        ],
      }),
    );
    assert.equal(result.valid, true);
    assert.ok(result.warnings.some((w) => w.includes("words/s")));
    assert.ok(result.warnings.some((w) => w.includes("crisp hook within 3s")));
    assert.ok(result.warnings.some((w) => w.includes("subtitles: true")));
    assert.ok(
      result.warnings.some((w) =>
        w.includes("split generative shots to <= 8s"),
      ),
    );
    assert.ok(result.warnings.some((w) => w.includes("styleAnchor")));
  });

  it("supports 3D/CLI engines, viral structure checks, high-FPS warnings, 16:3 letterbox warning, and factChecked warning", () => {
    const validViral = validateVideoPlan(
      buildValidPlan({
        destination: "tiktok",
        aspectRatio: "9:16",
        format: "mp4",
        fps: 60,
        engine: "blender",
        structure: "viral",
        targetDurationSec: 18,
        scenes: [
          { id: "s1", role: "hook", durationSec: 3, visual: "Bold stat card" },
          { id: "s2", role: "problem", durationSec: 5, visual: "Pain point" },
          { id: "s3", role: "solution", durationSec: 7, visual: "3D demo" },
          { id: "s4", role: "cta", durationSec: 3, visual: "Follow CTA" },
        ],
      }),
    );
    assert.equal(validViral.valid, true);
    assert.deepEqual(validViral.warnings, []);

    const warned = validateVideoPlan(
      buildValidPlan({
        destination: "youtube",
        aspectRatio: "16:3",
        format: "mp4",
        fps: 240,
        engine: "threejs",
        structure: "viral",
        factChecked: false,
        targetDurationSec: 6,
        scenes: [
          { id: "s1", role: "hook", durationSec: 3, visual: "Opening" },
          { id: "s2", role: "solution", durationSec: 3, visual: "Demo" },
        ],
      }),
    );
    assert.equal(warned.valid, true);
    assert.ok(warned.warnings.some((w) => w.includes("16:3")));
    assert.ok(warned.warnings.some((w) => w.includes("60 fps delivery cap")));
    assert.ok(warned.warnings.some((w) => w.includes("factChecked is false")));
    assert.ok(
      warned.warnings.some((w) =>
        w.includes("missing scene role(s): problem, cta"),
      ),
    );
  });
});

describe("generateSrt", () => {
  it("formats SRT cues preferring explicit captions over narration", () => {
    const srt = generateSrt({
      scenes: [
        {
          id: "s1",
          durationSec: 2.5,
          caption: "Hook line",
          narration: "Longer narration line",
        },
        { id: "s2", durationSec: 1.5, visual: "Silent pause" },
        { id: "s3", durationSec: 3, narration: "Closing claim." },
      ],
    });
    assert.equal(
      srt,
      "1\n00:00:00,000 --> 00:00:02,500\nHook line\n\n2\n00:00:04,000 --> 00:00:07,000\nClosing claim.\n",
    );
  });

  it("returns empty string when there are no scenes with text", () => {
    assert.equal(
      generateSrt({ scenes: [{ id: "s1", durationSec: 2, visual: "Silent" }] }),
      "",
    );
  });

  it("collapses blank lines inside cue text to keep SRT blocks intact", () => {
    const srt = generateSrt({
      scenes: [
        {
          id: "s1",
          durationSec: 3,
          caption: "Line one\r\n\r\nLine two\n\n\nLine three",
        },
      ],
    });
    assert.equal(
      srt,
      "1\n00:00:00,000 --> 00:00:03,000\nLine one\nLine two\nLine three\n",
    );
  });
});

describe("CLI parsing and BOM handling", () => {
  it("accepts --srt before or after plan path and rejects missing --srt value", () => {
    assert.deepEqual(parseCliArgs(["--srt", "out.srt", "plan.json"]), {
      planPath: "plan.json",
      srtPath: "out.srt",
    });
    assert.deepEqual(parseCliArgs(["plan.json", "--srt", "out.srt"]), {
      planPath: "plan.json",
      srtPath: "out.srt",
    });
    assert.ok(
      parseCliArgs(["plan.json", "--srt"]).error.includes("--srt requires"),
    );
    assert.ok(
      parseCliArgs(["plan.json", "--unknown"]).error.includes("Unknown flag"),
    );
  });

  it("strips UTF-8 BOM and exports SRT via runCli", () => {
    const dir = mkdtempSync(join(tmpdir(), "create-video-test-"));
    try {
      const planPath = join(dir, "plan.json");
      const srtPath = join(dir, "out.srt");
      writeFileSync(
        planPath,
        `\uFEFF${JSON.stringify(buildValidPlan())}`,
        "utf8",
      );
      const code = runCli(["--srt", srtPath, planPath]);
      assert.equal(code, 0);
      assert.match(readFileSync(srtPath, "utf8"), /AI writes code fast\./);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});

describe("creative decisions", () => {
  const all = (by) =>
    Object.fromEntries(
      ["duration", "story", "characters", "style", "audio"].map((key) => [
        key,
        { value: `chosen ${key}`, by },
      ]),
    );
  const check = (decisions) => validateVideoPlan(buildValidPlan({ decisions }));

  it("accepts choices made by the user or the brief", () => {
    assert.deepEqual(check(all("user")).warnings, []);
    assert.equal(check(all("brief")).valid, true);
  });

  it("names the choices the agent made alone", () => {
    const result = check({
      ...all("user"),
      story: { value: "Duel", by: "assumed" },
    });
    assert.equal(result.valid, true);
    assert.equal(result.warnings.length, 1);
    assert.match(result.warnings[0], /story/);
    assert.doesNotMatch(result.warnings[0], /style/);
  });

  it("reads the former name of the style", () => {
    const { style, ...rest } = all("user");
    assert.equal(check({ ...rest, imageStyle: style }).valid, true);
    assert.match(check(rest).errors.join(), /decisions\.style/);
  });

  it("rejects a missing, empty or unattributed choice", () => {
    const { story, ...rest } = all("user");
    assert.match(check(rest).errors.join(), /decisions\.story/);
    assert.match(
      check({ ...rest, story: { ...story, by: "me" } }).errors.join(),
      /decisions\.story\.by/,
    );
    assert.match(
      check({ ...rest, story: { value: " ", by: "user" } }).errors.join(),
      /decisions\.story\.value/,
    );
    assert.equal(check([]).valid, false);
    assert.equal(check(null).valid, false);
  });
});
