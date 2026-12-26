import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
  parseCsv,
  parseViews,
  rankOutliers,
} from "../../skills/create-video/scripts/rank_outliers.mjs";

const TODAY = "2026-06-30";
const account = (name, hit, pattern, others = "plain", size = 10) => [
  ...Array.from({ length: size }, (_, i) => ({
    account: name,
    views: String(1000 + i),
    published: "2026-05-01",
    pattern: others,
  })),
  { account: name, views: hit, published: "2026-05-02", pattern },
];

describe("parseViews", () => {
  it("reads the numbers that platforms and spreadsheets show", () => {
    for (const [text, views] of [
      ["12500", 12500],
      ["12 500", 12500],
      ["12,500", 12500],
      ["1.250.000", 1250000],
      ["1.2M", 1200000],
      ["1,2 M", 1200000],
      ["850K", 850000],
    ])
      assert.equal(parseViews(text), views, text);
  });

  it("refuses what it does not understand", () => {
    for (const text of ["", "many", "1.25"])
      assert.ok(Number.isNaN(parseViews(text)), text);
  });
});

describe("parseCsv", () => {
  it("reads quotes, semicolons and Windows line ends", () => {
    const [row] = parseCsv(
      '\uFEFFaccount;views;published;pattern\r\nA;1 000;2026-05-01;"one; ""two"""\r\n',
    );
    assert.equal(row.views, "1 000");
    assert.equal(row.pattern, 'one; "two"');
    assert.equal(row.line, 2);
  });

  it("names the missing column", () => {
    assert.throws(() => parseCsv("account,views\nA,1"), /"published"/);
  });
});

describe("rankOutliers", () => {
  it("compares a video with the others of its account, not with the largest", () => {
    const { outliers } = rankOutliers(
      [...account("small", "9000", "map"), ...account("big", "1900", "map")],
      { today: TODAY },
    );
    assert.deepEqual(
      outliers.map((video) => video.account),
      ["small"],
    );
    assert.equal(outliers[0].usual, 1004.5);
  });

  it("never mixes two formats in one usual result", () => {
    const shorts = account("a", "9000", "x").map((v) => ({
      ...v,
      format: "short",
    }));
    const { scored, skipped } = rankOutliers(
      [
        ...shorts,
        { account: "a", format: "long", views: "90", published: "2026-05-01" },
      ],
      { today: TODAY },
    );
    assert.equal(scored.length, 11);
    assert.deepEqual([...skipped.baseline], [["a (long)", 1]]);
  });

  it("leaves out young, paid and thin data, and says so", () => {
    const { outliers, skipped } = rankOutliers(
      [
        ...account("thin", "9000", "x", "plain", 9),
        { account: "b", views: "9M", published: "2026-06-29" },
        { account: "b", views: "9M", published: "2026-05-01", paid: "yes" },
      ],
      { today: TODAY },
    );
    assert.equal(outliers.length, 0);
    assert.equal(skipped.young, 1);
    assert.equal(skipped.paid, 1);
    assert.equal(skipped.baseline.get("thin (all formats)"), 10);
  });

  it("keeps a pattern of three accounts, not the habit of everyone", () => {
    const three = ["a", "b", "c"];
    const kept = rankOutliers(
      three.flatMap((name) => account(name, "9000", "result first")),
      { today: TODAY },
    ).patterns.list[0];
    assert.equal(kept.keep, true);
    assert.equal(kept.accounts, 3);
    const habit = rankOutliers(
      three.flatMap((name) => account(name, "9000", "face", "face")),
      { today: TODAY },
    ).patterns.list[0];
    assert.equal(habit.keep, false);
    const alone = rankOutliers(account("a", "9000", "map"), { today: TODAY })
      .patterns.list[0];
    assert.equal(alone.keep, false);
  });

  it("does not keep a pattern hardly more frequent, and lists the clear one first", () => {
    const { list } = rankOutliers(
      ["a", "b", "c"].flatMap((name) => [
        ...account(name, "9000", "face", "face", 7),
        ...account(name, "9000", "result first", "plain", 7),
      ]),
      { today: TODAY },
    ).patterns;
    assert.deepEqual(
      list.map(({ name, keep }) => [name, keep]),
      [
        ["result first", true],
        ["face", false],
      ],
    );
    assert.equal(list[0].sameMoment, true);
  });

  it("concludes nothing without ordinary videos to compare", () => {
    const { patterns } = rankOutliers(
      ["a", "b", "c"].flatMap((name) => account(name, "9000", "map", "")),
      { today: TODAY },
    );
    assert.equal(patterns.compared, 0);
    assert.equal(patterns.list[0].keep, false);
  });

  it("does not conclude from a few ordinary videos", () => {
    const videos = ["a", "b", "c"].flatMap((name) =>
      account(name, "9000", "face", ""),
    );
    videos[0].pattern = "plain";
    const { patterns } = rankOutliers(videos, { today: TODAY });
    assert.equal(patterns.compared, 1);
    assert.equal(patterns.unnamed, 29);
    assert.equal(patterns.list[0].keep, false);
  });

  it("reads one name whatever its case and spaces", () => {
    const names = ["Map", "map", " MAP "];
    const { scored, patterns } = rankOutliers(
      ["a", "b", "c"].flatMap((name, n) =>
        account(name, "9000", names[n]).map((video, i) => ({
          ...video,
          account: i % 2 ? name : name.toUpperCase(),
          format: i % 2 ? "short" : "Short ",
        })),
      ),
      { today: TODAY },
    );
    assert.equal(scored.length, 33);
    assert.deepEqual(
      patterns.list.map(({ name, accounts, keep }) => [name, accounts, keep]),
      [["Map", 3, true]],
    );
  });

  it("knows the words for a paid video and refuses the others", () => {
    const video = { account: "a", views: "9M", published: "2026-05-01" };
    const run = (paid) =>
      rankOutliers([{ ...video, line: 2, paid }], { today: TODAY }).skipped;
    for (const word of ["yes", "Sponsored", "x"])
      assert.equal(run(word).paid, 1);
    for (const word of ["", "No", "0"]) assert.equal(run(word).paid, 0);
    assert.throws(() => run("maybe"), /line 2: paid/);
  });

  it("names the line of a value that it cannot read", () => {
    assert.throws(
      () =>
        rankOutliers(parseCsv("account,views,published\nA,1000,01/05/2026"), {
          today: TODAY,
        }),
      /line 2/,
    );
  });
});
