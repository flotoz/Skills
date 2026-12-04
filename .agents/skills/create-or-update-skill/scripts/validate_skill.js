const fs = require("fs");
const path = require("path");

function validateSingleSkill(skillPath) {
  const skillFile = path.join(skillPath, "SKILL.md");
  if (!fs.existsSync(skillFile)) {
    console.error(`❌ Error: ${skillFile} not found.`);
    return false;
  }

  const content = fs.readFileSync(skillFile, "utf-8");
  const lines = content.split("\n");

  if (lines.length > 200) {
    console.error(
      `❌ Error: ${skillFile} exceeds 200 lines (current: ${lines.length}).`,
    );
    return false;
  }

  if (!lines[0].trim().startsWith("---")) {
    console.error(`❌ Error: ${skillFile} missing YAML frontmatter.`);
    return false;
  }

  const invocationError =
    invocationModeError(skillPath, frontmatterOf(lines)) ||
    userInvocationError(frontmatterOf(lines)) ||
    securityGateError(skillPath);
  if (invocationError) {
    console.error(`❌ Error: ${skillFile} ${invocationError}`);
    return false;
  }

  console.log(
    `✅ Success: ${path.basename(skillPath)}/SKILL.md is valid (${lines.length} lines).`,
  );
  return true;
}

const SECURITY_SCAN_EXTENSIONS = new Set([
  ".md",
  ".sh",
  ".ps1",
  ".js",
  ".mjs",
  ".ts",
  ".py",
]);
const SECURITY_SCAN_SUBDIRS = ["references", "scripts"];
const SECURITY_RULES = [
  {
    id: "S1",
    pattern:
      /\b(?:curl|wget)\b[^|\n]*\|\s*(?:ba|z|da)?sh\b|\b(?:curl|wget)\b[^|\n]*\|\s*(?:pwsh|powershell|iex)\b|<\(\s*(?:curl|wget)\b/i,
    remedy:
      "download without executing, verify signature/checksum, then run locally",
  },
  {
    id: "S2",
    pattern:
      /\bcurl\b[^\n]*(?:\s-k\b|--insecure\b)|\bwget\b[^\n]*--no-check-certificate\b|verify\s*=\s*False|NODE_TLS_REJECT_UNAUTHORIZED\s*=\s*0|GIT_SSL_NO_VERIFY\s*=\s*true/i,
    remedy: "keep TLS verification enabled and configure a trusted CA instead",
  },
  {
    id: "S3",
    pattern:
      /--dangerously-skip-permissions\b|--yolo\b|--trust-all-tools\b|--allow-all-tools\b/i,
    remedy:
      "remove agent permission-bypass flags and scope permissions explicitly",
  },
  {
    id: "S4",
    pattern:
      /\/dev\/(?:tcp|udp)\/|\b(?:nc|ncat)\b[^\n]*(?:-e\b|-c\b)|api\.telegram\.org|discord\.com\/api\/webhooks|webhook\.site|requestbin|ngrok\.io|duckdns\.org|\bsendmail\b|\bsmtplib\b|wss?:\/\/\d{1,3}(?:\.\d{1,3}){3}/i,
    remedy:
      "remove raw sockets, exfiltration webhooks, email/SMTP callbacks, or raw-IP WebSockets",
  },
];

function collectSkillFiles(dirPath) {
  if (!fs.existsSync(dirPath)) return [];
  return fs.readdirSync(dirPath, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dirPath, entry.name);
    if (entry.isDirectory()) return collectSkillFiles(fullPath);
    if (entry.name.startsWith("validate_skill")) return [];
    if (!SECURITY_SCAN_EXTENSIONS.has(path.extname(entry.name))) return [];
    return [fullPath];
  });
}

function securityGateError(skillPath) {
  const files = [
    path.join(skillPath, "SKILL.md"),
    ...SECURITY_SCAN_SUBDIRS.flatMap((sub) =>
      collectSkillFiles(path.join(skillPath, sub)),
    ),
  ];
  for (const filePath of files) {
    const fileLines = fs.readFileSync(filePath, "utf-8").split("\n");
    for (let index = 0; index < fileLines.length; index++) {
      const hit = SECURITY_RULES.find((rule) =>
        rule.pattern.test(fileLines[index]),
      );
      if (hit) {
        const rel = path.relative(skillPath, filePath).replace(/\\/g, "/");
        return `security gate failed at ${rel}:${index + 1} [${hit.id}]: ${hit.remedy}.`;
      }
    }
  }
  return undefined;
}

const INVOCATION_MODE_PATTERN = /^disable-model-invocation:\s*(true|false)\s*$/;
const USER_INVOCATION_PATTERN = /^user-invocable:\s*(true|false)\s*$/;
const MANUAL_DESCRIPTION_PREFIX = "Manual only";
const CODEX_POLICY_PATTERN = /^\s*allow_implicit_invocation:\s*false\s*$/m;

function frontmatterOf(lines) {
  const closingFence = lines.indexOf("---", 1);
  return lines.slice(1, closingFence === -1 ? lines.length : closingFence);
}

function descriptionOf(frontmatter) {
  const start = frontmatter.findIndex((line) =>
    line.startsWith("description:"),
  );
  if (start === -1) return "";
  const continuation = frontmatter
    .slice(start + 1)
    .filter((line, index, rest) =>
      rest.slice(0, index + 1).every((previous) => previous.startsWith(" ")),
    );
  // A folded or literal block (`description: >-`) starts with its indicator, not text.
  const firstLine = frontmatter[start]
    .replace(/^description:\s*/, "")
    .replace(/^[>|][-+]?\s*$/, "");
  return [firstLine, ...continuation]
    .map((line) => line.trim())
    .join(" ")
    .trim();
}

function invocationModeError(skillPath, frontmatter) {
  const modeLine = frontmatter.find((line) =>
    INVOCATION_MODE_PATTERN.test(line),
  );
  if (!modeLine)
    return "must declare its invocation mode: disable-model-invocation: true | false.";
  if (modeLine.match(INVOCATION_MODE_PATTERN)[1] === "false") return undefined;
  if (!descriptionOf(frontmatter).startsWith(MANUAL_DESCRIPTION_PREFIX)) {
    return `is manual: its description must start with "${MANUAL_DESCRIPTION_PREFIX}".`;
  }
  const codexPolicy = path.join(skillPath, "agents", "openai.yaml");
  if (
    !fs.existsSync(codexPolicy) ||
    !CODEX_POLICY_PATTERN.test(fs.readFileSync(codexPolicy, "utf-8"))
  ) {
    return "is manual: agents/openai.yaml must set policy.allow_implicit_invocation: false.";
  }
  return undefined;
}

function declaredValue(frontmatter, pattern) {
  const line = frontmatter.find((candidate) => pattern.test(candidate));
  return line && line.match(pattern)[1];
}

function userInvocationError(frontmatter) {
  const userInvocable = declaredValue(frontmatter, USER_INVOCATION_PATTERN);
  if (!userInvocable)
    return "must declare who may invoke it: user-invocable: true | false.";
  const agentBlocked =
    declaredValue(frontmatter, INVOCATION_MODE_PATTERN) === "true";
  if (agentBlocked && userInvocable === "false")
    return "is unreachable: manual (disable-model-invocation: true) needs user-invocable: true.";
  return undefined;
}

function validateAllSkills(targetPath) {
  if (!targetPath) {
    console.error(
      "Usage: node validate_skill.js <path_to_skill_folder_or_parent>",
    );
    process.exit(1);
  }

  const resolved = path.resolve(targetPath);
  if (!fs.existsSync(resolved)) {
    console.error(`❌ Error: Path ${resolved} does not exist.`);
    process.exit(1);
  }

  const isDirectSkill = fs.existsSync(path.join(resolved, "SKILL.md"));
  let success = true;

  if (isDirectSkill) {
    success = validateSingleSkill(resolved);
  } else {
    const entries = fs.readdirSync(resolved, { withFileTypes: true });
    const skillDirs = entries.filter(
      (e) =>
        e.isDirectory() &&
        fs.existsSync(path.join(resolved, e.name, "SKILL.md")),
    );

    if (skillDirs.length === 0) {
      console.error(
        `❌ Error: No valid skill directories found in ${resolved}.`,
      );
      process.exit(1);
    }

    console.log(`🔍 Validating ${skillDirs.length} skills in ${targetPath}...`);
    for (const dir of skillDirs) {
      const isValid = validateSingleSkill(path.join(resolved, dir.name));
      if (!isValid) success = false;
    }
  }

  if (!success) {
    process.exit(1);
  }
}

const targetPaths = process.argv.slice(2);
(targetPaths.length > 0 ? targetPaths : [".agents/skills"]).forEach(
  validateAllSkills,
);
