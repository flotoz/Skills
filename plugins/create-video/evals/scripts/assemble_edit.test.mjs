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
import { after, before, describe, it } from "node:test";
import {
  duck,
  effectFilter,
  entrance,
  fitFilter,
  groupRuns,
  place,
  planTimeline,
  probe,
  runCli,
} from "../../skills/create-video/scripts/assemble_edit.mjs";

const info = () => ({ duration: 10, hasVideo: true, hasAudio: true });
const plan = (clips, more = {}) =>
  planTimeline({ format: "shorts", clips, ...more }, info);
const hasTools = ["ffmpeg", "ffprobe"].every(
  (tool) => spawnSync(tool, ["-version"]).status === 0,
);

describe("planTimeline", () => {
  it("shortens the total by the length of a transition", () => {
    const { clips, total } = plan([
      { src: "a.mp4", in: 0, out: 2 },
      {
        src: "b.mp4",
        in: 1,
        out: 3,
        transition: { type: "fade", duration: 0.5 },
      },
    ]);
    assert.equal(clips[1].start, 45);
    assert.equal(total, 105);
  });

  it("ends a shot at the asked time of the final video", () => {
    const { clips } = plan([
      { src: "a.mp4", in: 0, out: 1.5 },
      { src: "b.mp4", in: 2, until: 4, speed: 2 },
    ]);
    assert.equal(clips[1].end, 120);
    assert.equal(clips[1].out, 7);
  });

  it("counts a ramp by its mean speed and adds the frozen picture", () => {
    const { clips, warnings } = plan([
      { src: "a.mp4", in: 0, out: 4, ramp: [1, 3] },
      { src: "b.mp4", in: 1, out: 2, hold: 1 },
    ]);
    assert.equal(clips[0].frames, 60);
    assert.equal(clips[0].audible, false);
    assert.match(warnings.join(), /1 to 3/);
    assert.equal(clips[1].frames, 60);
    assert.equal(clips[1].out, 2);
    assert.throws(
      () => plan([{ src: "a.mp4", in: 0, until: 1, hold: 1 }]),
      /before the hold/,
    );
  });

  it("refuses what the source cannot give", () => {
    assert.throws(() => plan([{ src: "a.mp4", in: 8, out: 12 }]), /12\.00s/);
    assert.throws(() => plan([{ src: "a.mp4", in: 1 }]), /out .* or until/);
    assert.throws(
      () =>
        plan([
          { src: "a.mp4", in: 0, out: 2 },
          { src: "b.mp4", in: 0, out: 2, audioLead: 0.5 },
        ]),
      /audioLead/,
    );
    assert.throws(
      () =>
        plan([{ src: "a.mp4", in: 0, out: 2 }], {
          overlays: [
            { src: "o.mov", at: 0, duration: 1, box: [0.8, 0, 0.5, 1] },
          ],
        }),
      /box/,
    );
  });

  it("places overlays and sounds from the start of a clip", () => {
    const clips = [
      { src: "a.mp4", in: 0, out: 2 },
      { src: "b.mp4", in: 0, out: 2 },
    ];
    const { overlays, sfx } = plan(clips, {
      overlays: [{ src: "o.mov", clip: 2, at: 0.5, duration: 1 }],
      sfx: [{ src: "s.wav", clip: 2 }],
    });
    assert.equal(overlays[0].at, 2.5);
    assert.equal(sfx[0].at, 2);
    assert.throws(
      () => plan(clips, { sfx: [{ src: "s.wav", clip: 3 }] }),
      /no clip 3/,
    );
  });

  it("warns when a cut falls inside a word", () => {
    const words = [{ word: "bread", start: 1.8, end: 2.3 }];
    const { warnings } = plan([{ src: "a.mp4", in: 0, out: 2, words }]);
    assert.match(warnings.join(), /inside the word "bread"/);
    const clean = plan([{ src: "a.mp4", in: 0, out: 2.4, words }]);
    assert.deepEqual(clean.warnings, []);
  });
});

describe("assemble_edit parts", () => {
  it("joins hard cuts together and splits on transitions", () => {
    const { clips } = plan([
      { src: "a.mp4", in: 0, out: 2 },
      { src: "b.mp4", in: 0, out: 2 },
      { src: "c.mp4", in: 0, out: 2, transition: { type: "fade" } },
    ]);
    assert.deepEqual(
      groupRuns(clips).map((run) => run.items),
      [[0, 1], [2]],
    );
  });

  it("rejects an unknown effect or edge", () => {
    const size = [1080, 1920];
    assert.match(
      effectFilter({ type: "flash", at: 1 }, size, 30),
      /gte\(t,1\)/,
    );
    assert.throws(() => effectFilter({ type: "boom" }, size, 30), /punch/);
    assert.throws(() => entrance({ src: "a", enter: "up" }, 0, 0), /bottom/);
    assert.equal(entrance({ src: "a" }, 4, 6), "'4':'6'");
  });

  it("rejects an unknown fit", () => {
    assert.match(
      fitFilter("crop", [1080, 1920], [0.3, 0.5]),
      /\(iw-ow\)\*0\.3/,
    );
    assert.throws(() => fitFilter("stretch", [2, 2]), /unknown fit/);
  });

  it("fades sound edges and lowers the music under a voice", () => {
    const seconds = 2;
    const voice = new Float32Array(48000 * 2 * seconds);
    place(voice, new Float32Array(48000 * 2).fill(0.5), 1);
    assert.equal(voice[48000 * 2], 0);
    assert.equal(voice[48000 * 3], 0.5);
    const music = new Float32Array(voice.length).fill(0.4);
    duck(music, voice);
    assert.ok(Math.abs(music[1000] - 0.4) < 1e-6);
    assert.ok(music[48000 * 3] < 0.2);
  });
});

describe("assemble_edit on real files", { skip: !hasTools }, () => {
  let dir;
  const at = (name) => join(dir, name);
  const make = (name, input) => {
    const made = spawnSync("ffmpeg", [
      "-y",
      "-loglevel",
      "error",
      ...input,
      "-c:v",
      "libx264",
      "-preset",
      "ultrafast",
      "-pix_fmt",
      "yuv420p",
      at(name),
    ]);
    assert.equal(made.status, 0, String(made.stderr));
  };
  before(() => {
    dir = mkdtempSync(join(tmpdir(), "edit-test-"));
    const tone = ["-f", "lavfi", "-i", "sine=f=300:d=3", "-shortest"];
    make("red.mp4", ["-f", "lavfi", "-i", "color=red:s=320x180:d=3", ...tone]);
    make("blue.mp4", ["-f", "lavfi", "-i", "color=blue:s=180x320:d=3"]);
  });
  after(() => rmSync(dir, { recursive: true, force: true }));

  it("renders cuts, a transition and a silent shot at the planned length", () => {
    const edit = {
      format: "square",
      clips: [
        { src: "red.mp4", in: 0, out: 1 },
        { src: "blue.mp4", in: 0, out: 1, fit: "blur" },
        {
          src: "red.mp4",
          in: 1,
          out: 2.5,
          audioLead: 0.3,
          transition: { type: "fade", duration: 0.5 },
        },
      ],
    };
    writeFileSync(at("edit.json"), JSON.stringify(edit));
    const before = readFileSync(at("red.mp4"));
    assert.equal(runCli([at("edit.json"), at("out.mp4"), "--preview"]), 0);
    const made = probe(at("out.mp4"));
    assert.ok(Math.abs(made.duration - 3) < 0.1, String(made.duration));
    assert.ok(made.hasAudio);
    const pixel = (time) => [
      ...spawnSync("ffmpeg", [
        "-loglevel",
        "error",
        "-ss",
        String(time),
        "-i",
        at("out.mp4"),
        "-frames:v",
        "1",
        "-vf",
        "scale=1:1",
        "-pix_fmt",
        "rgb24",
        "-f",
        "rawvideo",
        "-",
      ]).stdout,
    ];
    assert.ok(pixel(0.5)[0] > 180, "red first");
    assert.ok(pixel(1.2)[0] < 60, "then blue");
    assert.ok(pixel(2.5)[0] > 180, "then red");
    assert.deepEqual(readFileSync(at("red.mp4")), before);
  });

  it("keeps a sound that starts late in step with the picture", () => {
    const beep = "aevalsrc='if(lt(t,0.2),0.5*sin(2000*t),0)':d=1";
    make("late.mp4", [
      "-f",
      "lavfi",
      "-i",
      "color=black:s=320x180:d=3",
      "-itsoffset",
      "1.5",
      "-f",
      "lavfi",
      "-i",
      beep,
    ]);
    const edit = {
      format: "square",
      clips: [{ src: "late.mp4", in: 0, out: 3 }],
    };
    writeFileSync(at("late.json"), JSON.stringify(edit));
    assert.equal(runCli([at("late.json"), at("late-out.mp4"), "--preview"]), 0);
    const { stdout } = spawnSync("ffmpeg", [
      "-loglevel",
      "error",
      "-i",
      at("late-out.mp4"),
      "-ac",
      "1",
      "-ar",
      "8000",
      "-f",
      "f32le",
      "-",
    ]);
    const pcm = new Float32Array(new Uint8Array(stdout).buffer);
    const first = pcm.findIndex((v) => Math.abs(v) > 0.05) / 8000;
    assert.ok(Math.abs(first - 1.5) < 0.08, String(first));
  });

  it("renders ramps, holds, effects and a green screen", () => {
    const film = at("fx.mp4");
    const edit = at("fx.json");
    spawnSync("ffmpeg", [
      "-y",
      "-f",
      "lavfi",
      "-i",
      "testsrc2=s=320x180:r=30:d=4",
      at("fx-source.mp4"),
    ]);
    const effects = ["flash", "shake", "punch", "glitch"].map((type, i) => ({
      type,
      at: i * 0.1,
    }));
    writeFileSync(
      edit,
      JSON.stringify({
        format: "square",
        clips: [
          { src: "fx-source.mp4", in: 0, out: 2, ramp: [1, 3] },
          { src: "fx-source.mp4", in: 2, out: 2.5, hold: 0.5, effects },
        ],
        overlays: [
          {
            src: "fx-source.mp4",
            at: 0.5,
            duration: 1,
            key: "#00ff00",
            enter: "left",
            box: [0, 0, 0.5, 0.5],
          },
        ],
      }),
    );
    assert.equal(runCli([edit, film, "--preview"]), 0);
    assert.ok(Math.abs(probe(film).duration - 2) < 0.05);
  });

  it("never writes over a source", () => {
    const edit = {
      format: "square",
      clips: [{ src: "red.mp4", in: 0, out: 1 }],
      music: { src: "blue.mp4" },
    };
    writeFileSync(at("bad.json"), JSON.stringify(edit));
    const size = readFileSync(at("red.mp4")).length;
    assert.equal(runCli([at("bad.json"), at("RED.mp4")]), 1);
    assert.equal(runCli([at("bad.json"), at("blue.mp4")]), 1);
    assert.equal(readFileSync(at("red.mp4")).length, size);
    assert.ok(existsSync(at("blue.mp4")));
  });
});
