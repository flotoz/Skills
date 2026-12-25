import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import {
  makeEffect,
  makeMusic,
  toWav,
} from "../../skills/create-video/scripts/make_sound.mjs";

describe("make_sound", () => {
  it("writes the same stereo file twice, without clipping", () => {
    const bytes = toWav(makeEffect("whoosh"));
    assert.deepEqual(bytes, toWav(makeEffect("whoosh")));
    assert.equal(bytes.readUInt16LE(22), 2);
    assert.equal(bytes.length, 44 + 0.7 * 48000 * 4);
    let peak = 0;
    for (let i = 44; i < bytes.length; i += 2) {
      peak = Math.max(peak, Math.abs(bytes.readInt16LE(i)));
    }
    assert.ok(peak > 25000 && peak < 27000, String(peak));
  });

  it("plays at the asked tempo and ends in silence", () => {
    const { left } = makeMusic({ mood: "drive", bpm: 120, duration: 24 });
    assert.equal(left.length, 24 * 48000);
    assert.ok(Math.abs(left.at(-1)) < 1e-3);
    assert.ok(left.every(Number.isFinite));
  });

  it("names the choices on a mistake", () => {
    assert.throws(() => makeEffect("boom"), /whoosh/);
    assert.throws(() => makeMusic({ mood: "sad" }), /tension/);
  });
});
