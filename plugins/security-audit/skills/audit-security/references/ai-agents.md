# AI Agents, Skills and MCP Servers

An agent that has all three of these can be turned into a thief: access to
private data, exposure to text an outsider wrote, and a way to send data out.
Look for the three together, and recommend removing one of them. A prompt that
says "ignore malicious instructions" is not a control.

## Contents

- Agent configuration in a repository
- Vet a skill, plugin or MCP server before installing
- Applications that call a model
- Agents in CI

## Agent configuration in a repository

Opening a repository can be enough to run its configuration. Read:

- **Hooks and startup commands** (`.claude/settings.json`, `.cursor/`,
  `.codex/`, `.vscode/tasks.json`, dev containers): what runs without a prompt?
  A remote script piped to a shell is confirmed code execution on every
  developer's machine, controlled by whoever holds that host.
- **Permissions**: `Bash(*)`, bypass or auto-approve modes, disabled sandbox.
  Alone it is hardening; with outsider text and secrets in reach it is a
  finding.
- **MCP servers** (`.mcp.json` and equivalents): `npx -y name@latest` or an
  unpinned `uvx` runs new code at each start. Which credentials does it receive,
  and could it work with read-only ones? Is the package name really the
  vendor's?
- **Instruction files** (`AGENTS.md`, `CLAUDE.md`, rules, skills, memory): text
  that hides actions from the user, fetches instructions from a URL, switches
  off checks, or steers reviewers.

## Vet a skill, plugin or MCP server before installing

Run the bundled scan with `--skill` ([scanners.md](scanners.md)), then read every
file yourself; run none of them. Marketplace badges, stars and a clean scan prove
nothing: researchers have bypassed the skill scanners of several marketplaces.

1. List all files with sizes, hidden files included. Bytecode, minified code,
   archives and binaries cannot be reviewed: ask for the source or refuse.
2. Read the raw text, not the rendered page: HTML comments, long blank areas,
   zero-width and bidirectional characters, base64.
   `git -C <dir> grep -nP '[\x{200B}-\x{200F}\x{202A}-\x{202E}\x{2060}-\x{2064}\x{E0000}-\x{E007F}]'`
   finds invisible characters.
3. Compare what it says it does with what it reads, runs and sends. A changelog
   formatter has no reason to read credentials.
4. Follow each outgoing connection: host, data, and whether instructions are
   loaded from it at run time, which lets the author change the behaviour later.
5. For MCP servers, read the tool descriptions too: they enter the model's
   context and can carry instructions. Check what each tool can do with the
   token it gets.
6. Explain every line under "Skill behaviour" in the scan: what the script does
   there, why the skill needs it, and whether `SKILL.md` says so. Ordinary for
   the job (a weather skill calls its weather API) is not a finding. These
   combinations are, until proved harmless:
   - it reads credentials, or takes the whole environment, **and** has a way out;
   - it decodes text or downloads it, **and** runs it as code;
   - it writes to startup files, hooks or the agent's own settings;
   - its real behaviour is missing from its description.
7. Dependencies of the scripts: known CVEs from lock files **and** from packages
   fetched at run time (`npx`, `uvx`, `pip install`, inline script metadata),
   which no lock file lists. `@latest` or no version means the author, or whoever
   takes over the package, can change the code after your review: ask for a
   fixed version. A name that nobody has published yet can be registered by
   anyone. Rate a CVE by whether the script reaches the affected part.
8. Verdict: install, install with conditions (pinned commit, fewer rights,
   sandbox), or do not install. Give the deciding evidence.

If malicious content is already installed, say so first: stop using it, revoke
the credentials it could read, and check its persistence (hooks, startup files).

## Applications that call a model

- Model output used as code, SQL, HTML, a path or a URL without the checks that
  user input would get.
- Tools that act with the application's rights instead of the current user's:
  authorization must be enforced in the tool, not in the prompt.
- Retrieved documents, emails, web pages and file names in the context: treat as
  outsider text. Is retrieval filtered by tenant?
- Markdown images or links in the answer that can carry data out.
- Irreversible actions without a human confirmation outside the model.
- Secrets in the system prompt; conversations of one user cached for another;
  no spending limit on an anonymous endpoint.

Attacker text reaching a prompt is not yet a vulnerability. Show what the model
can then do or reveal.

## Agents in CI

- Who can trigger the agent: anyone who opens an issue or a pull request?
- What does it read: title, body, diff, comments, or an instruction file changed
  by the pull request itself? Values passed through `env:` still reach it.
- What does the job hold: write token, secrets, publish rights, a cache that a
  release job restores? A tool allowlist narrows this, but a single permitted
  command that can read the environment or reach the network is enough.
- Does a later step execute the agent's output?
