#!/usr/bin/env node
// Looks DOIs up in Crossref (which includes the Retraction Watch data) and
// OpenAlex, and prints what each paper is and whether it was retracted,
// corrected or questioned. Sends nothing but the DOI.
//
//   node check-doi.mjs <doi> [<doi> ...] [--json]
//
// Exit code: 0 when every DOI was looked up, 1 when a lookup failed, 2 on bad usage.
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

const RETRACTED = /^(partial_)?(retraction|withdrawal|removal)$/;
// Publishers mark the title "RETRACTED: …", "[Retracted] …", "Retracted Article: …",
// "RETRACTED ARTICLE …", or replace it with "Retracted".
const RETRACTED_TITLES = [
  /^\W*(retracted|withdrawn)(\s+(article|paper|chapter))?\s*([:\])]|\.?\s*$)/i,
  /^\W*(RETRACTED|WITHDRAWN)\b/,
];
const TIMEOUT = 20_000;

// Browsers copy "<" as "%3C"; a malformed escape is left as it is.
function decode(path) {
  try {
    return decodeURIComponent(path);
  } catch {
    return path;
  }
}

export function normalizeDoi(text) {
  const bare = text.trim().replace(/^doi[:\s]\s*/i, "");
  const path = bare.replace(/^(https?:\/\/)?((dx|www)\.)?doi\.org\//i, "");
  // Only a URL has escapes, a query or a fragment: a bare DOI may hold "%", "?" or "#".
  const doi = (
    path === bare ? bare : decode(path.replace(/[?#].*$/, ""))
  ).replace(/[.,;]+$/, "");
  return /^10\.\d{4,9}\/\S+$/.test(doi) ? doi : null;
}

// null: the index does not know this DOI.
async function get(url, fetcher) {
  const response = await fetcher(url, { signal: AbortSignal.timeout(TIMEOUT) });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
}

const day = (update) =>
  update.updated?.["date-time"]?.slice(0, 10) ?? "date unknown";

export async function checkDoi(doi, fetcher = fetch) {
  const path = encodeURIComponent(doi);
  const [crossref, openalex] = await Promise.allSettled([
    get(`https://api.crossref.org/works/${path}`, fetcher),
    get(`https://api.openalex.org/works/doi:${path}`, fetcher),
  ]);
  const work = crossref.value?.message;
  const other = openalex.value;
  const errors = [
    ["Crossref", crossref],
    ["OpenAlex", openalex],
  ]
    .filter(([, result]) => result.status === "rejected")
    .map(([name, { reason }]) => `${name}: ${reason.message}`);

  if (!work && !other)
    return {
      doi,
      status: errors.length ? "CHECK FAILED" : "NOT FOUND",
      errors,
    };

  const title = work?.title?.[0] ?? other?.title ?? "unknown";
  const notices = (work?.["updated-by"] ?? []).map((update) => ({
    type: update.type,
    date: day(update),
    doi: update.DOI,
  }));
  const has = (test) =>
    notices.some(({ type }) =>
      test(String(type).toLowerCase().replaceAll("-", "_")),
    );
  let status = "NO NOTICE FOUND";
  if (
    has((type) => RETRACTED.test(type)) ||
    other?.is_retracted ||
    RETRACTED_TITLES.some((marker) => marker.test(title))
  )
    status = "RETRACTED";
  // One index alone cannot rule a retraction out.
  else if (errors.length) status = "CHECK FAILED";
  else if (has((type) => type === "expression_of_concern")) status = "CONCERN";
  else if (notices.length) status = "CORRECTED";

  return {
    doi,
    status,
    title,
    authors: work?.author
      ? work.author.map(({ family, name }) => family ?? name)
      : (other?.authorships ?? []).map(({ author }) => author.display_name),
    journal:
      work?.["container-title"]?.[0] ??
      other?.primary_location?.source?.display_name ??
      "unknown",
    year:
      work?.issued?.["date-parts"]?.[0]?.[0] ??
      other?.publication_year ??
      "unknown",
    type: work?.type ?? other?.type ?? "unknown",
    notices,
    noticeAbout: (work?.["update-to"] ?? []).map(({ type, DOI }) => ({
      type,
      doi: DOI,
    })),
    errors,
  };
}

export function format(result) {
  const lines = [`${result.doi}: ${result.status}`];
  if (result.title) {
    const { authors } = result;
    const names =
      authors.slice(0, 3).join(", ") + (authors.length > 3 ? " et al." : "");
    lines.push(
      `  Title: ${result.title}`,
      `  Authors: ${names || "unknown"}`,
      `  Published: ${result.journal}, ${result.year} (${result.type})`,
    );
    for (const { type, date, doi } of result.notices)
      lines.push(`  Notice: ${type}, ${date}, https://doi.org/${doi}`);
    for (const { type, doi } of result.noticeAbout)
      lines.push(`  This DOI is itself a ${type} notice about ${doi}`);
  }
  for (const error of result.errors) lines.push(`  Error: ${error}`);
  return lines.join("\n");
}

async function main(args) {
  const json = args.includes("--json");
  const inputs = args.filter((arg) => arg !== "--json");
  const dois = inputs.map(normalizeDoi);
  const bad = inputs.filter((_, index) => !dois[index]);
  if (!inputs.length || bad.length) {
    if (bad.length) console.error(`Not a DOI: ${bad.join(", ")}`);
    console.error("Usage: node check-doi.mjs <doi> [<doi> ...] [--json]");
    return 2;
  }
  const results = [];
  for (const doi of new Set(dois)) results.push(await checkDoi(doi));
  console.log(
    json ? JSON.stringify(results, null, 2) : results.map(format).join("\n\n"),
  );
  return results.some(({ errors }) => errors.length) ? 1 : 0;
}

if (
  process.argv[1] &&
  realpathSync(process.argv[1]) === realpathSync(fileURLToPath(import.meta.url))
)
  process.exitCode = await main(process.argv.slice(2));
