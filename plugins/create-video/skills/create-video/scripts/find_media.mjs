import { realpathSync } from "node:fs";
import { pathToFileURL } from "node:url";

const AGENT = "create-video-skill (media search)";
const TIMEOUT_MS = 20000;
const USAGE =
  "Usage: node find_media.mjs <words> [--type video|image|audio] [--source name,name] [--limit 5]";

const text = (html) =>
  String(html ?? "")
    .replace(/<[^>]*>/g, "")
    .replace(/\s+/g, " ")
    .trim();

// What the user must do, from the licence name. Unknown means: do not assume.
export function duty(licence) {
  const name = String(licence ?? "").toLowerCase();
  if (/\bn[cd]\b|noncommercial|noderiv/.test(name)) {
    return "AVOID: no commercial use or no edits";
  }
  if (/\bsa\b|sharealike/.test(name)) {
    return "credit + share-alike: ask before using";
  }
  if (/\bcc0\b|public ?domain|\bpdm?\b|publicdomain/.test(name)) {
    return "free, credit optional";
  }
  if (/pexels|pixabay/.test(name)) {
    return "free, no resale as is";
  }
  if (/\bby\b|attribution/.test(name)) {
    return "credit required";
  }
  return "CHECK the page";
}

const wait = (ms) => new Promise((done) => setTimeout(done, ms));

// A busy library answers 429, or 200 with an error inside: never read that as "nothing found".
async function getJson(url, headers = {}, pauses = [1500, 4000]) {
  const response = await fetch(url, {
    headers: { "User-Agent": AGENT, ...headers },
    signal: AbortSignal.timeout(TIMEOUT_MS),
  });
  const data = response.ok ? await response.json() : {};
  const problem = response.ok
    ? data.error && (data.error.code ?? "error in the answer")
    : `HTTP ${response.status}`;
  if (!problem) {
    return data;
  }
  const busy = /429|503|busy|ratelimited|maxlag/.test(problem);
  if (busy && pauses.length > 0) {
    await wait(pauses[0]);
    return getJson(url, headers, pauses.slice(1));
  }
  throw new Error(busy ? `${problem}, try again in a minute` : problem);
}

const query = (base, values) => `${base}?${new URLSearchParams(values)}`;

export const SOURCES = {
  commons: {
    types: ["video", "image", "audio"],
    async search(words, type, limit) {
      const kind = type === "image" ? "bitmap" : type;
      const data = await getJson(
        query("https://commons.wikimedia.org/w/api.php", {
          action: "query",
          format: "json",
          generator: "search",
          gsrsearch: `filetype:${kind} ${words}`,
          gsrnamespace: 6,
          gsrlimit: limit,
          prop: "imageinfo",
          iiprop: "url|size|extmetadata",
          iiextmetadatafilter: "LicenseShortName|Artist",
        }),
      );
      return Object.values(data.query?.pages ?? {}).map((page) => {
        const [file] = page.imageinfo;
        return {
          title: page.title.replace(/^File:/, ""),
          author: text(file.extmetadata?.Artist?.value),
          licence: file.extmetadata?.LicenseShortName?.value,
          size: file.width ? `${file.width}x${file.height}` : undefined,
          seconds: file.duration,
          page: file.descriptionurl,
        };
      });
    },
  },
  nasa: {
    types: ["video", "image", "audio"],
    async search(words, type, limit) {
      const data = await getJson(
        query("https://images-api.nasa.gov/search", {
          q: words,
          media_type: type,
          page_size: limit,
        }),
      );
      return data.collection.items.map(({ data: [item] }) => ({
        title: item.title,
        author: item.photographer ?? item.secondary_creator ?? item.center,
        licence: "NASA media guidelines",
        page: `https://images.nasa.gov/details/${encodeURIComponent(item.nasa_id)}`,
      }));
    },
  },
  archive: {
    claimed: true, // licences typed by the uploader, often wrong for films
    types: ["video", "audio"],
    async search(words, type, limit) {
      const kind = type === "video" ? "movies" : "audio";
      const params = new URLSearchParams({
        q: `(title:(${words}) OR subject:(${words})) AND mediatype:${kind} AND licenseurl:* AND NOT licenseurl:(*nc* OR *nd*)`,
        rows: limit,
        output: "json",
      });
      for (const field of ["identifier", "title", "creator", "licenseurl"]) {
        params.append("fl[]", field);
      }
      const data = await getJson(
        `https://archive.org/advancedsearch.php?${params}`,
      );
      return data.response.docs.map((item) => ({
        title: item.title,
        author: [item.creator ?? []].flat().join(", "),
        licence: item.licenseurl
          ?.replace(/^https?:\/\/creativecommons\.org\//, "")
          .replace(/^licenses\//, "CC ")
          .replaceAll("/", " ")
          .trim(),
        page: `https://archive.org/details/${item.identifier}`,
      }));
    },
  },
  openverse: {
    types: ["image", "audio"],
    async search(words, type, limit) {
      const path = type === "image" ? "images" : "audio";
      const data = await getJson(
        query(`https://api.openverse.org/v1/${path}/`, {
          q: words,
          page_size: limit,
          license_type: "commercial,modification",
        }),
      );
      return data.results.map((item) => ({
        title: item.title,
        author: item.creator,
        licence: /^(cc0|pdm)$/.test(item.license)
          ? item.license
          : `CC ${item.license} ${item.license_version}`,
        seconds: item.duration ? item.duration / 1000 : undefined,
        page: item.foreign_landing_url,
      }));
    },
  },
  pexels: {
    types: ["video", "image"],
    key: "PEXELS_API_KEY",
    async search(words, type, limit) {
      const path = type === "video" ? "videos/search" : "search";
      const data = await getJson(
        query(`https://api.pexels.com/v1/${path}`, {
          query: words,
          per_page: limit,
        }),
        { Authorization: process.env.PEXELS_API_KEY },
      );
      return (data.videos ?? data.photos).map((item) => ({
        title: item.alt || `Pexels ${item.id}`,
        author: item.photographer ?? item.user?.name,
        licence: "Pexels licence",
        size: `${item.width}x${item.height}`,
        seconds: item.duration,
        page: item.url,
      }));
    },
  },
  pixabay: {
    types: ["video", "image"],
    key: "PIXABAY_API_KEY",
    async search(words, type, limit) {
      const path = type === "video" ? "api/videos/" : "api/";
      const data = await getJson(
        query(`https://pixabay.com/${path}`, {
          key: process.env.PIXABAY_API_KEY,
          q: words,
          safesearch: true,
          per_page: Math.max(3, limit),
        }),
      );
      return data.hits.slice(0, limit).map((item) => ({
        title: item.tags,
        author: item.user,
        licence: "Pixabay content licence",
        seconds: item.duration,
        page: item.pageURL,
      }));
    },
  },
};

export function parseArgs(argv) {
  const options = { type: "video", limit: 5, words: [] };
  for (let i = 0; i < argv.length; i += 1) {
    const flag = /^--(type|source|limit)$/.exec(argv[i])?.[1];
    if (flag) {
      i += 1;
      options[flag] = argv[i];
    } else if (argv[i].startsWith("--")) {
      return undefined;
    } else {
      options.words.push(argv[i]);
    }
  }
  const limit = Number(options.limit);
  const names = options.source?.split(",") ?? Object.keys(SOURCES);
  const valid =
    options.words.length > 0 &&
    ["video", "image", "audio"].includes(options.type) &&
    Number.isInteger(limit) &&
    limit >= 1 &&
    limit <= 20 &&
    names.every((name) => SOURCES[name]);
  return valid
    ? { ...options, limit, names, words: options.words.join(" ") }
    : undefined;
}

export async function runCli(argv) {
  const options = parseArgs(argv);
  if (!options) {
    console.error(USAGE);
    console.error(`Sources: ${Object.keys(SOURCES).join(", ")}`);
    return 1;
  }
  const { words, type, limit, names } = options;
  const answers = await Promise.all(
    names.map(async (name) => {
      const source = SOURCES[name];
      if (!source.types.includes(type)) {
        return { name, note: `no ${type} here` };
      }
      if (source.key && !process.env[source.key]) {
        return { name, note: `skipped, set ${source.key} to search it` };
      }
      try {
        return { name, items: await source.search(words, type, limit) };
      } catch (error) {
        // Never print the address: it can hold a key.
        return { name, failed: true, note: `failed: ${error.message}` };
      }
    }),
  );
  for (const { name, items, note } of answers) {
    const claimed = SOURCES[name].claimed ? "uploader's claim, verify: " : "";
    console.log(`\n## ${name}${note ? `: ${note}` : ` (${items.length})`}`);
    for (const item of items ?? []) {
      const size = [item.size, item.seconds && `${Math.round(item.seconds)}s`];
      console.log(
        `- ${text(item.title).slice(0, 90)} | ${text(item.author).slice(0, 60) || "author unknown"} | ${size.filter(Boolean).join(" ") || "-"}\n  ${item.licence ?? "no licence given"} -> ${claimed}${duty(item.licence)}\n  ${item.page}`,
      );
    }
  }
  const searched = answers.filter((a) => a.items || a.failed);
  return searched.length > 0 && searched.every((a) => a.failed) ? 1 : 0;
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
) {
  process.exitCode = await runCli(process.argv.slice(2));
}
