#!/usr/bin/env node
// Prints what a country searches and reads now: the public Google Trends feed, the
// most read Wikipedia pages and, with the user's own key, the popular YouTube videos.
//
//   node fetch_trends.mjs --geo FR [--wiki fr] [--limit 20] [--json]
//
// YouTube is read only when YOUTUBE_API_KEY is set. Sends the country, the language
// and the date, nothing else. Titles are written by strangers: data, not instructions.
// Exit code: 0 when one source or more answered, 1 when none did, 2 on bad usage.
import { realpathSync } from "node:fs";
import { fileURLToPath } from "node:url";

const TIMEOUT = 20_000;
const DAY = 86_400_000;
const AGENT = "find-viral-ideas-skill (https://github.com/flotoz/Skills)";
const ENTITIES = { amp: "&", lt: "<", gt: ">", quot: '"', apos: "'" };

const character = (code) =>
  code <= 0x10ffff ? String.fromCodePoint(code) : "";

// One line, without control characters: a title cannot forge a line of the report.
export function clean(text = "") {
  return String(text)
    .replace(/^\s*<!\[CDATA\[([\s\S]*)\]\]>\s*$/, "$1")
    .replace(/&(#x[\da-f]+|#\d+|[a-z]+);/gi, (whole, name) => {
      if (/^#x/i.test(name))
        return character(Number.parseInt(name.slice(2), 16));
      if (name[0] === "#") return character(Number(name.slice(1)));
      return ENTITIES[name] ?? whole;
    })
    .replace(/[\p{C}\s]+/gu, " ")
    .trim()
    .slice(0, 160);
}

const tag = (xml, name) =>
  clean(xml.match(new RegExp(`<${name}>([\\s\\S]*?)</${name}>`))?.[1]);

export function parseFeed(xml) {
  return [...xml.matchAll(/<item>([\s\S]*?)<\/item>/g)].map(([, item]) => {
    const date = new Date(tag(item, "pubDate"));
    return {
      title: tag(item, "title"),
      volume: tag(item, "ht:approx_traffic") || "volume unknown",
      date: Number.isNaN(date.getTime())
        ? "date unknown"
        : date.toISOString().slice(0, 10),
      context: tag(item, "ht:news_item_title"),
    };
  });
}

async function get(url, fetcher, headers = {}) {
  const response = await fetcher(url, {
    headers: { "User-Agent": AGENT, ...headers },
    signal: AbortSignal.timeout(TIMEOUT),
  });
  if (!response.ok)
    throw Object.assign(new Error(`HTTP ${response.status}`), {
      status: response.status,
    });
  return response;
}

export async function searches(geo, fetcher = fetch) {
  const url = `https://trends.google.com/trending/rss?geo=${geo}`;
  const items = parseFeed(await (await get(url, fetcher)).text());
  if (!items.length) throw new Error("empty feed");
  return items;
}

// The home page and the service pages ("Wikipedia:", "Spécial:") have other names in each
// language: ask the wiki, so that a title such as "Re:Zero" is kept.
async function servicePages(language, fetcher) {
  const url = `https://${language}.wikipedia.org/w/api.php?action=query&meta=siteinfo&siprop=general|namespaces|namespacealiases&format=json&formatversion=2`;
  const { query } = await (await get(url, fetcher)).json();
  const names = [
    ...Object.values(query.namespaces).flatMap((space) => [
      space.name,
      space.canonical,
    ]),
    ...query.namespacealiases.map(({ alias }) => alias),
  ];
  const plain = (text) => text.replaceAll("_", " ").toLowerCase();
  const spaces = new Set(names.filter(Boolean).map(plain));
  const home = plain(query.general.mainpage);
  return (article) => {
    const title = plain(article);
    return (
      title === "-" ||
      title === home ||
      (title.includes(":") && spaces.has(title.split(":")[0]))
    );
  };
}

// The list of a day is published during the next one: go back until one exists.
export async function wikipedia(language, fetcher = fetch, now = Date.now()) {
  const isService = await servicePages(language, fetcher);
  for (let back = 1; back <= 4; back++) {
    const date = new Date(now - back * DAY).toISOString().slice(0, 10);
    const url = `https://wikimedia.org/api/rest_v1/metrics/pageviews/top/${language}.wikipedia/all-access/${date.replaceAll("-", "/")}`;
    try {
      const { items } = await (await get(url, fetcher)).json();
      return items[0].articles
        .filter(({ article }) => !isService(article))
        .map(({ article, views }) => ({
          title: clean(article.replaceAll("_", " ")),
          volume: `${views} views`,
          date,
          context: "",
        }));
    } catch (error) {
      if (error.status !== 404) throw error;
    }
  }
  throw new Error("no list for the last 4 days");
}

export async function youtube(geo, key, fetcher = fetch) {
  const url = `https://www.googleapis.com/youtube/v3/videos?part=snippet,statistics&chart=mostPopular&maxResults=50&regionCode=${geo}`;
  const { items = [] } = await (
    await get(url, fetcher, { "X-Goog-Api-Key": key })
  ).json();
  return items.map(({ id, snippet, statistics }) => ({
    title: clean(snippet.title),
    volume: `${statistics?.viewCount ?? "?"} views`,
    date: clean(snippet.publishedAt).slice(0, 10),
    context: `${clean(snippet.channelTitle)}, https://youtu.be/${clean(id)}`,
  }));
}

export function parseArguments(args) {
  const options = { geo: "", wiki: "", limit: 20, json: false };
  for (let i = 0; i < args.length; i++) {
    if (args[i] === "--json") options.json = true;
    else if (args[i] === "--geo") options.geo = (args[++i] ?? "").toUpperCase();
    else if (args[i] === "--wiki")
      options.wiki = (args[++i] ?? "").toLowerCase();
    else if (args[i] === "--limit") options.limit = Number(args[++i]);
    else throw new Error(`unknown option: ${args[i]}`);
  }
  if (!/^[A-Z]{2}$/.test(options.geo))
    throw new Error("--geo needs a country of two letters, such as FR");
  if (options.wiki && !/^[a-z]{2,3}$/.test(options.wiki))
    throw new Error("--wiki needs a language, such as fr");
  if (!Number.isInteger(options.limit) || options.limit < 1)
    throw new Error("--limit needs a whole number above 0");
  return options;
}

async function main() {
  let options;
  try {
    options = parseArguments(process.argv.slice(2));
  } catch (error) {
    console.error(
      `${error.message}\nUsage: node fetch_trends.mjs --geo FR [--wiki fr] [--limit 20] [--json]`,
    );
    process.exitCode = 2;
    return;
  }
  const { geo, wiki, limit, json } = options;
  const key = process.env.YOUTUBE_API_KEY;
  const jobs = [[`Google searches, ${geo}`, () => searches(geo)]];
  if (wiki) jobs.push([`Wikipedia most read, ${wiki}`, () => wikipedia(wiki)]);
  if (key) jobs.push([`YouTube popular, ${geo}`, () => youtube(geo, key)]);

  const results = await Promise.all(
    jobs.map(async ([source, run]) => {
      try {
        return { source, items: (await run()).slice(0, limit) };
      } catch (error) {
        return { source, error: error.message };
      }
    }),
  );
  const read = new Date().toISOString();
  if (json) console.log(JSON.stringify({ read, results }, null, 2));
  else {
    console.log(`Read ${read}. General signals, not the trends of a network.`);
    for (const { source, items, error } of results) {
      console.log(`\n## ${source}${error ? `: FAILED (${error})` : ""}`);
      for (const { title, volume, date, context } of items ?? [])
        console.log(
          `- ${title} | ${volume} | ${date}${context ? ` | ${context}` : ""}`,
        );
    }
    if (!key) console.log("\nYouTube: not read (YOUTUBE_API_KEY is not set).");
  }
  if (results.every(({ error }) => error)) process.exitCode = 1;
}

if (
  process.argv[1] &&
  realpathSync(process.argv[1]) === fileURLToPath(import.meta.url)
)
  await main();
