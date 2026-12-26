// Pages without window.__setVideoTime. Skipped when Playwright or Chromium is missing.
import { strict as assert } from "node:assert";
import { spawnSync } from "node:child_process";
import { existsSync, readFileSync, rmSync } from "node:fs";
import { after, before, describe, it } from "node:test";
import { createRequire } from "node:module";
import { tmpdir } from "node:os";
import { join } from "node:path";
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

  const open = async (body, ready = () => {}) => {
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
    await ready(page);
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

  it("leaves a cancelled animation cancelled", async () => {
    const { page, result } = await open(
      `<style>.load{animation:go 9s both}#x.in{animation:go 1s linear both}</style><script>x.className="load";addEventListener("load",()=>{x.getAnimations();x.className="in"})</script>`,
    );
    assert.match(result.hook, /^1 CSS/);
    assert.ok(Math.abs((await opacityAt(page, 500)) - 0.5) < 0.01);
  });

  it("finds a short animation started by a load handler", async () => {
    const page = await browser.newPage();
    await page.addInitScript(rememberAnimations);
    await page.goto(
      `data:text/html,${encodeURIComponent('<!doctype html><div id="x">x</div><script>addEventListener("load",()=>x.animate({opacity:[0,1]},{duration:50}))</script>')}`,
    );
    await page.waitForTimeout(300);
    assert.match((await page.evaluate(installSeekHook)).hook, /^1 CSS/);
    assert.ok(Math.abs((await opacityAt(page, 25)) - 0.5) < 0.01);
  });

  it("films the rest of a page that has a scroll animation", async () => {
    const { page, result } = await open(
      `<p id="s">s</p><style>#x{animation:go 1s linear both}#s{animation:go linear both;animation-timeline:scroll()}body{height:3000px}</style>`,
    );
    assert.match(result.hook, /^1 CSS/);
    assert.match(result.warnings[0], /follow a scroll/);
    assert.ok(Math.abs((await opacityAt(page, 500)) - 0.5) < 0.01);
  });

  it("keeps the speed and the direction of an animation", async () => {
    for (const [rate, expected] of [
      [2, 0.5],
      [-1, 0.75],
    ]) {
      const { page } = await open(
        `<script>const a=x.animate({opacity:[0,1]},{duration:1000,fill:"both"});a.playbackRate=${rate};a.play()</script>`,
      );
      assert.ok(Math.abs((await opacityAt(page, 250)) - expected) < 0.01, rate);
    }
  });

  it("keeps the delay and the speed of a timeline", async () => {
    const { page } = await open(
      `<script>window.__timelines={main:{pause(){},delay:()=>1,timeScale:()=>2,totalTime(s){window.got=s}}}</script>`,
    );
    await opacityAt(page, 500);
    assert.equal(await page.evaluate(() => window.got), 0);
    await opacityAt(page, 1500);
    assert.equal(await page.evaluate(() => window.got), 1);
  });

  it("refuses a GSAP animation left out of the timeline", async () => {
    const page = (parts) =>
      `<script>const tween=(o)=>({duration:()=>1,paused:()=>false,totalProgress:()=>0,pause(){},totalTime(){},...o});
      const main=tween({paused:()=>true});const globalTimeline={getChildren:()=>[main,...others]};
      const others=${parts};window.gsap={globalTimeline};window.__timelines={main}</script>`;
    for (const parts of [
      "[tween({get parent(){return globalTimeline}})]",
      "[tween({parent:null,totalProgress:()=>1})]",
    ])
      assert.match(
        (await open(page(parts))).result.error,
        /outside the registered timeline/,
      );
    assert.equal((await open(page("[]"))).result.error, undefined);
  });

  it("shows a playing video at the time of the film", async (t) => {
    const film = join(tmpdir(), `bridge-${process.pid}.webm`);
    const made = spawnSync("ffmpeg", [
      ..."-v error -y -f lavfi -i testsrc=d=2:s=64x64:r=20 -g 5 -c:v libvpx".split(
        " ",
      ),
      film,
    ]);
    if (made.status !== 0) return t.skip("ffmpeg is not installed");
    const source = `data:video/webm;base64,${readFileSync(film).toString("base64")}`;
    rmSync(film);
    const { page, result } = await open(
      `<style>#x{animation:go 1s both}</style><video autoplay muted src="${source}"></video>`,
      (opened) =>
        opened.waitForFunction(
          () => document.querySelector("video").readyState > 2,
        ),
    );
    assert.match(result.hook, /1 video/);
    for (const [ms, expected] of [
      [1500, 1.5],
      [500, 0.5],
      [9000, 2],
    ]) {
      const at = await page.evaluate(async (time) => {
        await window.__setVideoTime(time);
        return document.querySelector("video").currentTime;
      }, ms);
      assert.ok(Math.abs(at - expected) < 0.06, `${ms}: ${at}`);
    }
  });

  it("says why it cannot film a page", async () => {
    for (const [body, reason] of [
      ["", /__setVideoTime/],
      ["<script>window.gsap={}</script>", /no timeline is registered/],
      ['<div data-start="2"></div>', /own CLI/],
      [
        '<div data-composition-id="a" data-start="0"><p data-start="0" data-duration="2"></p></div>',
        /own CLI/,
      ],
      ['<div data-start="0" data-composition-src="a.html"></div>', /own CLI/],
    ]) {
      const { result } = await open(body);
      assert.match(result.error, reason);
    }
  });
});
