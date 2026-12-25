import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "skills" / "create-presentation" / "scripts"))
import export_deck


class ExportDeckTests(unittest.TestCase):
    def test_split_and_read_slides_ignores_scripts(self) -> None:
        html = (
            "<html><head><title>T</title><script>alert(1)</script></head>"
            '<body><section id="s1" aria-label="Cover"><h1>Hi</h1><aside>(≈ 60 s) Hello</aside></section>'
            '<section id="s2" class="appendix"><h2>Refs</h2></section></body></html>'
        )
        head, sections = export_deck.split_deck(html)
        self.assertNotIn("<script>", head)
        slides = export_deck.read_slides(sections)
        self.assertEqual(len(slides), 2)
        self.assertEqual(slides[0].title, "Cover")
        self.assertTrue(slides[1].appendix)

    def test_check_timing_within_window(self) -> None:
        slides = [export_deck.Slide("A", "(≈ 8 min) talk"), export_deck.Slide("B", "(≈ 90 s) close")]
        self.assertEqual(export_deck.check_timing(slides, 10), [])
        self.assertEqual(len(export_deck.check_timing(slides, 20)), 1)

    def test_check_sources_flags_unsourced_figure(self) -> None:
        slides = [export_deck.Slide("Cover", ""), export_deck.Slide("Stat", ""), export_deck.Slide("Cited", "")]
        sections = [
            "<section><h1>50%</h1></section>",
            "<section><p>42% faster</p></section>",
            "<section><p>42% faster</p><footer>DORA (2025)</footer></section>",
        ]
        problems = export_deck.check_sources(slides, sections)
        self.assertEqual(len(problems), 1)
        self.assertIn("slide 2", problems[0])

    def test_check_presenter_optional_team(self) -> None:
        sections = ["<section><h1>Talk</h1><p>Jane Doe</p></section>"]
        self.assertEqual(export_deck.check_presenter(sections, "Jane Doe"), [])
        self.assertEqual(len(export_deck.check_presenter(sections, "Jane Doe", "Platform")), 1)

    def test_contrast_ratio_black_on_white(self) -> None:
        ratio = export_deck.contrast_ratio([0, 0, 0, 255], 1.0, [[255, 255, 255, 255]])
        self.assertGreater(ratio, 20.0)

    def test_check_self_contained_flags_remote_files_not_links(self) -> None:
        html = (
            '<style>@import url("https://fonts.example/a.css");</style><img alt="x" src="https://img.example/b.png">'
            '<img src="data:image/webp;base64,AA=="><a href="https://arxiv.org/abs/1">Paper</a>'
            '<svg xmlns="http://www.w3.org/2000/svg"></svg>'
        )
        problems = export_deck.check_self_contained(html)
        self.assertEqual(len(problems), 2)

    def test_design_css_loads_nothing_from_the_web(self) -> None:
        css = Path(export_deck.__file__).parents[1] / "references" / "design.css"
        self.assertEqual(export_deck.check_self_contained(css.read_text(encoding="utf-8")), [])


if __name__ == "__main__":
    unittest.main()
