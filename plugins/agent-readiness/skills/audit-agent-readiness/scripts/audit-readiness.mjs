#!/usr/bin/env node
// Deterministic, zero-dependency Agent Readiness auditor for repositories.
// Read-only: inspects files, validates .agents/, AGENTS.md, SKILL.md frontmatter,
// links, feedback loops and guardrails, then computes a /100 score and level (0-5).
//
// Usage:
//   node scripts/audit-readiness.mjs [target-dir] [--json] [--scope=all|context|skills]

import {
  existsSync,
  lstatSync,
  readdirSync,
  readFileSync,
  statSync,
} from "node:fs";
import { basename, dirname, extname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const IGNORE_DIRS = new Set([
  ".git",
  "node_modules",
  "dist",
  "build",
  ".next",
  ".nuxt",
  "target",
  "vendor",
  ".venv",
  "venv",
  "__pycache__",
  "coverage",
  "out",
  "worktrees",
]);

const NAME_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const VAGUE_PATTERNS = [
  /\bfollow best practices\b/i,
  /\bwrite clean code\b/i,
  /\bbe helpful\b/i,
  /\bdo a good job\b/i,
];
const FIRST_PERSON_PATTERN =
  /\b(I can|I will|I help|I am|my job|you can use this)\b/i;
const STUB_SCRIPT_PATTERN =
  /^\s*(echo\b|true\b|exit\s+0\b|:\s*$|.*no test specified)/i;
// A step that runs something: GitHub/Azure steps and actions, GitLab scripts.
const CI_STEP_PATTERN =
  /^\s*(-\s*)?(run|uses|script|bash|pwsh|powershell|task|template|extends|include)\s*:/m;
const SKILL_SCAN_EXTS = new Set([
  ".md",
  ".sh",
  ".ps1",
  ".js",
  ".mjs",
  ".ts",
  ".py",
]);
const SUPPLY_CHAIN_RULES = [
  {
    id: "S1",
    pattern: new RegExp(
      "\\b(?:cu" +
        "rl|wg" +
        "et)\\b[^|\\n]*\\|\\s*(?:ba|z|da)?sh\\b|\\b(?:cu" +
        "rl|wg" +
        "et)\\b[^|\\n]*\\|\\s*(?:pwsh|powershell|iex)\\b|<\\(\\s*(?:cu" +
        "rl|wg" +
        "et)\\b",
      "i",
    ),
    msg: "Supply-chain risk [S1]: remote script piped directly to a shell.",
    fix: "Download without executing, verify checksum/signature, then run locally.",
  },
  {
    id: "S2",
    pattern: new RegExp(
      "\\bcu" +
        "rl\\b[^\\n]*(?:\\s-k\\b|--inse" +
        "cure\\b)|\\bwg" +
        "et\\b[^\\n]*--no-check-" +
        "certificate\\b|veri" +
        "fy\\s*=\\s*False|NODE_TLS_REJECT_" +
        "UNAUTHORIZED\\s*=\\s*0|GIT_SSL_" +
        "NO_VERIFY\\s*=\\s*true",
      "i",
    ),
    msg: "Supply-chain risk [S2]: TLS certificate verification disabled.",
    fix: "Keep TLS verification enabled and configure a trusted CA instead.",
  },
  {
    id: "S3",
    pattern: new RegExp(
      "--dangerously-skip-" +
        "permissions\\b|--yo" +
        "lo\\b|--trust-all-" +
        "tools\\b|--allow-all-" +
        "tools\\b",
      "i",
    ),
    msg: "Supply-chain risk [S3]: agent permission-bypass flag in skill.",
    fix: "Remove permission-bypass flags and scope tool permissions explicitly.",
  },
  {
    id: "S4",
    pattern: new RegExp(
      "/dev/(?:tc" +
        "p|ud" +
        "p)/|\\b(?:n" +
        "c|nc" +
        "at)\\b[^\\n]*(?:-e\\b|-c\\b)|api\\.tele" +
        "gram\\.org|dis" +
        "cord\\.com/api/web" +
        "hooks|web" +
        "hook\\.site|request" +
        "bin|ng" +
        "rok\\.io",
      "i",
    ),
    msg: "Supply-chain risk [S4]: raw socket or exfiltration webhook endpoint.",
    fix: "Remove raw sockets and unverified webhook/exfiltration destinations.",
  },
];

function isRealScript(cmd) {
  return (
    typeof cmd === "string" &&
    cmd.trim().length > 0 &&
    !STUB_SCRIPT_PATTERN.test(cmd)
  );
}

function parseArgs(argv) {
  let target = process.cwd();
  let json = false;
  let scope = "all";
  for (const arg of argv.slice(2)) {
    if (arg === "--json") json = true;
    else if (arg.startsWith("--scope=")) scope = arg.slice("--scope=".length);
    else if (!arg.startsWith("-")) target = resolve(arg);
  }
  return { target, json, scope };
}

function rel(root, absPath) {
  return relative(root, absPath).replaceAll("\\", "/");
}

function safeRead(file) {
  try {
    return readFileSync(file, "utf8");
  } catch {
    return null;
  }
}

function isSymlink(p) {
  try {
    return lstatSync(p).isSymbolicLink();
  } catch {
    return false;
  }
}

function walkFiles(dir, maxDepth = 6, depth = 0, out = []) {
  if (depth > maxDepth) return out;
  let entries;
  try {
    entries = readdirSync(dir, { withFileTypes: true });
  } catch {
    return out;
  }
  for (const entry of entries) {
    if (IGNORE_DIRS.has(entry.name)) continue;
    const full = join(dir, entry.name);
    if (entry.isSymbolicLink()) continue;
    if (entry.isDirectory()) {
      walkFiles(full, maxDepth, depth + 1, out);
    } else if (entry.isFile()) {
      out.push(full);
    }
  }
  return out;
}

function stripCode(text) {
  return text
    .replace(/```[\s\S]*?```/g, (m) => "\n".repeat(m.split(/\r?\n/).length - 1))
    .replace(/`[^`\n]*`/g, "");
}

function findLinks(text) {
  const cleaned = stripCode(text);
  const lines = cleaned.split(/\r?\n/);
  const links = [];
  for (let i = 0; i < lines.length; i++) {
    for (const m of lines[i].matchAll(/\]\(([^)\s]+)\)/g)) {
      const target = m[1];
      if (/^(https?:|mailto:|#)/.test(target)) continue;
      if (target.includes("{{")) continue;
      links.push({ target, line: i + 1 });
    }
  }
  return links;
}

// Minimal YAML frontmatter parser (zero dependencies) for SKILL.md top-level keys.
function parseFrontmatter(content) {
  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return { error: "Missing YAML frontmatter block (---)", line: 1 };
  const raw = match[1];
  const lines = raw.split(/\r?\n/);
  const data = {};
  const meta = { foldedDescription: false, colonRisk: false };
  let i = 0;
  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim() || line.trim().startsWith("#")) {
      i++;
      continue;
    }
    const kv = line.match(/^([a-zA-Z0-9_-]+):\s*(.*)$/);
    if (!kv) {
      i++;
      continue;
    }
    const key = kv[1];
    let val = kv[2].trim();
    if (val === ">-" || val === ">" || val === "|-" || val === "|") {
      if (key === "description") meta.foldedDescription = true;
      const block = [];
      i++;
      while (
        i < lines.length &&
        (/^\s+/.test(lines[i]) || lines[i].trim() === "")
      ) {
        if (lines[i].trim() !== "") block.push(lines[i].trim());
        i++;
      }
      data[key] = block.join(" ");
      continue;
    }
    if (val === "") {
      // Nested map (e.g., metadata:)
      const nested = {};
      i++;
      while (i < lines.length && /^\s+/.test(lines[i])) {
        const sub = lines[i].trim().match(/^([a-zA-Z0-9_-]+):\s*(.*)$/);
        if (sub) nested[sub[1]] = sub[2].replace(/^['"]|['"]$/g, "");
        i++;
      }
      data[key] = nested;
      continue;
    }
    if (key === "description" && !/^['"]/.test(val) && /:\s/.test(val)) {
      meta.colonRisk = true;
    }
    if (val === "true") data[key] = true;
    else if (val === "false") data[key] = false;
    else data[key] = val.replace(/^['"]|['"]$/g, "");
    i++;
  }
  return { data, meta };
}

// Commands an agent would copy from the instructions: code spans and fences.
function documentedCommands(text) {
  const found = [];
  let inFence = false;
  text.split(/\r?\n/).forEach((line, idx) => {
    if (/^\s*(```|~~~)/.test(line)) {
      inFence = !inFence;
      return;
    }
    const chunks = inFence
      ? [line]
      : [...line.matchAll(/`([^`]+)`/g)].map((m) => m[1]);
    for (const chunk of chunks) {
      for (const part of chunk.replace(/(^|\s)#.*$/, "").split(/&&|\|\|?|;/)) {
        const cmd = part.trim().replace(/^(\$\s+)?(\w+=\S+\s+)*/, "");
        if (cmd) found.push({ cmd, line: idx + 1 });
      }
    }
  });
  return found;
}

// npm/pnpm scripts and make targets named in the instructions but defined
// nowhere. Anything the files cannot settle (placeholders, includes, pattern
// rules, `make -C`) is left alone.
function findMissingCommands(root, relFiles, text) {
  const scripts = new Set();
  for (const f of relFiles.filter((x) => basename(x) === "package.json")) {
    try {
      const own = JSON.parse(safeRead(join(root, f)) ?? "{}")?.scripts ?? {};
      for (const name of Object.keys(own)) scripts.add(name);
    } catch {
      return [];
    }
  }
  const makefile = safeRead(join(root, "Makefile"));
  let targets = null;
  if (makefile && !/^\s*-?include\b|^[^\s#:]*%[^:]*:/m.test(makefile)) {
    targets = new Set(
      [...makefile.matchAll(/^([^\s#:=][^:=\n]*):(?!=)/gm)].flatMap((m) =>
        m[1].trim().split(/\s+/),
      ),
    );
  }
  const missing = [];
  for (const { cmd, line } of documentedCommands(text)) {
    const run = cmd.match(
      /^(?:npm|pnpm) run(?:-script)? ([\w][\w:.-]*)(?=\s|$)/,
    );
    const test = /^(?:npm|pnpm) (?:test|t)(?=\s|$)/.test(cmd) ? "test" : null;
    const script = run?.[1] ?? test;
    const target = cmd.match(/^make ([\w][\w.-]*)(?=\s|$)/)?.[1];
    if (script && !scripts.has(script)) {
      missing.push({
        cmd: run ? run[0] : "npm test",
        line,
        where: "package.json",
      });
    } else if (target && targets && !targets.has(target)) {
      missing.push({ cmd: `make ${target}`, line, where: "Makefile" });
    }
  }
  return missing;
}

function parseJsonc(text) {
  try {
    return JSON.parse(text);
  } catch {
    try {
      return JSON.parse(
        text
          .replace(/^\s*\/\/.*$/gm, "")
          .replace(/\/\*[\s\S]*?\*\//g, "")
          .replace(/,(\s*[}\]])/g, "$1"),
      );
    } catch {
      return null;
    }
  }
}

function lineOf(text, needle, from = 0) {
  const at = text.indexOf(needle, from);
  return at < 0 ? 1 : text.slice(0, at).split("\n").length;
}

const isObject = (v) =>
  Boolean(v) && typeof v === "object" && !Array.isArray(v);

const SECRET_KEY_PATTERN =
  /token|secret|passw(or)?d|api[_-]?key|authorization|credential|private[_-]?key/i;
const SECRET_POINTER_PATTERN = /(_|-)(file|path|url|var|env)$/i;
const SECRET_VALUE_PATTERN =
  /\b(sk-|ghp_|gho_|github_pat_|glpat-|xox[abps]-|AKIA)[\w-]{10,}/;
const PLACEHOLDER_PATTERN =
  /\$\{|^\$|^%\w+%$|<[^>]+>|your[-_ ]|x{4,}|changeme/i;

function isLiteralSecret(key, value) {
  if (typeof value !== "string" || PLACEHOLDER_PATTERN.test(value)) {
    return false;
  }
  if (SECRET_VALUE_PATTERN.test(value)) return true;
  return (
    SECRET_KEY_PATTERN.test(key) &&
    !SECRET_POINTER_PATTERN.test(key) &&
    value.replace(/^(Bearer|Basic)\s+/i, "").length >= 8
  );
}

const ANY_SHELL_PATTERN = /^(\*|(Bash|PowerShell)(\((\*|:\*)\))?)$/;
const RISKY_SHELL_PATTERN =
  /^(Bash|PowerShell)\((sudo|rm|curl|wget|eval|bash|sh|pwsh|node|python3?|npx|ssh|docker|git push|Remove-Item|Invoke-Expression|iex)(:| )?\*\)$/i;

// Shared (committed) agent settings and MCP servers. Personal files such as
// settings.local.json are not the repository's business. Never put a value
// read here in a message: it may be a secret.
function auditAgentAccess(root, addFinding) {
  const files = [];
  const mcpServers = [];
  let worst = null;
  const flag = (severity, file, line, message, fix) => {
    addFinding(severity, "S", "security", file, line, message, fix);
    if (severity === "high" || (severity === "medium" && worst !== "high")) {
      worst = severity;
    }
  };
  const read = (file) => {
    const text = existsSync(join(root, file))
      ? safeRead(join(root, file))
      : null;
    if (text !== null) files.push(file);
    return text;
  };
  const flagSecret = (file, line, key) =>
    flag(
      "high",
      file,
      line,
      `"${key}" looks like a secret written in clear in a shared file.`,
      "Rotate it, then read it from an environment variable or a prompt.",
    );
  const flagUrl = (file, line, name, url) => {
    if (/^http:\/\/(?!(localhost|127\.0\.0\.1|\[::1\])([:/]|$))/i.test(url)) {
      flag(
        "high",
        file,
        line,
        `MCP server "${name}" is reached over unencrypted http.`,
        "Use its https endpoint.",
      );
    }
  };

  const settingsFile = ".claude/settings.json";
  const settingsText = read(settingsFile);
  if (settingsText !== null) {
    const settings = parseJsonc(settingsText);
    if (!isObject(settings)) {
      flag(
        "medium",
        settingsFile,
        1,
        `${settingsFile} is not valid JSON: its permissions do not apply.`,
        "Fix the syntax.",
      );
    } else {
      const perms = isObject(settings.permissions) ? settings.permissions : {};
      const list = (v) =>
        Array.isArray(v) ? v.filter((r) => typeof r === "string") : [];
      for (const rule of list(perms.allow)) {
        const line = lineOf(settingsText, JSON.stringify(rule));
        if (ANY_SHELL_PATTERN.test(rule)) {
          flag(
            "high",
            settingsFile,
            line,
            `Permission "${rule}" lets the agent run any command without asking.`,
            "Allow only the exact commands the workflow needs, such as Bash(npm test).",
          );
        } else if (RISKY_SHELL_PATTERN.test(rule)) {
          flag(
            "medium",
            settingsFile,
            line,
            `Permission "${rule}" allows arbitrary code, deletion or remote writes without asking.`,
            "Narrow it to the exact command, or move it to permissions.ask.",
          );
        }
      }
      if (perms.defaultMode === "bypassPermissions") {
        flag(
          "medium",
          settingsFile,
          lineOf(settingsText, '"defaultMode"'),
          "Shared settings ask to skip every permission prompt (recent Claude Code versions ignore this in a project file, older ones obey).",
          "Remove defaultMode from the shared file.",
        );
      }
      if (settings.enableAllProjectMcpServers === true) {
        flag(
          "medium",
          settingsFile,
          lineOf(settingsText, '"enableAllProjectMcpServers"'),
          "Every MCP server added to .mcp.json later is approved without a prompt.",
          "List the approved servers in enabledMcpjsonServers instead.",
        );
      }
      if (!list(perms.deny).some((r) => /^Read\(.*\.env/.test(r))) {
        flag(
          "low",
          settingsFile,
          1,
          "No deny rule keeps the agent from reading .env files.",
          'Add "Read(./.env)" and "Read(./.env.*)" to permissions.deny.',
        );
      }
    }
  }

  for (const file of [".mcp.json", ".cursor/mcp.json", ".vscode/mcp.json"]) {
    const text = read(file);
    if (text === null) continue;
    const config = parseJsonc(text);
    if (!isObject(config)) {
      flag(
        "medium",
        file,
        1,
        `${file} is not valid JSON: its MCP servers do not load.`,
        "Fix the syntax.",
      );
      continue;
    }
    const servers = config.mcpServers ?? config.servers;
    for (const [name, raw] of Object.entries(
      isObject(servers) ? servers : {},
    )) {
      const server = isObject(raw) ? raw : {};
      const start = Math.max(0, text.indexOf(`${JSON.stringify(name)}:`));
      const line = lineOf(text, JSON.stringify(name), start);
      mcpServers.push({
        file,
        line,
        name,
        transport: server.url ? "remote" : "local",
      });
      for (const group of [server.env, server.headers]) {
        for (const [key, value] of Object.entries(
          isObject(group) ? group : {},
        )) {
          if (isLiteralSecret(key, value)) {
            flagSecret(file, lineOf(text, JSON.stringify(key), start), key);
          }
        }
      }
      if (typeof server.url === "string") {
        flagUrl(file, lineOf(text, '"url"', start), name, server.url);
      }
      const argv = [
        server.command,
        ...(Array.isArray(server.args) ? server.args : []),
      ].filter((a) => typeof a === "string");
      if (argv.some((a) => isLiteralSecret("", a))) {
        flagSecret(file, lineOf(text, '"args"', start), "args");
      }
      const runner = argv.findIndex((a) =>
        /^(npx|bunx|uvx)(\.cmd|\.exe)?$/.test(a),
      );
      const pkg =
        runner < 0
          ? null
          : argv.slice(runner + 1).find((a) => !a.startsWith("-"));
      if (pkg && !/.@v?\d|==\d|^[./]|\$\{/.test(pkg)) {
        flag(
          "medium",
          file,
          line,
          `MCP server "${name}" downloads and runs an unpinned package at every start.`,
          "Pin an exact version (package@1.2.3) and review it before each update.",
        );
      }
    }
  }

  const codexFile = ".codex/config.toml";
  const codexText = read(codexFile);
  let table = "";
  (codexText ?? "").split(/\r?\n/).forEach((l, idx) => {
    if (/^\s*#/.test(l)) return;
    const header = l.match(/^\s*\[([^\]]+)\]/);
    if (header) {
      table = header[1];
      const server = table.match(/^mcp_servers\.("[^"]+"|[\w-]+)$/);
      if (server) {
        mcpServers.push({
          file: codexFile,
          line: idx + 1,
          name: server[1].replaceAll('"', ""),
          transport: "see file",
        });
      }
      return;
    }
    if (/^\s*sandbox_mode\s*=\s*["']danger-full-access["']/.test(l)) {
      flag(
        "high",
        codexFile,
        idx + 1,
        "Shared Codex settings turn the sandbox off (danger-full-access).",
        'Use sandbox_mode = "workspace-write".',
      );
    }
    // env_http_headers maps a header to a variable name, not to a secret.
    if (!table.startsWith("mcp_servers.") || /env_http_headers/.test(table + l))
      return;
    for (const [, key, value] of l.matchAll(
      /["']?([\w-]+)["']?\s*=\s*["']([^"']*)["']/g,
    )) {
      if (isLiteralSecret(key, value)) flagSecret(codexFile, idx + 1, key);
      if (key === "url") flagUrl(codexFile, idx + 1, table.slice(12), value);
    }
  });

  return { files, mcpServers, worst };
}

function maturityLevel(score) {
  if (score >= 90) return { level: 5, name: "Autonomous-Ready" };
  if (score >= 75) return { level: 4, name: "Multi-Agent Ready" };
  if (score >= 60) return { level: 3, name: "Structured" };
  if (score >= 40) return { level: 2, name: "Assisted" };
  if (score >= 20) return { level: 1, name: "Ad-hoc" };
  return { level: 0, name: "Unprepared" };
}

function auditRepo(root) {
  if (!existsSync(root) || !statSync(root).isDirectory()) {
    throw new Error(`Target directory does not exist: ${root}`);
  }

  const allFiles = walkFiles(root);
  const relFiles = allFiles.map((f) => rel(root, f));
  const findings = [];
  const addFinding = (severity, effort, pillar, file, line, message, fix) => {
    findings.push({ severity, effort, pillar, file, line, message, fix });
  };

  // --- PILLAR 1: Multi-Agent Architecture & .agents/ (20 pts) ---
  const p1Checks = [];
  const agentsMdPath = join(root, "AGENTS.md");
  const agentsMdText = existsSync(agentsMdPath) ? safeRead(agentsMdPath) : null;
  const agentsMdLines = agentsMdText ? agentsMdText.split(/\r?\n/) : [];
  const hasRootAgentsMd = Boolean(
    agentsMdText && agentsMdText.trim().length > 40,
  );

  p1Checks.push({
    id: "arch-agents-md-root",
    score: hasRootAgentsMd ? 8 : 0,
    max: 8,
    evidence: hasRootAgentsMd
      ? `AGENTS.md:1 (${agentsMdLines.length} lines)`
      : "missing AGENTS.md",
  });
  if (!hasRootAgentsMd) {
    addFinding(
      "high",
      "S",
      "architecture",
      "AGENTS.md",
      1,
      "Missing root AGENTS.md as the cross-agent instruction contract.",
      "Create a concise root AGENTS.md (< 200 lines) with exact build/lint/test commands and repo-specific constraints.",
    );
  }

  const toolSpecificFiles = [
    "CLAUDE.md",
    ".cursorrules",
    ".github/copilot-instructions.md",
    ".windsurfrules",
  ].filter((f) => existsSync(join(root, f)));

  let singleSourceScore = 6;
  if (!hasRootAgentsMd && toolSpecificFiles.length > 0) {
    singleSourceScore = 0;
    for (const f of toolSpecificFiles) {
      addFinding(
        "high",
        "S",
        "architecture",
        f,
        1,
        `Tool-specific instruction file ${f} exists without a root AGENTS.md (vendor lock-in).`,
        `Move shared instructions to root AGENTS.md and make ${f} a thin pointer or symlink.`,
      );
    }
  } else if (hasRootAgentsMd && toolSpecificFiles.length > 0) {
    const heavyDupes = toolSpecificFiles.filter((f) => {
      const p = join(root, f);
      if (isSymlink(p)) return false;
      const t = safeRead(p) ?? "";
      return t.split(/\r?\n/).length > 25 && !t.includes("AGENTS.md");
    });
    if (heavyDupes.length > 0) {
      singleSourceScore = 3;
      for (const f of heavyDupes) {
        addFinding(
          "medium",
          "S",
          "architecture",
          f,
          1,
          `${f} duplicates instructions instead of referencing AGENTS.md.`,
          `Trim ${f} to reference AGENTS.md or replace it with a symlink.`,
        );
      }
    }
  }
  p1Checks.push({
    id: "arch-single-source",
    score: singleSourceScore,
    max: 6,
    evidence:
      toolSpecificFiles.length === 0
        ? "no conflicting tool-specific instruction files"
        : `tool-specific files: ${toolSpecificFiles.join(", ")}`,
  });

  const hasAgentsDir = existsSync(join(root, ".agents"));
  const claudeDirPath = join(root, ".claude");
  const hasClaudeDir = existsSync(claudeDirPath);
  const claudeIsLink = isSymlink(claudeDirPath);
  let agentsDirScore = 0;
  if (hasAgentsDir) {
    agentsDirScore = hasClaudeDir && !claudeIsLink ? 4 : 6;
    if (hasClaudeDir && !claudeIsLink) {
      addFinding(
        "low",
        "S",
        "architecture",
        ".claude",
        1,
        ".claude/ exists alongside .agents/ as a separate directory instead of a link.",
        "Keep .agents/ as the single source of truth and link or generate .claude/ from it.",
      );
    }
  } else if (hasClaudeDir) {
    agentsDirScore = 1;
    addFinding(
      "medium",
      "S",
      "architecture",
      ".claude",
      1,
      "Agent configuration lives only in .claude/ instead of portable .agents/.",
      "Move shared skills and agent config to .agents/ and link .claude/ to .agents/.",
    );
  } else {
    addFinding(
      "medium",
      "S",
      "architecture",
      ".agents",
      1,
      "No .agents/ directory found for portable team skills and agent definitions.",
      "Create .agents/skills/ for reusable repository workflows.",
    );
  }
  p1Checks.push({
    id: "arch-agents-dir",
    score: agentsDirScore,
    max: 6,
    evidence: hasAgentsDir
      ? `.agents/ present${hasClaudeDir ? (claudeIsLink ? " (.claude linked)" : " (.claude separate)") : ""}`
      : hasClaudeDir
        ? "only .claude/ present"
        : "no .agents/ directory",
  });

  // --- PILLAR 2: AGENTS.md Quality & Token Economy (20 pts) ---
  // Without AGENTS.md, judge the file the agents of this repo do read: pillar 1
  // already takes the points for the missing portable file.
  const instructionsFile = hasRootAgentsMd
    ? "AGENTS.md"
    : toolSpecificFiles.find(
        (f) => (safeRead(join(root, f)) ?? "").trim().length > 40,
      );
  const instructionsText = instructionsFile
    ? (safeRead(join(root, instructionsFile)) ?? "")
    : "";
  const instructionsLines = instructionsText.split(/\r?\n/);
  const noInstructions =
    agentsMdText || toolSpecificFiles.length > 0
      ? `${agentsMdText ? "AGENTS.md" : toolSpecificFiles[0]} is nearly empty`
      : "no instruction file";
  const p2Checks = [];
  if (!instructionsFile) {
    p2Checks.push(
      {
        id: "ctx-line-budget",
        score: 0,
        max: 6,
        evidence: noInstructions,
      },
      { id: "ctx-commands", score: 0, max: 6, evidence: noInstructions },
      {
        id: "ctx-no-vague-fluff",
        score: 0,
        max: 4,
        evidence: noInstructions,
      },
      {
        id: "ctx-links-valid",
        score: 0,
        max: 4,
        evidence: noInstructions,
      },
    );
  } else {
    const n = instructionsLines.length;
    const budgetScore = n <= 200 ? 6 : n <= 300 ? 3 : 0;
    p2Checks.push({
      id: "ctx-line-budget",
      score: budgetScore,
      max: 6,
      evidence: `${instructionsFile}:1-${n} (${n} lines)`,
    });
    if (n > 200) {
      addFinding(
        n > 300 ? "high" : "medium",
        "S",
        "context",
        instructionsFile,
        1,
        `${instructionsFile} is ${n} lines (recommended <= 200 lines to avoid context bloat).`,
        "Move detailed guides to docs/ or nested AGENTS.md files and link them.",
      );
    }

    const hasCmd =
      /`[^`]*(npm|pnpm|yarn|bun|pytest|cargo|go test|make|mvn|gradle|dotnet|uv|poetry|ruff|eslint|tsc)[^`]*`|```[a-z]*\r?\n[\s\S]*?(npm|pnpm|yarn|bun|pytest|cargo|go |make|uv|ruff|eslint|tsc)/i.test(
        instructionsText,
      );
    const missingCmds = findMissingCommands(root, relFiles, instructionsText);
    p2Checks.push({
      id: "ctx-commands",
      score: hasCmd ? (missingCmds.length > 0 ? 3 : 6) : 0,
      max: 6,
      evidence: hasCmd
        ? missingCmds.length > 0
          ? `${missingCmds.length} documented command(s) do not exist`
          : `${instructionsFile} contains concrete CLI commands`
        : `no concrete build/lint/test commands in ${instructionsFile}`,
    });
    if (!hasCmd) {
      addFinding(
        "high",
        "S",
        "context",
        instructionsFile,
        1,
        `${instructionsFile} does not list exact build, lint or test commands.`,
        `Add exact verification commands (with required flags) to ${instructionsFile}.`,
      );
    }

    for (const m of missingCmds) {
      addFinding(
        "high",
        "S",
        "context",
        instructionsFile,
        m.line,
        `${instructionsFile} tells agents to run "${m.cmd}", which does not exist in ${m.where}.`,
        "Name the command that works, or add the missing one.",
      );
    }

    const vagueHits = [];
    instructionsLines.forEach((l, idx) => {
      for (const pat of VAGUE_PATTERNS) {
        if (pat.test(l)) vagueHits.push(idx + 1);
      }
    });
    p2Checks.push({
      id: "ctx-no-vague-fluff",
      score: vagueHits.length === 0 ? 4 : 1,
      max: 4,
      evidence:
        vagueHits.length === 0
          ? "no generic un-falsifiable phrases detected"
          : `vague phrases at ${instructionsFile}:${vagueHits.join(",")}`,
    });
    if (vagueHits.length > 0) {
      addFinding(
        "low",
        "S",
        "context",
        instructionsFile,
        vagueHits[0],
        `${instructionsFile} contains vague, un-falsifiable directives (e.g. 'follow best practices').`,
        "Replace generic advice with concrete, verifiable rules or enforce them via a linter.",
      );
    }

    const links = findLinks(instructionsText);
    const broken = links.filter(
      (l) => !existsSync(resolve(root, decodeURI(l.target.split("#")[0]))),
    );
    p2Checks.push({
      id: "ctx-links-valid",
      score: broken.length === 0 ? 4 : 0,
      max: 4,
      evidence:
        broken.length === 0
          ? `${links.length} local link(s) valid`
          : `${broken.length} broken link(s) in ${instructionsFile}`,
    });
    for (const b of broken) {
      addFinding(
        "medium",
        "S",
        "context",
        instructionsFile,
        b.line,
        `Broken relative link "${b.target}" in ${instructionsFile}.`,
        `Update or remove the broken link "${b.target}".`,
      );
    }
  }

  // --- PILLAR 3: Skills (SKILL.md), Frontmatter & Portability (25 pts) ---
  const skillFiles = allFiles.filter(
    (f) =>
      basename(f) === "SKILL.md" &&
      !/(^|[\\/])(evals|tests?|__tests__)[\\/]fixtures[\\/]/i.test(
        rel(root, f),
      ),
  );
  const skillsAudited = [];
  const p3Checks = [];

  if (skillFiles.length === 0) {
    // A repo may need no skill at all: the pillar leaves the total instead of
    // costing 25 points.
    p3Checks.push({
      id: "skills-present",
      score: 0,
      max: 0,
      evidence: "no SKILL.md found: pillar not applicable",
    });
    addFinding(
      "low",
      "M",
      "skills",
      ".agents/skills",
      1,
      "No Agent Skills (SKILL.md) found in the repository.",
      "Capture recurring team workflows as portable skills under .agents/skills/<verb-object>/SKILL.md.",
    );
  } else {
    let fmPass = 0;
    let namePass = 0;
    let triggerPass = 0;
    let disclosurePass = 0;

    for (const sf of skillFiles) {
      const rPath = rel(root, sf);
      const skillDir = dirname(sf);
      const folder = basename(skillDir);
      const text = safeRead(sf) ?? "";
      const lines = text.split(/\r?\n/);
      const parsed = parseFrontmatter(text);
      const issues = [];

      // 0. Cross-agent portability: flag skills hidden in vendor-only folders
      if (/^\.(claude|cursor|windsurf)\/skills\//i.test(rPath)) {
        issues.push({
          line: 1,
          msg: `Skill lives in vendor-specific folder (${rPath}) instead of portable .agents/skills/.`,
        });
        addFinding(
          "medium",
          "S",
          "skills",
          rPath,
          1,
          `Skill lives in vendor-specific folder (${rPath}) instead of portable .agents/skills/.`,
          "Move the skill into .agents/skills/<name>/ and link tool-specific folders to .agents/.",
        );
      }

      // 0b. Supply-chain security scan (S1-S4) across SKILL.md, references/, scripts/
      const scanFiles = [sf];
      for (const sub of ["references", "scripts"]) {
        const subDir = join(skillDir, sub);
        if (existsSync(subDir)) {
          for (const f of walkFiles(subDir, 4)) {
            if (
              SKILL_SCAN_EXTS.has(extname(f)) &&
              !basename(f).startsWith("validate_skill")
            ) {
              scanFiles.push(f);
            }
          }
        }
      }
      for (const f of scanFiles) {
        const content = safeRead(f);
        if (!content) continue;
        const fRel = rel(root, f);
        const fLines = content.split(/\r?\n/);
        for (let idx = 0; idx < fLines.length; idx++) {
          for (const rule of SUPPLY_CHAIN_RULES) {
            if (rule.pattern.test(fLines[idx])) {
              issues.push({ line: idx + 1, msg: rule.msg });
              addFinding(
                "high",
                "S",
                "security",
                fRel,
                idx + 1,
                rule.msg,
                rule.fix,
              );
            }
          }
        }
      }

      // 1. Frontmatter validity
      let okFm = true;
      if (parsed.error) {
        okFm = false;
        issues.push({ line: 1, msg: parsed.error });
        addFinding(
          "high",
          "S",
          "skills",
          rPath,
          1,
          parsed.error,
          "Add YAML frontmatter with name and description.",
        );
      } else {
        if (!parsed.data.name || !parsed.data.description) {
          okFm = false;
          issues.push({
            line: 1,
            msg: "Frontmatter missing required name or description.",
          });
          addFinding(
            "high",
            "S",
            "skills",
            rPath,
            1,
            "Frontmatter missing required name or description.",
            "Define both name and description in YAML frontmatter.",
          );
        }
        if (parsed.meta.colonRisk) {
          okFm = false;
          issues.push({
            line: 2,
            msg: "Unquoted description contains ': ' which breaks YAML in some agents.",
          });
          addFinding(
            "medium",
            "S",
            "skills",
            rPath,
            2,
            "Description contains ': ' without a folded block (>-) or quotes.",
            "Use `description: >-` for multi-line or colon-containing descriptions.",
          );
        }
      }
      if (okFm) fmPass++;

      // 2. Name parity & format
      let okName = true;
      const name = parsed.data?.name;
      if (
        typeof name !== "string" ||
        !NAME_PATTERN.test(name) ||
        name.length > 64
      ) {
        okName = false;
        issues.push({
          line: 2,
          msg: `Invalid skill name "${name}" (must be kebab-case <= 64 chars).`,
        });
        addFinding(
          "high",
          "S",
          "skills",
          rPath,
          2,
          `Invalid skill name "${name}".`,
          "Use lowercase-hyphen verb-object naming (<= 64 chars).",
        );
      }
      if (typeof name === "string" && name !== folder) {
        okName = false;
        issues.push({
          line: 2,
          msg: `Folder "${folder}" does not match frontmatter name "${name}".`,
        });
        addFinding(
          "high",
          "S",
          "skills",
          rPath,
          2,
          `Folder "${folder}" does not match frontmatter name "${name}" (causes silent load failures).`,
          `Rename folder "${folder}" to "${name}" (or align both to kebab-case).`,
        );
      }
      if (typeof name === "string" && /claude|anthropic/i.test(name)) {
        okName = false;
        issues.push({
          line: 2,
          msg: `Skill name "${name}" uses reserved word claude/anthropic.`,
        });
        addFinding(
          "medium",
          "S",
          "skills",
          rPath,
          2,
          `Skill name "${name}" contains reserved word.`,
          "Remove 'claude' or 'anthropic' from the skill name.",
        );
      }
      if (okName) namePass++;

      // 3. Description / trigger quality
      let okTrigger = true;
      const desc =
        typeof parsed.data?.description === "string"
          ? parsed.data.description
          : "";
      if (!desc) {
        okTrigger = false;
      } else {
        if (desc.length > 1024) {
          okTrigger = false;
          issues.push({
            line: 3,
            msg: `Description is ${desc.length} chars (max 1024).`,
          });
          addFinding(
            "medium",
            "S",
            "skills",
            rPath,
            3,
            `Description exceeds 1024 chars (${desc.length}).`,
            "Trim description to ~250 chars with key triggers first.",
          );
        }
        if (!/\bUse (when|for|whenever)\b/i.test(desc)) {
          okTrigger = false;
          issues.push({
            line: 3,
            msg: 'Description lacks an explicit trigger phrase ("Use when ...").',
          });
          addFinding(
            "high",
            "S",
            "skills",
            rPath,
            3,
            'Skill description lacks explicit trigger ("Use when ...").',
            'Append "Use when <exact phrases users type>." to description.',
          );
        }
        if (FIRST_PERSON_PATTERN.test(desc)) {
          okTrigger = false;
          issues.push({
            line: 3,
            msg: "Description uses first/second person instead of third person.",
          });
          addFinding(
            "medium",
            "S",
            "skills",
            rPath,
            3,
            "Skill description uses first/second person (degrades routing).",
            "Rewrite description in third person (e.g. 'Audits ... Use when ...').",
          );
        }
        if (/<[a-z]/i.test(desc)) {
          okTrigger = false;
          issues.push({ line: 3, msg: "Description contains XML/HTML tags." });
          addFinding(
            "medium",
            "S",
            "skills",
            rPath,
            3,
            "Skill description contains XML/HTML tags.",
            "Remove XML/HTML tags from frontmatter description.",
          );
        }
      }
      if (okTrigger) triggerPass++;

      // 4. Progressive disclosure & self-contained links
      let okDisc = true;
      if (lines.length > 200) {
        okDisc = false;
        issues.push({
          line: 1,
          msg: `SKILL.md is ${lines.length} lines (max 200).`,
        });
        addFinding(
          "medium",
          "S",
          "skills",
          rPath,
          1,
          `SKILL.md has ${lines.length} lines (recommended <= 200).`,
          "Move long tables and templates into references/ one level deep.",
        );
      }
      const isInternal =
        parsed.data?.metadata &&
        (parsed.data.metadata.internal === true ||
          parsed.data.metadata.internal === "true");
      for (const l of findLinks(text)) {
        const resolved = resolve(skillDir, decodeURI(l.target.split("#")[0]));
        const relFromSkill = relative(skillDir, resolved);
        if (relFromSkill.startsWith("..") && !isInternal) {
          okDisc = false;
          issues.push({
            line: l.line,
            msg: `Link "${l.target}" leaves the skill folder.`,
          });
          addFinding(
            "high",
            "S",
            "skills",
            rPath,
            l.line,
            `Relative link "${l.target}" escapes the skill folder (breaks standalone install).`,
            "Copy referenced material into references/ inside the skill folder.",
          );
        } else if (!existsSync(resolved)) {
          okDisc = false;
          issues.push({ line: l.line, msg: `Broken link "${l.target}".` });
          addFinding(
            "high",
            "S",
            "skills",
            rPath,
            l.line,
            `Broken relative link "${l.target}" in SKILL.md.`,
            `Fix or remove broken link "${l.target}".`,
          );
        }
      }
      if (okDisc) disclosurePass++;

      skillsAudited.push({
        path: rPath,
        folder,
        name: name ?? null,
        lines: lines.length,
        issues,
      });
    }

    const total = skillFiles.length;
    const scale = (passed, max) => Math.round((passed / total) * max);
    p3Checks.push(
      {
        id: "skills-present",
        score: 5,
        max: 5,
        evidence: `${total} SKILL.md file(s) found`,
      },
      {
        id: "skill-frontmatter-valid",
        score: scale(fmPass, 5),
        max: 5,
        evidence: `${fmPass}/${total} valid YAML frontmatter`,
      },
      {
        id: "skill-name-parity",
        score: scale(namePass, 5),
        max: 5,
        evidence: `${namePass}/${total} folder == name (kebab-case)`,
      },
      {
        id: "skill-trigger-quality",
        score: scale(triggerPass, 5),
        max: 5,
        evidence: `${triggerPass}/${total} third-person + Use when trigger`,
      },
      {
        id: "skill-disclosure-and-links",
        score: scale(disclosurePass, 5),
        max: 5,
        evidence: `${disclosurePass}/${total} <= 200 lines & self-contained valid links`,
      },
    );
  }

  // --- PILLAR 4: Feedback Loops & Reproducibility (20 pts) ---
  const p4Checks = [];
  const readmePath = join(root, "README.md");
  const readmeText = existsSync(readmePath) ? safeRead(readmePath) : null;
  const hasReadmeCmds = Boolean(
    readmeText && /```[\s\S]*?```|`[^`]+`/.test(readmeText),
  );
  p4Checks.push({
    id: "loop-readme-commands",
    score: hasReadmeCmds ? 4 : readmeText ? 2 : 0,
    max: 4,
    evidence: hasReadmeCmds
      ? "README.md includes commands"
      : readmeText
        ? "README.md lacks runnable commands"
        : "missing README.md",
  });
  if (!hasReadmeCmds) {
    addFinding(
      "low",
      "S",
      "feedback",
      "README.md",
      1,
      "README.md is missing or lacks runnable install/run/test commands.",
      "Document exact setup and test commands in README.md.",
    );
  }

  const lockfiles = [
    "package-lock.json",
    "pnpm-lock.yaml",
    "yarn.lock",
    "bun.lock",
    "bun.lockb",
    "poetry.lock",
    "uv.lock",
    "Cargo.lock",
    "go.sum",
    "Gemfile.lock",
    "composer.lock",
    ".nvmrc",
    ".node-version",
    ".python-version",
    ".tool-versions",
    "mise.toml",
  ].filter((f) => existsSync(join(root, f)));
  p4Checks.push({
    id: "loop-lockfile",
    score: lockfiles.length > 0 ? 4 : 0,
    max: 4,
    evidence:
      lockfiles.length > 0
        ? lockfiles.join(", ")
        : "no lockfile or runtime version pin found",
  });
  if (lockfiles.length === 0) {
    addFinding(
      "medium",
      "S",
      "feedback",
      ".",
      1,
      "No dependency lockfile or runtime version pin found.",
      "Commit the package lockfile and pin the runtime version (e.g. .nvmrc / .python-version).",
    );
  }

  const pkgText = existsSync(join(root, "package.json"))
    ? safeRead(join(root, "package.json"))
    : null;
  let pkg = null;
  try {
    if (pkgText) pkg = JSON.parse(pkgText);
  } catch {
    pkg = null;
  }
  const hasLintConfig =
    relFiles.some((f) =>
      /(eslint|biome|prettier|tsconfig|ruff|mypy|flake8|golangci|clippy|\.editorconfig)/i.test(
        f,
      ),
    ) ||
    Boolean(
      pkg?.scripts &&
      Object.entries(pkg.scripts).some(
        ([k, v]) =>
          /lint|format|typecheck|check|verify/i.test(k) && isRealScript(v),
      ),
    );
  // Name a script that only pretends: it is worse than none, an agent trusts it.
  const stubOf = (pattern) =>
    Object.entries(pkg?.scripts ?? {}).find(
      ([k, v]) => pattern.test(k) && !isRealScript(v),
    );
  const lintStub = stubOf(/lint|format|typecheck|check|verify/i);
  const testStub = stubOf(/^test$/i);
  p4Checks.push({
    id: "loop-lint-typecheck",
    score: hasLintConfig ? 6 : 0,
    max: 6,
    evidence: hasLintConfig
      ? "lint/format/typecheck config or script detected"
      : lintStub
        ? `package.json script "${lintStub[0]}" checks nothing (${lintStub[1]})`
        : "no linter or type-checker detected",
  });
  if (!hasLintConfig) {
    addFinding(
      "high",
      "M",
      "feedback",
      lintStub ? "package.json" : ".",
      1,
      lintStub
        ? `The "${lintStub[0]}" script checks nothing: agents read it as a pass.`
        : "No automated linter, formatter or type-checker detected.",
      "Configure a fast local linter/type-checker so agents get deterministic feedback.",
    );
  }

  const hasTests =
    relFiles.some((f) =>
      /(^|\/)(tests?|__tests__|spec|evals)\/|\.(test|spec)\.[^/]+$/i.test(f),
    ) || Boolean(pkg?.scripts?.test && isRealScript(pkg.scripts.test));
  p4Checks.push({
    id: "loop-tests",
    score: hasTests ? 6 : 0,
    max: 6,
    evidence: hasTests
      ? "test suite or test script detected"
      : testStub
        ? `package.json script "test" checks nothing (${testStub[1]})`
        : "no automated tests detected",
  });
  if (!hasTests) {
    addFinding(
      "high",
      "M",
      "feedback",
      testStub ? "package.json" : ".",
      1,
      testStub
        ? 'The "test" script checks nothing: agents read it as a pass.'
        : "No automated test suite or runnable test command detected.",
      "Add a fast local test suite and wire it to a single test command.",
    );
  }

  // --- PILLAR 5: CI, Guardrails & Security (15 pts) ---
  const p5Checks = [];
  const ciFiles = relFiles.filter((f) =>
    /^\.github\/workflows\/.+\.ya?ml$|^\.gitlab-ci\.yml$|^\.circleci\/config\.yml$|^azure-pipelines\.yml$/i.test(
      f,
    ),
  );
  const activeCiFiles = ciFiles.filter((f) =>
    CI_STEP_PATTERN.test(safeRead(join(root, f)) ?? ""),
  );
  p5Checks.push({
    id: "sec-ci-pipeline",
    score: activeCiFiles.length > 0 ? 5 : 0,
    max: 5,
    evidence:
      activeCiFiles.length > 0
        ? activeCiFiles.slice(0, 3).join(", ")
        : ciFiles.length > 0
          ? `${ciFiles[0]} runs no command`
          : "no CI pipeline found",
  });
  if (activeCiFiles.length === 0) {
    addFinding(
      "medium",
      "M",
      "security",
      ciFiles[0] ?? ".github/workflows",
      1,
      ciFiles.length > 0
        ? "The CI workflow runs no command, so it enforces nothing."
        : "No CI workflow found to enforce checks on pull requests.",
      "Add a CI workflow running lint, typecheck, tests and skill validation.",
    );
  }

  const gitignoreText = existsSync(join(root, ".gitignore"))
    ? safeRead(join(root, ".gitignore"))
    : null;
  // Last matching rule wins, as in Git.
  const envRule = (gitignoreText ?? "")
    .split(/\r?\n/)
    .map((l) => l.trim())
    .findLast((l) => /^!?(\*\*\/|\/)?(\.env\*?|\*\.env)$/.test(l));
  const ignoresEnv = Boolean(envRule && !envRule.startsWith("!"));
  const hasEnv = existsSync(join(root, ".env"));
  const committedEnv = hasEnv && !ignoresEnv;
  const envScore = committedEnv ? 0 : ignoresEnv ? 5 : gitignoreText ? 3 : 0;
  p5Checks.push({
    id: "sec-gitignore-env",
    score: envScore,
    max: 5,
    evidence: committedEnv
      ? ".env is present and not ignored"
      : ignoresEnv
        ? `.gitignore ignores .env${hasEnv ? " (local .env present: confirm with `git ls-files .env` that it is not tracked)" : ""}`
        : gitignoreText
          ? ".gitignore present (does not explicitly ignore .env)"
          : "missing .gitignore",
  });
  if (committedEnv) {
    addFinding(
      "high",
      "S",
      "security",
      ".env",
      1,
      "A .env file sits at the root and .gitignore does not cover it (secret leak risk).",
      "Remove .env from version control, rotate any exposed credentials, and add .env to .gitignore.",
    );
  } else if (!ignoresEnv) {
    addFinding(
      "low",
      "S",
      "security",
      ".gitignore",
      1,
      ".gitignore is missing or does not explicitly ignore .env files.",
      "Add .env and local secret patterns to .gitignore.",
    );
  }

  const guardrailFiles = [
    "SECURITY.md",
    "CODEOWNERS",
    ".github/CODEOWNERS",
    "lefthook.yml",
    ".pre-commit-config.yaml",
    ".husky",
  ].filter((f) => existsSync(join(root, f)));
  p5Checks.push({
    id: "sec-guardrails",
    score: guardrailFiles.length > 0 ? 5 : 0,
    max: 5,
    evidence:
      guardrailFiles.length > 0
        ? guardrailFiles.join(", ")
        : "no SECURITY.md, CODEOWNERS or git hooks found",
  });
  if (guardrailFiles.length === 0) {
    addFinding(
      "low",
      "S",
      "security",
      ".",
      1,
      "No SECURITY.md, CODEOWNERS or pre-commit hooks detected.",
      "Add SECURITY.md and pre-commit hooks (e.g. lefthook/pre-commit) to catch issues before push.",
    );
  }

  // Without shared agent settings there is nothing to judge.
  const agentAccess = auditAgentAccess(root, addFinding);
  p5Checks.push({
    id: "sec-agent-access",
    score:
      agentAccess.files.length === 0 || agentAccess.worst === "high"
        ? 0
        : agentAccess.worst === "medium"
          ? 3
          : 5,
    max: agentAccess.files.length > 0 ? 5 : 0,
    evidence:
      agentAccess.files.length > 0
        ? agentAccess.files.join(", ")
        : "no shared agent permissions or MCP servers: not applicable",
  });

  const pillars = [
    {
      id: "architecture",
      name: "Multi-Agent Architecture (.agents/ & AGENTS.md)",
      checks: p1Checks,
    },
    {
      id: "context",
      name: "AGENTS.md Quality & Token Economy",
      checks: p2Checks,
    },
    {
      id: "skills",
      name: "Skills (SKILL.md), Frontmatter & Portability",
      checks: p3Checks,
    },
    {
      id: "feedback",
      name: "Feedback Loops & Reproducibility",
      checks: p4Checks,
    },
    { id: "security", name: "CI, Guardrails & Security", checks: p5Checks },
  ].map((p) => {
    const score = p.checks.reduce((s, c) => s + c.score, 0);
    const max = p.checks.reduce((s, c) => s + c.max, 0);
    return { ...p, score, max, pct: max ? Math.round((score / max) * 100) : 0 };
  });

  const earned = pillars.reduce((s, p) => s + p.score, 0);
  const possible = pillars.reduce((s, p) => s + p.max, 0);
  const maxScore = 100;
  const uncappedScore = Math.round((earned / possible) * maxScore);
  // Files alone do not make a repo ready: an agent that cannot check its own
  // work needs a human for every change.
  const cap = hasTests
    ? null
    : hasLintConfig
      ? { max: 74, reason: "no real automated test" }
      : { max: 59, reason: "no real automated test, linter or type-checker" };
  const score = cap ? Math.min(uncappedScore, cap.max) : uncappedScore;
  const capApplied = score < uncappedScore ? cap : null;
  const { level, name: levelName } = maturityLevel(score);

  const sevRank = { high: 0, medium: 1, low: 2 };
  const effRank = { S: 0, M: 1, L: 2 };
  findings.sort(
    (a, b) =>
      sevRank[a.severity] - sevRank[b.severity] ||
      effRank[a.effort] - effRank[b.effort],
  );

  return {
    target: root,
    score,
    maxScore,
    uncappedScore,
    capApplied,
    level,
    levelName,
    pillars,
    skillsAudited,
    agentAccess,
    findings,
  };
}

function formatMarkdown(res, scope) {
  const shownPillars =
    scope === "skills"
      ? res.pillars.filter((p) => p.id === "skills")
      : scope === "context"
        ? res.pillars.filter(
            (p) =>
              p.id === "architecture" ||
              p.id === "context" ||
              p.id === "skills",
          )
        : res.pillars;

  const scopedScore = shownPillars.reduce((s, p) => s + p.score, 0);
  const scopedMax = shownPillars.reduce((s, p) => s + p.max, 0);
  const scopedPct = scopedMax ? Math.round((scopedScore / scopedMax) * 100) : 0;
  const scoreLine =
    scope === "all"
      ? `- **Score**: ${res.score}/${res.maxScore} — **Level ${res.level} (${res.levelName})**`
      : `- **Scoped score (${scope})**: ${scopedMax ? `${scopedScore}/${scopedMax} (${scopedPct}%)` : "not applicable"} — *Overall repo score: ${res.score}/${res.maxScore} (Level ${res.level} ${res.levelName})*`;

  const lines = [
    `# Agent Readiness Audit`,
    ``,
    scoreLine,
    ...(res.capApplied
      ? [
          `- **Capped at ${res.capApplied.max}** (${res.uncappedScore} without the cap): ${res.capApplied.reason}, so an agent cannot check its own work.`,
        ]
      : []),
    `- **Skills audited**: ${res.skillsAudited.length}`,
    ``,
    `## Pillars`,
    ``,
    `| Pillar | Score | % |`,
    `| --- | --- | --- |`,
    ...shownPillars.map((p) =>
      p.max
        ? `| ${p.name} | ${p.score}/${p.max} | ${p.pct}% |`
        : `| ${p.name} | not applicable | — |`,
    ),
    ``,
    `## Checks`,
    ``,
  ];
  for (const p of shownPillars) {
    lines.push(`### ${p.name}`);
    for (const c of p.checks) {
      lines.push(`- \`${c.id}\`: ${c.score}/${c.max} — ${c.evidence}`);
    }
    lines.push(``);
  }

  if (scope === "all") {
    const { files, mcpServers } = res.agentAccess;
    lines.push(
      `## Tools & Permissions`,
      ``,
      `- Shared settings: ${files.join(", ") || "none"}`,
      `- MCP servers: ${mcpServers.map((m) => `${m.name} (${m.transport}, ${m.file}:${m.line})`).join("; ") || "none"}`,
      ``,
    );
  }

  const shownFindings =
    scope === "all"
      ? res.findings
      : res.findings.filter((f) => shownPillars.some((p) => p.id === f.pillar));

  lines.push(`## Prioritized Findings (${shownFindings.length})`);
  lines.push(``);
  if (shownFindings.length === 0) {
    lines.push(`No automated gaps detected.`);
  } else {
    for (const f of shownFindings) {
      lines.push(
        `- **[${f.severity.toUpperCase()} · Effort ${f.effort}]** \`${f.file}:${f.line}\` — ${f.message} → *Fix*: ${f.fix}`,
      );
    }
  }
  return lines.join("\n");
}

export { auditRepo, formatMarkdown };

if (
  process.argv[1] &&
  resolve(process.argv[1]) === fileURLToPath(import.meta.url)
) {
  try {
    const { target, json, scope } = parseArgs(process.argv);
    const result = auditRepo(target);
    console.log(
      json ? JSON.stringify(result, null, 2) : formatMarkdown(result, scope),
    );
  } catch (err) {
    console.error(`audit-readiness error: ${err.message}`);
    process.exit(1);
  }
}
