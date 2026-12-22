import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, it } from "node:test";
import {
  GPU_BASE_ARGS,
  GPU_LAUNCH_ARGS,
  buildFfmpegArgs,
  ensureFfmpegAvailable,
  parseOptions,
  resolveFfmpegBinary,
  resolveRenderMode,
  validateOptions,
} from "./render_html_video.mjs";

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
        /\.webm or \.mp4/,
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
    } finally {
      rmSync(dir, { recursive: true, force: true });
    }
  });
});
