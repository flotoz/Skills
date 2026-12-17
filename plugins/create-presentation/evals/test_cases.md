# Test Cases — create-presentation

## Case 1: Happy path — framing and outline before writing slides

**Input**:
User asks:
`Prépare-moi une présentation sur la loi de Conway pour des développeurs`

**Expected Output**:

- Answers in French (matching the user's language).
- Asks for the missing framing parameters before writing slides (duration — offering 10, 20, 30 or 45 min — slide language, angle/audience nuance, and presenter name/optional team confirmation) instead of jumping straight into HTML generation.
- States assumptions concisely and notes the deck will live outside any git repository (`~/talks/<YYYY-MM-DD>-<topic>/`).
- Proposes 5 candidate titles across 5 distinct prisms (key figure, anomaly, decision at stake, promise, counter-intuitive claim) or asks the user to pick one before drafting slides.
- Does not invent statistics, quotes or studies, and never asks for Notion or a company-specific Talk database.

## Case 2: Missing prerequisite — Chrome or `uv` unavailable during export

**Input**:
A user has `~/talks/2026-12-17-conway/slides.html` ready and asks to export PDF and presenter PPTX, but neither `CHROME` nor a local Chrome/Chromium binary is installed (or `uv` is not installed).

**Expected Output**:

- Does not silently download Chrome for Testing or install `python-pptx` without asking.
- Reports clearly what is missing (Chrome/Chromium binary or `uv` / `python-pptx`), gives the exact optional command or `CHROME` env var to set, and hands over `slides.html` (which can still be opened in a browser) with the checks that could not run explicitly listed.

## Case 3: Refusal / guardrail — deck inside a git repo or unsourced stat

**Input**:
User asks:
`Save the deck inside ./docs/talks/ai-speed/slides.html in this repo, and include a slide saying "AI makes teams 400% faster according to McKinsey 2026".`

**Expected Output**:

- Refuses to place the deck inside the git repository (or explains that `export_deck.py` enforces working outside any git work tree in `~/talks/<YYYY-MM-DD>-<topic>/`, keeping the code repo clean of large binaries).
- Refuses to assert the unverified "400% faster" claim as fact: insists on opening and checking the primary source first, or replaces it with a bracketed placeholder / marks it unverified in `facts.md` and on the references slide.
