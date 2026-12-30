import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
  clean,
  parseArguments,
  parseFeed,
  searches,
  wikipedia,
  youtube,
} from "../skills/find-viral-ideas/scripts/fetch_trends.mjs";
import {
  parseLog,
  report,
  streamLength,
} from "../skills/find-viral-ideas/scripts/probe_video.mjs";

// Synthetic answers with the shape of the public services: no network.
const answer = (body, status = 200) => ({
  ok: status === 200,
  status,
  text: async () => body,
  json: async () => body,
});
const item = `<item><title>chocolat &amp; noix</title>
<ht:approx_traffic>2000+</ht:approx_traffic>
<pubDate>Tue, 29 Dec 2026 15:40:00 -0800</pubDate>
<ht:news_item><ht:news_item_title><![CDATA[A synthetic headline]]></ht:news_item_title></ht:news_item></item>`;

describe("fetch_trends", () => {
  it("reads the search feed", () => {
    assert.deepEqual(parseFeed(`<rss>${item}</rss>`), [
      {
        title: "chocolat & noix",
        volume: "2000+",
        date: "2026-12-29",
        context: "A synthetic headline",
      },
    ]);
  });
  it("keeps a hostile title on one line", () => {
    assert.equal(clean("a\n## b&#10;c\u001b[31m\u202e"), "a ## b c [31m");
    assert.equal(clean("&#x1F600; &unknown; &#99999999;"), "😀 &unknown;");
  });
  it("fails on an empty feed or an HTTP error", async () => {
    await assert.rejects(
      searches("FR", async () => answer("<rss/>")),
      /empty/,
    );
    await assert.rejects(
      searches("FR", async () => answer("", 429)),
      /429/,
    );
  });
  it("goes back to the last published Wikipedia day and drops service pages", async () => {
    const urls = [];
    const site = {
      query: {
        general: { mainpage: "Pagina principale" },
        namespaces: {
          0: { name: "" },
          4: { name: "Wikipédia", canonical: "Project" },
          5: { name: "Discussion Wikipédia", canonical: "Project talk" },
        },
        namespacealiases: [{ alias: "WP" }],
      },
    };
    const articles = [
      { article: "Wikipédia:Accueil_principal", views: 9 },
      { article: "Pagina_principale", views: 8 },
      { article: "Discussion_Wikipédia:Bistro", views: 8 },
      { article: "WP:Bistro", views: 8 },
      { article: "Re:Zero", views: 8 },
      { article: "Mission:_Impossible", views: 7 },
    ];
    const list = await wikipedia(
      "fr",
      async (url) => {
        if (url.includes("siteinfo")) return answer(site);
        urls.push(url);
        return urls.length === 1
          ? answer({}, 404)
          : answer({ items: [{ articles }] });
      },
      Date.parse("2027-01-02T00:30:00Z"),
    );
    assert.match(urls[0], /2027\/01\/01$/);
    assert.match(urls[1], /2026\/12\/31$/);
    assert.deepEqual(
      list.map(({ title }) => title),
      ["Re:Zero", "Mission: Impossible"],
    );
    assert.equal(list[0].date, "2026-12-31");
  });
  it("sends the YouTube key in a header, never in the address", async () => {
    await youtube("FR", "synthetic-key", async (url, { headers }) => {
      assert.doesNotMatch(url, /synthetic-key/);
      assert.equal(headers["X-Goog-Api-Key"], "synthetic-key");
      return answer({ items: [] });
    });
  });
  it("rejects arguments that could change the address", () => {
    assert.equal(parseArguments(["--geo", "fr"]).geo, "FR");
    for (const args of [
      [],
      ["--geo", "FR&x=1"],
      ["--geo", "FR", "--wiki", "evil.example/"],
      ["--geo", "FR", "--limit", "0"],
      ["--other"],
    ])
      assert.throws(() => parseArguments(args));
  });
});

describe("probe_video", () => {
  const log = `[freezedetect @ 0] lavfi.freezedetect.freeze_start: 0
[freezedetect @ 0] lavfi.freezedetect.freeze_end: 2
[freezedetect @ 0] lavfi.freezedetect.freeze_start: 8
[Parsed_blackdetect_1 @ 0] black_start:0 black_end:2 black_duration:2
[silencedetect @ 0] silence_start: -0.01
[silencedetect @ 0] silence_end: 2 | silence_duration: 2
[silencedetect @ 0] silence_start: 9
[Parsed_showinfo_3 @ 0] n:   0 pts:  60 pts_time:2 duration: 1
[Parsed_showinfo_3 @ 0] n:   1 pts: 240 pts_time:8 duration: 1
  Integrated loudness:
    I:         -21.9 LUFS`;
  it("reads the log of FFmpeg, with a silence that lasts until the end", () => {
    assert.deepEqual(parseLog(log, 10), {
      cuts: [2, 8],
      black: [[0, 2]],
      frozen: [
        [0, 2],
        [8, 10],
      ],
      silence: [
        [0, 2],
        [9, 10],
      ],
      soundEnd: null,
      loudness: -21.9,
    });
  });
  it("counts as silence a sound that stops before the picture", () => {
    const at = (time) => `[Parsed_ebur128_1 @ 0] t: ${time} TARGET:-23 LUFS`;
    assert.deepEqual(parseLog(at("1.9"), 5).silence, [[1.9, 5]]);
    assert.deepEqual(parseLog(at("4.9"), 5).silence, []);
    const quiet = "silence_start: 1\nsilence_end: 1.95\n";
    assert.deepEqual(parseLog(quiet + at("1.9"), 5).silence, [[1, 5]]);
  });
  it("counts as silence a sound that starts after the picture", () => {
    assert.deepEqual(parseLog("", 5, 1.5).silence, [[0, 1.5]]);
    assert.deepEqual(parseLog("", 5, 0.1).silence, []);
    const quiet = "silence_start: 1.5\nsilence_end: 2\n";
    assert.deepEqual(parseLog(quiet, 5, 1.5).silence, [[0, 2]]);
  });
  it("reads the length of an MKV stream in its tag", () => {
    assert.equal(streamLength({ duration: "3.5" }), 3.5);
    assert.equal(
      streamLength({ tags: { DURATION: "00:01:03.500000000" } }),
      63.5,
    );
    assert.equal(streamLength({}), undefined);
  });
  it("says that a video is mute", () => {
    const text = report({
      width: 1080,
      height: 1920,
      fps: 30,
      duration: 10,
      audio: false,
      measures: parseLog("", 10),
    });
    assert.match(text, /vertical/);
    assert.match(text, /0 found, 0 in the first 3 s, first at none/);
    assert.match(text, /no audio track/);
    assert.doesNotMatch(text, /Loudness/);
  });
});
