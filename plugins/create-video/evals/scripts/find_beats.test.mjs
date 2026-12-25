import { strict as assert } from "node:assert";
import { describe, it } from "node:test";
import { findBeats } from "../../skills/create-video/scripts/find_beats.mjs";

const RATE = 11025;

function clicks(bpm, first, seconds = 20) {
  const pcm = new Float32Array(RATE * seconds);
  for (let time = first; time < seconds; time += 60 / bpm) {
    for (let i = 0; i < RATE * 0.05; i += 1) {
      const at = Math.round(time * RATE) + i;
      if (at < pcm.length) {
        pcm[at] = Math.sin(i / 8) * Math.exp(-i / 120);
      }
    }
  }
  return pcm;
}

describe("find_beats", () => {
  for (const [bpm, first] of [
    [96, 0.3],
    [120, 0.2],
    [140, 0.1],
  ]) {
    it(`finds ${bpm} BPM and lands on the beats`, () => {
      const found = findBeats(clicks(bpm, first));
      assert.ok(Math.abs(found.bpm - bpm) < 1, String(found.bpm));
      for (const beat of found.beats.slice(0, 20)) {
        const steps = (beat - first) / (60 / bpm);
        const off = Math.abs(steps - Math.round(steps)) * (60 / bpm);
        assert.ok(off < 0.05, `${beat} is ${off.toFixed(3)} s off`);
      }
    });
  }

  it("does not invent a beat in a steady sound", () => {
    const flat = Float32Array.from({ length: RATE * 8 }, (_, i) =>
      Math.sin(i / 5),
    );
    assert.ok(!(findBeats(flat).strength >= 3));
  });
});
