import { strict as assert } from "node:assert";
import { afterEach, describe, it } from "node:test";
import {
  duty,
  parseArgs,
  runCli,
} from "../../skills/create-video/scripts/find_media.mjs";

const realFetch = globalThis.fetch;
const realLog = console.log;

async function capture(argv, answer) {
  const lines = [];
  const urls = [];
  globalThis.fetch = async (url) => {
    urls.push(String(url));
    return answer(String(url));
  };
  console.log = (line) => lines.push(line);
  const code = await runCli(argv);
  return { code, urls, text: lines.join("\n") };
}

describe("find_media", () => {
  afterEach(() => {
    globalThis.fetch = realFetch;
    console.log = realLog;
    delete process.env.PIXABAY_API_KEY;
  });

  it("turns a licence into what the user must do", () => {
    assert.match(duty("CC BY-NC 4.0"), /AVOID/);
    assert.match(duty("CC BY-ND 2.0"), /AVOID/);
    assert.match(duty("CC BY-SA 4.0"), /share-alike/);
    assert.match(duty("CC BY 4.0"), /credit required/);
    assert.match(duty("CC0"), /free/);
    assert.match(duty("publicdomain mark 1.0"), /free/);
    assert.match(duty(undefined), /CHECK/);
    assert.match(duty("GFDL"), /CHECK/);
  });

  it("rejects bad options", () => {
    assert.equal(parseArgs([]), undefined);
    assert.equal(parseArgs(["glass", "--type", "gif"]), undefined);
    assert.equal(parseArgs(["glass", "--source", "nowhere"]), undefined);
    assert.equal(parseArgs(["glass", "--limit", "900"]), undefined);
  });

  it("prints the author, licence and page of a result", async () => {
    const page = {
      title: "File:Glass.webm",
      imageinfo: [
        {
          width: 10,
          height: 20,
          descriptionurl: "https://example.org/glass",
          extmetadata: {
            Artist: { value: "<a href='#'>Ada</a>" },
            LicenseShortName: { value: "CC BY 4.0" },
          },
        },
      ],
    };
    const { code, text } = await capture(
      ["glass", "--source", "commons"],
      () => ({
        ok: true,
        json: async () => ({ query: { pages: { 1: page } } }),
      }),
    );
    assert.equal(code, 0);
    assert.match(text, /Glass\.webm \| Ada \| 10x20/);
    assert.match(text, /CC BY 4\.0 -> credit required/);
    assert.match(text, /https:\/\/example\.org\/glass/);
  });

  it("reports a busy library instead of an empty result", async () => {
    let calls = 0;
    const { code, text } = await capture(
      ["glass", "--source", "commons"],
      () => {
        calls += 1;
        return {
          ok: true,
          json: async () => ({
            error: { code: "cirrussearch-too-busy-error" },
          }),
        };
      },
    );
    assert.equal(calls, 3);
    assert.equal(code, 1);
    assert.match(text, /failed: cirrussearch-too-busy-error/);
  });

  it("skips a library without its key and never prints a key", async () => {
    const skipped = await capture(["glass", "--source", "pixabay"], () => {});
    assert.deepEqual(skipped.urls, []);
    assert.match(skipped.text, /PIXABAY_API_KEY/);
    process.env.PIXABAY_API_KEY = "synthetic-key";
    const failed = await capture(["glass", "--source", "pixabay"], () => ({
      ok: false,
      status: 400,
    }));
    assert.equal(failed.code, 1);
    assert.match(failed.text, /HTTP 400/);
    assert.doesNotMatch(failed.text, /synthetic-key/);
  });
});
