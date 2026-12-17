#!/usr/bin/env bash
# Installs the create-presentation skill into ~/.agents/skills, plus ~/.claude/skills
# when Claude Code is detected.
#
#   curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/create-presentation/install.sh | bash
#   curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/create-presentation/install.sh | bash -s -- --project
#
# Advanced options are forwarded to the repository installer (--agent,
# --project, --ref, --list; see --help).
set -euo pipefail

PLUGIN="create-presentation"
# A piped script (curl | bash) has no file of its own: always download then.
HERE=""
if [[ -n "${BASH_SOURCE[0]:-}" && -f "${BASH_SOURCE[0]}" ]]; then
  HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
fi

if [[ -n "$HERE" && -f "$HERE/../../install.sh" ]]; then
  exec bash "$HERE/../../install.sh" --plugin "$PLUGIN" "$@"
fi
curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/install.sh | bash -s -- --plugin "$PLUGIN" "$@"
