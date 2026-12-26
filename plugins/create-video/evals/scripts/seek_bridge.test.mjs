// Pages without window.__setVideoTime. Skipped when Playwright or Chromium is missing.
import { strict as assert } from "node:assert";
import { existsSync } from "node:fs";
import { after, before, describe, it } from "node:test";
import { createRequire } from "node:module";
import {
  installSeekHook,
  rememberAnimations,
} from "../../skills/create-video/scripts/seek_bridge.mjs";

const require = createRequire(
  new URL(
    "../../skills/create-video/scripts/render_html_video.mjs",
    import.meta.url,
  ),
);
let chromium;
try {
  ({ chromium } = require("playwright"));
} catch {
  // Reported by the skip below.
}
const skip =
  chromium && existsSync(chromium.executablePath())
    ? false
    : "Playwright or Chromium is not installed";

describe("seek bridge", { skip }, () => {
  let browser;
  before(async () => {
    browser = await chromium.launch();
  });
  after(() => browser.close());

  const open = async (body) => {
    const page = await browser.newPage();
    await page.addInitScript(rememberAnimations);
    await page.goto(
      `data:text/html,${encodeURIComponent(
        `<!doctype html><style>
          @keyframes go { from { opacity: 0 } to { opacity: 1 } }
          @keyframes blink { from { opacity: 1 } to { opacity: 0.2 } }
        </style><div id="x">x</div>${body}`,
      )}`,
    );
    return { page, result: await page.evaluate(installSeekHook) };
  };
  const opacityAt = (page, ms) =>
    page.evaluate((time) => {
      window.__setVideoTime(time);
      return Number(getComputedStyle(document.querySelector("#x")).opacity);
    }, ms);

  it("shows a CSS animation at any instant, backwards too, delay included", async () => {
    const { page, result } = await open(
      "<style>#x{animation:go 1s linear 1s both}</style>",
    );
    assert.match(result.hook, /^1 CSS/);
    for (const [ms, expected] of [
      [1500, 0.5],
      [500, 0],
      [3000, 1],
      [1250, 0.25],
    ])
      assert.ok(Math.abs((await opacityAt(page, ms)) - expected) < 0.01, ms);
  });

  it("finds an animation that ended before the first frame", async () => {
    const page = await browser.newPage();
    await page.addInitScript(rememberAnimations);
    await page.goto(
      `data:text/html,${encodeURIComponent('<!doctype html><style>@keyframes blink{from{opacity:1}to{opacity:0.2}}#x{animation:blink 50ms linear}</style><div id="x">x</div>')}`,
    );
    await page.waitForTimeout(300);
    const result = await page.evaluate(installSeekHook);
    assert.match(result.hook, /^1 CSS/);
    assert.ok(Math.abs((await opacityAt(page, 25)) - 0.6) < 0.01);
  });

  it("moves a Web Animation started by a script", async () => {
    const { page } = await open(
      `<script>document.querySelector("#x").animate({opacity:[0,1]},{duration:1000,fill:"both"})</script>`,
    );
    assert.ok(Math.abs((await opacityAt(page, 400)) - 0.4) < 0.01);
  });

  it("moves a registered timeline in seconds, callbacks included", async () => {
    const { page, result } = await open(
      `<script>window.__timelines={main:{pause(){this.paused=true},totalTime(s,quiet){window.got=[s,quiet,this.paused]}}}</script>`,
    );
    assert.match(result.hook, /1 timeline/);
    await opacityAt(page, 1500);
    assert.deepEqual(await page.evaluate(() => window.got), [1.5, false, true]);
  });

  it("leaves a page with its own hook alone", async () => {
    const { page, result } = await open(
      `<style>#x{animation:go 1s both}</style><script>window.__setVideoTime=()=>{window.mine=true}</script>`,
    );
    assert.equal(result.hook, "page");
    await opacityAt(page, 0);
    assert.equal(await page.evaluate(() => window.mine), true);
  });

  it("says why it cannot film a page", async () => {
    for (const [body, reason] of [
      ["", /__setVideoTime/],
      ["<script>window.gsap={}</script>", /no timeline is registered/],
      ['<div data-start="2"></div>', /own CLI/],
      ['<div data-start="0" data-composition-src="a.html"></div>', /own CLI/],
    ]) {
      const { result } = await open(body);
      assert.match(result.error, reason);
    }
  });
});
