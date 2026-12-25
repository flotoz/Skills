// node --test plugins/security-audit/evals/checks.test.mjs
// The checks the scan makes itself: no scanner and no network needed.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import {
  chmodSync,
  copyFileSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { dirname, join } from "node:path";
import { after, test } from "node:test";
import { fileURLToPath } from "node:url";
import {
  unreadWorkflows,
  workflowRisks,
} from "../skills/audit-security/scripts/checks.mjs";
import {
  actionsFrom,
  isBefore,
  packagesFrom,
  queryOnline,
} from "../skills/audit-security/scripts/online.mjs";

const here = dirname(fileURLToPath(import.meta.url));
const SCAN = join(here, "../skills/audit-security/scripts/scan.mjs");
const base = mkdtempSync(join(tmpdir(), "checks-test-"));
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
const gitProgram = execFileSync(
  process.platform === "win32" ? "where" : "which",
  ["git"],
  { encoding: "utf8" },
)
  .split(/\r?\n/)[0]
  .trim();
function scan(target, { flags = [], path = "" } = {}) {
  const out = join(base, `out-${++count}`);
  const env = Object.fromEntries(
    Object.entries(process.env).filter(([name]) => !/^path$/i.test(name)),
  );
  const { status, stdout, stderr } = spawnSync(
    process.execPath,
    [SCAN, target, "--out", out, ...flags],
    { encoding: "utf8", env: { ...env, PATH: path } },
  );
  assert.equal(status, 0, stderr);
  const written = readdirSync(out)
    .map((name) => readFileSync(join(out, name), "utf8"))
    .join("\n");
  return { stdout, written };
}
const ages = (stdout) =>
  (stdout.split("## Release age")[1] ?? "").split("\n## ")[0];

test("Dependabot: reads each ecosystem, whatever the key order", () => {
  const root = folder({
    ".github/dependabot.yml": `version: 2
updates:
  - package-ecosystem: npm
    directory: /
    cooldown:
      default-days: 7
      semver-patch-days: 1
  - directory: /
    package-ecosystem: "github-actions"
    schedule: { interval: weekly }
  - package-ecosystem: pip
    directory: /
    cooldown:
      default-days: 7 # a week
      exclude:
        - requests
  - package-ecosystem: cargo
    directory: /
    open-pull-requests-limit: 0
  - package-ecosystem: docker
    directory: /
    cooldown:
      default-days: 9
      exclude:
        - "*"
`,
  });
  const found = ages(scan(root).stdout);
  assert.match(found, /SHORT \.github\/dependabot\.yml:3 npm: 1 day/);
  assert.match(found, /DEFAULT \.github\/dependabot\.yml:8 github-actions: /);
  assert.match(found, /OK \.github\/dependabot\.yml:11 pip: 7 days.*exempt/);
  assert.match(found, /cargo: security updates only/);
  assert.match(found, /NONE .* docker: every package is exempt/);
  assert.match(
    ages(scan(root, { flags: ["--min-age", "1"] }).stdout),
    /OK \.github\/dependabot\.yml:3 npm: 1 day/,
  );
});

test("Renovate: age, preset, missing age with automerge, shared preset", () => {
  const age = (config, name = "renovate.json") =>
    ages(scan(folder({ [name]: config })).stdout);
  assert.match(age('{"minimumReleaseAge":"14 days"}'), /OK renovate\.json/);
  assert.match(
    age(
      '{\n// "minimumReleaseAge": "9 days"\n"minimumReleaseAge": "12 hours"}',
      ".github/renovate.json5",
    ),
    /SHORT \.github\/renovate\.json5:3 .*0\.5 day/,
  );
  assert.match(
    age('{"extends":["config:best-practices"]}'),
    /OK renovate\.json.*npm only/,
  );
  assert.match(
    age('{"extends":["config:recommended"],"automerge":true}'),
    /NONE renovate\.json.*merges by itself/,
  );
  assert.match(
    age('{"extends":["local>acme/renovate-config"]}'),
    /UNKNOWN renovate\.json.*shared preset/,
  );
});

test("package managers: converts every unit to days", () => {
  const found = ages(
    scan(
      folder({
        "a/package-lock.json": "{}",
        "a/.npmrc": "min-release-age=7\n",
        "b/pnpm-lock.yaml": "",
        "b/pnpm-workspace.yaml": "minimumReleaseAge: 1440\n",
        "c/bun.lock": "{}",
        "c/bunfig.toml": "[install]\nminimumReleaseAge = 259200\n",
        "d/yarn.lock": "",
        "d/.yarnrc.yml": 'npmMinimalAgeGate: "3d"\n',
        "e/uv.lock": "",
        "e/pyproject.toml": '[tool.uv]\nexclude-newer = "1 week"\n',
        "f/package-lock.json": "{}",
      }),
    ).stdout,
  );
  assert.match(found, /OK a\/\.npmrc:1 npm: 7 days/);
  assert.match(found, /SHORT b\/pnpm-workspace\.yaml:1 pnpm: 1 day/);
  assert.match(found, /OK c\/bunfig\.toml:2 bun: 3 days/);
  assert.match(found, /OK d\/\.yarnrc\.yml:1 yarn: 3 days/);
  assert.match(found, /OK e\/pyproject\.toml:2 uv: 7 days/);
  assert.match(found, /NONE f\/package-lock\.json npm/);
});

const token = "gh" + "p_" + "aB3".repeat(12);
test("without a secret scanner, finds a deleted secret and names no value", () => {
  const root = folder({ "release.sh": `x=1\nexport T=${token}\n` });
  const git = (...args) =>
    execFileSync("git", [
      "-C",
      root,
      "-c",
      "user.name=t",
      "-c",
      "user.email=t@example.invalid",
      "-c",
      "commit.gpgsign=false",
      "-c",
      "core.hooksPath=/dev/null",
      ...args,
    ]);
  git("init", "-q");
  writeFileSync(join(root, ".env"), "A=1\n");
  git("add", "-A", "-f");
  git("commit", "-qm", "one");
  writeFileSync(join(root, "release.sh"), "x=1\n");
  rmSync(join(root, ".env"));
  git("add", "-A");
  git("commit", "-qm", "two");
  const { stdout, written } = scan(root, { path: dirname(gitProgram) });
  assert.match(stdout, /built-in github-token: release\.sh:2 @[0-9a-f]{10}/);
  assert.match(stdout, /\.env @[0-9a-f]{10}, deleted since/);
  assert.doesNotMatch(stdout + written, /aB3aB3/);
});

test("works on a plain folder, without Git", () => {
  const { stdout, written } = scan(
    folder({
      "a.txt": `k = ${token}\n`,
      "b.txt": "AKIAIOSFODNN7EXAMPLE\n",
      ".env.example": "A=\n",
      "certs/server.key": "x\n",
    }),
  );
  assert.match(stdout, /built-in github-token: a\.txt:1/);
  assert.match(stdout, /no Git history/);
  assert.match(stdout, /- certs\/server\.key/);
  assert.doesNotMatch(stdout, /b\.txt|- \.env\.example/);
  assert.doesNotMatch(stdout + written, /aB3aB3/);
});

test("without zizmor, finds the exploitable workflows and spares the safe one", () => {
  const sha = "a".repeat(40);
  const { stdout } = scan(
    folder({
      ".github/workflows/bad.yml": `on: [pull_request_target, issue_comment]
jobs:
  a:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@${sha}
        with:
          ref: \${{ github.event.pull_request.head.sha }}
      - uses: other/action@v1
      - run: |
          echo hello
          echo "\${{ github.event.comment.body }}"
      - run: echo "$TITLE"
        env:
          TITLE: \${{ github.event.issue.title }}
`,
      ".github/workflows/good.yml": `on: push
permissions:
  contents: read
jobs:
  a:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@${sha} # v5.0.0
      - run: npm ci
`,
      ".gitlab-ci.yml": "test:\n  script: [make]\n",
    }),
  );
  assert.match(stdout, /built-in fork-code-with-privileges: \S+bad\.yml:8/);
  assert.match(stdout, /built-in text-in-script: \S+bad\.yml:12$/m);
  assert.match(stdout, /built-in action-not-pinned: \S+bad\.yml:9/);
  assert.match(stdout, /built-in no-permissions-block: \S+bad\.yml:1/);
  assert.doesNotMatch(stdout, /good\.yml/);
  assert.match(stdout, /- \.gitlab-ci\.yml/);
});

test("a scanner that fails is replaced by the built-in check", () => {
  // Node under another name: it starts, then rejects the scanner's options.
  const bin = join(base, "bin");
  mkdirSync(bin);
  for (const tool of ["betterleaks", "zizmor"]) {
    const fake = join(bin, process.platform === "win32" ? `${tool}.exe` : tool);
    copyFileSync(process.execPath, fake);
    chmodSync(fake, 0o755);
  }
  const { stdout } = scan(
    folder({
      "a.txt": `k = ${token}\n`,
      ".github/workflows/a.yml":
        "on: issue_comment\npermissions: {}\njobs:\n  a:\n    steps:\n      - run: echo ${{ github.event.comment.body }}\n",
    }),
    { path: bin },
  );
  assert.match(stdout, /FAILED betterleaks \(secrets in files\)/);
  assert.match(stdout, /FAILED zizmor/);
  assert.match(stdout, /built-in github-token: a\.txt:1/);
  assert.match(stdout, /built-in text-in-script: \S+a\.yml:6/);
});

test("says when a lock file leaves packages out", () => {
  const manifest = '{"dependencies":{"a":"1.0.0"}}';
  const entry = {
    version: "1.0.0",
    resolved: "https://registry.npmjs.org/a/-/a-1.0.0.tgz",
  };
  const lock = (item) =>
    JSON.stringify({ packages: { "": {}, "node_modules/a": item } });
  const { stdout } = scan(
    folder({
      "empty/package.json": manifest,
      "empty/bun.lock": '{ "packages": {} }',
      "bare/package.json": manifest,
      "bare/package-lock.json": lock(entry),
      "whole/package.json": manifest,
      "whole/package-lock.json": lock({ ...entry, integrity: "sha512-x" }),
    }),
  );
  const blind = stdout.split("## Blind spots")[1].split("\n## ")[0];
  assert.match(blind, /empty\/bun\.lock: lists no package/);
  assert.match(blind, /bare\/package-lock\.json: 1 package\(s\) without/);
  assert.doesNotMatch(blind, /whole/);
});

test("names the folders Dependabot forgets, and a unit mistake", () => {
  const files = (entry) => ({
    ".github/dependabot.yml": `updates:\n  - package-ecosystem: npm\n    ${entry}\n`,
    "package-lock.json": "{}",
    "tools/bun.lock": "{}",
    "tools/bunfig.toml": "minimumReleaseAge = 7\n",
  });
  const found = ages(scan(folder(files("directory: /"))).stdout);
  assert.match(found, /NONE tools\/bun\.lock bun: this folder has no entry/);
  assert.doesNotMatch(found, /package-lock\.json npm: this folder/);
  assert.match(found, /SHORT tools\/bunfig\.toml:1 bun: 7 seconds/);
  assert.doesNotMatch(
    ages(scan(folder(files('directories: ["/**"]'))).stdout),
    /no entry/,
  );
});

test("names the workflows zizmor could not read", () => {
  const paths = [".github/workflows/ci.yml", ".github/workflows/deploy.yml"];
  const done =
    " INFO audit: zizmor: completed C:\\x\\.github\\workflows\\ci.yml\n";
  const warning =
    " WARN collect_inputs: zizmor::registry::input: failed to parse input: mapping values are not allowed\n";
  assert.deepEqual(unreadWorkflows(done, paths), []);
  assert.deepEqual(unreadWorkflows(warning + done, paths), [paths[1]]);
  assert.deepEqual(unreadWorkflows(warning, paths), paths);
});

test("a privileged workflow that fills its environment is a candidate", () => {
  const workflow = (trigger) =>
    `on: ${trigger}\npermissions: {}\njobs:\n  a:\n    steps:\n      - run: cat pr.env >> "$GITHUB_ENV"\n`;
  const rules = (trigger) =>
    workflowRisks(workflow(trigger)).map(({ rule }) => rule);
  assert.deepEqual(rules("workflow_run"), [
    "environment-written-with-privileges",
  ]);
  assert.deepEqual(rules("push"), []);
});

test("reads the exact versions of each lock file, and keeps private ones out", () => {
  const read = (name, content) =>
    packagesFrom(name, content).map(
      ({ ecosystem, name: id, version }) => `${ecosystem} ${id} ${version}`,
    );
  assert.deepEqual(
    read(
      "package-lock.json",
      JSON.stringify({
        packages: {
          "": { version: "1.0.0" },
          "node_modules/a/node_modules/@s/b": {
            version: "2.0.0",
            resolved: "https://registry.npmjs.org/@s/b/-/b-2.0.0.tgz",
          },
          "node_modules/secret": {
            version: "1.0.0",
            resolved: "https://npm.acme.invalid/secret.tgz",
          },
        },
      }),
    ),
    ["npm @s/b 2.0.0"],
  );
  assert.deepEqual(
    read(
      "pnpm-lock.yaml",
      "importers:\n\n  .:\n    x: 1\n\npackages:\n\n  '@s/b@2.0.0':\n    r: 1\n\n  c@1.0.0(d@2.0.0):\n    r: 1\n",
    ),
    ["npm @s/b 2.0.0", "npm c 1.0.0"],
  );
  assert.deepEqual(
    read(
      "yarn.lock",
      '"@s/b@^2.0.0", "@s/b@^2.1.0":\n  version "2.1.0"\n\n"c@npm:^1.0.0":\n  version: 1.0.0\n\n"me@workspace:.":\n  version: 0.0.0-use.local\n',
    ),
    ["npm @s/b 2.1.0", "npm c 1.0.0"],
  );
  assert.deepEqual(
    read(
      "uv.lock",
      '[[package]]\nname = "flask"\nversion = "3.0.0"\nsource = { registry = "https://pypi.org/simple" }\n\n[[package]]\nname = "me"\nversion = "0.1.0"\nsource = { editable = "." }\n',
    ),
    ["PyPI flask 3.0.0"],
  );
  assert.deepEqual(
    read(
      "Cargo.lock",
      '[[package]]\nname = "me"\nversion = "0.1.0"\n\n[[package]]\nname = "serde"\nversion = "1.0.1"\nsource = "registry+https://github.com/rust-lang/crates.io-index"\n',
    ),
    ["crates.io serde 1.0.1"],
  );
  assert.deepEqual(
    read("requirements.txt", "flask==3.0.0 ; x\nrequests>=2\n"),
    ["PyPI flask 3.0.0"],
  );
  assert.deepEqual(
    read(
      "go.mod",
      "module m\nrequire (\n\tgolang.org/x/net v0.1.0 // indirect\n)\n",
    ),
    ["Go golang.org/x/net 0.1.0"],
  );
  assert.deepEqual(
    read("Gemfile.lock", "GEM\n  specs:\n    rack (2.0.1)\n      x (>= 1)\n"),
    ["RubyGems rack 2.0.1"],
  );
  assert.deepEqual(read("package-lock.json", "not json"), []);
});

test("compares action versions, and does not guess a moving tag", () => {
  assert.equal(isBefore("45.0.7", "46.0.1"), true);
  assert.equal(isBefore("46.0.1", "46.0.1"), false);
  assert.equal(isBefore("9.10.0", "9.9.0"), false);
  assert.deepEqual(
    actionsFrom(
      `- uses: a/b/sub@${"c".repeat(40)} # v1.2.3\n- uses: d/e@v4\n- uses: ./local\n- uses: f/g@v2.0.1\n`,
    ).map(({ name, version, line }) => [name, version, line]),
    [
      ["a/b", "1.2.3", 1],
      ["f/g", "2.0.1", 4],
    ],
  );
});

test("online: malware, exploited CVE, young release, and an honest failure", async () => {
  const now = Date.parse("2026-01-10T00:00:00Z");
  const sent = [];
  const answers = (url, body) => {
    sent.push(url + (body ?? ""));
    if (url.endsWith("/querybatch"))
      return {
        results: JSON.parse(body).queries.map(({ package: { name } }) =>
          name === "bad"
            ? { vulns: [{ id: "MAL-2026-1" }] }
            : name === "old"
              ? { vulns: [{ id: "GHSA-x" }] }
              : {},
        ),
      };
    if (url.endsWith("/GHSA-x"))
      return {
        id: "GHSA-x",
        aliases: ["CVE-2025-1"],
        database_specific: { severity: "HIGH" },
        affected: [
          {
            package: { name: "old", ecosystem: "npm" },
            ranges: [{ events: [{ introduced: "0" }, { fixed: "2.0.0" }] }],
          },
        ],
      };
    if (url.endsWith("/MAL-2026-1")) return { id: "MAL-2026-1", affected: [] };
    if (url.includes("known_exploited"))
      return { vulnerabilities: [{ cveID: "CVE-2025-1" }] };
    if (url.includes("/bad/")) return { publishedAt: "2026-01-09T00:00:00Z" };
    return { publishedAt: "2020-01-01T00:00:00Z" };
  };
  const packages = ["bad", "old", "fine"].map((name) => ({
    ecosystem: "npm",
    name,
    version: "1.0.0",
    file: "package-lock.json",
  }));
  const options = { packages, actions: [], minDays: 3, now };
  const { notes, items } = await queryOnline({
    ...options,
    request: async (url, body) => answers(url, body),
  });
  const rules = items.map(({ rule, where }) => `${rule} | ${where}`);
  assert.match(rules[0], /MAL-2026-1 MALICIOUS PACKAGE \| .*bad@1\.0\.0/);
  assert.ok(
    rules.some((rule) =>
      /CVE-2025-1 HIGH, KNOWN EXPLOITED \| .*old@1\.0\.0, fixed in 2\.0\.0/.test(
        rule,
      ),
    ),
    rules.join("\n"),
  );
  assert.ok(rules.some((rule) => /younger than 3 days \| .*bad@/.test(rule)));
  assert.ok(!rules.some((rule) => /fine/.test(rule)));
  assert.ok(notes.every(({ state }) => state === "ran"));

  const failed = await queryOnline({
    ...options,
    request: async () => {
      throw new Error("offline");
    },
  });
  assert.deepEqual(failed.items, []);
  assert.ok(failed.notes.every(({ state }) => state === "FAILED"));
});

test("online: one line per CVE, and the fix of a package spelled otherwise", async () => {
  const flaw = (id, severity) => ({
    id,
    aliases: ["CVE-2024-1"],
    database_specific: severity && { severity },
    affected: [
      {
        package: { name: "jinja2", ecosystem: "PyPI" },
        ranges: [{ events: [{ introduced: "0" }, { fixed: "3.1.4" }] }],
      },
    ],
  });
  const { items } = await queryOnline({
    packages: [
      { ecosystem: "PyPI", name: "Jinja2", version: "2.10", file: "r.txt" },
    ],
    actions: [],
    minDays: 3,
    request: async (url) => {
      if (url.endsWith("/querybatch"))
        return { results: [{ vulns: [{ id: "PYSEC-1" }, { id: "GHSA-1" }] }] };
      if (url.endsWith("/PYSEC-1")) return flaw("PYSEC-1");
      if (url.endsWith("/GHSA-1")) return flaw("GHSA-1", "HIGH");
      return url.includes("known_exploited") ? { vulnerabilities: [] } : {};
    },
  });
  assert.deepEqual(
    items.map(({ rule, where }) => `${rule} ${where}`),
    ["CVE-2024-1 HIGH r.txt Jinja2@2.10, fixed in 3.1.4"],
  );
});

test("sends nothing unless --online is given", () => {
  const { stdout } = scan(folder({ "requirements.txt": "flask==3.0.0\n" }));
  assert.match(stdout, /SKIPPED online/);
});
