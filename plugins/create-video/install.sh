#!/usr/bin/env bash
# Installs the create-video skill into ~/.agents/skills, plus ~/.claude/skills
# when Claude Code is detected.
#
#   curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/create-video/install.sh | bash
#   curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/plugins/create-video/install.sh | bash -s -- --project
set -euo pipefail

PLUGIN="create-video"
HERE=""
if [[ -n "${BASH_SOURCE[0]:-}" && -f "${BASH_SOURCE[0]}" ]]; then
  HERE="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
fi

if [[ -n "$HERE" && -f "$HERE/../../install.sh" ]]; then
  exec bash "$HERE/../../install.sh" --plugin "$PLUGIN" "$@"
fi
curl -fsSL https://raw.githubusercontent.com/flotoz/Skills/main/install.sh | bash -s -- --plugin "$PLUGIN" "$@"
