import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { describe, it } from "node:test";
import { fileURLToPath } from "node:url";
import {
  checkDoi,
  format,
  normalizeDoi,
} from "../skills/check-fact/scripts/check-doi.mjs";

// Synthetic records with the field names of the two public APIs: no network.
const work = (extra = {}) => ({
  message: {
    title: ["A Synthetic Paper"],
    author: [{ family: "Doe" }, { family: "Roe" }],
    "container-title": ["Journal of Examples"],
    issued: { "date-parts": [[2020, 1, 2]] },
    type: "journal-article",
    ...extra,
  },
});
const notice = (type) => ({
  type,
  DOI: "10.5555/notice",
  updated: { "date-time": "2021-03-04T00:00:00Z" },
});
const server = (crossref, openalex) => async (url) => {
  const body = url.startsWith("https://api.crossref.org/")
    ? crossref
    : openalex;
  if (body instanceof Error) throw body;
  return {
    ok: Boolean(body),
    status: body ? 200 : 404,
    json: async () => body,
  };
};
const check = (crossref, openalex) =>
  checkDoi("10.5555/paper", server(crossref, openalex));

describe("normalizeDoi", () => {
  it("accepts the ways people write a DOI", () => {
    for (const text of [
      "10.5555/a(1)b",
      "doi:10.5555/a(1)b",
      "https://doi.org/10.5555/a(1)b.",
    ])
      assert.equal(normalizeDoi(text), "10.5555/a(1)b");
  });
  it("rejects anything else", () => {
    assert.equal(normalizeDoi("https://example.com/10.5555/a"), null);
    assert.equal(normalizeDoi("Doe 2020"), null);
  });
});

describe("checkDoi", () => {
  it("reports a retraction with its date and notice", async () => {
    const result = await check(
      work({ "updated-by": [notice("correction"), notice("retraction")] }),
      { is_retracted: true },
    );
    assert.equal(result.status, "RETRACTED");
    assert.match(
      format(result),
      /retraction, 2021-03-04, https:\/\/doi\.org\/10\.5555\/notice/,
    );
  });
  it("trusts OpenAlex when Crossref has no notice", async () => {
    const result = await check(work(), { is_retracted: true });
    assert.equal(result.status, "RETRACTED");
  });
  it("tells a concern and a correction from a retraction", async () => {
    const concern = work({ "updated-by": [notice("expression_of_concern")] });
    const correction = work({ "updated-by": [notice("correction")] });
    assert.equal((await check(concern, {})).status, "CONCERN");
    assert.equal((await check(correction, {})).status, "CORRECTED");
  });
  it("uses OpenAlex for a DOI Crossref does not know", async () => {
    const result = await check(null, {
      title: "A Preprint",
      publication_year: 2017,
      type: "preprint",
      authorships: [{ author: { display_name: "Jane Doe" } }],
    });
    assert.equal(result.status, "NO NOTICE FOUND");
    assert.match(format(result), /Jane Doe/);
  });
  it("tells an unknown DOI from a failed lookup", async () => {
    assert.equal((await check(null, null)).status, "NOT FOUND");
    const down = new Error("down");
    assert.equal((await check(down, null)).status, "CHECK FAILED");
    assert.equal((await check(down, {})).status, "CHECK FAILED");
  });
  it("says when the DOI is itself a retraction notice", async () => {
    const result = await check(
      work({ "update-to": [{ type: "retraction", DOI: "10.5555/other" }] }),
      {},
    );
    assert.match(format(result), /itself a retraction notice/);
  });
});

it("exits with 2 and the usage on a bad DOI", () => {
  const script = fileURLToPath(
    new URL("../skills/check-fact/scripts/check-doi.mjs", import.meta.url),
  );
  const run = spawnSync(process.execPath, [script, "nope"], {
    encoding: "utf8",
  });
  assert.equal(run.status, 2);
  assert.match(run.stderr, /Not a DOI: nope[\s\S]*Usage/);
});
