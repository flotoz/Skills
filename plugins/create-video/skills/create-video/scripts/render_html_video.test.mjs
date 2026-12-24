import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
  GPU_BASE_ARGS,
  GPU_LAUNCH_ARGS,
  buildFfmpegArgs,
  ensureFfmpegAvailable,
  getMinFontSizePx,
  getSafeZoneInsets,
  lintFrameSnapshots,
  lintTimes,
  sheetTimes,
  parseOptions,
  resolveFfmpegBinary,
  resolveRenderMode,
  validateOptions,
  pipeFrames,
} from "./render_html_video.mjs";

describe("encoded colours", () => {
  const { binary: ffmpeg } = resolveFfmpegBinary();

  it("keeps the transparency of a .mov", () => {
    const args = buildFfmpegArgs("a.mov", 30, "quality", "auto");
    assert.equal(args[args.indexOf("-c:v") + 1], "prores_ks");
    assert.equal(args[args.indexOf("-pix_fmt") + 1], "yuva444p10le");
  });

  it("tags every codec as BT.709", () => {
    for (const [file, codec] of [
      ["a.mp4", "h264"],
      ["a.webm", "vp9"],
      ["a.mp4", "av1"],
    ]) {
      const args = buildFfmpegArgs(file, 30, "web", codec);
      for (const flag of ["-colorspace", "-color_primaries", "-color_trc"]) {
        assert.equal(args[args.indexOf(flag) + 1], "bt709", `${codec} ${flag}`);
      }
    }
  });

  it(
    "keeps an accent colour when a player reads BT.709",
    { skip: !ffmpeg },
    () => {
      const dir = mkdtempSync(join(tmpdir(), "colour-"));
      try {
        const run = (args, input) => {
          const result = spawnSync(ffmpeg, ["-loglevel", "error", ...args], {
            input,
          });
          assert.equal(result.status, 0, String(result.stderr));
          return result.stdout;
        };
        const png = run([
          ...[
            "-f",
            "lavfi",
            "-i",
            "color=0xF2A04A:s=64x64:r=1:d=1,format=rgb24",
          ],
          ...["-frames:v", "1", "-c:v", "png", "-f", "image2pipe", "-"],
        ]);
        const out = join(dir, "a.mp4");
        run(buildFfmpegArgs(out, 30, "quality", "h264"), png);
        const pixels = run([
          ...["-i", out, "-vf", "scale=in_color_matrix=bt709,format=rgb24"],
          ...["-frames:v", "1", "-f", "rawvideo", "-"],
        ]);
        [0xf2, 0xa0, 0x4a].forEach((want, i) =>
          assert.ok(Math.abs(pixels[i] - want) <= 4, `${pixels[i]} vs ${want}`),
        );
      } finally {
        rmSync(dir, { recursive: true, force: true });
      }
    },
  );
});

describe("render_html_video options", () => {
  it("defaults to 60 fps and parses flags in any order", () => {
    const defaults = parseOptions(["in.html", "out.webm"]);
    assert.equal(defaults.fps, 60);
    assert.equal(defaults.mode, "auto");
    assert.equal(defaults.scale, 1);

    const parsed = parseOptions([
      "--fps",
      "24",
      "in.html",
      "--width",
      "1280",
      "out.webm",
      "--height",
      "720",
      "--duration",
      "3",
      "--scale",
      "2",
      "--mode",
      "record-video",
    ]);
    assert.equal(parsed.parseError, undefined);
    assert.equal(parsed.fps, 24);
    assert.equal(parsed.scale, 2);
    assert.equal(parsed.mode, "record-video");
  });

  it("rejects unknown flags, duplicate flags, extra positionals, and --flag=value", () => {
    assert.match(
      parseOptions(["--widht", "1280", "in.html", "out.webm"]).parseError,
      /Unknown flag/,
    );
    assert.match(
      parseOptions(["--fps=60", "in.html", "out.webm"]).parseError,
      /Unknown flag/,
    );
    assert.match(
      parseOptions(["--fps", "30", "--fps", "60", "in.html", "out.webm"])
        .parseError,
      /Duplicate flag/,
    );
    assert.match(
      parseOptions(["in.html", "out.webm", "extra.webm"]).parseError,
      /Unexpected argument/,
    );
    assert.match(
      parseOptions(["--verbose", "in.html", "out.webm"]).parseError,
      /Unknown flag/,
    );
  });

  it("rejects missing input, unsupported extensions, odd dimensions, invalid scale, and mp4 with record-video", () => {
    const dir = mkdtempSync(join(tmpdir(), "render-video-test-"));
    try {
      const html = join(dir, "in.html");
      writeFileSync(html, "<html></html>", "utf8");
      assert.match(
        validateOptions(parseOptions([html, "out.gif"])),
        /\.webm, \.mp4 or \.mov/,
      );
      assert.match(
        validateOptions(
          parseOptions([html, "out.mp4", "--mode", "record-video"]),
        ),
        /only supports \.webm/,
      );
      assert.match(
        validateOptions(parseOptions([html, "out.webm", "--mode", "magic"])),
        /Invalid --mode/,
      );
      assert.match(
        validateOptions(parseOptions([html, "out.webm", "--width", "641"])),
        /even integers/,
      );
      assert.match(
        validateOptions(parseOptions([html, "out.webm", "--scale", "5"])),
        /--scale must be between/,
      );
      assert.match(
        validateOptions(parseOptions([html, "out.webm", "--fps", "0"])),
        /positive numbers/,
      );
      assert.match(
        validateOptions(parseOptions([html, "out.webm", "--fps"])),
        /requires a numeric value/,
      );
      assert.match(
        validateOptions(parseOptions([join(dir, "missing.html"), "out.webm"])),
        /Usage:/,
      );
      assert.equal(
        validateOptions(
          parseOptions([html, "out.webm", "--width", "640", "--height", "360"]),
        ),
        undefined,
      );
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("checks ffmpeg probe status and resolves auto fallback cleanly", () => {
    assert.match(
      ensureFfmpegAvailable(() => ({ error: { code: "ENOENT" } })),
      /not found/,
    );
    assert.match(
      ensureFfmpegAvailable(() => ({ status: 127 })),
      /exited unexpectedly/,
    );
    assert.equal(
      ensureFfmpegAvailable(() => ({ status: 0 })),
      undefined,
    );

    const webmAuto = resolveRenderMode(
      { mode: "auto", outputPath: "clip.webm" },
      "missing",
    );
    assert.equal(webmAuto.mode, "record-video");
    assert.ok(webmAuto.warning);
    assert.ok(
      resolveRenderMode({ mode: "auto", outputPath: "clip.mp4" }, "missing")
        .error,
    );
    assert.ok(
      resolveRenderMode({ mode: "ffmpeg", outputPath: "clip.webm" }, "missing")
        .error,
    );

    assert.deepEqual(
      resolveFfmpegBinary(() => ({ status: 0 })),
      { binary: "ffmpeg" },
    );
    const staticFallback = resolveFfmpegBinary(
      (bin) =>
        bin === "ffmpeg" ? { error: { code: "ENOENT" } } : { status: 0 },
      () => "/opt/ffmpeg-static/ffmpeg",
    );
    assert.deepEqual(staticFallback, { binary: "/opt/ffmpeg-static/ffmpeg" });
  });

  it("enables GPU acceleration flags and builds high-quality VP9/H.264 FFmpeg args", () => {
    assert.ok(GPU_LAUNCH_ARGS.includes("--enable-gpu-rasterization"));
    assert.ok(GPU_LAUNCH_ARGS.includes("--enable-zero-copy"));
    assert.ok(GPU_LAUNCH_ARGS.includes("--ignore-gpu-blocklist"));
    const webm = buildFfmpegArgs("clip.webm", 60);
    assert.ok(webm.includes("libvpx-vp9"));
    assert.ok(webm.includes("24"));
    const mp4 = buildFfmpegArgs("clip.mp4", 60);
    assert.ok(mp4.includes("libx264"));
    assert.ok(mp4.includes("16"));
    assert.ok(mp4.includes("+faststart"));
  });

  it("supports resolution presets, web/quality/youtube profiles, AV1 codec, and VSync-safe GPU_BASE_ARGS", () => {
    const fourK = parseOptions(["--preset", "4K", "in.html", "out.mp4"]);
    assert.equal(fourK.width, 3840);
    assert.equal(fourK.height, 2160);
    assert.equal(fourK.fps, 60);

    const web = parseOptions([
      "--preset",
      "shorts",
      "--profile",
      "web",
      "in.html",
      "out.webm",
    ]);
    assert.equal(web.width, 1080);
    assert.equal(web.height, 1920);
    assert.equal(web.fps, 30);

    const webOverride = parseOptions([
      "--profile",
      "web",
      "--fps",
      "60",
      "in.html",
      "out.webm",
    ]);
    assert.equal(webOverride.fps, 60);

    const ytArgs = buildFfmpegArgs("out.mp4", 60, "youtube", "auto");
    assert.equal(ytArgs[ytArgs.indexOf("-g") + 1], "30");
    assert.equal(ytArgs[ytArgs.indexOf("-bf") + 1], "2");

    const av1Args = buildFfmpegArgs("out.mp4", 30, "web", "av1");
    assert.ok(av1Args.includes("libsvtav1"));
    assert.equal(av1Args[av1Args.indexOf("-crf") + 1], "32");
    assert.ok(av1Args.includes("+faststart"));

    assert.equal(GPU_BASE_ARGS.includes("--disable-gpu-vsync"), false);
    assert.equal(GPU_BASE_ARGS.includes("--disable-frame-rate-limit"), false);
    assert.equal(GPU_LAUNCH_ARGS.includes("--disable-gpu-vsync"), true);
    assert.equal(GPU_LAUNCH_ARGS.includes("--disable-frame-rate-limit"), true);

    const sd = parseOptions(["--preset", "480p", "in.html", "out.mp4"]);
    assert.equal(sd.width, 854);
    assert.equal(sd.height, 480);

    const cinema = parseOptions(["--preset", "cinema", "in.html", "out.mp4"]);
    assert.equal(cinema.width, 1920);
    assert.equal(cinema.height, 804);

    const panoramic = parseOptions(["--preset", "16:3", "in.html", "out.mp4"]);
    assert.equal(panoramic.width, 1920);
    assert.equal(panoramic.height, 360);
  });

  it("supports --contact-sheet preview without requiring a video output path", () => {
    const dir = mkdtempSync(join(tmpdir(), "render-sheet-test-"));
    try {
      const html = join(dir, "in.html");
      writeFileSync(html, "<html></html>", "utf8");
      const ok = parseOptions([
        html,
        "--contact-sheet",
        join(dir, "sheet.png"),
        "--frames",
        "4",
      ]);
      assert.equal(ok.outputPath, undefined);
      assert.equal(ok.contactFrames, 4);
      assert.equal(validateOptions(ok), undefined);
      assert.match(
        validateOptions(parseOptions([html, "--contact-sheet", "sheet.jpg"])),
        /must be a \.png/,
      );
      assert.match(
        validateOptions(
          parseOptions([html, "--contact-sheet", "sheet.png", "--frames", "1"]),
        ),
        /--frames must be an integer/,
      );
      const lintOnly = parseOptions([html, "--lint", "--preset", "shorts"]);
      assert.equal(lintOnly.lint, true);
      assert.equal(validateOptions(lintOnly), undefined);
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });

  it("lints overflow, safe zones, minimum font size, overlapping text, and font-family drift", () => {
    const shortsSafe = getSafeZoneInsets(1080, 1920);
    assert.deepEqual(shortsSafe, {
      top: 220,
      bottom: 380,
      left: 80,
      right: 160,
    });
    assert.equal(getMinFontSizePx(1080, 1920), 44);

    const clean = lintFrameSnapshots(
      [
        {
          timeMs: 0,
          elements: [
            {
              text: "Hook Headline",
              rect: {
                left: 100,
                top: 300,
                right: 800,
                bottom: 420,
                width: 700,
                height: 120,
              },
              scrollWidth: 700,
              clientWidth: 700,
              scrollHeight: 120,
              clientHeight: 120,
              fontSize: 72,
              fontFamily: '"Inter", sans-serif',
            },
          ],
        },
      ],
      { width: 1080, height: 1920 },
    );
    assert.equal(clean.passed, true);
    assert.deepEqual(clean.issues, []);

    const dirty = lintFrameSnapshots(
      [
        {
          timeMs: 0,
          elements: [
            {
              text: "Too High & Small",
              rect: {
                left: 100,
                top: 50,
                right: 600,
                bottom: 110,
                width: 500,
                height: 60,
              },
              scrollWidth: 580,
              clientWidth: 500,
              scrollHeight: 60,
              clientHeight: 60,
              fontSize: 24,
              fontFamily: "Inter, sans-serif",
            },
            {
              text: "Overlapping Text",
              rect: {
                left: 200,
                top: 80,
                right: 700,
                bottom: 140,
                width: 500,
                height: 60,
              },
              scrollWidth: 500,
              clientWidth: 500,
              scrollHeight: 60,
              clientHeight: 60,
              fontSize: 48,
              fontFamily: "Montserrat, sans-serif",
            },
          ],
        },
        {
          timeMs: 2000,
          elements: [
            {
              text: "Third Font Scene",
              rect: {
                left: 100,
                top: 400,
                right: 700,
                bottom: 500,
                width: 600,
                height: 100,
              },
              scrollWidth: 600,
              clientWidth: 600,
              scrollHeight: 100,
              clientHeight: 100,
              fontSize: 54,
              fontFamily: "Comic Sans MS, cursive",
            },
          ],
        },
      ],
      { width: 1080, height: 1920 },
    );
    assert.equal(dirty.passed, false);
    assert.ok(dirty.issues.some((i) => i.includes("clipped/overflow")));
    assert.ok(dirty.issues.some((i) => i.includes("safe-zone violation")));
    assert.ok(dirty.issues.some((i) => i.includes("font too small")));
    assert.ok(dirty.issues.some((i) => i.includes("overlapping text")));
    assert.ok(dirty.issues.some((i) => i.includes("font-family drift")));
  });
});

describe("lintTimes", () => {
  it("adds the instants listed by the page, in order and inside the video", () => {
    assert.deepEqual(
      lintTimes(3, 1000, [900, 500, -5, 2000, "x"]),
      [0, 500, 900, 1000],
    );
    assert.deepEqual(lintTimes(2, 1000, undefined), [0, 1000]);
  });
});

describe("sheetTimes", () => {
  it("shows every listed instant, or even samples when there are few", () => {
    assert.deepEqual(sheetTimes(3, 1000, [200, 400, 600]), [0, 200, 400, 600]);
    assert.deepEqual(sheetTimes(3, 1000, undefined), [0, 500, 1000]);
  });

  it("keeps every cue of a dense short, and spreads those of a long film", () => {
    const cues = (length) => Array.from({ length }, (_, i) => (i + 1) * 100);
    assert.equal(sheetTimes(6, 30000, cues(20)).length, 21);
    const long = sheetTimes(6, 30000, cues(200));
    assert.equal(long.length, 48);
    assert.ok(long.at(-1) > 19000);
  });
});

describe("pipeFrames", () => {
  const limits = { totalFrames: 5, fps: 1, limitMs: 40 };
  const fake = (freezeAt) => {
    const log = { opened: 0, closed: 0, grabbed: 0, written: [] };
    const open = async () => {
      log.opened += 1;
      let at;
      return {
        show: async (ms) => {
          at = ms / 1000;
          return at < 2 ? "still" : `moving ${at}`;
        },
        grab: () => {
          log.grabbed += 1;
          return freezeAt(at, log.opened)
            ? new Promise(() => {})
            : Promise.resolve(`frame ${at}`);
        },
        close: async () => (log.closed += 1),
      };
    };
    return { log, open, write: async (png) => log.written.push(png) };
  };

  it("captures a still picture once and goes on after a frozen browser", async () => {
    const { log, open, write } = fake((at, opened) => at === 3 && opened === 1);
    await pipeFrames(open, write, limits);
    assert.deepEqual(log.written, [
      ...["frame 0", "frame 0", "frame 2", "frame 3", "frame 4"],
    ]);
    assert.deepEqual([log.opened, log.closed], [2, 2]);
  });

  it("gives up on a frame that always freezes", async () => {
    const { open, write } = fake((at) => at === 1.5 || at === 2);
    await assert.rejects(pipeFrames(open, write, limits), /stopped answering/);
  });
});
