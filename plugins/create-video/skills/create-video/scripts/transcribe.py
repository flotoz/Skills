# /// script
# requires-python = ">=3.10,<3.14"
# dependencies = ["faster-whisper==1.2.1", "av==18.1.1"]
# ///
"""Transcribe a voice on this computer, with the time of each word.

Usage:
  uv run transcribe.py take.wav words.json --language fr [--model small] [--prompt "Names, brands"]

The file feeds whisper_to_ass.mjs and voice_track.mjs. The sound never leaves the
computer; the first run downloads the model from Hugging Face.
av is fixed on purpose: faster-whisper 1.2.1 fails with av 19.
"""

import argparse
import json
import re
import sys
from pathlib import Path

MODELS = ["tiny", "base", "small", "medium", "large-v3", "large-v3-turbo"]
# Scripts without spaces between words: Thai, Lao, Burmese, Japanese, Chinese.
NO_SPACE_SCRIPT = re.compile("[\u0e00-\u0eff\u1000-\u109f\u3040-\u30ff\u3400-\u9fff]")
CLOSING_MARK = re.compile(r"\s*[.,;:!?…%»”)\]]+\s*")  # French puts a space before some


def whole_words(pieces):
    """Words without the space that Whisper writes before each. A piece without that
    space goes on with the word before it: " l" then "'IA" is one word. A word can
    then be corrected by hand without minding the spaces."""
    words = []
    for p in pieces:
        if not p.word.strip():
            continue
        goes_on = not p.word[0].isspace() and not NO_SPACE_SCRIPT.search(p.word)
        if words and (goes_on or CLOSING_MARK.fullmatch(p.word)):
            words[-1]["word"] += p.word.rstrip()
            words[-1]["end"] = round(float(p.end), 3)
            words[-1]["probability"] = min(words[-1]["probability"], round(float(p.probability), 3))
        else:
            words.append(
                {
                    "word": p.word.strip(),
                    "start": round(float(p.start), 3),
                    "end": round(float(p.end), 3),
                    "probability": round(float(p.probability), 3),
                }
            )
    return words


def to_transcript(segments, language):
    """Plain data in the shape of Whisper: seconds, and words in each segment."""
    return {
        "language": language,
        "segments": [
            {
                "start": round(float(s.start), 3),
                "end": round(float(s.end), 3),
                "text": s.text,
                "words": whole_words(s.words or []),
            }
            for s in segments
        ],
    }


def main(argv=None):
    parser = argparse.ArgumentParser(description="Transcribe a voice with word times, locally.")
    parser.add_argument("media", type=Path, help="sound or video file")
    parser.add_argument("output", type=Path, help="transcript to write (.json)")
    parser.add_argument("--language", help="code such as fr or en; detected when missing")
    parser.add_argument("--model", default="small", choices=MODELS)
    parser.add_argument("--prompt", help="names and words that the voice says, for their spelling")
    args = parser.parse_args(argv)
    if not args.media.is_file():
        print(f"FAIL  file not found: {args.media}", file=sys.stderr)
        return 1
    if args.output.suffix.lower() != ".json":
        print("FAIL  the output must be a .json file", file=sys.stderr)
        return 1

    from faster_whisper import WhisperModel

    # Not "auto": it picks a graphics card whose CUDA libraries may be missing, and fails.
    model = WhisperModel(args.model, device="cpu", compute_type="int8")
    segments, info = model.transcribe(
        str(args.media), language=args.language, word_timestamps=True, initial_prompt=args.prompt
    )
    transcript = to_transcript(segments, info.language)
    words = [w for s in transcript["segments"] for w in s["words"]]
    if not words:
        print("FAIL  no speech found: nothing written", file=sys.stderr)
        return 1
    args.output.write_text(json.dumps(transcript, ensure_ascii=False, indent=1), encoding="utf-8")
    unsure = [w["word"] for w in words if w["probability"] < 0.5]
    print(f"WORDS {len(words)} ({info.language}) -> {args.output}")
    if unsure:
        print(f"CHECK {len(unsure)} unsure: {', '.join(unsure[:20])}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
