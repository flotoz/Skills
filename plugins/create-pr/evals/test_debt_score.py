import argparse
import sys
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / "skills" / "create-pr" / "scripts"))
import debt_score  # noqa: E402


class DebtScoreTests(unittest.TestCase):
    def test_clean_diff_scores_10(self) -> None:
        diff = "\n".join([
            "+++ b/src/app.ts",
            "@@ -1,0 +1,2 @@",
            "+export const add = (a: number, b: number) => a + b;",
        ])
        result = debt_score.score(diff)
        self.assertEqual(result.value, 10)
        self.assertIn("no debt added or removed", debt_score.fold(result))

    def test_untracked_todo_deducts_two(self) -> None:
        diff = "\n".join([
            "+++ b/src/quote.ts",
            "@@ -1,0 +1,1 @@",
            "+// TODO: add upper bound",
        ])
        result = debt_score.score(diff)
        self.assertEqual(result.value, 8)
        self.assertEqual(result.findings[0].kind, "untracked")

    def test_tracked_todo_deducts_one(self) -> None:
        diff = "\n".join([
            "+++ b/src/quote.ts",
            "@@ -1,0 +1,1 @@",
            "+// TODO: docs/backlog/2026-12-01-upper-bound.md",
        ])
        result = debt_score.score(diff)
        self.assertEqual(result.value, 9)
        self.assertEqual(result.findings[0].kind, "tracked")

    def test_technical_debt_capped_at_three(self) -> None:
        diff = "\n".join([
            "+++ b/src/quote.ts",
            "@@ -1,0 +1,3 @@",
            "+// TODO: one",
            "+// FIXME: two",
            "+// HACK: three",
        ])
        result = debt_score.score(diff)
        self.assertEqual(result.value, 7)
        self.assertEqual(result.technical_capped, 3)

    def test_accidental_debt_caps_score_and_blocks_repaid_credit(self) -> None:
        diff = "\n".join([
            "+++ b/src/quote.ts",
            "@@ -1,1 +1,0 @@",
            "-// TODO: old",
        ])
        judged = [debt_score.judged_item("projects+irreversible", "src/quote.ts:10: breaking contract")]
        result = debt_score.score(diff, judged)
        self.assertEqual(result.cap, 5)
        self.assertEqual(result.value, 5)

    def test_rejects_flag_like_base_ref(self) -> None:
        with self.assertRaises(argparse.ArgumentTypeError):
            debt_score.validate_base_ref("--output=/tmp/pwn")


if __name__ == "__main__":
    unittest.main()
