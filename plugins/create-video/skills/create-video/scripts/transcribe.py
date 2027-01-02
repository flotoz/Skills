# /// script
# requires-python = ">=3.10,<3.14"
# dependencies = ["faster-whisper==1.2.1", "av==16.1.0"]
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
import sys
from pathlib import Path

MODELS = ["tiny", "base", "small", "medium", "large-v3", "large-v3-turbo"]


def to_transcript(segments, language):
    """Plain data in the shape of Whisper: seconds, and words in each segment."""
    return {
        "language": language,
        "segments": [
            {
                "start": round(float(s.start), 3),
                "end": round(float(s.end), 3),
                "text": s.text,
                "words": [
                    {
                        "word": w.word,
                        "start": round(float(w.start), 3),
                        "end": round(float(w.end), 3),
                        "probability": round(float(w.probability), 3),
                    }
                    for w in s.words or []
                ],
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

    model = WhisperModel(args.model, device="auto", compute_type="auto")
    segments, info = model.transcribe(
        str(args.media), language=args.language, word_timestamps=True, initial_prompt=args.prompt
    )
    transcript = to_transcript(segments, info.language)
    words = [w for s in transcript["segments"] for w in s["words"]]
    if not words:
        print("FAIL  no speech found: nothing written", file=sys.stderr)
        return 1
    args.output.write_text(json.dumps(transcript, ensure_ascii=False, indent=1), encoding="utf-8")
    unsure = [w["word"].strip() for w in words if w["probability"] < 0.5]
    print(f"WORDS {len(words)} ({info.language}) -> {args.output}")
    if unsure:
        print(f"CHECK {len(unsure)} unsure: {', '.join(unsure[:20])}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
