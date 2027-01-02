# /// script
# requires-python = ">=3.10,<3.14"
# dependencies = ["kokoro-onnx==0.7.0", "soundfile==0.14.0"]
# ///
"""Say a script with a synthetic voice, on this computer, with the time of each word.

Usage:
  uv run speak.py film.json take.wav words.json --language fr
  uv run speak.py script.txt take.wav words.json --language en [--voice af_heart] [--speed 1.0]
                  [--pronounce "SaaS=sass" --pronounce "GIF=jif"] [--chapter 1] [--download]

film.json is the file of explainer_film.mjs; a text file gives one scene per paragraph.
The words keep the spelling of the script: no transcription is needed. Then:
  node voice_track.mjs take.wav words.json voice
The script never leaves the computer. --download fetches the model once (354 MB).
"""

import argparse
import hashlib
import json
import os
import re
import sys
import urllib.request
from pathlib import Path

RELEASE = "https://github.com/thewh1teagle/kokoro-onnx/releases/download/model-files-v1.1/"
FILES = {
    "kokoro-v1.0.onnx": "beb0d1848dee9a49da392cc3df26958d46cfa35d321edf434f52949153f0df3a",
    "voices-v1.0.bin": "bca610b8308e8d99f32e6fe4197e7ec01679264efed0cac9140fe9c29f1fbf7d",
}
# Language of the phonemes, then the default voice.
LANGUAGES = {
    "en": ("en-us", "af_heart"),
    "en-gb": ("en-gb", "bf_emma"),
    "fr": ("fr-fr", "ff_siwis"),
    "es": ("es", "ef_dora"),
    "it": ("it", "if_sara"),
    "pt-br": ("pt-br", "pf_dora"),
    "hi": ("hi", "hf_alpha"),
}
CREDITS = {"ff_siwis": "Voice: Kokoro ff_siwis, trained on the SIWIS corpus (CC BY 4.0)"}
SENTENCE_PAUSE = 0.28
SCENE_PAUSE = 0.45
CHAPTER_PAUSE = 0.8


def cache_folder():
    base = os.environ.get("LOCALAPPDATA") or os.environ.get("XDG_CACHE_HOME") or Path.home() / ".cache"
    return Path(base) / "create-video" / "kokoro"


def fetch(name, folder):
    """Download to a temporary name: a file is there only when its checksum is right."""
    part = folder / f"{name}.part"
    digest = hashlib.sha256()
    with urllib.request.urlopen(RELEASE + name, timeout=60) as source, part.open("wb") as out:  # noqa: S310 (fixed https address)
        while chunk := source.read(1 << 20):
            digest.update(chunk)
            out.write(chunk)
    if digest.hexdigest() != FILES[name]:
        part.unlink()
        raise ValueError(f"{name}: wrong checksum, file refused")
    part.replace(folder / name)


def read_scenes(path, only=None):
    """List of (text, pause after it), for the whole script or for one chapter of a film."""
    raw = path.read_text(encoding="utf-8-sig")
    if path.suffix.lower() != ".json":
        return [(" ".join(p.split()), SCENE_PAUSE) for p in re.split(r"\n\s*\n", raw) if p.strip()]
    chapters = json.loads(raw)["chapters"]
    if only is not None:
        if not 1 <= only <= len(chapters):
            raise ValueError(f"there is no chapter {only}")
        chapters = [chapters[only - 1]]
    scenes = []
    for chapter in chapters:
        says = [scene["say"] for scene in chapter["scenes"]]
        scenes += [(say, SCENE_PAUSE) for say in says[:-1]] + [(says[-1], CHAPTER_PAUSE)]
    return scenes


def split_sentences(text):
    return [s for s in re.split(r"(?<=[.!?…])\s+", text.strip()) if re.search(r"\w", s)]


def split_words(sentence):
    """Words as written. A mark alone ("?" in French) stays with the word before it."""
    words = []
    for piece in sentence.split():
        if words and not re.search(r"\w", piece) and piece not in "«“(":
            words[-1] += f" {piece}"
        else:
            words.append(piece)
    return words


def spoken(words, sounds):
    """The words as they must be said, one text for each, and the names of `sounds` met.

    Finds a name after an elision ("l'IA") and over several words ("New York").
    """
    text, used = "\0".join(words), set()
    for name in sorted(sounds, key=len, reverse=True):
        # A single letter is not the elision of another word: "C" leaves "C'est" alone.
        end = r"(?![\w'’])" if len(name) == 1 else r"(?!\w)"
        pattern = r"(?<!\w)" + r"[\0 ]".join(map(re.escape, name.split())) + end

        def say(match, name=name):
            used.add(name)
            parts = sounds[name].split(" ", match[0].count("\0"))
            return "\0".join(parts + [""] * (match[0].count("\0") + 1 - len(parts)))

        text = re.sub(pattern, say, text, flags=re.IGNORECASE)
    return text.split("\0"), used


def phonemes_of(engine, text, language):
    """The sounds of a text. Around a foreign word espeak writes "(en)" and "(fr)",
    which the voice would say."""
    return re.sub(r"\([a-z]{2,3}(?:-[a-z0-9]+)*\)", "", engine.tokenizer.phonemize(text, language))


def place_words(words, lengths, marks):
    """Share the sounds of a sentence among its words, in order, by their number of phonemes.

    marks: (start, end) of each phoneme heard. The voice links words, so the phonemes of
    the sentence are not exactly those of its words: the share absorbs the difference.
    """
    total = sum(lengths)
    timed, done = [], 0
    for word, length in zip(words, lengths, strict=True):
        first = min(round(done / total * len(marks)), len(marks) - 1)
        done += length
        last = max(first, min(round(done / total * len(marks)), len(marks)) - 1)
        timed.append({"word": word, "start": round(marks[first][0], 3), "end": round(marks[last][1], 3)})
    return timed


def say_all(engine, scenes, voice, language, speed, sounds):
    import numpy as np

    parts, segments, offset, used = [], [], 0.0, set()
    sentences = [
        (s, pause if i == len(split) - 1 else SENTENCE_PAUSE)
        for text, pause in scenes
        for split in [split_sentences(text)]
        for i, s in enumerate(split)
    ]
    for sentence, pause in sentences:
        words = split_words(sentence)
        said, met = spoken(words, sounds)
        used |= met
        phonemes = phonemes_of(engine, " ".join(filter(None, said)), language)
        audio, rate, timings = engine.create_timed(phonemes, voice, speed=speed, is_phonemes=True)
        is_sound = re.compile(r"\w").search
        marks = [(t.start + offset, t.end + offset) for t in timings if is_sound(t.phoneme)]
        lengths = [max(1, len(re.findall(r"\w", phonemes_of(engine, w, language)))) for w in said]
        timed = place_words(words, lengths, marks)
        segments.append({"text": sentence, "start": timed[0]["start"], "end": timed[-1]["end"], "words": timed})
        silence = np.zeros(round(pause * rate), dtype=np.float32)
        parts += [audio, silence]
        offset += (len(audio) + len(silence)) / rate
    return np.concatenate(parts), rate, segments, used


def main(argv=None):
    parser = argparse.ArgumentParser(description="Say a script with a local synthetic voice.")
    parser.add_argument("script", type=Path, help="film.json, or a text file")
    parser.add_argument("sound", type=Path, help="sound to write (.wav)")
    parser.add_argument("words", type=Path, help="word times to write (.json)")
    parser.add_argument("--language", required=True, choices=LANGUAGES)
    parser.add_argument("--voice", help="another voice of the model")
    parser.add_argument("--speed", type=float, default=1.0, help="0.8 to 1.2 stays natural")
    parser.add_argument("--pronounce", action="append", default=[], metavar="WORD=SOUND")
    parser.add_argument("--chapter", type=int, help="one chapter of film.json, to listen first")
    parser.add_argument("--download", action="store_true", help="fetch the model, once")
    args = parser.parse_args(argv)
    try:
        if args.sound.suffix.lower() != ".wav" or args.words.suffix.lower() != ".json":
            raise ValueError("the outputs must be a .wav file, then a .json file")
        if args.words.resolve() == args.script.resolve():
            raise ValueError("the words would overwrite the script: choose another name")
        if not all("=" in p for p in args.pronounce):
            raise ValueError('--pronounce takes "WORD=SOUND"')
        sounds = {word.strip().lower(): sound.strip() for word, sound in (p.split("=", 1) for p in args.pronounce)}
        scenes = read_scenes(args.script, args.chapter)
        if not any(split_sentences(text) for text, _ in scenes):
            raise ValueError("nothing to say in this script")

        folder = cache_folder()
        missing = [name for name in FILES if not (folder / name).is_file()]
        if missing and not args.download:
            raise ValueError(
                f"the voice model is not here ({', '.join(missing)}). It is free, 354 MB, kept in {folder}. "
                "With the user's agreement, run again with --download"
            )
        folder.mkdir(parents=True, exist_ok=True)
        for name in missing:
            print(f"GET   {RELEASE}{name}", flush=True)
            fetch(name, folder)

        import soundfile
        from kokoro_onnx import Kokoro

        engine = Kokoro(str(folder / "kokoro-v1.0.onnx"), str(folder / "voices-v1.0.bin"))
        language, default_voice = LANGUAGES[args.language]
        voice = args.voice or default_voice
        if voice not in engine.get_voices():
            raise ValueError(f"unknown voice {voice}: {', '.join(engine.get_voices())}")
        audio, rate, segments, used = say_all(engine, scenes, voice, language, args.speed, sounds)
        soundfile.write(str(args.sound), audio, rate)
        transcript = {"language": args.language, "synthetic": voice, "segments": segments}
        args.words.write_text(json.dumps(transcript, ensure_ascii=False, indent=1), encoding="utf-8")
    except (ValueError, KeyError, OSError) as error:
        print(f"FAIL  {error}", file=sys.stderr)
        return 1
    count = sum(len(s["words"]) for s in segments)
    print(f"VOICE {len(audio) / rate:.2f}s, {count} words, {voice} -> {args.sound}, {args.words}")
    for name in sounds.keys() - used:
        print(f'CHECK --pronounce "{name}" is nowhere in this text: nothing changed')
    if voice in CREDITS:
        print(f"CREDIT {CREDITS[voice]}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
