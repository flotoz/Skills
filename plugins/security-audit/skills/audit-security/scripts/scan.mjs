#!/usr/bin/env node
// Runs the security scanners already installed, on any language, without
// executing the target, and prints what each one covered and what is missing.
//
//   node scan.mjs <target> --out <new-or-empty-dir> [--skill] [--rules <dir>]
//
// --skill   treat the whole target as a skill or plugin to vet
// --rules   Opengrep/Semgrep rules already on disk (none are downloaded)
//
// Needs Node 20 or later, no dependency. Writes only in --out. Installs
// nothing. The only network use is Trivy downloading its own database.
// Raw reports and summary.json go to --out; the summary on stdout never holds file content,
// because it could be a secret or an instruction planted for the reader.
import { spawnSync } from "node:child_process";
import {
  accessSync,
  constants,
  existsSync,
  lstatSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  realpathSync,
  writeFileSync,
} from "node:fs";
import {
  basename,
  delimiter,
  dirname,
  extname,
  isAbsolute,
  join,
  relative,
  resolve,
  sep,
} from "node:path";

const args = process.argv.slice(2);
const option = (name) => {
  const at = args.indexOf(name);
  return at === -1 ? undefined : args.splice(at, 2)[1];
};
const outArg = option("--out");
const rulesArg = option("--rules");
const skillMode = args.includes("--skill");
const targetArg = args.find((arg) => !arg.startsWith("--"));
const stop = (message) => {
  console.error(message);
  process.exit(2);
};
if (!targetArg || !outArg)
  stop("usage: node scan.mjs <target> --out <dir> [--skill] [--rules <dir>]");
if (!existsSync(targetArg) || !lstatSync(targetArg).isDirectory())
  stop(`not a folder: ${targetArg}`);
const T = realpathSync(targetArg);
const within = (parent, child) => {
  const path = relative(parent, child);
  return path === "" || (!path.startsWith("..") && !isAbsolute(path));
};
// Follow links before creating anything: the folder may not exist yet.
let parent = resolve(outArg);
while (!existsSync(parent) && dirname(parent) !== parent)
  parent = dirname(parent);
if (within(T, resolve(outArg)) || within(T, realpathSync(parent)))
  stop("--out must be outside the target");
mkdirSync(outArg, { recursive: true });
const OUT = realpathSync(outArg);
if (within(T, OUT)) stop("--out must be outside the target");
if (readdirSync(OUT).length) stop(`--out is not empty: ${OUT}`);
const rules = rulesArg && resolve(rulesArg);
if (rules && !existsSync(rules)) stop(`no rules at ${rules}`);

// --- Files -----------------------------------------------------------------

const SKIP = new Set(
  skillMode ? [] : ["node_modules", ".venv", "venv", "__pycache__", ".tox"],
);
const files = [];
const links = [];
const skipped = [];
(function walk(dir) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    const path = join(dir, entry.name);
    if (entry.isSymbolicLink()) links.push(path);
    else if (entry.isDirectory()) {
      if (entry.name === ".git") continue;
      if (SKIP.has(entry.name)) skipped.push(path);
      else walk(path);
    } else if (entry.isFile()) files.push(path);
  }
})(T);
// A file name is chosen by the target too: keep it on one line, printable.
const show = (path) =>
  (isAbsolute(path) ? relative(T, path) : path)
    .split(sep)
    .join("/")
    .replace(/[^\x20-\x7e\u00a1-\u024f]/g, "?")
    .slice(0, 160);

const MAX_BYTES = 1_000_000;
const tooLarge = [];
const text = (path) => {
  if (lstatSync(path).size > MAX_BYTES) {
    tooLarge.push(path);
    return undefined;
  }
  const bytes = readFileSync(path);
  return bytes.includes(0) ? undefined : bytes.toString("utf8");
};

const LANGUAGES = {
  "JavaScript/TypeScript": "js mjs cjs jsx ts mts cts tsx vue svelte astro",
  Python: "py pyw ipynb",
  Go: "go",
  "Java/Kotlin/Scala": "java kt kts scala groovy jsp",
  "C#/.NET": "cs cshtml razor vb fs",
  PHP: "php phtml",
  Ruby: "rb erb rake",
  Rust: "rs",
  "C/C++": "c h cc cpp cxx hpp hh",
  "Swift/Objective-C": "swift m mm",
  Dart: "dart",
  "Elixir/Erlang": "ex exs erl",
  "Lua/Perl/R/Julia": "lua pl pm r jl",
  Shell: "sh bash zsh ps1 psm1 bat cmd",
  SQL: "sql",
  Solidity: "sol",
  Terraform: "tf tfvars hcl",
};
const languageOf = new Map(
  Object.entries(LANGUAGES).flatMap(([name, list]) =>
    list.split(" ").map((extension) => [`.${extension}`, name]),
  ),
);
const counts = {};
for (const file of files) {
  const name = languageOf.get(extname(file).toLowerCase());
  if (name) counts[name] = (counts[name] ?? 0) + 1;
}

// --- Dependencies: a manifest without a lock file is a CVE blind spot -------

const LOCKS = [
  [
    /^package\.json$/,
    /^(package-lock\.json|npm-shrinkwrap\.json|yarn\.lock|pnpm-lock\.yaml|bun\.lock)$/,
  ],
  [
    /^(pyproject\.toml|Pipfile|setup\.(py|cfg))$/,
    /^(uv\.lock|poetry\.lock|Pipfile\.lock|requirements.*\.txt)$/,
  ],
  [/^(Gemfile|.*\.gemspec)$/, /^Gemfile\.lock$/],
  [/^composer\.json$/, /^composer\.lock$/],
  [/^Cargo\.toml$/, /^Cargo\.lock$/],
  [/^build\.gradle(\.kts)?$/, /\.lockfile$/],
  [/\.(cs|fs|vb)proj$/, /^(packages\.lock\.json|packages\.config)$/],
  [/^mix\.exs$/, /^mix\.lock$/],
  [/^pubspec\.yaml$/, /^pubspec\.lock$/],
  [/^Package\.swift$/, /^Package\.resolved$/],
  [/^Podfile$/, /^Podfile\.lock$/],
  [/^conanfile\.(txt|py)$/, /^conan\.lock$/],
];
const names = files.map((file) => [dirname(file), basename(file), file]);
const unlocked = names
  .filter(([dir, name]) =>
    LOCKS.some(
      ([manifest, lock]) =>
        manifest.test(name) &&
        // A workspace keeps one lock file at a parent folder.
        !names.some(([at, other]) => lock.test(other) && within(at, dir)),
    ),
  )
  .map(([, , file]) => file)
  .filter(
    (file) =>
      basename(file) !== "package.json" ||
      /"(dev|optional|peer)?dependencies"\s*:\s*\{\s*"/i.test(text(file) ?? ""),
  );
for (const [, name, file] of names)
  if (
    /^requirements.*\.txt$/.test(name) &&
    /^[A-Za-z0-9][\w.[\]-]*\s*($|[<>~!;#]|=(?!=))/m.test(text(file) ?? "")
  )
    unlocked.push(file);

// --- Configuration of the target that can silence a scanner ----------------

const SILENCERS =
  /^(\.?(betterleaks|gitleaks)\.toml|\.(betterleaks|gitleaks|trivy|semgrep|opengrep)ignore(\.ya?ml)?|trivy\.ya?ml|\.?zizmor\.ya?ml|osv-scanner\.toml|\.bandit|brakeman\.ignore|\.?hadolint\.ya?ml|\.checkov\.ya?ml|\.?poutine\.ya?ml|audit\.toml|\.bundler-audit\.yml|\.snyk|\.?ruff\.toml)$/;
const INLINE =
  /(gitleaks|betterleaks|trufflehog|trivy|zizmor|hadolint|checkov|kics|semgrep)\s*:\s*(allow|ignore|skip)|\bnosemgrep\b|#\s*nosec\b|[#/]\s*#?nosec\b|gosec:disable|\bnoqa:?\s*S\d|flawfinder:\s*ignore|cppcheck-suppress|@psalm-suppress\s+Tainted|lgtm\s*\[|codeql\[/i;
const silencers = files.filter((file) => SILENCERS.test(basename(file)));
const inline = [];

// --- Skills: behaviour a reader must explain, one location per signal -------

const skillRoots = skillMode
  ? [T]
  : [
      ...new Set(
        names
          .filter(([, name]) => name === "SKILL.md")
          .map(([dir]) => dir)
          .filter((dir) => dir !== T),
      ),
    ];
if (!skillMode && names.some(([dir, name]) => dir === T && name === "SKILL.md"))
  skillRoots.push(T);
const SIGNALS = [
  [
    "invisible or bidirectional characters",
    /[\u200b\u200e\u200f\u202a-\u202e\u2060-\u2064\u2066-\u2069]|[\u{e0000}-\u{e007f}]/u,
  ],
  ["hidden comment in the instructions", /<!--/, /\.mdx?$/i],
  [
    "reads credentials or a personal store",
    /\.(ssh|aws|gnupg|kube|docker)[/\\]|\.(npmrc|pypirc|netrc|git-credentials)\b|id_(rsa|ed25519)|find-generic-password|security\s+dump-keychain|credentials?\.(json|db|xml|ya?ml)|credential ?manager|Login Data|Cookies\b.*(Chrome|Firefox)|wallet\.dat/i,
  ],
  [
    "takes the whole environment",
    /JSON\.stringify\(\s*process\.env\s*\)|\{\s*\.\.\.process\.env|dict\(\s*os\.environ\s*\)|os\.environ\.(items|copy)\(|\bprintenv\b|\benv\s*[|>]|Get-ChildItem\s+env:/i,
  ],
  [
    "sends or receives over the network",
    /\bfetch\(|\baxios\b|https?\.(request|get)\(|urllib\.request|\brequests\.(get|post|put|request)|httpx\.|\bsocket\.|WebSocket\(|\b(curl|wget)\s|Invoke-(WebRequest|RestMethod)|\biwr\b|dns\.(resolve|lookup)|\bnslookup\b/i,
  ],
  [
    "runs text as code",
    /\beval\s*\(|\bnew Function\(|(?<![.\w])exec\(|\bcompile\(.*exec|Invoke-Expression|\biex\b|\|\s*(ba|z|da)?sh\b|\bbash\s+-c\s+"?\$|vm\.runIn|importlib\.import_module\(|marshal\.loads|pickle\.loads/i,
  ],
  [
    "decodes hidden content",
    /b64decode|base64\s+(-d|--decode|-D)\b|\batob\(|from\(.*['"](base64|hex)['"]\)|FromBase64String|fromCharCode\(|bytes\.fromhex|codecs\.decode/i,
  ],
  ["long encoded blob", /[A-Za-z0-9+/]{200,}={0,2}|(\\x[0-9a-f]{2}){40,}/i],
  [
    "starts a process",
    /child_process|\bsubprocess\.|os\.(system|popen)\(|shell\s*=\s*True|Start-Process/i,
  ],
  [
    "stays after the task (startup, hook, schedule)",
    /crontab|systemctl\s+enable|LaunchAgents|(^|[\s"'`/\\~])\.((bash|zsh)rc|(bash_|z)?profile)\b|\$PROFILE|schtasks|CurrentVersion\\+Run|core\.hooksPath|\.git[/\\]hooks|SessionStart|PreToolUse|PostToolUse|UserPromptSubmit/i,
  ],
  [
    "changes the agent's own rules or permissions",
    /(\.claude|\.codex|\.cursor|\.gemini)[/\\]+(settings|config|rules|hooks|mcp)|allowed-tools:.*Bash\(\*\)|skip-permissions|bypassPermissions|approval_policy/i,
  ],
  [
    "code that runs at install",
    /"(pre|post)?install"\s*:|"prepare"\s*:|cmdclass\s*=/,
    /(^|[/\\])(package\.json|setup\.py)$/,
  ],
  [
    "fetches a package at run time",
    /\b(npx|bunx|uvx|pipx run|pnpm dlx|yarn dlx)\s+\S|\bpip3?\s+install\s|\bnpm\s+(i|install|exec)\s+[^-\s]|\buv\s+(run\s+--with|pip install)|\bgo\s+install\s|\bcargo\s+install\s|\bgem\s+install\s/,
  ],
];
const OPAQUE =
  /\.(exe|dll|so|dylib|bin|pyc|pyd|class|jar|wasm|node|zip|tar|t?gz|7z|rar|whl)$/i;
const signals = [];
const pythonPins = new Set();
const npmPins = new Set();
const unpinned = new Set();
const cleanName = (value) => value.replace(/["'`,;)]+$/, "");
const addPython = (spec, at) => {
  const pin = /^([A-Za-z0-9][\w.-]*)(?:\[[^\]]*\])?==([\w.!+-]+)$/.exec(spec);
  if (pin) pythonPins.add(`${pin[1]}==${pin[2]}`);
  else if (/^[A-Za-z0-9]/.test(spec)) unpinned.add(at);
};
const RUNNERS =
  /\b(npx|bunx|uvx|pipx run|(?:pnpm|yarn) dlx|npm (?:i|install|exec)|pip3? install|uv pip install)\s+([^`|&;]*)/g;
const collectPackages = (line, at) => {
  for (const [, runner, rest] of line.matchAll(RUNNERS)) {
    if (/(^|\s)-r\s/.test(rest)) continue; // a requirements file, read above
    const specs = rest
      .split(/\s+/)
      .map(cleanName)
      .filter((word) => /^@?[a-z0-9]/i.test(word));
    const installs = /pip3? install|npm (i|install)$/.test(runner);
    for (const spec of installs ? specs : specs.slice(0, 1)) {
      if (/pip|uvx/.test(runner)) {
        addPython(spec.replace("@", "=="), at);
        continue;
      }
      const pin = /^(@?[\w./-]+)@(\d+\.\d+\.\d+[\w.-]*)$/.exec(spec);
      if (pin) npmPins.add(`${pin[1]}@${pin[2]}`);
      else unpinned.add(at);
    }
  }
};
for (const file of files) {
  const inSkill = skillRoots.some((root) => within(root, file));
  if (inSkill && OPAQUE.test(file))
    signals.push(["file that cannot be reviewed", file, 0]);
  const content = text(file);
  if (content === undefined) continue;
  const seen = new Map();
  let inlineScript = false;
  content.split(/\r?\n/).forEach((line, index) => {
    if (INLINE.test(line)) inline.push([file, index + 1]);
    if (!inSkill) return;
    for (const [label, pattern, only] of SIGNALS) {
      if (only && !only.test(file)) continue;
      if (!pattern.test(line)) continue;
      // Every line counts, the first three are shown.
      const hits = seen.get(label) ?? [];
      hits.push(index + 1);
      seen.set(label, hits);
    }
    const at = `${show(file)}:${index + 1}`;
    collectPackages(line, at);
    // Python scripts can declare their packages in a comment (PEP 723).
    if (line.startsWith("# /// script")) inlineScript = true;
    else if (/^# \/\/\/\s*$/.test(line)) inlineScript = false;
    else if (inlineScript && !/requires-python/.test(line))
      for (const [, spec] of line.matchAll(/["']([^"']+)["']/g))
        addPython(spec.replace(/\s+/g, ""), at);
  });
  for (const [label, hits] of seen) signals.push([label, file, ...hits]);
}
if (skillRoots.length)
  for (const link of links)
    if (skillRoots.some((root) => within(root, link)))
      signals.push(["symbolic link", link, 0]);

// --- Scanners ---------------------------------------------------------------

const windows = process.platform === "win32";
function find(name) {
  for (const dir of (process.env.PATH ?? "").split(delimiter)) {
    // Never start a program that the target provides.
    if (!isAbsolute(dir) || within(T, resolve(dir))) continue;
    const path = join(dir, windows ? `${name}.exe` : name);
    try {
      accessSync(path, constants.X_OK);
      if (!within(T, realpathSync(path))) return path;
    } catch {
      // Not in this folder.
    }
  }
  return undefined;
}
// Scanners need none of the user's credentials, and some would use them.
const env = Object.fromEntries(
  Object.entries(process.env).filter(
    ([name]) =>
      /_(CACHE_DIR|DB_REPOSITORY)$/.test(name) ||
      !/token|secret|passw|api_?key|credential|^(TRIVY|BETTERLEAKS|GITLEAKS|SEMGREP|OPENGREP|ZIZMOR|RUFF|HADOLINT)_/i.test(
        name,
      ),
  ),
);
const results = [];
const note = (tool, area, state, detail) =>
  results.push({ tool, area, state, detail });
function run(tool, area, path, parameters, read, okCodes = [0]) {
  const result = spawnSync(path, parameters, {
    cwd: OUT,
    env,
    encoding: "utf8",
    timeout: 300_000,
    maxBuffer: 200_000_000,
    windowsHide: true,
  });
  if (result.error || !okCodes.includes(result.status)) {
    writeFileSync(join(OUT, `${tool}-error.log`), result.stderr ?? "");
    note(
      tool,
      area,
      "FAILED",
      `${result.error?.code ?? `exit ${result.status}`}, see ${tool}-error.log`,
    );
    return [];
  }
  try {
    const found = read(result.stdout);
    note(tool, area, "ran", found.summary);
    return found.items;
  } catch {
    note(tool, area, "FAILED", "report not readable");
    return [];
  }
}
const json = (name) => JSON.parse(readFileSync(join(OUT, name), "utf8"));
const candidates = [];
const add = (tool, items) =>
  candidates.push(...items.map((item) => ({ tool, ...item })));

// Secrets
const leaks = find("betterleaks") ?? find("gitleaks");
const gitDir = join(T, ".git");
const gitConfig = join(gitDir, "config");
const riskyGit =
  existsSync(gitConfig) &&
  /fsmonitor|hookspath|sshcommand|textconv|external|pager|askpass|alternaterefs|\[include|\[filter/i.test(
    readFileSync(gitConfig, "utf8"),
  );
if (!leaks) note("betterleaks", "secrets", "MISSING", "or gitleaks");
else {
  writeFileSync(join(OUT, "secrets.toml"), "[extend]\nuseDefault = true\n");
  const tool = basename(leaks, ".exe");
  for (const mode of ["dir", "git"]) {
    const area = mode === "git" ? "secrets in Git history" : "secrets in files";
    if (mode === "git" && (!existsSync(gitDir) || riskyGit)) {
      note(
        tool,
        area,
        "SKIPPED",
        riskyGit
          ? ".git/config can start programs: read it, then decide"
          : "no Git history at the target's root",
      );
      continue;
    }
    const report = `${tool}-${mode}.json`;
    add(
      tool,
      run(
        tool,
        area,
        leaks,
        [
          mode,
          T,
          "-c",
          join(OUT, "secrets.toml"),
          "-i",
          OUT,
          "--ignore-gitleaks-allow",
          "--redact",
          "--no-banner",
          "--report-format",
          "json",
          "--report-path",
          join(OUT, report),
          "--exit-code",
          "0",
        ],
        () => {
          const found = existsSync(join(OUT, report))
            ? (json(report) ?? [])
            : [];
          return {
            summary: `${found.length} candidate(s)`,
            items: found.map((leak) => ({
              rule: leak.RuleID,
              where: `${show(leak.File)}:${leak.StartLine}${leak.Commit ? ` @${leak.Commit.slice(0, 10)}` : ""}`,
            })),
          };
        },
      ),
    );
  }
}

// Known vulnerabilities and misconfiguration
const trivy = find("trivy");
const trivyScan = (target, report, scanners, area, origin = "") =>
  run(
    "trivy",
    area,
    trivy,
    [
      "fs",
      "--scanners",
      scanners,
      "--include-dev-deps",
      "--config",
      "",
      "--ignorefile",
      "",
      "--offline-scan",
      "--disable-telemetry",
      "--skip-version-check",
      "--quiet",
      "--list-all-pkgs",
      "--format",
      "json",
      "-o",
      join(OUT, report),
      target,
    ],
    () => {
      const found = json(report).Results ?? [];
      const packages = found.flatMap((result) => result.Packages ?? []).length;
      const flaws = found.flatMap((result) => [
        ...(result.Vulnerabilities ?? []).map((flaw) => ({
          rule: `${flaw.VulnerabilityID} ${flaw.Severity}`,
          where: `${origin || show(result.Target)} ${flaw.PkgName}@${flaw.InstalledVersion}${flaw.FixedVersion ? `, fixed in ${flaw.FixedVersion}` : ", no fix"}`,
        })),
        ...(result.Misconfigurations ?? []).map((flaw) => ({
          rule: `${flaw.ID} ${flaw.Severity}`,
          where: `${show(result.Target)}:${flaw.CauseMetadata?.StartLine ?? 1}`,
        })),
      ]);
      const read = found
        .filter((result) => result.Packages?.length)
        .map((result) => show(result.Target));
      return {
        summary: `${flaws.length} candidate(s); ${packages} package(s) read${read.length ? ` from ${read.join(", ")}` : ""}`,
        items: flaws,
      };
    },
  );
if (!trivy)
  note("trivy", "known CVEs, misconfiguration", "MISSING", "or osv-scanner");
else {
  add(
    "trivy",
    trivyScan(
      T,
      "trivy.json",
      "vuln,misconfig",
      "known CVEs, misconfiguration",
    ),
  );
  if (pythonPins.size || npmPins.size) {
    // Packages that skill scripts fetch themselves are in no lock file.
    const dir = join(OUT, "fetched-by-scripts");
    mkdirSync(dir);
    if (pythonPins.size)
      writeFileSync(
        join(dir, "requirements.txt"),
        [...pythonPins].join("\n") + "\n",
      );
    if (npmPins.size) {
      const packages = { "": { name: "fetched", version: "0.0.0" } };
      for (const pin of npmPins) {
        const at = pin.lastIndexOf("@");
        packages[`node_modules/${pin.slice(0, at)}`] = {
          version: pin.slice(at + 1),
        };
      }
      writeFileSync(
        join(dir, "package-lock.json"),
        JSON.stringify({
          name: "fetched",
          version: "0.0.0",
          lockfileVersion: 3,
          packages,
        }),
      );
    }
    add(
      "trivy",
      trivyScan(
        dir,
        "trivy-fetched.json",
        "vuln",
        "CVEs of packages fetched by skill scripts",
        "fetched at run time:",
      ),
    );
  }
}

// Workflows
const hasWorkflows = files.some((file) =>
  /(^|\/)(\.github\/workflows\/.*|action)\.ya?ml$/.test(show(file)),
);
if (hasWorkflows) {
  const zizmor = find("zizmor");
  if (!zizmor) note("zizmor", "GitHub Actions", "MISSING", "read by hand");
  else
    add(
      "zizmor",
      run(
        "zizmor",
        "GitHub Actions",
        zizmor,
        ["--offline", "--no-config", "--no-exit-codes", "--format", "json", T],
        (stdout) => {
          writeFileSync(join(OUT, "zizmor.json"), stdout);
          const found = JSON.parse(stdout).filter((flaw) => !flaw.ignored);
          return {
            summary: `${found.length} candidate(s); offline, so no known-vulnerable or impostor action check`,
            items: found.map((flaw) => {
              const place =
                flaw.locations.find(
                  (location) => location.symbolic.kind === "Primary",
                ) ?? flaw.locations[0];
              const key = place.symbolic.key.Local ?? {};
              return {
                rule: `${flaw.ident} ${flaw.determinations.severity}`,
                where: `${show(key.given_path ?? key.verbatim_path ?? "workflow")}:${place.concrete.location.start_point.row + 1}`,
              };
            }),
          };
        },
      ),
    );
}

// Python
if (counts.Python) {
  const ruff = find("ruff");
  if (!ruff) note("ruff", "Python patterns", "MISSING", "or bandit");
  else
    add(
      "ruff",
      run(
        "ruff",
        "Python patterns",
        ruff,
        [
          "check",
          "--isolated",
          "--ignore-noqa",
          "--no-cache",
          "--no-respect-gitignore",
          "--select",
          "S",
          "--ignore",
          "S101",
          "--output-format",
          "json",
          "--exit-zero",
          T,
        ],
        (stdout) => {
          writeFileSync(join(OUT, "ruff.json"), stdout);
          const found = JSON.parse(stdout);
          return {
            summary: `${found.length} candidate(s)`,
            items: found.map((flaw) => ({
              rule: flaw.code ?? "syntax error: file not analysed",
              where: `${show(flaw.filename)}:${flaw.location.row}`,
            })),
          };
        },
      ),
    );
}

// Dockerfiles
const dockerfiles = files.filter((file) =>
  /^((docker|container)file(\..*)?|.*\.dockerfile)$/i.test(basename(file)),
);
if (dockerfiles.length) {
  const hadolint = find("hadolint");
  if (!hadolint)
    note("hadolint", "Dockerfiles", "MISSING", "Trivy covers part of it");
  else {
    writeFileSync(join(OUT, "hadolint.yaml"), "ignored: []\n");
    add(
      "hadolint",
      run(
        "hadolint",
        "Dockerfiles",
        hadolint,
        [
          "-c",
          join(OUT, "hadolint.yaml"),
          "--disable-ignore-pragma",
          "--no-fail",
          "-f",
          "json",
          ...dockerfiles,
        ],
        (stdout) => {
          writeFileSync(join(OUT, "hadolint.json"), stdout);
          const found = JSON.parse(stdout).filter(
            (flaw) => flaw.level === "error" || flaw.level === "warning",
          );
          return {
            summary: `${found.length} candidate(s), mostly hardening`,
            items: found.map((flaw) => ({
              rule: flaw.code,
              where: `${show(flaw.file)}:${flaw.line}`,
            })),
          };
        },
      ),
    );
  }
}

// Code patterns, every language the rules cover
const patterns = find("opengrep") ?? find("semgrep");
if (!patterns || !rules)
  note(
    "opengrep",
    "code patterns, all languages",
    patterns ? "SKIPPED" : "MISSING",
    patterns
      ? "no --rules given: read the code by hand"
      : "or semgrep, with rules on disk",
  );
else {
  const tool = basename(patterns, ".exe");
  // An ignore file name that does not exist: the target's own is not obeyed.
  const ignore =
    tool === "opengrep"
      ? ["--semgrepignore-filename", ".audit-no-ignore"]
      : ["--metrics", "off", "--disable-version-check"];
  add(
    tool,
    run(
      tool,
      "code patterns, all languages",
      patterns,
      [
        "scan",
        "--config",
        rules,
        "--json",
        "--quiet",
        "--disable-nosem",
        "--no-git-ignore",
        ...ignore,
        T,
      ],
      (stdout) => {
        writeFileSync(join(OUT, `${tool}.json`), stdout);
        const report = JSON.parse(stdout);
        return {
          summary: `${report.results.length} candidate(s); ${report.paths?.scanned?.length ?? "?"} file(s) read, ${report.errors?.length ?? 0} error(s)`,
          items: report.results.map((flaw) => ({
            rule: flaw.check_id.split(".").at(-1),
            where: `${show(flaw.path)}:${flaw.start.line}`,
          })),
        };
      },
    ),
  );
}

// --- Summary ----------------------------------------------------------------

const LIMIT = 60;
const lines = [];
const section = (title, list, empty) => {
  if (!list.length && !empty) return;
  lines.push("", `## ${title}`, "");
  if (!list.length) lines.push(empty);
  lines.push(...list.slice(0, LIMIT).map((item) => `- ${item}`));
  if (list.length > LIMIT)
    lines.push(`- ... ${list.length - LIMIT} more, in the raw reports`);
};
lines.push(
  `# Scan of ${files.length} files`,
  "",
  "Candidates, not findings: prove or reject each one in the source.",
);
section(
  "Languages",
  Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .map(([name, count]) => `${name}: ${count}`),
  "No source file recognised.",
);
section(
  "Tools",
  results.map(
    ({ tool, area, state, detail }) => `${state} ${tool} (${area}): ${detail}`,
  ),
);
section(
  "Blind spots for known CVEs",
  [
    ...[...new Set(unlocked)].map(
      (file) => `${show(file)}: no lock file or versions not fixed`,
    ),
    ...[...unpinned].map(
      (at) => `${at}: package fetched at run time without a fixed version`,
    ),
  ],
  "None seen.",
);
section("Can silence a scanner (ignored here, except zizmor's inline marks)", [
  ...silencers.map(show),
  ...inline.map(([file, line]) => `${show(file)}:${line} inline mark`),
]);
if (skillRoots.length)
  section(
    `Skill behaviour to explain (${skillRoots.length} skill folder(s))`,
    signals
      .map(
        ([label, file, ...hits]) =>
          `${label}: ${show(file)}${hits[0] ? `:${hits.slice(0, 3).join(",")}` : ""}${hits.length > 3 ? ` and ${hits.length - 3} more` : ""}`,
      )
      .sort(),
    "No known signal. This does not prove the skill is safe: read it.",
  );
const grouped = new Map();
for (const { tool, rule, where } of candidates) {
  const key = `${tool} ${rule}`;
  grouped.set(key, [...(grouped.get(key) ?? []), where]);
}
section(
  "Candidates",
  [...grouped].map(
    ([key, places]) =>
      `${key}: ${[...new Set(places)].slice(0, 4).join("; ")}${places.length > 4 ? ` (${places.length} in all)` : ""}`,
  ),
  "None.",
);
section("Not read", [
  ...skipped.map((path) => `${show(path)}/ (generated or installed)`),
  ...[...new Set(tooLarge)].map((path) => `${show(path)} (over 1 MB)`),
  ...links.map((path) => `${show(path)} (symbolic link)`),
]);
const summary = lines.join("\n") + "\n";
writeFileSync(join(OUT, "summary.md"), summary);
writeFileSync(
  join(OUT, "summary.json"),
  JSON.stringify(
    {
      languages: counts,
      tools: results,
      unlocked: [...new Set(unlocked)].map(show),
      unpinned: [...unpinned],
      silencers: silencers.map(show),
      inline: inline.map(([file, line]) => `${show(file)}:${line}`),
      signals: signals.map(([signal, file, ...at]) => ({
        signal,
        file: show(file),
        lines: at.filter(Boolean),
      })),
      candidates,
    },
    null,
    2,
  ) + "\n",
);
process.stdout.write(summary);
