#!/usr/bin/env bash
# Lint the illustrations of a Markdown (or .mmd) file (colours, accessibility,
# embedded SVGs), then render each Mermaid diagram on the GitHub light and dark
# backgrounds, with the settings GitHub renders with (its viewscreen
# mermaidMarkdown bundle, mirrored in github-mermaid-config.json) and the
# mermaid-cli pinned in the skill's .mise.toml and mise.lock (its Mermaid can be
# newer than GitHub's), so
# the drawing can be inspected before hand-over. A flowchart or state diagram
# taller than one screen and much taller than wide fails, and so does a flowchart
# edge that bends more than twice.
# Usage: render.sh <file.md|file.mmd> [output-dir]
set -euo pipefail

LIGHT_BACKGROUND="#ffffff"
DARK_BACKGROUND="#0d1117"
MAX_HEIGHT_TO_WIDTH_TENTHS=15
MAX_SCREEN_HEIGHT_PX=900
SCALE=2

input="${1:?usage: render.sh <file.md|file.mmd> [output-dir]}"
output_dir="${2:-$(mktemp -d "${TMPDIR:-/tmp}/illustrate-it.XXXXXX")}"
mkdir -p "${output_dir}"
output_dir="$(cd "${output_dir}" && pwd)"

base="$(basename "${input%.*}")"

case "${input}" in
  *.mmd)
    cp "${input}" "${output_dir}/${base}-1.mmd"
    ;;
  *.md)
    awk -v dir="${output_dir}" -v base="${base}" '
      /^[[:space:]]*```mermaid[[:space:]]*$/ { n++; inside = 1; file = dir "/" base "-" n ".mmd"; next }
      inside && /^[[:space:]]*```[[:space:]]*$/ { inside = 0; close(file); next }
      inside { print > file }
    ' "${input}"
    ;;
  *)
    echo "Unsupported file: ${input} (expected .md or .mmd)" >&2
    exit 2
    ;;
esac

shopt -s nullglob
diagrams=("${output_dir}/${base}"-*.mmd)
if [[ "${#diagrams[@]}" -eq 0 ]]; then
  echo "No mermaid block found in ${input}" >&2
  exit 1
fi

script_dir="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
mermaid_cli=(mise exec -C "${script_dir}/.." npm:@mermaid-js/mermaid-cli -- mmdc
  --quiet --scale "${SCALE}" --configFile "${script_dir}/github-mermaid-config.json")

failures=0
if ! node "${script_dir}/check-illustration.mjs" "${input}"; then
  failures=$((failures + 1))
fi

for diagram in "${diagrams[@]}"; do
  name="${diagram%.mmd}"
  if "${mermaid_cli[@]}" --input "${diagram}" --output "${name}-light.png" \
      --theme default --backgroundColor "${LIGHT_BACKGROUND}" 2>"${name}.log" \
    && "${mermaid_cli[@]}" --input "${diagram}" --output "${name}-dark.png" \
      --theme dark --backgroundColor "${DARK_BACKGROUND}" 2>>"${name}.log"; then
    echo "OK    ${name}-light.png"
    echo "OK    ${name}-dark.png"
    type="$(awk 'NR == 1 && /^---/ { front = 1; next } front { if (/^---/) front = 0; next } NF && !/^[[:space:]]*%%/ { print $1; exit }' "${diagram}")"
    size="$(node -e 'const b = require("fs").readFileSync(process.argv[1]); console.log(b.readUInt32BE(16), b.readUInt32BE(20))' "${name}-light.png")"
    read -r width height <<<"${size}"
    if [[ "${type}" =~ ^(flowchart|graph|stateDiagram) ]] && (( height * 10 > width * MAX_HEIGHT_TO_WIDTH_TENTHS && height > MAX_SCREEN_HEIGHT_PX * SCALE )); then
      failures=$((failures + 1))
      echo "TALL  ${name}: $((height / SCALE)) px tall, more than one screen and ${MAX_HEIGHT_TO_WIDTH_TENTHS}/10 of its width: flip it to LR, group a gate chain, or split it" >&2
    fi
    if [[ "${type}" =~ ^(flowchart|graph) ]]; then
      if "${mermaid_cli[@]}" --input "${diagram}" --output "${name}.svg" --theme default 2>>"${name}.log"; then
        if ! node "${script_dir}/edge-bends.mjs" "${name}.svg"; then
          failures=$((failures + 1))
        fi
      else
        failures=$((failures + 1))
        echo "FAIL  ${diagram} (svg)" >&2
        grep -m 3 -E 'Error|Expecting|^\.\.\.|\^' "${name}.log" >&2 || true
      fi
    fi
  else
    failures=$((failures + 1))
    echo "FAIL  ${diagram}" >&2
    grep -m 3 -E 'Error|Expecting|^\.\.\.|\^' "${name}.log" >&2 || true
  fi
done

if [[ "${failures}" -gt 0 ]]; then
  echo "${failures} problem(s) in ${input}: fix the colours or the syntax above" >&2
  exit 1
fi
