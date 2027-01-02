"""Tests of speak.py and transcribe.py that need neither their packages nor a model."""

import json
import os
import sys
import tempfile
import unittest
from pathlib import Path
from types import SimpleNamespace as Box
from unittest import mock

sys.path.insert(0, str(Path(__file__).parents[2] / "skills/create-video/scripts"))

import speak  # noqa: E402
import transcribe  # noqa: E402


class Speak(unittest.TestCase):
    def test_words_keep_the_french_marks(self):
        self.assertEqual(speak.split_words("Où va « l'IA » ?"), ["Où", "va", "«", "l'IA » ?"])

    def test_pronunciation_changes_the_sound_only(self):
        sounds = {"saas": "sasse", "ia": "i a", "new york": "nou york", "c": "sé", "gif": "jif"}
        words = ["SaaS,", "l'IA", "d’IA", "New", "York.", "C'est", "media", "code"]
        said, used = speak.spoken(words, sounds)
        self.assertEqual(said, ["sasse,", "l'i a", "d’i a", "nou", "york.", "C'est", "media", "code"])
        self.assertEqual(used, {"saas", "ia", "new york"})
        self.assertEqual(speak.spoken(["New", "York"], {"new york": "niouyork"})[0], ["niouyork", ""])

    def test_language_marks_are_not_said(self):
        marked = "lə (en)mˈɑːkɪtɪŋ(fr) avˌɛk (en-us)ɡˈuːɡəl(fr-fr)"
        engine = Box(tokenizer=Box(phonemize=lambda text, language: marked))
        self.assertEqual(speak.phonemes_of(engine, "", "fr-fr"), "lə mˈɑːkɪtɪŋ avˌɛk ɡˈuːɡəl")

    def test_words_follow_each_other_over_the_sounds(self):
        marks = [(i / 10, (i + 1) / 10) for i in range(6)]
        words = speak.place_words(["ab", "c", "def"], [2, 1, 3], marks)
        self.assertEqual([(w["start"], w["end"]) for w in words], [(0.0, 0.2), (0.2, 0.3), (0.3, 0.6)])
        # The voice links words: fewer sounds than the words have alone.
        linked = speak.place_words(["ab", "c", "def"], [2, 1, 3], marks[:4])
        starts = [w["start"] for w in linked]
        self.assertEqual(starts, sorted(starts))
        self.assertEqual(linked[-1]["end"], 0.4)

    def test_film_gives_its_scenes_and_a_missing_model_stops(self):
        with tempfile.TemporaryDirectory() as folder:
            film = Path(folder, "film.json")
            scenes = [{"say": "One."}, {"say": "Two."}]
            film.write_text(json.dumps({"chapters": [{"scenes": scenes}]}), encoding="utf-8")
            self.assertEqual([text for text, _ in speak.read_scenes(film)], ["One.", "Two."])
            self.assertEqual(len(speak.read_scenes(film, 1)), 2)
            self.assertRaises(ValueError, speak.read_scenes, film, 2)
            out = [str(Path(folder, "a.wav")), str(Path(folder, "a.json"))]
            with mock.patch.dict(os.environ, {"XDG_CACHE_HOME": folder, "LOCALAPPDATA": folder}):
                self.assertEqual(speak.main([str(film), *out, "--language", "en"]), 1)
            self.assertFalse(Path(out[0]).exists())


class Transcribe(unittest.TestCase):
    def test_shape(self):
        word = Box(word=" Hi", start=0, end=0.5, probability=0.9)
        result = transcribe.to_transcript([Box(start=0, end=0.5, text=" Hi", words=[word])], "en")
        self.assertEqual(result["segments"][0]["words"][0]["end"], 0.5)

    def test_words_are_whole_and_bare(self):
        def words(*texts):
            return transcribe.whole_words(
                [Box(word=t, start=i, end=i + 1, probability=1 - i / 10) for i, t in enumerate(texts)]
            )

        french = words(" que", " l", "'IA", " code", " ?")
        self.assertEqual([w["word"] for w in french], ["que", "l'IA", "code ?"])
        self.assertEqual((french[1]["start"], french[1]["end"], french[1]["probability"]), (1, 3, 0.8))
        self.assertEqual([w["word"] for w in words("你", "好", "。")], ["你", "好。"])

    def test_missing_file(self):
        self.assertEqual(transcribe.main(["none.wav", "out.json"]), 1)


if __name__ == "__main__":
    unittest.main()
