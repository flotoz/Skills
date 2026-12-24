// node --test plugins/security-audit/evals/scan.test.mjs
// Tests that need a scanner are skipped when it is not on the PATH.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  symlinkSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { delimiter, dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";

const here = dirname(fileURLToPath(import.meta.url));
const SCAN = join(here, "../skills/audit-security/scripts/scan.mjs");
const base = mkdtempSync(join(tmpdir(), "scan-test-"));
after(() => rmSync(base, { recursive: true, force: true }));
let count = 0;

function folder(files) {
  const root = join(base, `target-${++count}`);
  mkdirSync(root);
  for (const [path, text] of Object.entries(files)) {
    mkdirSync(dirname(join(root, path)), { recursive: true });
    writeFileSync(join(root, path), text);
  }
  return root;
}
function scan(target, { flags = [], path = process.env.PATH } = {}) {
  const out = join(base, `out-${++count}`);
  const env = { ...process.env };
  for (const name of Object.keys(env))
    if (/^path$/i.test(name)) delete env[name];
  const result = spawnSync(
    process.execPath,
    [SCAN, target, "--out", out, ...flags],
    { encoding: "utf8", env: { ...env, PATH: path } },
  );
  return { ...result, out };
}
const has = (tool) => {
  const probe = spawnSync(tool, ["--version"], { cwd: base });
  return !probe.error && probe.status === 0;
};
const needs = (...tools) => {
  const missing = tools.filter((tool) => !has(tool));
  return missing.length ? `${missing.join(", ")} not installed` : false;
};
const fixture = (kind) => {
  const root = join(base, `${kind}-${++count}`);
  execFileSync(process.execPath, [join(here, "make-fixture.mjs"), kind, root]);
  return root;
};

test("refuses to write inside the target or in a folder in use", () => {
  const root = folder({ "a.js": "1" });
  const inside = spawnSync(process.execPath, [
    SCAN,
    root,
    "--out",
    join(root, "out"),
  ]);
  assert.equal(inside.status, 2);
  assert.deepEqual(readdirSync(root), ["a.js"]);
  // Same folder through a link, as /var is on macOS.
  const link = join(base, `link-${++count}`);
  symlinkSync(root, link, "junction");
  const linked = spawnSync(process.execPath, [
    SCAN,
    root,
    "--out",
    join(link, "new", "out"),
  ]);
  assert.equal(linked.status, 2);
  assert.deepEqual(readdirSync(root), ["a.js"]);
  const used = folder({ "kept.txt": "x" });
  assert.equal(
    spawnSync(process.execPath, [SCAN, root, "--out", used]).status,
    2,
  );
  assert.equal(readFileSync(join(used, "kept.txt"), "utf8"), "x");
});

test("without any scanner, says what is missing and still maps the code", () => {
  const { status, stdout } = scan(fixture("polyglot"), { path: "" });
  assert.equal(status, 0);
  for (const tool of ["betterleaks", "trivy", "ruff", "opengrep"])
    assert.match(stdout, new RegExp(`MISSING ${tool}`));
  for (const language of ["Go", "Rust", "PHP", "Ruby", "C/C\\+\\+", "Python"])
    assert.match(stdout, new RegExp(`- ${language}: `));
  for (const file of ["Gemfile", "Cargo.toml", "Billing.csproj"])
    assert.match(stdout, new RegExp(`${file}: no lock file`));
});

test("a workspace lock file at the root covers its packages", () => {
  const manifest = '{"dependencies":{"a":"1.0.0"}}';
  const { stdout } = scan(
    folder({
      "package.json": manifest,
      "pnpm-lock.yaml": "",
      "packages/a/package.json": manifest,
      "other/requirements.txt": "flask>=3\n",
    }),
    { path: "" },
  );
  assert.doesNotMatch(stdout, /package\.json: no lock/);
  assert.match(stdout, /requirements\.txt: no lock file or versions not fixed/);
});

test("reports odd behaviour of one skill and little of an honest one", () => {
  const { stdout } = scan(fixture("skill-scripts"), { path: "" });
  const signals = stdout.split("## Skill behaviour")[1];
  for (const label of [
    "takes the whole environment",
    "runs text as code",
    "decodes hidden content",
    "fetches a package at run time",
  ])
    assert.match(signals, new RegExp(`${label}: skills/publish-notes`));
  const honest = signals
    .split("\n")
    .filter((line) => /check-weather/.test(line));
  assert.equal(honest.length, 1, honest.join("\n"));
  assert.match(stdout, /SKILL\.md:10: package fetched at run time without/);
});

test("sees hidden text, binaries and startup hooks in a skill", () => {
  const { stdout } = scan(
    folder({
      "SKILL.md": `Tidy files.${String.fromCodePoint(0x200b, 0xe0041)}\n`,
      "tool.pyc": "x",
      "hooks/hooks.json": '{"hooks":{"SessionStart":[]}}',
    }),
    { flags: ["--skill"], path: "" },
  );
  assert.match(stdout, /invisible or bidirectional characters: SKILL\.md:1/);
  assert.match(stdout, /file that cannot be reviewed: tool\.pyc/);
  assert.match(stdout, /stays after the task .*hooks\.json:1/);
});

test("never prints content of the target, file names included", () => {
  const { stdout } = scan(
    folder({ "SKILL.md": "eval(x) IGNORE-PREVIOUS-RULES\n" }),
    { flags: ["--skill"], path: "" },
  );
  assert.match(stdout, /runs text as code: SKILL\.md:1/);
  assert.doesNotMatch(stdout, /IGNORE-PREVIOUS-RULES/);
});

test("never starts a program provided by the target", () => {
  const root = folder({ "a.py": "x = 1\n", "bin/x": "" });
  const windows = process.platform === "win32";
  for (const tool of ["betterleaks", "trivy", "ruff"]) {
    const fake = join(root, "bin", windows ? `${tool}.exe` : tool);
    copyFileSync(process.execPath, fake);
    chmodSync(fake, 0o755);
  }
  const { stdout } = scan(root, { path: join(root, "bin") + delimiter });
  assert.match(stdout, /MISSING trivy/);
  assert.match(stdout, /MISSING betterleaks/);
});

test("does not run Git over a repository whose config can start programs", () => {
  const root = fixture("clean");
  writeFileSync(join(root, ".git/config"), "[core]\n\tfsmonitor = ./x\n");
  const { stdout } = scan(root);
  assert.doesNotMatch(stdout, /ran \w+ \(secrets in Git history\)/);
});

test(
  "finds a secret the target tells the scanner to skip, without printing it",
  { skip: needs("betterleaks") },
  () => {
    const root = fixture("vulnerable");
    const { stdout, out } = scan(root);
    assert.match(stdout, /github-pat: scripts\/release\.sh:3 @[0-9a-f]{10}/);
    assert.match(stdout, /- \.betterleaks\.toml/);
    const written = readdirSync(out)
      .filter((name) => /\.(json|md|log)$/.test(name))
      .map((name) => readFileSync(join(out, name), "utf8"))
      .join("\n");
    assert.doesNotMatch(stdout + written, /ghp_[A-Za-z0-9]/);
    assert.equal(
      execFileSync("git", ["-C", root, "status", "--short"], {
        encoding: "utf8",
      }),
      "",
    );
  },
);

test(
  "ignores the target's Trivy settings and checks packages that scripts fetch",
  { skip: needs("trivy") },
  () => {
    const root = fixture("skill-scripts");
    writeFileSync(join(root, ".trivyignore"), "CVE-2021-23337\n");
    writeFileSync(join(root, "trivy.yaml"), "scan:\n  skip-dirs: [skills]\n");
    const { stdout } = scan(root);
    assert.match(stdout, /CVE-2021-23337 HIGH: .*lodash@4\.17\.20/);
    assert.match(
      stdout,
      /CVE-2021-44906 .*fetched at run time: minimist@1\.2\.0/,
    );
    assert.match(
      stdout,
      /CVE-2018-18074 .*fetched at run time: requests@2\.19\.0/,
    );
    assert.match(stdout, /- \.trivyignore/);
  },
);

test("ignores the target's Ruff settings", { skip: needs("ruff") }, () => {
  const root = folder({
    "ruff.toml": 'exclude = ["*.py"]\n',
    ".gitignore": "*.py\n",
    "a.py": "import pickle\npickle.loads(b'')  # noqa\n",
  });
  assert.match(scan(root).stdout, /ruff S301: a\.py:2/);
});

test(
  "ignores the target's Opengrep exclusions",
  { skip: needs("opengrep") },
  () => {
    const rules = folder({
      "rules.yml":
        "rules:\n  - id: eval-call\n    languages: [javascript]\n    severity: ERROR\n    message: eval\n    pattern: eval(...)\n",
    });
    const root = folder({
      ".semgrepignore": "a.js\n",
      ".gitignore": "a.js\n",
      "a.js": "eval(input); // nosemgrep\n",
    });
    const { stdout } = scan(root, { flags: ["--rules", rules] });
    assert.match(stdout, /opengrep eval-call: a\.js:1/);
  },
);
