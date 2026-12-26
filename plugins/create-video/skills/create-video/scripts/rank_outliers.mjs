// Ranks videos against the usual result of their own account, then says which
// pattern is more frequent among the outliers than among the ordinary videos.
// Reads a CSV that the user exported, or that was filled in by hand. No network.
import { readFileSync, realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";

const MIN_AGE_DAYS = 7; // a younger video still gains views
const MIN_BASELINE = 10; // other videos of the same account and format
const MIN_ORDINARY = 6; // ordinary videos with a pattern, two for each account
const PAID = new Set([
  "yes",
  "y",
  "true",
  "1",
  "x",
  "oui",
  "paid",
  "sponsored",
]);
const NOT_PAID = new Set(["", "no", "n", "false", "0", "non", "organic"]);
const DEFAULT_RATIO = 3;
const MIN_ACCOUNTS = 3; // a pattern of one account is that account's habit
const MIN_LIFT = 2; // times more frequent among the outliers
const SAME_MOMENT_DAYS = 7;
const DAY_MS = 86400000;
const USAGE =
  "Usage: node rank_outliers.mjs <videos.csv> [--min 3] [--today YYYY-MM-DD]\n" +
  "Columns: account, views, published (YYYY-MM-DD), and optionally format, url, paid (yes/no), pattern";

export function parseCsv(text) {
  const source = text.replace(/^\uFEFF/, "");
  const head = source.split(/\r?\n/, 1)[0];
  const separator = ["\t", ";"].find((mark) => head.includes(mark)) ?? ",";
  const rows = [];
  let row = [];
  let cell = "";
  let quoted = false;
  const endCell = () => {
    row.push(cell.trim());
    cell = "";
  };
  const endRow = () => {
    endCell();
    if (row.some((value) => value !== "")) rows.push(row);
    row = [];
  };
  for (let i = 0; i < source.length; i += 1) {
    const char = source[i];
    if (quoted && char === '"' && source[i + 1] === '"') {
      cell += char;
      i += 1;
    } else if (char === '"') quoted = !quoted;
    else if (!quoted && char === separator) endCell();
    else if (!quoted && char === "\n") endRow();
    else cell += char;
  }
  endRow();
  const names = (rows.shift() ?? []).map((name) => name.toLowerCase());
  for (const name of ["account", "views", "published"])
    if (!names.includes(name))
      throw new Error(`missing column "${name}"\n${USAGE}`);
  return rows.map((values, index) => ({
    line: index + 2,
    ...Object.fromEntries(names.map((name, i) => [name, values[i] ?? ""])),
  }));
}

// "12 500", "12,500", "1.2M", "1,2 M" or "850K", as the platforms show them.
export function parseViews(text) {
  const [, digits, unit] =
    /^([\d.,\s]+)([kmb]?)$/i.exec(text.trim().replace(/[\s_]/g, "")) ?? [];
  if (!digits) return NaN;
  const scale = { k: 1e3, m: 1e6, b: 1e9 }[unit.toLowerCase()];
  return scale
    ? Math.round(Number(digits.replace(",", ".")) * scale)
    : /^\d+$|^\d{1,3}([.,]\d{3})+$/.test(digits)
      ? Number(digits.replace(/[.,]/g, ""))
      : NaN;
}

const median = (values) => {
  const sorted = [...values].sort((a, b) => a - b);
  const half = sorted.length >> 1;
  return sorted.length % 2
    ? sorted[half]
    : (sorted[half - 1] + sorted[half]) / 2;
};

// "Map", "map " and "MAP" are one name; the first spelling is the one shown.
function sameNames(videos) {
  const first = new Map();
  const name = (field, text = "") => {
    const shown = text.trim().replace(/\s+/g, " ");
    const key = `${field}:${shown.toLowerCase()}`;
    if (!first.has(key)) first.set(key, shown);
    return first.get(key);
  };
  return videos.map((video) => ({
    ...video,
    account: name("account", video.account),
    format: name("format", video.format),
    pattern: name("pattern", video.pattern),
  }));
}

export function rankOutliers(videos, { min = DEFAULT_RATIO, today }) {
  const now = Date.parse(today);
  const skipped = { young: 0, paid: 0, baseline: new Map() };
  const groups = new Map();
  for (const video of sameNames(videos)) {
    const views = parseViews(video.views);
    const published = /^\d{4}-\d{2}-\d{2}$/.test(video.published)
      ? Date.parse(video.published)
      : NaN;
    if (!Number.isFinite(views) || !Number.isFinite(published))
      throw new Error(
        `line ${video.line}: views or published date not understood ("${video.views}", "${video.published}")`,
      );
    const paid = (video.paid ?? "").trim().toLowerCase();
    if (!PAID.has(paid) && !NOT_PAID.has(paid))
      throw new Error(
        `line ${video.line}: paid must be yes or no, not "${video.paid}"`,
      );
    if (PAID.has(paid)) {
      skipped.paid += 1;
      continue;
    }
    if (now - published < MIN_AGE_DAYS * DAY_MS) {
      skipped.young += 1;
      continue;
    }
    const key = `${video.account} (${video.format || "all formats"})`;
    if (!groups.has(key)) groups.set(key, []);
    groups.get(key).push({ ...video, views });
  }
  const scored = [];
  for (const [key, group] of groups) {
    if (group.length <= MIN_BASELINE) {
      skipped.baseline.set(key, group.length);
      continue;
    }
    for (const video of group) {
      const usual = median(
        group.filter((other) => other !== video).map((other) => other.views),
      );
      scored.push({ ...video, usual, ratio: video.views / Math.max(1, usual) });
    }
  }
  scored.sort((a, b) => b.ratio - a.ratio);
  const outliers = scored.filter((video) => video.ratio >= min);
  return { scored, outliers, skipped, patterns: findPatterns(scored, min) };
}

function findPatterns(scored, min) {
  const tagged = scored.filter((video) => video.pattern);
  const high = tagged.filter((video) => video.ratio >= min);
  const usual = tagged.filter((video) => video.ratio < min);
  const share = (list, name) =>
    list.length
      ? list.filter((video) => video.pattern === name).length / list.length
      : 0;
  return {
    compared: usual.length,
    unnamed: scored.filter((video) => !video.pattern && video.ratio < min)
      .length,
    list: [...new Set(high.map((video) => video.pattern))]
      .map((name) => {
        const mine = high.filter((video) => video.pattern === name);
        const accounts = new Set(mine.map((video) => video.account)).size;
        const [among, elsewhere] = [share(high, name), share(usual, name)];
        const dates = mine.map((video) => Date.parse(video.published));
        return {
          name,
          videos: mine.length,
          accounts,
          among,
          elsewhere,
          sameMoment:
            mine.length > 1 &&
            Math.max(...dates) - Math.min(...dates) < SAME_MOMENT_DAYS * DAY_MS,
          keep:
            usual.length >= MIN_ORDINARY &&
            accounts >= MIN_ACCOUNTS &&
            among >= elsewhere * MIN_LIFT,
        };
      })
      .sort(
        (a, b) =>
          b.keep - a.keep ||
          b.among - b.elsewhere - (a.among - a.elsewhere) ||
          b.videos - a.videos,
      ),
  };
}

export function runCli(argv) {
  try {
    const args = [...argv];
    if (args.includes("--help")) {
      console.log(USAGE);
      return 0;
    }
    const take = (flag) => {
      const at = args.indexOf(flag);
      return at < 0 ? undefined : (args.splice(at, 2)[1] ?? "");
    };
    const min = Number(take("--min") ?? DEFAULT_RATIO);
    const today = take("--today") ?? new Date().toISOString().slice(0, 10);
    if (
      args.length !== 1 ||
      !(min > 1) ||
      !/^\d{4}-\d{2}-\d{2}$/.test(today) ||
      Number.isNaN(Date.parse(today))
    )
      throw new Error(USAGE);
    const videos = parseCsv(readFileSync(args[0], "utf8"));
    const { scored, outliers, skipped, patterns } = rankOutliers(videos, {
      min,
      today,
    });
    const percent = (part) => `${Math.round(part * 100)} %`;
    console.log(
      `DATA  ${scored.length} video(s) scored on ${today}, ${outliers.length} at ${min}x or more`,
    );
    for (const { ratio, account, views, usual, pattern, url, line } of outliers)
      console.log(
        `${`${ratio.toFixed(1)}x`.padEnd(6)}${account}  ${views} views, usual ${Math.round(usual)}  ${pattern || "no pattern noted"}  ${url || `line ${line}`}`,
      );
    for (const {
      name,
      videos,
      accounts,
      among,
      elsewhere,
      keep,
    } of patterns.list)
      console.log(
        `${keep ? "KEEP " : "WEAK "} "${name}": ${videos} outlier(s), ${accounts} account(s), ${percent(among)} of the outliers against ${patterns.compared ? percent(elsewhere) : "?"} of the ordinary videos`,
      );
    if (patterns.list.length)
      console.log(
        `NOTE  compared with ${patterns.compared} ordinary video(s) that have a pattern, ${patterns.unnamed} have none` +
          (patterns.compared < MIN_ORDINARY
            ? `: ${MIN_ORDINARY} needed before anything is kept`
            : ""),
      );
    for (const { name } of patterns.list.filter((one) => one.sameMoment))
      console.log(
        `NOTE  "${name}": its outliers date from the same week, an event may explain them`,
      );
    if (videos[0] && !("paid" in videos[0]))
      console.log(
        "NOTE  no paid column: a promoted video may be among the outliers",
      );
    if (skipped.young)
      console.log(
        `SKIP  ${skipped.young} video(s) younger than ${MIN_AGE_DAYS} days`,
      );
    if (skipped.paid) console.log(`SKIP  ${skipped.paid} paid video(s)`);
    for (const [key, size] of skipped.baseline)
      console.log(
        `SKIP  ${key}: ${size} video(s), ${MIN_BASELINE + 1} needed for a usual result`,
      );
    return 0;
  } catch (error) {
    console.error(error.message);
    return 1;
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
) {
  process.exitCode = runCli(process.argv.slice(2));
}
