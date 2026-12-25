import { strict as assert } from "node:assert";
import { mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { after, describe, it } from "node:test";
import {
  alignWords,
  audioArgs,
  checkFilm,
  description,
  draftTimes,
  loadFilm,
  pageData,
  splitWords,
  subtitles,
  timeFilm,
} from "../../skills/create-video/scripts/explainer_film.mjs";
import {
  parseCurve,
  readCurve,
} from "../../skills/create-video/scripts/read_retention.mjs";

const folder = mkdtempSync(join(tmpdir(), "explainer-"));
after(() => rmSync(folder, { recursive: true, force: true }));

const text = { type: "title", title: "Hello" };
const film = (chapters, more = {}) => ({
  title: "Test",
  format: "youtube",
  promise: "One idea",
  dir: folder,
  sources: {
    a: { title: "Report", url: "https://example.com", checked: "2026-12-24" },
  },
  chapters,
  ...more,
});
const one = (scene, more) =>
  film([{ title: "One", scenes: [{ show: text, ...scene }] }], more);
const errorsOf = (it) => checkFilm(it).errors.join("\n");

describe("words and times", () => {
  it("keeps a figure and its unit in one word", () => {
    assert.deepEqual(splitWords("Il a 31 132 skills, soit 26,1 % !"), [
      "Il",
      "a",
      "31\u00a0132",
      "skills,",
      "soit",
      "26,1\u00a0%\u00a0!",
    ]);
  });

  it("puts the recorded times on the script despite mistakes", () => {
    const spoken = ["le", "ciel", "euh", "est", "bleus", "partout"].map(
      (word, i) => ({ word, start: i, end: i + 0.8 }),
    );
    const { words, match } = alignWords(
      splitWords("Le ciel est bleu partout."),
      spoken,
    );
    assert.equal(match, 0.8);
    assert.deepEqual(
      words.map((w) => w.start),
      [0, 1, 3, 3.8, 5],
    );
  });

  it("refuses a recording of another text", () => {
    writeFileSync(
      join(folder, "voice.js"),
      `window.VOICE = ${JSON.stringify({ duration: 2, words: [{ word: "autre", start: 0, end: 1 }] })};\n`,
    );
    const wrong = one({ say: "Le ciel est bleu." }, { voice: "voice.js" });
    assert.throws(() => timeFilm(wrong), /right recording/);
  });

  it("shows an element on its phrase and names a missing one", () => {
    const steps = (on) => ({ type: "steps", items: [{ text: "x", on }] });
    const say = "First we look. Then we cut.";
    const { scenes, words } = timeFilm(one({ say, show: steps("then we") }));
    assert.equal(scenes[0].show.items[0].at, words[3].start - 0.08);
    assert.throws(() => timeFilm(one({ say, show: steps("never") })), /never/);
  });
});

describe("checkFilm", () => {
  it("asks for a source behind every figure, said or drawn", () => {
    assert.match(
      errorsOf(one({ say: "It costs 40 euros." })),
      /without a source/,
    );
    assert.match(
      errorsOf(one({ say: "Look.", show: { type: "title", title: "40 %" } })),
      /without a source/,
    );
    assert.equal(errorsOf(one({ say: "It costs 40 euros.", source: "a" })), "");
    assert.equal(errorsOf(one({ say: "Say 40 euros.", example: true })), "");
    assert.match(
      errorsOf(one({ say: "Look.", source: "b" })),
      /unknown source/,
    );
  });

  it("refuses a greeting, an empty first frame and a loop left open", () => {
    assert.match(errorsOf(one({ say: "Salut à tous, ça va ?" })), /greeting/);
    assert.equal(errorsOf(one({ say: "Hidden costs everywhere." })), "");
    assert.match(
      errorsOf(
        one({ say: "Look.", show: { type: "share", count: 1 }, example: true }),
      ),
      /first frame/,
    );
    const loops = [{ open: "why", close: "because" }];
    assert.match(errorsOf(one({ say: "But why?" }, { loops })), /never closed/);
    assert.match(
      errorsOf(one({ say: "It is because. But why?" }, { loops })),
      /before it opens/,
    );
  });

  it("asks a credit for a picture and chapters for a long film", () => {
    assert.match(
      errorsOf(one({ say: "Look.", show: { type: "image", src: "a.jpg" } })),
      /credit/,
    );
    const say = "This sentence goes on for a while. ".repeat(130);
    assert.match(errorsOf(one({ say })), /at least 3 chapters/);
  });
});

describe("explanation thread", () => {
  const thread = (nodes, more) => ({ type: "thread", nodes, ...more });
  const say = "First we look at it. Then we cut it in two.";
  const errorsFor = (nodes, more) =>
    errorsOf(one({ say, show: thread(nodes, more) }));

  it("joins the threads that follow each other in one map, with their sources", () => {
    const it = film([
      {
        title: "One",
        scenes: [
          { say, source: "a", show: thread([{ text: "Look" }]) },
          { say, show: thread([[{ text: "A", on: "cut" }, { text: "B" }]]) },
          { say: "The end.", show: text },
        ],
      },
    ]);
    const { scenes } = pageData(it, timeFilm(it));
    assert.equal(scenes.length, 2);
    assert.equal(scenes[0].end, scenes[1].start);
    assert.equal(scenes[0].show.nodes.length, 2);
    assert.deepEqual(
      scenes[0].show.notes.map((note) => note.text),
      ["Source: Report", ""],
    );
    assert.ok(scenes[0].show.nodes[1][0].at > scenes[0].show.notes[1].at);
  });

  it("refuses what the camera cannot follow", () => {
    const cut = { text: "Cut", on: "cut" };
    assert.equal(errorsFor([{ text: "Look" }, cut]), "");
    assert.match(errorsFor([cut]), /first frame/);
    assert.match(
      errorsFor([{ text: "x" }, cut, { text: "Look", on: "look" }]),
      /order of the words/,
    );
    assert.match(errorsFor([{ icon: "eye" }]), /needs one of/);
    assert.match(errorsFor([{ src: "shot-2.png" }]), /credit/);
    assert.equal(errorsFor([{ src: "shot-2.png" }], { credit: "Me" }), "");
    assert.match(errorsFor([{ value: 40 }]), /without a source/);
    assert.match(errorsFor([{ text: "x" }, { ...cut, from: 2 }]), /shorter/);
    assert.match(errorsFor([{ show: { type: "image" } }]), /does not fit/);
  });

  it("plays its sound at each box", () => {
    const { scenes } = timeFilm(
      one({
        say,
        show: thread([{ text: "a" }, { text: "b", on: "cut" }], {
          sound: "pop.wav",
        }),
      }),
    );
    const { graph } = audioArgs(film([]), 0, 10, scenes);
    assert.match(graph, /amix=inputs=2/);
  });
});

describe("pages and publishing", () => {
  const chapters = ["One", "Two", "Three"].map((title) => ({
    title,
    scenes: [
      { say: "Some words are said here. ".repeat(9), show: text, source: "a" },
      {
        say: "Then the end.",
        show: { type: "title", title: "x", on: "the end" },
      },
    ],
  }));
  const long = film(chapters, { lang: "fr-FR" });
  const timed = timeFilm(long);

  it("cuts chapters on frames, without a gap or a lost frame", () => {
    const parts = [1, 2, 3].map((chapter) =>
      pageData(long, timed, { chapter }),
    );
    const total = parts.reduce((sum, part) => sum + part.duration, 0);
    assert.ok(Math.abs(total - Math.round(timed.duration * 30) / 30) < 2e-3);
    for (const part of parts) {
      assert.ok(
        Math.abs(part.duration * 30 - Math.round(part.duration * 30)) < 0.02,
      );
      assert.ok(part.scenes[0].start < 1 / 30);
      assert.equal(part.scenes.at(-1).end, part.duration);
      assert.ok(part.scenes[1].show.at < part.duration);
      assert.equal(part.scenes[0].note, "Source : Report");
    }
  });

  it("gives the same page to a chapter when an earlier one changes", () => {
    const edited = structuredClone(long);
    edited.chapters[0].scenes[1].say = "Then a much longer end, the end.";
    const strip = (it) => {
      const data = pageData(it, timeFilm(it), { chapter: 3 });
      return data.scenes.map((scene) => scene.show.title);
    };
    assert.deepEqual(strip(edited), strip(long));
  });

  it("writes chapters, sources and readable subtitles", () => {
    const notes = description(long, timed);
    assert.match(notes, /^00:00 One$/m);
    assert.match(notes, /- Report: https:\/\/example\.com/);
    const srt = subtitles(
      draftTimes(splitWords("Un deux trois. Quatre cinq.")),
    );
    assert.match(srt, /^1\n00:00:00,000 --> /);
    assert.equal(srt.match(/-->/g).length, 2);
  });

  it("mixes voice, music and the sounds of its scenes, or none", () => {
    assert.equal(audioArgs(long, 0, 10), null);
    const both = audioArgs({ ...long, voice: "v.js", music: "m.wav" }, 5, 10);
    assert.match(both.graph, /sidechaincompress/);
    assert.ok(both.inputs.includes(join(folder, "v.wav")));
    const scenes = [
      { start: 6, sound: "a.wav" },
      { start: 1, sound: "b.wav" },
    ];
    const sounds = audioArgs(long, 5, 10, scenes);
    assert.match(sounds.graph, /^\[1:a\].*adelay=1000.*amix=inputs=1/);
  });

  it("names what is missing in a film file", () => {
    const path = join(folder, "film.json");
    writeFileSync(
      path,
      JSON.stringify({ title: "x", chapters: [{ scenes: [{ say: "a" }] }] }),
    );
    assert.throws(() => loadFilm(path), /scene 1\.1: "show"/);
  });
});

describe("read_retention", () => {
  const curve = (drop) =>
    `Position;Audience\n${Array.from({ length: 101 }, (_, i) => {
      const y = 100 - Math.min(i, 5) * 6 - i * 0.2 - (i > 60 ? drop : 0);
      return `${i};${String(y.toFixed(1)).replace(".", ",")} %`;
    }).join("\n")}`;

  it("finds the drop on a curve in percent", () => {
    const read = readCurve(parseCurve(curve(12), 600));
    assert.deepEqual([read.drop.at, read.drop.until], [360, 366]);
    assert.ok(Math.abs(read.drop.change + 12) < 0.1);
    assert.ok(Math.abs(read.usualPerMinute - 2) < 0.1);
    assert.ok(Math.abs(read.intro.kept - 0.69) < 0.02);
  });

  it("invents no drop on a regular curve", () => {
    assert.equal(readCurve(parseCurve(curve(0), 600)).drop, null);
  });

  it("refuses another file", () => {
    assert.throws(() => parseCurve("a,b\n1,2", 600), /10 points/);
  });
});
