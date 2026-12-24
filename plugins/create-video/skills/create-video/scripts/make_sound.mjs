import { realpathSync, writeFileSync } from "node:fs";
import { pathToFileURL } from "node:url";

const RATE = 48000;
const TAU = 2 * Math.PI;
const PEAK = 0.8;
const USAGE = `Usage: node make_sound.mjs <effect> <out.wav>
       node make_sound.mjs music <out.wav> --mood calm|drive|tension --duration 30 [--bpm 96]
Effects: whoosh, pop, click, hit, riser, ding, type, glitch`;

// Chords as MIDI notes, one per bar, and what plays with them.
const MOODS = {
  calm: {
    bpm: 84,
    chords: [
      [48, 60, 64, 67],
      [45, 57, 60, 64],
      [41, 57, 60, 65],
      [43, 59, 62, 67],
    ],
    drums: 0.35,
    pulse: 0.5,
  },
  drive: {
    bpm: 112,
    chords: [
      [45, 57, 60, 64],
      [41, 57, 60, 65],
      [48, 60, 64, 67],
      [43, 59, 62, 67],
    ],
    drums: 1,
    pulse: 1,
  },
  tension: {
    bpm: 92,
    chords: [
      [38, 57, 62, 65],
      [38, 58, 62, 65],
      [36, 55, 60, 63],
      [33, 57, 61, 64],
    ],
    drums: 0.55,
    pulse: 0.8,
  },
};

const hz = (note) => 440 * 2 ** ((note - 69) / 12);

function makeNoise(seed = 7) {
  let state = seed;
  return () => {
    state = (state * 16807) % 2147483647;
    return state / 1073741823.5 - 1;
  };
}

function track(seconds) {
  const size = Math.round(seconds * RATE);
  const left = new Float32Array(size);
  const right = new Float32Array(size);
  // Adds sound(x), x in seconds since `at`, with pan from -1 to 1.
  const add = (at, length, sound, pan = 0) => {
    const first = Math.round(at * RATE);
    const end = Math.min(size, first + Math.round(length * RATE));
    for (let i = Math.max(0, first); i < end; i += 1) {
      const value = sound((i - first) / RATE);
      left[i] += value * Math.min(1, 1 - pan);
      right[i] += value * Math.min(1, 1 + pan);
    }
  };
  return { left, right, add };
}

// One effect: its length and the function that writes it.
const EFFECTS = {
  whoosh: [
    0.7,
    ({ add }, noise) => {
      for (const pan of [-0.5, 0.5]) {
        let low = 0;
        let slow = 0;
        add(
          0,
          0.7,
          (x) => {
            const shape = Math.sin((Math.PI * x) / 0.7) ** 3;
            low += (0.03 + 0.3 * shape) * (noise() - low);
            slow += 0.015 * (low - slow);
            return (low - slow) * shape;
          },
          pan,
        );
      }
    },
  ],
  pop: [
    0.18,
    ({ add }) =>
      add(
        0,
        0.18,
        (x) =>
          Math.sin(TAU * (420 * x + 900 * x * x)) *
          Math.exp(-x * 34) *
          Math.min(1, x * 900),
      ),
  ],
  click: [
    0.06,
    ({ add }, noise) =>
      add(
        0,
        0.06,
        (x) =>
          (Math.sin(TAU * 2100 * x) * 0.6 + noise() * 0.4) * Math.exp(-x * 140),
      ),
  ],
  hit: [
    1.6,
    ({ add }, noise) => {
      let phase = 0;
      add(0, 1.6, (x) => {
        phase += (TAU * (42 + 70 * Math.exp(-x * 20))) / RATE;
        return (
          Math.sin(phase) * Math.exp(-x * 3.2) * Math.min(1, x * 500) +
          noise() * 0.25 * Math.exp(-x * 60)
        );
      });
    },
  ],
  riser: [
    2,
    ({ add }, noise) => {
      let low = 0;
      let phase = 0;
      add(0, 2, (x) => {
        const k = x / 2;
        low += (0.01 + 0.35 * k * k) * (noise() - low);
        phase += (TAU * (110 + 330 * k * k)) / RATE;
        return (
          (low * 0.8 + Math.sin(phase) * 0.25) *
          k *
          k *
          Math.min(1, (2 - x) * 60)
        );
      });
    },
  ],
  ding: [
    1.6,
    ({ add }) =>
      [1, 2.01, 3.02].forEach((ratio, i) =>
        add(
          0,
          1.6,
          (x) =>
            (Math.sin(TAU * 880 * ratio * x) *
              Math.exp(-x * (2.6 + i * 2)) *
              Math.min(1, x * 300)) /
            (1 + i * 1.8),
          (i - 1) * 0.3,
        ),
      ),
  ],
  type: [
    0.9,
    ({ add }, noise) => {
      for (let i = 0; i < 9; i += 1) {
        const pitch = 1500 + 260 * noise();
        add(
          i * 0.095 + 0.012 * noise() + 0.012,
          0.05,
          (x) =>
            (Math.sin(TAU * pitch * x) * 0.4 + noise() * 0.6) *
            Math.exp(-x * 170),
        );
      }
    },
  ],
  glitch: [
    0.45,
    ({ add }, noise) => {
      for (let i = 0; i < 7; i += 1) {
        const pitch = 180 + 900 * Math.abs(noise());
        add(
          i * 0.06,
          0.045,
          (x) => Math.sign(Math.sin(TAU * pitch * x)) * 0.35 + noise() * 0.25,
          noise() * 0.7,
        );
      }
    },
  ],
};

export function makeEffect(name) {
  const effect = EFFECTS[name];
  if (!effect) {
    throw new Error(`unknown effect "${name}"\n${USAGE}`);
  }
  const [seconds, write] = effect;
  const sound = track(seconds);
  write(sound, makeNoise());
  return sound;
}

// Pads, bass and light drums in four-bar phrases. The first phrase has no drums
// and the last bar only rings, so that a video can open and close on it.
export function makeMusic({ mood = "calm", duration = 30, bpm } = {}) {
  const style = MOODS[mood];
  if (!style) {
    throw new Error(`mood must be one of: ${Object.keys(MOODS).join(", ")}`);
  }
  const beat = 60 / (bpm ?? style.bpm);
  const bar = beat * 4;
  const sound = track(duration);
  const { add } = sound;
  const noise = makeNoise(23);
  const bars = Math.max(1, Math.ceil(duration / bar - 1e-6));
  for (let b = 0; b < bars; b += 1) {
    const at = b * bar;
    const closing = b === bars - 1 && bars > 1;
    const [root, ...notes] = style.chords[closing ? 0 : b % 4];
    const full = b >= Math.min(4, Math.floor(bars / 4)) && !closing;
    const hold = bar + 0.5;
    [root + 12, ...notes].forEach((note, i) => {
      for (const side of [-1, 1]) {
        const pitch = hz(note) * (1 + side * 0.0016);
        let low = 0;
        add(
          at,
          hold,
          (x) => {
            const shape = Math.min(1, x / 0.35) * Math.min(1, (hold - x) / 0.5);
            const saw = 2 * ((pitch * x + i * 0.21) % 1) - 1;
            low += 0.035 * (saw - low);
            return low * shape * 0.16;
          },
          side * 0.6,
        );
      }
    });
    if (closing) {
      continue;
    }
    for (let step = 0; step < 8; step += 1) {
      const when = at + (step * beat) / 2;
      const note = hz(notes[step % notes.length] + 12);
      add(
        when,
        0.5,
        (x) =>
          Math.sin(
            TAU * note * x +
              1.2 * Math.sin(TAU * note * 2 * x) * Math.exp(-x * 14),
          ) *
          Math.exp(-x * 8) *
          Math.min(1, x * 400) *
          0.09 *
          style.pulse,
        step % 2 ? 0.35 : -0.35,
      );
      if (!full) {
        continue;
      }
      if (step % 2) {
        add(
          when,
          0.05,
          (x) => noise() * Math.exp(-x * 110) * 0.07 * style.drums,
          0.2,
        );
      }
      if (step === 0 || step === 4) {
        let phase = 0;
        add(when, 0.35, (x) => {
          phase += (TAU * (46 + 90 * Math.exp(-x * 32))) / RATE;
          return Math.sin(phase) * Math.exp(-x * 11) * 0.5 * style.drums;
        });
      }
      if (step === 2 || step === 6) {
        add(
          when,
          0.18,
          (x) => noise() * Math.exp(-x * 26) * 0.13 * style.drums,
        );
      }
      if (step % 4 === 0 || step === 3) {
        const low = hz(root);
        add(
          when,
          beat,
          (x) =>
            Math.sin(TAU * low * x) *
            Math.exp(-x * 3) *
            Math.min(1, x * 120) *
            0.26,
        );
      }
    }
  }
  const fade = Math.min(1.5, duration / 4) * RATE;
  for (const side of [sound.left, sound.right]) {
    for (let i = 0; i < side.length; i += 1) {
      side[i] *= Math.min(1, (side.length - i) / fade);
    }
  }
  return sound;
}

export function toWav({ left, right }) {
  let loudest = 1e-9;
  for (let i = 0; i < left.length; i += 1) {
    loudest = Math.max(loudest, Math.abs(left[i]), Math.abs(right[i]));
  }
  const gain = (PEAK * 32767) / loudest;
  const bytes = Buffer.alloc(44 + left.length * 4);
  bytes.write("RIFF", 0);
  bytes.writeUInt32LE(bytes.length - 8, 4);
  bytes.write("WAVEfmt ", 8);
  bytes.writeUInt32LE(16, 16);
  bytes.writeUInt16LE(1, 20);
  bytes.writeUInt16LE(2, 22);
  bytes.writeUInt32LE(RATE, 24);
  bytes.writeUInt32LE(RATE * 4, 28);
  bytes.writeUInt16LE(4, 32);
  bytes.writeUInt16LE(16, 34);
  bytes.write("data", 36);
  bytes.writeUInt32LE(left.length * 4, 40);
  for (let i = 0; i < left.length; i += 1) {
    bytes.writeInt16LE(Math.round(left[i] * gain), 44 + i * 4);
    bytes.writeInt16LE(Math.round(right[i] * gain), 46 + i * 4);
  }
  return bytes;
}

export function runCli(argv) {
  try {
    const [name, output, ...flags] = argv;
    if (!name || !output?.endsWith(".wav") || flags.length % 2) {
      throw new Error(USAGE);
    }
    const options = {};
    for (let i = 0; i < flags.length; i += 2) {
      const key = flags[i].slice(2);
      if (name !== "music" || !["mood", "duration", "bpm"].includes(key)) {
        throw new Error(USAGE);
      }
      options[key] = key === "mood" ? flags[i + 1] : Number(flags[i + 1]);
      if (key !== "mood" && !(options[key] > 0)) {
        throw new Error(`--${key} must be a number above 0`);
      }
    }
    const sound = name === "music" ? makeMusic(options) : makeEffect(name);
    writeFileSync(output, toWav(sound));
    console.log(`SOUND ${output} (${(sound.left.length / RATE).toFixed(2)} s)`);
    return 0;
  } catch (error) {
    console.error(error.message);
    return 1;
  }
}

if (
  process.argv[1] &&
  import.meta.url === pathToFileURL(realpathSync(process.argv[1])).href
) {
  process.exitCode = runCli(process.argv.slice(2));
}
