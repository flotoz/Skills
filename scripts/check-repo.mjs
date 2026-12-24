#!/usr/bin/env node
// Enforces the repository rules from docs/skill-authoring-guide.md.
// Prints every violation, exits 1 if any.
//
//   node scripts/check-repo.mjs
import { spawnSync } from "node:child_process";
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { dirname, join, relative, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parse as parseYaml } from "yaml";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");
const ALLOWED_FRONTMATTER = [
  "name",
  "description",
  "version",
  "author",
  "license",
  "effort",
  "disable-model-invocation",
  "user-invocable",
  "sources",
];
const EFFORTS = ["low", "medium", "high", "xhigh", "max"];
// Anthropic limits: name ≤ 64 chars, description ≤ 1024 chars.
const NAME_PATTERN = /^[a-z0-9]+(-[a-z0-9]+)*$/;
const MAX_NAME = 64;
const MAX_DESCRIPTION = 1024;
// Repository rule from create-or-update-skill: SKILL.md stays short, details go to references/.
const MAX_SKILL_LINES = 200;
const MIN_TEST_CASES = 3;
const PLUGIN_FILES = ["README.md", "LICENSE", "install.sh", "install.ps1"];

const errors = [];
const fail = (file, message) => {
  errors.push(`${relative(ROOT, file).replaceAll("\\", "/")}: ${message}`);
};
const readJson = (file) => {
  try {
    return JSON.parse(readFileSync(file, "utf8"));
  } catch (error) {
    fail(file, `invalid JSON (${error.message})`);
    return undefined;
  }
};

function walk(dir, files = []) {
  for (const entry of readdirSync(dir, { withFileTypes: true })) {
    if (
      [
        ".git",
        ".claude",
        "node_modules",
        "out",
        "results",
        "worktrees",
      ].includes(entry.name)
    )
      continue;
    const path = join(dir, entry.name);
    if (entry.isDirectory()) walk(path, files);
    else files.push(path);
  }
  return files;
}

// shipped: installed on users' machines (plugins/), so it must be self-contained.
// Repo-internal skills (.agents/skills/) may link to the repository docs.
function checkSkill(skillDir, { shipped = true, manifest } = {}) {
  const file = join(skillDir, "SKILL.md");
  const content = readFileSync(file, "utf8");
  const lines = content.split(/\r?\n/);
  if (lines.length > MAX_SKILL_LINES)
    fail(file, `${lines.length} lines, max ${MAX_SKILL_LINES}`);

  const match = content.match(/^---\r?\n([\s\S]*?)\r?\n---/);
  if (!match) return fail(file, "missing YAML frontmatter");
  let frontmatter;
  try {
    frontmatter = parseYaml(match[1]);
  } catch (error) {
    return fail(
      file,
      `frontmatter is not valid YAML — quote it or use "description: >-" (${error.message.split("\n")[0]})`,
    );
  }

  // npx skills (vercel-labs/skills) scans .agents/skills/ and lists every skill
  // there unless it is marked metadata.internal; shipped skills must not hide.
  const internal = frontmatter.metadata?.internal === true;
  if (!shipped && !internal)
    fail(file, "repo-internal skill needs `metadata: { internal: true }`");
  for (const key of Object.keys(frontmatter)) {
    if (!shipped && key === "metadata") continue;
    if (!ALLOWED_FRONTMATTER.includes(key))
      fail(
        file,
        `frontmatter key "${key}" not allowed (${ALLOWED_FRONTMATTER.join(", ")})`,
      );
  }
  const { name, description, effort } = frontmatter;
  const folder = skillDir.split(/[\\/]/).pop();
  if (name !== folder)
    fail(file, `name "${name}" must equal its folder "${folder}"`);
  if (
    typeof name !== "string" ||
    !NAME_PATTERN.test(name) ||
    name.length > MAX_NAME
  ) {
    fail(file, `name must be lowercase-hyphen, ≤ ${MAX_NAME} chars`);
  }
  if (/claude|anthropic/.test(name ?? ""))
    fail(file, 'name must not contain "claude" or "anthropic"');
  if (typeof description !== "string" || description.length === 0)
    fail(file, "description is required");
  else {
    if (description.length > MAX_DESCRIPTION)
      fail(
        file,
        `description is ${description.length} chars, max ${MAX_DESCRIPTION}`,
      );
    if (!/\bUse (for|when|whenever)\b/.test(description))
      fail(
        file,
        'description must say when to use it ("Use when …" / "Use for …")',
      );
    if (/<[a-z]/i.test(description))
      fail(file, "description must not contain XML/HTML tags");
  }
  if (!EFFORTS.includes(effort))
    fail(file, `effort must be one of ${EFFORTS.join(", ")}`);
  for (const key of ["disable-model-invocation", "user-invocable"]) {
    if (typeof frontmatter[key] !== "boolean")
      fail(file, `${key} must be written out as true or false`);
  }
  if (frontmatter.sources !== undefined) {
    const validSources =
      Array.isArray(frontmatter.sources) &&
      frontmatter.sources.every(
        (item) => typeof item === "string" && item.trim().length > 0,
      );
    if (!validSources)
      fail(file, "sources must be a YAML list of non-empty strings (or [])");
  }
  if (shipped) {
    const { version, author, license } = frontmatter;
    if (typeof version !== "string" || !/^\d+\.\d+\.\d+$/.test(version)) {
      fail(file, 'version must be a semver string "x.y.z"');
    } else if (manifest?.version && version !== manifest.version) {
      fail(
        file,
        `version "${version}" must equal plugin.json version "${manifest.version}"`,
      );
    }
    if (typeof author !== "string" || author.trim().length === 0) {
      fail(file, "author is required");
    } else if (manifest?.author?.name && author !== manifest.author.name) {
      fail(
        file,
        `author "${author}" must equal plugin.json author "${manifest.author.name}"`,
      );
    }
    if (license !== "MIT") {
      fail(file, 'license must be "MIT"');
    }
  }
  if (/\]\([^)]*\\/.test(content)) fail(file, "use forward slashes in links");

  // A skill ships alone (installers, claude.ai zip): its links must stay inside its folder.
  if (!shipped) return name;
  for (const mdFile of walk(skillDir).filter((path) => path.endsWith(".md"))) {
    const text = readFileSync(mdFile, "utf8")
      .replace(/```[\s\S]*?```/g, "")
      .replace(/`[^`\n]*`/g, "");
    for (const [, target] of text.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^(https?:|mailto:|#)/.test(target)) continue;
      const linked = resolve(dirname(mdFile), decodeURI(target.split("#")[0]));
      if (relative(skillDir, linked).startsWith("..")) {
        fail(
          mdFile,
          `link "${target}" leaves the skill folder — copy the file into references/ instead`,
        );
      }
    }
  }
  return name;
}

function checkPlugin(pluginDir, entry, marketplaceFile) {
  const manifestFile = join(pluginDir, ".claude-plugin", "plugin.json");
  if (!existsSync(manifestFile))
    return fail(
      marketplaceFile,
      `plugin "${entry.name}" has no .claude-plugin/plugin.json`,
    );
  const manifest = readJson(manifestFile);
  if (manifest && manifest.name !== entry.name) {
    fail(
      manifestFile,
      `name "${manifest.name}" must equal the marketplace entry "${entry.name}"`,
    );
  }
  // scripts/release-plugins.mjs bumps and tags this version.
  if (manifest && !/^\d+\.\d+\.\d+$/.test(manifest.version ?? ""))
    fail(manifestFile, `version "${manifest.version}" must be x.y.z`);
  const mcpFile = join(pluginDir, ".mcp.json");
  if (existsSync(mcpFile)) readJson(mcpFile);

  const skillsDir = join(pluginDir, "skills");
  const skills = existsSync(skillsDir)
    ? readdirSync(skillsDir).filter((name) =>
        existsSync(join(skillsDir, name, "SKILL.md")),
      )
    : [];
  if (skills.length === 0)
    fail(pluginDir, "plugin has no skills/<name>/SKILL.md");

  // Each plugin is isolated: its own doc, MIT license and installers.
  for (const file of PLUGIN_FILES) {
    if (!existsSync(join(pluginDir, file)))
      fail(
        pluginDir,
        `missing ${file} (see .agents/skills/create-or-update-plugin/assets/)`,
      );
  }
  if (manifest && manifest.license !== "MIT")
    fail(manifestFile, 'license must be "MIT"');
  const licenseFile = join(pluginDir, "LICENSE");
  if (
    existsSync(licenseFile) &&
    !readFileSync(licenseFile, "utf8").startsWith("MIT License")
  )
    fail(licenseFile, "must be the MIT License");
  const pluginReadme = join(pluginDir, "README.md");
  if (existsSync(pluginReadme)) {
    const text = readFileSync(pluginReadme, "utf8");
    for (const name of skills) {
      if (!text.includes(`[${name}]`))
        fail(pluginReadme, `skill "${name}" missing from the Skills table`);
    }
  }
  for (const installer of ["install.sh", "install.ps1"]) {
    const file = join(pluginDir, installer);
    if (existsSync(file) && !readFileSync(file, "utf8").includes(entry.name))
      fail(file, `must install plugin "${entry.name}"`);
  }

  const testCases = join(pluginDir, "evals", "test_cases.md");
  if (!existsSync(testCases)) fail(pluginDir, "missing evals/test_cases.md");
  else {
    const count = (readFileSync(testCases, "utf8").match(/^## Case /gm) ?? [])
      .length;
    if (count < MIN_TEST_CASES)
      fail(testCases, `${count} cases, min ${MIN_TEST_CASES}`);
  }
  return skills.map((name) =>
    checkSkill(join(skillsDir, name), { shipped: true, manifest }),
  );
}

function checkLinks(files) {
  for (const file of files.filter((path) => path.endsWith(".md"))) {
    // Code blocks and inline code hold examples, not links.
    const content = readFileSync(file, "utf8")
      .replace(/```[\s\S]*?```/g, "")
      .replace(/`[^`\n]*`/g, "");
    for (const [, target] of content.matchAll(/\]\(([^)\s]+)\)/g)) {
      if (/^(https?:|mailto:|#)/.test(target)) continue;
      if (target.includes("{{")) continue; // template placeholder (assets/)
      const path = resolve(dirname(file), decodeURI(target.split("#")[0]));
      if (!existsSync(path)) fail(file, `broken link "${target}"`);
    }
  }
}

const marketplaceFile = join(ROOT, ".claude-plugin", "marketplace.json");
const marketplace = readJson(marketplaceFile);
const readme = readFileSync(join(ROOT, "README.md"), "utf8");
const skillNames = [];

for (const entry of marketplace?.plugins ?? []) {
  if (typeof entry.source !== "string") continue; // remote sources are validated by the CLI
  const pluginDir = resolve(ROOT, entry.source);
  if (!existsSync(pluginDir) || !statSync(pluginDir).isDirectory()) {
    fail(marketplaceFile, `source "${entry.source}" does not exist`);
    continue;
  }
  if (!entry.description)
    fail(marketplaceFile, `plugin "${entry.name}" needs a description`);
  skillNames.push(...(checkPlugin(pluginDir, entry, marketplaceFile) ?? []));
}

const pluginsRoot = join(ROOT, "plugins");
for (const folder of existsSync(pluginsRoot) ? readdirSync(pluginsRoot) : []) {
  if (
    !(marketplace?.plugins ?? []).some(
      (entry) => entry.source === `./plugins/${folder}`,
    )
  ) {
    fail(
      pluginsRoot,
      `plugins/${folder} is not listed in .claude-plugin/marketplace.json`,
    );
  }
}
// Repo-internal skills (.agents/skills/): same frontmatter rules, not in the catalog.
const internalSkillsDir = join(ROOT, ".agents", "skills");
const internalSkills = existsSync(internalSkillsDir)
  ? readdirSync(internalSkillsDir).filter((name) =>
      existsSync(join(internalSkillsDir, name, "SKILL.md")),
    )
  : [];
for (const name of internalSkills)
  checkSkill(join(internalSkillsDir, name), { shipped: false });

for (const name of skillNames.filter(Boolean)) {
  if (!readme.includes(`[${name}]`))
    fail(join(ROOT, "README.md"), `skill "${name}" missing from the catalog`);
}
checkLinks(walk(ROOT));

// Invocation-mode rules (manual skills, Codex policy) from the create-or-update-skill validator.
const VALIDATOR = join(
  internalSkillsDir,
  "create-or-update-skill",
  "scripts",
  "validate_skill.js",
);
const skillsDirs = [
  ...(existsSync(pluginsRoot) ? readdirSync(pluginsRoot) : []).map((folder) =>
    join(pluginsRoot, folder, "skills"),
  ),
  ...(internalSkills.length > 0 ? [internalSkillsDir] : []),
];
for (const skillsDir of skillsDirs) {
  if (!existsSync(skillsDir)) continue;
  const run = spawnSync(process.execPath, [VALIDATOR, skillsDir], {
    encoding: "utf8",
  });
  if (run.status !== 0) fail(skillsDir, (run.stderr || run.stdout).trim());
}

if (errors.length > 0) {
  console.error(
    `❌ ${errors.length} rule violation(s):\n${errors.map((error) => `  - ${error}`).join("\n")}`,
  );
  process.exit(1);
}
console.log(
  `✅ Repository rules OK (${skillNames.length} shipped, ${internalSkills.length} internal skill(s)).`,
);
