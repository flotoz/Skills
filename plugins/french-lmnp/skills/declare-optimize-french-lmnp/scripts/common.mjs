/** Shared helpers of the bundled scripts: input, numbers, dates, official URLs. */
import fs from "node:fs";

const DAY = 86400000;
export const MAX_CHECK_AGE_DAYS = 7;
export const CATEGORIES = [
  "long_term",
  "classified_tourist",
  "unclassified_tourist",
  "chambre_hotes",
  "managed_residence",
];
export const OWNERSHIPS = ["sole", "spouses_indivision", "indivision"];
const OFFICIAL_HOSTS = [
  "legifrance.gouv.fr",
  "impots.gouv.fr",
  "service-public.fr",
  "service-public.gouv.fr",
  "urssaf.fr",
  "economie.gouv.fr",
  "vie-publique.fr",
  "conseil-constitutionnel.fr",
  "assemblee-nationale.fr",
  "senat.fr",
];

export function flag(name) {
  const index = process.argv.indexOf(name);
  return index === -1 ? undefined : process.argv[index + 1];
}

export function readInput(help) {
  if (process.argv.includes("--help") || process.argv.includes("-h")) {
    process.stdout.write(help);
    process.exit(0);
  }
  const file = flag("--file");
  const text = file
    ? fs.readFileSync(file, "utf8")
    : (flag("--json") ?? fs.readFileSync(0, "utf8"));
  if (!text.trim())
    throw new Error("No JSON input. Use --file, --json or stdin (see --help).");
  return JSON.parse(text);
}

export function runMain(main) {
  try {
    process.stdout.write(`${JSON.stringify(main(), null, 2)}\n`);
  } catch (err) {
    process.stderr.write(`ERROR: ${err.message}\n`);
    process.exit(1);
  }
}

export const round2 = (n) => Math.round((n + Number.EPSILON) * 100) / 100;
export const isMissing = (v) => v === undefined || v === null;

export function reqNum(
  obj,
  key,
  { max = Infinity, min = 0, label = key } = {},
) {
  const v = obj?.[key];
  if (typeof v !== "number" || !Number.isFinite(v))
    throw new Error(`Missing or invalid number "${label}" (see --help).`);
  if (v < min || v > max)
    throw new Error(
      max === 1
        ? `"${label}" must be a decimal between 0 and 1 (0.30 for 30 %).`
        : `"${label}" must be at least ${min}.`,
    );
  return v;
}
export const optNum = (obj, key, fallback = 0, options) =>
  isMissing(obj?.[key]) ? fallback : reqNum(obj, key, options);

export function reqEnum(obj, key, allowed, fallback) {
  const v = isMissing(obj[key]) ? fallback : obj[key];
  if (!allowed.includes(v))
    throw new Error(`"${key}" must be one of ${allowed.join(", ")}.`);
  return v;
}

export function parseDay(value, label) {
  const time = Date.parse(`${value}T00:00:00Z`);
  if (
    !/^\d{4}-\d{2}-\d{2}$/.test(String(value)) ||
    Number.isNaN(time) ||
    new Date(time).toISOString().slice(0, 10) !== value
  )
    throw new Error(`"${label}" must be a valid date "YYYY-MM-DD".`);
  return time;
}

export const yearOf = (time) => new Date(time).getUTCFullYear();
export const jan1 = (year) => Date.UTC(year, 0, 1);
export const dec31 = (year) => Date.UTC(year, 11, 31);
/** Days from one date to another, both included. */
export const daysBetween = (from, to) =>
  Math.max(0, Math.round((to - from) / DAY) + 1);
/** Share of a 365-day year: the unit BOFiP uses to prorate. */
export const yearShare = (from, to) => Math.min(1, daysBetween(from, to) / 365);

/** Whole 12-month periods between two dates. */
export function fullYears(from, to) {
  const a = new Date(from);
  const b = new Date(to);
  const years = b.getUTCFullYear() - a.getUTCFullYear();
  const reached =
    b.getUTCMonth() > a.getUTCMonth() ||
    (b.getUTCMonth() === a.getUTCMonth() && b.getUTCDate() >= a.getUTCDate());
  return Math.max(0, reached ? years : years - 1);
}

export function checkAge(value, label) {
  const checkedOn = parseDay(value, label);
  const age = (Date.now() - checkedOn) / DAY;
  // One day of tolerance: the local date can be ahead of UTC.
  if (age < -1) throw new Error(`${label} is in the future.`);
  if (age > MAX_CHECK_AGE_DAYS + 1)
    throw new Error(
      `${label} is older than ${MAX_CHECK_AGE_DAYS} days: check the law again.`,
    );
  return checkedOn;
}

export function requireOfficialUrl(value, label) {
  let url;
  try {
    url = new URL(value);
  } catch {
    throw new Error(`${label} needs an official source URL.`);
  }
  const official = OFFICIAL_HOSTS.some(
    (host) => url.hostname === host || url.hostname.endsWith(`.${host}`),
  );
  if (url.protocol !== "https:" || !official)
    throw new Error(
      `${label}: "${value}" is not an official source (${OFFICIAL_HOSTS.join(", ")}).`,
    );
  return url;
}
