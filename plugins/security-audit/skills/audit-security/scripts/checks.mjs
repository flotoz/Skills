// Checks the scan makes itself, by reading: how long a new release waits before
// it is adopted, and a fallback for secrets and workflows when no scanner is
// installed. Every result is a place and a label, never the target's text.
import { basename, dirname } from "node:path";

// --- Release age -------------------------------------------------------------

const DAY = 86_400;
const UNITS = { s: 1, m: 60, h: 3600, d: DAY, w: 7 * DAY };
// "3 days", "72h", "1 week", "P7D" or a bare number in the tool's own unit.
function toDays(value, bareUnit) {
  const iso = /^P(?:(\d+)W)?(?:(\d+)D)?(?:T(\d+)H)?$/i.exec(value);
  if (iso && value.length > 1)
    return (iso[1] ?? 0) * 7 + Number(iso[2] ?? 0) + (iso[3] ?? 0) / 24;
  const match = /^(\d+(?:\.\d+)?)\s*([a-z]*)$/i.exec(value);
  if (!match) return undefined;
  const unit = match[2].toLowerCase();
  if (/^(mo|y)/.test(unit)) return match[1] * (unit[0] === "y" ? 365 : 30);
  if (unit === "ms") return match[1] / 1000 / DAY;
  const seconds = UNITS[unit ? unit[0] : bareUnit];
  return seconds && (match[1] * seconds) / DAY;
}
const plural = (days) => {
  // 7 written where the tool counts seconds: show the mistake, not "0 days".
  if (days > 0 && days < 0.1) return `${Math.round(days * DAY)} seconds`;
  const rounded = Math.round(days * 10) / 10;
  return `${rounded} day${rounded === 1 ? "" : "s"}`;
};
const lineOf = (content, index) => content.slice(0, index).split("\n").length;

const BOT_NAMES = { pnpm: "npm", yarn: "npm" };
/** Folders each ecosystem of Dependabot covers; undefined when it uses globs. */
function dependabotFolders(content) {
  const covered = [];
  for (const block of content.split(
    /^\s*-\s+(?=package-ecosystem|director)/m,
  )) {
    const name = /package-ecosystem\s*:\s*["']?([a-z-]+)/.exec(block)?.[1];
    if (!name) continue;
    if (/\bdirectories\s*:/.test(block)) return undefined;
    const folder = /\bdirectory\s*:\s*["']?([^"'\s#]+)/.exec(block)?.[1] ?? "/";
    covered.push(`${name} ${folder.replace(/^\/|\/$/g, "")}`);
  }
  return covered;
}

function dependabot(content, where, judge) {
  const lines = content.split(/\r?\n/);
  const start = lines.findIndex((line) => /^updates\s*:/.test(line));
  if (start === -1) return [];
  const first = lines.slice(start + 1).find((line) => /^\s*-\s/.test(line));
  if (!first) return [];
  const indent = first.search(/-/);
  const entries = [];
  for (let index = start + 1; index < lines.length; index++) {
    const line = lines[index].replace(/(^|\s)#.*$/, "");
    if (/^\S/.test(line) && !line.startsWith("-")) break;
    if (line.search(/\S/) === indent && line[indent] === "-")
      entries.push({ at: index + 1, lines: [] });
    entries.at(-1)?.lines.push(line);
  }
  return entries.map(({ at, lines: own }) => {
    const body = own.join("\n");
    const name =
      /package-ecosystem\s*:\s*["']?([a-z-]+)/.exec(body)?.[1] ?? "unknown";
    const place = `${where}:${at} ${name}`;
    if (/open-pull-requests-limit\s*:\s*0\b/.test(body))
      return ["OK", `${place}: security updates only`];
    const values = Object.fromEntries(
      [...body.matchAll(/\b(default|semver-\w+)-days["']?\s*:\s*(\d+)/g)].map(
        ([, key, days]) => [key, Number(days)],
      ),
    );
    if (!Object.keys(values).length)
      return [
        "DEFAULT",
        `${place}: no cooldown written; GitHub.com applies 3 days by itself, another server may not`,
      ];
    // "*" on its own in the exclude list: the cooldown applies to nothing.
    if (/\bexclude\s*:(\s*\[|[^:]*?-\s)\s*["']\*["']/.test(body))
      return ["NONE", `${place}: every package is exempt from the cooldown`];
    const exempt = /\bexclude\s*:/.test(body)
      ? "; some packages are exempt"
      : "";
    return judge(
      place,
      Math.min(values.default ?? 3, ...Object.values(values)),
      exempt,
    );
  });
}

function renovate(content, where, judge) {
  const clean = content.replace(/(^|\s)\/\/.*$/gm, "$1");
  const automerge = /["']?automerge["']?\s*:\s*true/.test(clean)
    ? "; it also merges by itself"
    : "";
  const found = [
    ...clean.matchAll(
      /["']?minimumReleaseAge["']?\s*:\s*(?:["']([^"']*)["']|null)/g,
    ),
  ].map((match) => ({
    days: toDays(match[1] ?? "0", "d") ?? 0,
    line: lineOf(clean, match.index),
  }));
  if (found.length) {
    const lowest = found.reduce((a, b) => (b.days < a.days ? b : a));
    return [
      judge(
        `${where}:${lowest.line} renovate`,
        lowest.days,
        `${found.length > 1 ? "; lowest of several rules" : ""}${automerge}`,
      ),
    ];
  }
  const presets = [
    ...clean.matchAll(
      /["'](config:best-practices|security:minimumReleaseAge\w+)["']/g,
    ),
  ].map(([, preset]) => preset);
  if (presets.length) {
    const npmOnly = presets.every((name) => /best-practices|Npm$/.test(name));
    return [
      judge(
        `${where} renovate`,
        3,
        `, from a preset${npmOnly ? ", npm only" : ""}${automerge}`,
      ),
    ];
  }
  if (/["'](local|github|gitlab|gitea|bitbucket)>/.test(clean))
    return [
      [
        "UNKNOWN",
        `${where} renovate: depends on a shared preset, read it${automerge}`,
      ],
    ];
  return [
    [
      "NONE",
      `${where} renovate: new releases are proposed at once${automerge}`,
    ],
  ];
}

const RENOVATE =
  /^((\.github|\.gitlab)\/)?renovate\.json[c5]?$|^\.renovaterc(\.json[c5]?)?$/;
const MANAGERS = [
  {
    name: "npm",
    lock: /^(package-lock|npm-shrinkwrap)\.json$/,
    settings: /^\.npmrc$/,
    pattern: /^\s*min-release-age\s*=\s*["']?([\w. ]+)/m,
    unit: "d",
  },
  {
    name: "pnpm",
    lock: /^pnpm-lock\.yaml$/,
    settings: /^(pnpm-workspace\.yaml|\.npmrc)$/,
    pattern: /^\s*(?:minimumReleaseAge|minimum-release-age)\s*[:=]\s*(\d+)/m,
    unit: "m",
    missing: "recent versions wait 1 day by default, older ones do not",
  },
  {
    name: "yarn",
    lock: /^yarn\.lock$/,
    settings: /^\.yarnrc\.yml$/,
    pattern: /^\s*npmMinimalAgeGate\s*:\s*["']?([\w.]+)/m,
    unit: "m",
    missing: "the default depends on the version; Yarn 1 has no such setting",
  },
  {
    name: "bun",
    lock: /^bun\.lockb?$/,
    settings: /^bunfig\.toml$/,
    pattern: /^\s*minimumReleaseAge\s*=\s*["']?([\w. ]+)/m,
    unit: "s",
  },
  {
    name: "uv",
    lock: /^uv\.lock$/,
    settings: /^(uv|pyproject)\.toml$/,
    pattern: /^\s*exclude-newer\s*=\s*["']([^"']+)/m,
    unit: "s",
  },
];

/** How long each update bot and package manager waits before a new release. */
export function releaseAge({ files, show, text, within, minDays }) {
  const judge = (place, days, extra = "") => [
    days >= minDays ? "OK" : "SHORT",
    `${place}: ${plural(days)}${days >= minDays ? "" : `, under ${minDays}`}${extra}`,
  ];
  const found = [];
  let bot = false;
  let covered;
  for (const file of files) {
    const path = show(file);
    if (/^\.github\/dependabot\.ya?ml$/.test(path)) {
      bot = true;
      found.push(...dependabot(text(file) ?? "", path, judge));
      covered = dependabotFolders(text(file) ?? "");
    } else if (
      RENOVATE.test(path) ||
      (path === "package.json" && /"renovate"\s*:\s*\{/.test(text(file) ?? ""))
    ) {
      bot = true;
      found.push(...renovate(text(file) ?? "", path, judge));
    }
  }
  let locks = 0;
  for (const file of files)
    for (const { name, lock, settings, pattern, unit, missing } of MANAGERS) {
      if (!lock.test(basename(file))) continue;
      locks++;
      const folder = show(file).split("/").slice(0, -1).join("/");
      if (covered && !covered.includes(`${BOT_NAMES[name] ?? name} ${folder}`))
        found.push([
          "NONE",
          `${show(file)} ${name}: this folder has no entry in the Dependabot file`,
        ]);
      const setting = files
        .filter(
          (other) =>
            settings.test(basename(other)) &&
            within(dirname(other), dirname(file)),
        )
        .sort((a, b) => b.length - a.length)
        .map((other) => {
          const content = text(other) ?? "";
          const match = pattern.exec(content);
          return (
            match && {
              value: match[1].trim(),
              // The match may start on a blank line above the setting.
              at: `${show(other)}:${lineOf(content, match.index + match[0].search(/\S/))}`,
            }
          );
        })
        .find(Boolean);
      if (!setting)
        found.push([
          "NONE",
          `${show(file)} ${name}: no minimum age in the project${missing ? `; ${missing}` : ""}`,
        ]);
      else {
        const days = toDays(setting.value, unit);
        found.push(
          days === undefined
            ? ["UNKNOWN", `${setting.at} ${name}: fixed date or unread value`]
            : judge(`${setting.at} ${name}`, days),
        );
      }
    }
  if (!bot && locks)
    found.push(["NONE", "no Dependabot or Renovate file: updates are by hand"]);
  return found.map(([state, detail]) => `${state} ${detail}`);
}

// --- Secrets, when no scanner is installed -----------------------------------

// Written for both JavaScript and the extended syntax of `git log -G`.
const SECRETS = [
  ["github-token", "gh[pousr]_[A-Za-z0-9]{36}|github_pat_[A-Za-z0-9_]{50}"],
  ["gitlab-token", "glpat-[A-Za-z0-9_-]{20}"],
  ["aws-access-key", "(AKIA|ASIA)[A-Z2-7]{16}"],
  ["google-api-key", "AIza[A-Za-z0-9_-]{35}"],
  ["slack-token", "xox[abeoprs]-[A-Za-z0-9-]{20}"],
  [
    "slack-webhook",
    "hooks[.]slack[.]com/services/T[A-Za-z0-9]+/B[A-Za-z0-9]+/",
  ],
  ["stripe-key", "(sk|rk)_live_[A-Za-z0-9]{20}"],
  ["ai-provider-key", "sk-(ant|proj|svcacct)-[A-Za-z0-9_-]{20}"],
  ["npm-token", "npm_[A-Za-z0-9]{36}"],
  ["pypi-token", "pypi-AgE[A-Za-z0-9_-]{50}"],
  ["sendgrid-key", "SG[.][A-Za-z0-9_-]{20,24}[.][A-Za-z0-9_-]{40}"],
  ["private-key", "-----BEGIN [A-Z ]*PRIVATE KEY"],
  [
    "password-in-url",
    "(postgres(ql)?|mysql|mongodb([+]srv)?|rediss?|amqps?)://[^:/@ ]+:[^@/ $<{]{6,}@",
  ],
];
const COMPILED = SECRETS.map(([rule, source]) => [rule, new RegExp(source)]);
const PLACEHOLDER =
  /EXAMPLE|x{8}|<[a-z_ -]+>|@(localhost|127\.0\.0\.1|db|postgres)\b/i;
export const HISTORY_PATTERN = SECRETS.map(([, source]) => source).join("|");

export function secretsIn(line) {
  const hits = [];
  for (const [rule, pattern] of COMPILED) {
    const match = pattern.exec(line);
    if (match && !PLACEHOLDER.test(line.slice(match.index, match.index + 200)))
      hits.push(rule);
  }
  return hits;
}

/** Reads `git log -p -U0 --format="commit %H"`. */
export function secretsInHistory(log) {
  const items = [];
  let commit = "";
  let file = "";
  let line = 0;
  let inHunk = false;
  for (const row of log.split("\n")) {
    const hunk = /^@@ -\S+ \+(\d+)/.exec(row);
    if (hunk) {
      line = Number(hunk[1]);
      inHunk = true;
    } else if (/^commit [0-9a-f]{40,}$/.test(row)) {
      commit = row.slice(7, 17);
      inHunk = false;
    } else if (row.startsWith("diff --git ")) inHunk = false;
    else if (!inHunk && row.startsWith("+++ "))
      file = row
        .slice(4)
        .replace(/^"?b\//, "")
        .replace(/["\t\r]+$/, "");
    else if (inHunk && row.startsWith("+")) {
      for (const rule of secretsIn(row.slice(1)))
        items.push({ rule, file, line, commit });
      line++;
    }
  }
  return items;
}

const SENSITIVE =
  /^(\.env(\..+)?|.*\.(pem|key|p12|pfx|jks|keystore|kdbx|ovpn|tfstate|tfstate\.backup)|id_(rsa|ecdsa|ed25519)|\.git-credentials|\.netrc|\.pypirc|\.htpasswd|(service-?account|credentials).*\.json)$/i;
const HARMLESS = /\.(example|sample|template|dist|defaults?|test)$|\.pub$/i;
/** A file whose name says that it usually holds credentials or data. */
export const isSensitive = (path) => {
  const name = path.split(/[/\\]/).at(-1);
  return SENSITIVE.test(name) && !HARMLESS.test(name);
};

// --- CI files ----------------------------------------------------------------

/** CI definitions other than GitHub Actions: no scanner here reads them. */
export const isOtherCi = (path) =>
  /(^|\/)(\.gitlab-ci\.ya?ml|azure-pipelines.*\.ya?ml|bitbucket-pipelines\.yml|Jenkinsfile.*|\.drone\.ya?ml|\.travis\.yml|appveyor\.yml|cloudbuild\.ya?ml|buildspec\.ya?ml)$|(^|\/)(\.circleci|\.buildkite|\.woodpecker|\.gitea\/workflows|\.forgejo\/workflows|\.azuredevops)\/.*\.ya?ml$/i.test(
    path,
  );

const OUTSIDER =
  /\b(pull_request_target|workflow_run|issue_comment|issues|discussion|discussion_comment|pull_request_review|pull_request_review_comment)\b/;
const FORK_CODE =
  /github\.event\.(pull_request\.head|workflow_run\.head)|github\.head_ref|refs\/pull\/|\bgh\s+pr\s+checkout\b/;
const TEXT =
  /\$\{\{[^}]*(github\.event\.(issue|pull_request|comment|review|review_comment|discussion|head_commit|commits|workflow_run)\b[^}]*(title|body|message|name|email|label|\bref|head_branch)|github\.head_ref)[^}]*\}\}/;

/** Line-based reading of one workflow. Less complete than zizmor. */
/**
 * Workflows zizmor skipped: it only warns on standard error when a file is not
 * valid, and still ends well. Without its list of completed files, all of them.
 */
export function unreadWorkflows(messages, paths) {
  if (!/failed to (parse|load|validate) input/i.test(messages)) return [];
  const read = [...messages.matchAll(/completed (.+?\.ya?ml)/g)].map(
    ([, path]) => path.replaceAll("\\", "/"),
  );
  return paths.filter(
    (path) => !read.some((done) => `/${done}`.endsWith(`/${path}`)),
  );
}

export function workflowRisks(content) {
  const lines = content
    .split(/\r?\n/)
    .map((line) => line.replace(/(^|\s)#.*$/, "$1"));
  const risks = [];
  const add = (rule, index) => risks.push({ rule, line: index + 1 });
  const onAt = lines.findIndex((line) => /^["']?on["']?\s*:/.test(line));
  let onEnd = onAt + 1;
  while (onEnd < lines.length && !/^\S/.test(lines[onEnd])) onEnd++;
  const triggers = onAt === -1 ? "" : lines.slice(onAt, onEnd).join("\n");
  const privileged = /\b(pull_request_target|workflow_run)\b/.test(triggers);
  const isAction = onAt === -1;

  let script = -1; // indentation of the current run: or script: key
  lines.forEach((line, index) => {
    const indent = line.search(/\S/);
    if (indent === -1) return;
    const key = /^(\s*(?:-\s+)?)(run|script)\s*:/.exec(line);
    if (key) script = key[1].length;
    else if (script !== -1 && indent <= script) script = -1;
    if (script !== -1 && TEXT.test(line)) add("text-in-script", index);
    if (
      privileged &&
      FORK_CODE.test(line) &&
      (/^\s*(-\s+)?(ref|repository)\s*:/.test(line) || script !== -1) &&
      !(script !== -1 && !/checkout|fetch|clone|refs\/pull/.test(line))
    )
      add("fork-code-with-privileges", index);
    const uses = /^\s*(?:-\s+)?uses\s*:\s*["']?([^\s"']+)/.exec(line)?.[1];
    if (uses && !/^(\.|docker:)/.test(uses) && !/@[0-9a-f]{40,}$/.test(uses))
      add(
        /^(actions|github)\//.test(uses)
          ? "official-action-not-pinned"
          : "action-not-pinned",
        index,
      );
    if (privileged && script !== -1 && />>.*\bGITHUB_(ENV|PATH)\b/.test(line))
      add("environment-written-with-privileges", index);
    if (/toJSON\(\s*secrets\s*\)/i.test(line))
      add("all-secrets-exposed", index);
    if (/permissions\s*:\s*write-all/.test(line)) add("write-all", index);
    if (
      /runs-on\s*:.*self-hosted/.test(line) &&
      (OUTSIDER.test(triggers) || /\bpull_request\b/.test(triggers))
    )
      add("self-hosted-runner-for-outsiders", index);
  });
  if (!isAction && !lines.some((line) => /^\s*permissions\s*:/.test(line)))
    add("no-permissions-block", 0);
  return risks;
}
