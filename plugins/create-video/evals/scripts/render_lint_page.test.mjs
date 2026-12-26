// Lint and preview on real pages. Skipped when Playwright or Chromium is missing.
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  mkdtempSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, before, describe, it } from "node:test";
import { fileURLToPath } from "node:url";

const SCRIPTS_DIR = join(
  dirname(fileURLToPath(import.meta.url)),
  "../../skills/create-video/scripts",
);
const SCRIPT = join(SCRIPTS_DIR, "render_html_video.mjs");

let dir;
before(() => {
  dir = mkdtempSync(join(tmpdir(), "lint-page-"));
});
after(() => rmSync(dir, { recursive: true, force: true }));

let count = 0;
const lint = (body, ...args) => {
  count += 1;
  const file = join(dir, `page-${count}.html`);
  writeFileSync(
    file,
    `<!doctype html><meta charset="utf-8"><style>
      * { margin: 0; box-sizing: border-box; font-family: Georgia, serif; }
      .a { position: absolute; left: 120px; white-space: nowrap; }
      h1 { font-size: 120px; line-height: 0.95; }
    </style>${body}<script>window.__setVideoTime = () => {};</script>`,
  );
  const run = spawnSync(
    process.execPath,
    [SCRIPT, file, "--lint", "--frames", "2", "--duration", "1", ...args],
    { encoding: "utf8" },
  );
  return { status: run.status, text: `${run.stdout}${run.stderr}` };
};

const missing = async () => {
  try {
    const { chromium } = createRequire(SCRIPT)("playwright");
    return existsSync(chromium.executablePath())
      ? false
      : "Chromium is not installed";
  } catch {
    return "Playwright is not installed";
  }
};

describe("lint on real pages", { skip: await missing() }, () => {
  const passes = (body) => {
    const { status, text } = lint(body);
    assert.equal(status, 0, text);
  };
  const reports = (body, pattern) => {
    const { status, text } = lint(body);
    assert.notEqual(status, 0, text);
    assert.match(text, pattern);
  };

  it("accepts a coloured word on another line of the same title", () => {
    passes(
      `<h1 class="a" style="top:200px">If AI coded<br><span style="color:#8f5c22">100x faster</span>?</h1>`,
    );
    passes(
      `<h1 class="a" style="top:200px;width:900px;white-space:normal">One title that <span style="color:#8f5c22">wraps in the middle of its coloured words</span> and goes on</h1>`,
    );
  });

  it("accepts a parent with its own text above a child block", () => {
    passes(
      `<div class="a" style="top:200px;font-size:48px">Label<p>Paragraph under it</p></div>`,
    );
  });

  it("accepts tight line heights when nothing is hidden", () => {
    passes(`<h1 class="a" style="top:200px">Egypt judging</h1>`);
    passes(
      `<h1 class="a" style="top:200px;transform:scale(1.2);transform-origin:0 0">Two<br><b>lines</b></h1>`,
    );
  });

  it("still reports text that is cut, spills out or collides", () => {
    reports(
      `<div class="a" style="top:200px;width:200px;overflow:hidden;font-size:60px">A long sentence that is cut</div>`,
      /clipped\/overflow/,
    );
    reports(
      `<div class="a" style="top:200px;width:500px;height:70px;white-space:normal;font-size:60px">A long sentence that goes far below its box</div>`,
      /clipped\/overflow/,
    );
    reports(
      `<h1 class="a" style="top:200px;overflow:hidden;line-height:0.6">Egypt judging</h1>`,
      /clipped\/overflow/,
    );
    reports(
      `<h1 class="a" style="top:200px">First title</h1><h1 class="a" style="top:240px">Second title</h1>`,
      /overlapping text/,
    );
    reports(
      `<h1 class="a" style="top:200px">Title<span style="position:absolute;left:20px;top:10px">Badge</span></h1>`,
      /overlapping text/,
    );
  });

  it("writes the contact sheet when the lint fails, but no video", () => {
    const sheet = join(dir, "sheet.png");
    const video = join(dir, "out.webm");
    const { status, text } = lint(
      `<h1 class="a" style="top:200px">First title</h1><h1 class="a" style="top:240px">Second title</h1>`,
      "--contact-sheet",
      sheet,
    );
    assert.notEqual(status, 0);
    assert.match(text, /overlapping text/);
    assert.ok(existsSync(sheet), text);
    const file = join(dir, `page-${count}.html`);
    const run = spawnSync(
      process.execPath,
      [SCRIPT, file, video, "--lint", "--frames", "2", "--duration", "1"],
      { encoding: "utf8" },
    );
    assert.notEqual(run.status, 0);
    assert.equal(existsSync(video), false);
  });
});

describe("page with a broken script", { skip: await missing() }, () => {
  it("is refused even when something in it moves", () => {
    const file = join(dir, "broken.html");
    writeFileSync(
      file,
      `<!doctype html><style>@keyframes go{to{opacity:0}}p{animation:go 1s}</style><p>x</p><script>missingLibrary.go()</script>`,
    );
    const run = spawnSync(
      process.execPath,
      [SCRIPT, file, "--contact-sheet", join(dir, "broken.png")],
      { encoding: "utf8" },
    );
    assert.notEqual(run.status, 0);
    assert.match(run.stderr, /failed to load: missingLibrary/);
  });
});

describe("script dependencies", () => {
  it("install from the skill folder alone", () => {
    const read = (name) =>
      JSON.parse(readFileSync(join(SCRIPTS_DIR, name), "utf8"));
    const { dependencies } = read("package.json");
    assert.match(dependencies.playwright, /^\d+\.\d+\.\d+$/);
    for (const [name, version] of Object.entries(dependencies))
      assert.doesNotMatch(version, /^(file|link|workspace):/, name);
    const paths = Object.keys(read("package-lock.json").packages);
    assert.deepEqual(
      paths.filter((path) => path.startsWith("..")),
      [],
    );
  });
});

describe("shipped templates", { skip: await missing() }, () => {
  const template = (
    name,
    change = (html) => html,
    duration = "8",
    preset = "480p",
  ) => {
    const html = readFileSync(join(SCRIPTS_DIR, "../templates", name), "utf8");
    const changed = change(html);
    const file = join(dir, `template-${(count += 1)}.html`);
    writeFileSync(file, changed);
    const run = spawnSync(
      process.execPath,
      [
        SCRIPT,
        file,
        "--lint",
        "--frames",
        "3",
        "--duration",
        duration,
        "--preset",
        preset,
      ],
      { encoding: "utf8" },
    );
    return { status: run.status, text: `${run.stdout}${run.stderr}` };
  };

  for (const [name, change, duration] of [
    ["creator-explainer.html"],
    ["overlay-metrics.html"],
    ["launch-film.html", undefined, "15"],
    [
      "style-studio-film.html",
      (html) => html.replace(/const SAMPLES = \d+/, "const SAMPLES = 1"),
    ],
  ]) {
    it(`${name} passes the lint as shipped`, () => {
      const { status, text } = template(name, change, duration);
      assert.equal(status, 0, text);
    });
  }

  it("launch-film.html keeps long captions off the window, and wide targets whole", () => {
    for (const preset of ["shorts", "square", "portrait", "1080p"]) {
      const { status, text } = template(
        "launch-film.html",
        (html) =>
          html
            .replace(
              '["First proof"]',
              '["A first proof with a long sentence", "on two lines"]',
            )
            .replace(
              "window.__setVideoTime(0);",
              `const real = window.__setVideoTime;
              window.__setVideoTime = async (ms) => {
                await real(ms);
                // At rest: the window comes in from below, over the caption.
                const rest = (id) => {
                  const { offsetTop: top, offsetHeight } = document.querySelector(id);
                  return { top, bottom: top + offsetHeight };
                };
                const [c, r] = ["#caption", "#window"].map(rest);
                if (c.bottom > r.top && c.top < r.bottom) throw new Error("caption over the window");
                const [w, h] = ["#window", "#halo"].map((id) => document.querySelector(id).getBoundingClientRect());
                if (ms > 8200 && ms < 8500 && (h.left < w.left || h.right > w.right)) throw new Error("target cut");
              };`,
            ),
        "15",
        preset,
      );
      assert.equal(status, 0, `${preset}: ${text}`);
    }
  });

  it("names the word that the creator script does not say", () => {
    const { text } = template("creator-explainer.html", (html) =>
      html.replace(/say: "That"/, 'say: "Thatt"'),
    );
    assert.match(text, /failed to load: "Thatt" is not said/);
  });

  it("refuses a line revealed after its cue", () => {
    const { text } = template("creator-explainer.html", (html) => {
      const words = [...html.matchAll(/data-say="[^"]*"/g)];
      const last = words.at(-1);
      return `${html.slice(0, last.index)}data-say="whole"${html.slice(last.index + last[0].length)}`;
    });
    assert.match(text, /"whole" of #\S+ is said after the cue/);
  });
});
