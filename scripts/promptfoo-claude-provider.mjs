// Promptfoo custom provider that runs a skill through the local `claude -p` CLI
// in an isolated temporary directory, with optional codebase and mock-MCP fixtures.
import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { basename, dirname, join, resolve } from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

export default class ClaudeSkillProvider {
  constructor(options = {}) {
    this.config = options.config ?? {};
  }

  id() {
    return this.config.id ?? "claude-skill";
  }

  async callApi(prompt, context = {}) {
    const vars = context.vars ?? {};
    const skillDir = resolve(ROOT, this.config.skillDir);
    const skillName = basename(skillDir);
    const work = mkdtempSync(join(tmpdir(), `skill-eval-${skillName}-`));

    try {
      const targetSkill = join(work, ".claude", "skills", skillName);
      mkdirSync(dirname(targetSkill), { recursive: true });
      cpSync(skillDir, targetSkill, { recursive: true });

      if (vars.fixtureDir) {
        cpSync(resolve(ROOT, vars.fixtureDir), work, { recursive: true });
      }

      const args = ["-p", prompt, "--strict-mcp-config"];
      if (vars.mcpScript && vars.mcpFixture) {
        const mcpConfig = {
          mcpServers: {
            [vars.mcpName ?? "mock"]: {
              command: process.execPath,
              args: [
                resolve(ROOT, vars.mcpScript),
                resolve(ROOT, vars.mcpFixture),
              ],
            },
          },
        };
        const mcpFile = join(work, "mcp.json");
        writeFileSync(mcpFile, JSON.stringify(mcpConfig, null, 2));
        args.push("--mcp-config", mcpFile);
      }

      if (this.config.allowedTools) {
        args.push("--allowedTools", this.config.allowedTools);
      }
      if (this.config.maxTurns) {
        args.push("--max-turns", String(this.config.maxTurns));
      }

      const claudeBin = process.env.CLAUDE_BIN || "claude";
      const run = spawnSync(claudeBin, args, {
        cwd: work,
        encoding: "utf8",
        shell: process.platform === "win32",
        timeout: (this.config.timeoutSeconds ?? 180) * 1000,
      });

      if (run.error) return { error: run.error.message };
      if (run.status !== 0) {
        return {
          error: (run.stderr || run.stdout || `exit ${run.status}`).trim(),
        };
      }
      return { output: (run.stdout ?? "").trim() };
    } finally {
      if (existsSync(work)) rmSync(work, { recursive: true, force: true });
    }
  }
}
