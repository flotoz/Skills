# /// script
# requires-python = ">=3.11"
# dependencies = ["python-pptx==1.0.2"]
# ///
"""Export a deck's slides.html to a static PDF and a presenter PPTX.

<out>/<name>.pdf             one 1920x1080 page per slide, final state, to project and read
<out>/<name>-presenter.pptx  one full-bleed image per click step (PNG or JPEG), fading in, speaker notes in notes pane

Every slide is a `<section id="sN" aria-label="<title>">` child of <body>; its speaker notes are an `<aside>` inside
it; a click step is an element with class "fragment". A section with class "appendix" is kept in the PDF and hidden in
the PPTX slideshow.

Run:
  uv run export_deck.py <slides.html> <out-dir> <name> --duration <minutes> --presenter "<First Last>"
                        [--team "<Team>"] [--keep-renders]

Both <slides.html> and <out-dir> must sit outside any git work tree.
Chrome: uses $CHROME, else a local Chrome/Chromium executable (never downloads a browser automatically).
"""

from __future__ import annotations

import argparse
import html
import io
import itertools
import json
import os
import re
import shutil
import subprocess
import sys
import tempfile
from concurrent.futures import ThreadPoolExecutor
from dataclasses import dataclass
from pathlib import Path

MACOS_CHROME = "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"
CHROME_NAMES = ("google-chrome", "google-chrome-stable", "chromium", "chromium-browser", "chrome")
WINDOWS_CHROME_ROOTS = ("PROGRAMFILES", "PROGRAMFILES(X86)", "LOCALAPPDATA")
WINDOWS_CHROME = Path("Google", "Chrome", "Application", "chrome.exe")
MAX_FILE_BYTES = 20 * 1024 * 1024
FAST, MEDIUM = "fast", "med"
JPEG_QUALITY = 90
FULL_CHROMA = 0
MAX_CHROME_JOBS = 6
CHROME_TIMEOUT_S = 120
SLIDE_WIDTH_EMU, SLIDE_HEIGHT_EMU = 12192000, 6858000
TITLE_NAME_LIMIT = 120
SHEET_TILES = 4
TILE_WIDTH, TILE_HEIGHT = 960, 540
TALKS_FOLDER = "~/talks/<YYYY-MM-DD>-<topic>/"
ID = re.compile(r'\sid="[^"]*"')
MIN_TEXT_PX = 24
MIN_CONTRAST = 4.5
QUESTION_SLACK_MIN = 2
TIMING = re.compile(r"\(≈\s*(\d+)\s*(?:(s)|min(?:\s*(\d+))?)\s*\)")
FIGURE = re.compile(r"\d[\d\u202f\u00a0 .,]*\s?(?:%|×|€|\$|Md\b|milliards?|millions?|billions?|fois)", re.I)
SOURCE = re.compile(r"\((?:19|20)\d{2}[a-z]?\)|\bsources?\s*:|d['’]après|adapted from|\bobservation\b", re.I)
NO_SOURCE = re.compile(r"\sdata-no-source\b")
HIDDEN_TEXT = re.compile(r"<(aside|style)\b.*?</\1>", re.S)
REPORT = re.compile(r'<pre id="export-deck-report">(.*?)</pre>', re.S)
MEASURE_JS = """<script>
addEventListener("load", () => document.fonts.ready.then(() => {
  const ctx = document.createElement("canvas").getContext("2d", {willReadFrequently: true});
  const rgba = c => { ctx.clearRect(0, 0, 1, 1); ctx.fillStyle = "#0000"; ctx.fillStyle = c;
    ctx.fillRect(0, 0, 1, 1); return Array.from(ctx.getImageData(0, 0, 1, 1).data); };
  const out = [], families = new Set();
  document.querySelectorAll("body > section").forEach((section, index) => {
    const box = section.getBoundingClientRect();
    for (const el of section.querySelectorAll("*")) {
      if (el.closest("aside, svg, style, .export-deck-number")) continue;
      if (![...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim())) continue;
      const style = getComputedStyle(el), r = el.getBoundingClientRect();
      if (style.visibility === "hidden" || !r.width || !r.height) continue;
      let opacity = 1, image = false; const layers = [];
      for (let a = el; a; a = a.parentElement) {
        const s = getComputedStyle(a);
        opacity *= parseFloat(s.opacity); layers.push(rgba(s.backgroundColor));
        image = image || s.backgroundImage !== "none";
      }
      if (opacity < 0.05) continue;
      families.add(style.fontFamily.split(",")[0].trim().replace(/^["']|["']$/g, ""));
      out.push({slide: index + 1, text: el.textContent.trim().slice(0, 40), size: parseFloat(style.fontSize),
        outside: r.left < box.left - 1 || r.top < box.top - 1 || r.right > box.right + 1 || r.bottom > box.bottom + 1,
        color: rgba(style.color), opacity, layers, image});
    }
  });
  const loaded = new Set([...document.fonts].filter(f => f.status === "loaded").map(f => f.family.replace(/^["']|["']$/g, "")));
  const generic = ["serif", "sans-serif", "monospace", "ui-monospace", "cursive", "fantasy", "system-ui", "-apple-system", "BlinkMacSystemFont"];
  const width = font => { ctx.font = `72px ${font}`; return ctx.measureText("mmmmmmmmmmlli").width; };
  const installed = f => ["monospace", "serif"].some(g => width(`"${f}", ${g}`) !== width(g));
  const missingFonts = [...families].filter(f => !generic.includes(f) && !loaded.has(f) && !installed(f));
  const pre = document.createElement("pre"); pre.id = "export-deck-report";
  pre.textContent = JSON.stringify({texts: out, missingFonts}); document.body.append(pre);
}));
</script>"""
REMOTE = re.compile(
    r"""(?:@import\s+(?:url\()?|url\(|<(?:img|script|video|audio|source|iframe)\b[^>]*?\ssrc=|<link\b[^>]*?\shref=)\s*["']?(https?://[^"')\s>]+)""",
    re.I,
)
SECTION = re.compile(r"<section\b[^>]*>.*?</section>", re.S)
ASIDE = re.compile(r"<aside\b[^>]*>(.*?)</aside>", re.S)
LABEL = re.compile(r'aria-label="([^"]*)"')
APPENDIX = re.compile(r'class="[^"]*\bappendix\b')
FRAGMENT = re.compile(r'class="([^"]*\bfragment\b[^"]*)"')
HEADING = re.compile(r"<h[12]\b[^>]*>(.*?)</h[12]>", re.S)
SCRIPT = re.compile(r"<script\b.*?</script>", re.S)
STATIC_CSS = (
    "<style>@page{size:1920px 1080px;margin:0}"
    "html,body{background:none!important;margin:0!important;padding:0!important;"
    "gap:0!important;display:block!important;zoom:1!important}"
    "body>section{break-after:page;display:flex!important;visibility:visible!important;"
    "opacity:1!important;transform:none!important}body>section:last-of-type{break-after:auto}"
    "aside{display:none!important}*{animation:none!important;transition:none!important;"
    "-webkit-print-color-adjust:exact;print-color-adjust:exact}"
    ".fragment{opacity:1!important;transform:none!important}"
    ".fragment.not-yet{opacity:0!important}body>section{position:relative}"
    ".export-deck-number{position:absolute!important;display:block!important;top:40px!important;right:64px!important;"
    "font-size:22px!important;opacity:.55!important;font-variant-numeric:tabular-nums}</style>"
)


@dataclass(frozen=True)
class Slide:
    title: str
    notes: str
    appendix: bool = False


def split_deck(page: str) -> tuple[str, list[str]]:
    head = SCRIPT.sub("", page[: page.index("<body")])
    return head, SECTION.findall(SCRIPT.sub("", page))


def plain(fragment: str) -> str:
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", fragment))).strip()


def read_slides(sections: list[str]) -> list[Slide]:
    slides = []
    for number, section in enumerate(sections, 1):
        opening = section[: section.index(">")]
        label = LABEL.search(opening)
        heading = HEADING.search(section)
        title = label.group(1) if label else plain(heading.group(1)) if heading else f"Slide {number}"
        notes = " ".join(ASIDE.findall(section))
        slides.append(Slide(plain(title), plain(notes), bool(APPENDIX.search(opening))))
    return slides


def _hide_fragments_from(section: str, shown: int) -> str:
    order = itertools.count()
    return FRAGMENT.sub(lambda m: m.group(0) if next(order) < shown else f'class="{m.group(1)} not-yet"', section)


def click_steps(section: str) -> list[str]:
    count = len(FRAGMENT.findall(section))
    return [_hide_fragments_from(section, shown) for shown in range(count + 1)]


def _stamp(section: str, label: str) -> str:
    cut = section.rindex("</section>")
    return f'{section[:cut]}<div class="export-deck-number">{label}</div>{section[cut:]}'


def number_slides(sections: list[str], slides: list[Slide]) -> list[str]:
    total = sum(not s.appendix for s in slides)
    return [
        section if number == 1 or slide.appendix else _stamp(section, f"{number} / {total}")
        for number, (section, slide) in enumerate(zip(sections, slides, strict=True), 1)
    ]


def static_page(head: str, sections: list[str]) -> str:
    return head.replace("</head>", STATIC_CSS + "</head>", 1) + "<body>" + "".join(sections) + "</body></html>"


def find_chrome() -> str:
    override = os.environ.get("CHROME")
    if override:
        if not Path(override).exists():
            sys.exit(f"CHROME is set to {override}, which does not exist: fix it or unset it.")
        return override
    windows = [str(Path(os.environ[root]) / WINDOWS_CHROME) for root in WINDOWS_CHROME_ROOTS if os.environ.get(root)]
    candidates = [*(shutil.which(name) for name in CHROME_NAMES), *windows, MACOS_CHROME]
    for candidate in candidates:
        if candidate and Path(candidate).exists():
            return candidate
    sys.exit("Chrome/Chromium not found: install Chrome or Chromium locally, or set CHROME to its executable path.")


def chrome(binary: str, args: list[str], workdir: Path) -> bytes:
    profile = tempfile.mkdtemp(dir=workdir)
    try:
        return subprocess.run(
            [binary, "--headless=new", "--disable-gpu", "--hide-scrollbars", "--use-mock-keychain",
             "--password-store=basic", f"--user-data-dir={profile}", "--virtual-time-budget=10000", *args],
            check=True, capture_output=True, timeout=CHROME_TIMEOUT_S,
        ).stdout
    except (subprocess.CalledProcessError, subprocess.TimeoutExpired) as failure:
        sys.exit(f"Chrome failed on {args[-1]}: {(failure.stderr or b'').decode(errors='replace')[-2000:] or failure}")


def read_report(dom: str) -> dict | None:
    found = REPORT.search(dom)
    return json.loads(html.unescape(found.group(1))) if found else None


def render(head: str, sections: list[str], workdir: Path, pdf: Path) -> tuple[list[list[Path]], dict | None]:
    binary = find_chrome()
    deck, measured = workdir / "deck.html", workdir / "measure.html"
    deck.write_text(static_page(head, sections), encoding="utf-8")
    measured.write_text(static_page(head, sections).replace("</body>", MEASURE_JS + "</body>"), encoding="utf-8")
    measure = (binary, ["--window-size=1920,1080", "--dump-dom", measured.as_uri()], workdir)
    jobs = [(binary, ["--no-pdf-header-footer", f"--print-to-pdf={pdf}", deck.as_uri()], workdir)]
    images: list[list[Path]] = []
    for number, section in enumerate(sections, 1):
        images.append([])
        for step, variant in enumerate(click_steps(section), 1):
            page, image = workdir / f"s{number:02}-{step}.html", workdir / f"s{number:02}-{step}.png"
            page.write_text(static_page(head, [variant]), encoding="utf-8")
            jobs.append((binary, ["--window-size=1920,1080", f"--screenshot={image}", page.as_uri()], workdir))
            images[-1].append(image)
    with ThreadPoolExecutor(max_workers=min(MAX_CHROME_JOBS, os.cpu_count() or 2)) as pool:
        dom = pool.submit(chrome, *measure)
        list(pool.map(lambda job: chrome(*job), jobs))
    return images, read_report(dom.result().decode(errors="replace"))


def smallest(*encodings: io.BytesIO) -> io.BytesIO:
    chosen = min(encodings, key=lambda encoding: encoding.getbuffer().nbytes)
    chosen.seek(0)
    return chosen


def slide_image(image: Path) -> io.BytesIO:
    from PIL import Image

    picture = Image.open(image).convert("RGB")
    lossless, lossy = io.BytesIO(), io.BytesIO()
    picture.save(lossless, "PNG", optimize=True)
    picture.save(lossy, "JPEG", quality=JPEG_QUALITY, subsampling=FULL_CHROMA, optimize=True)
    return smallest(lossless, lossy)


def fade(page, speed: str) -> None:
    from lxml import etree

    namespace = "http://schemas.openxmlformats.org/presentationml/2006/main"
    transition = etree.SubElement(page._element, f"{{{namespace}}}transition", spd=speed)
    etree.SubElement(transition, f"{{{namespace}}}fade")


def build_pptx(slides: list[Slide], images: list[list[Path]], target: Path) -> None:
    from pptx import Presentation
    from pptx.util import Emu

    deck = Presentation()
    deck.slide_width, deck.slide_height = Emu(SLIDE_WIDTH_EMU), Emu(SLIDE_HEIGHT_EMU)
    for slide, steps in zip(slides, images, strict=True):
        for step, image in enumerate(steps):
            page = deck.slides.add_slide(deck.slide_layouts[6])
            picture = page.shapes.add_picture(slide_image(image), 0, 0, deck.slide_width, deck.slide_height)
            picture._element.nvPicPr.cNvPr.set("descr", slide.title)
            picture.name = slide.title[:TITLE_NAME_LIMIT]
            page.notes_slide.notes_text_frame.text = slide.notes
            fade(page, FAST if step else MEDIUM)
            if slide.appendix:
                page._element.set("show", "0")
    deck.save(target)


def pdf_page_count(pdf: Path) -> int:
    return len(re.findall(rb"/Type\s*/Page[^s]", pdf.read_bytes()))


def check(slides: list[Slide], sections: list[str], pdf: Path, images: list[list[Path]]) -> list[str]:
    problems = []
    if pdf_page_count(pdf) != len(slides):
        problems.append(f"PDF has {pdf_page_count(pdf)} pages for {len(slides)} slides")
    bodies = [ID.sub("", section) for section in sections]
    problems += [f"slide {n} repeats slide {n - 1}" for n in range(2, len(bodies) + 1) if bodies[n - 1] == bodies[n - 2]]
    for n, steps in enumerate(images, 1):
        shots = [image.read_bytes() for image in steps]
        problems += [f"slide {n} click {k - 1} reveals nothing" for k in range(2, len(shots) + 1) if shots[k - 1] == shots[k - 2]]
    problems += [f"slide {n} has no speaker notes" for n, s in enumerate(slides, 1) if not s.notes and not s.appendix]
    return problems


def check_self_contained(html: str) -> list[str]:
    return [f"remote file {url}: embed it, the deck must open offline" for url in dict.fromkeys(REMOTE.findall(html))]


def clock(seconds: int) -> str:
    return f"{seconds // 60}:{seconds % 60:02}"


def check_timing(slides: list[Slide], duration_min: int) -> list[str]:
    problems, total = [], 0
    for number, slide in enumerate(slides, 1):
        if slide.appendix:
            continue
        found = TIMING.search(slide.notes)
        if not found:
            problems.append(f"slide {number} has no (≈ N s) timing in its notes")
            continue
        value, seconds, extra = found.groups()
        total += int(value) if seconds else int(value) * 60 + int(extra or 0)
    low, high = max(0, duration_min - QUESTION_SLACK_MIN) * 60, duration_min * 60
    if not low <= total <= high:
        problems.append(f"speaker notes total {clock(total)} for a {duration_min} min talk: aim for {clock(low)} to {clock(high)}")
    return problems


def check_sources(slides: list[Slide], sections: list[str]) -> list[str]:
    problems = []
    for number, (slide, section) in enumerate(zip(slides, sections, strict=True), 1):
        if number == 1 or slide.appendix or NO_SOURCE.search(section[: section.index(">")]):
            continue
        text = plain(HIDDEN_TEXT.sub(" ", section))
        figure = FIGURE.search(text)
        if figure and not SOURCE.search(text):
            problems.append(f"slide {number} shows a figure ({figure.group(0).strip()}) with no source on screen")
    return problems


def blend(rgb: list[int], alpha: float, under: tuple[float, float, float]) -> tuple[float, float, float]:
    return tuple(alpha * top + (1 - alpha) * bottom for top, bottom in zip(rgb, under, strict=True))


def luminance(rgb: tuple[float, float, float]) -> float:
    linear = [c / 255 / 12.92 if c / 255 <= 0.04045 else ((c / 255 + 0.055) / 1.055) ** 2.4 for c in rgb]
    return 0.2126 * linear[0] + 0.7152 * linear[1] + 0.0722 * linear[2]


def contrast_ratio(color: list[int], opacity: float, layers: list[list[int]]) -> float:
    background = (255.0, 255.0, 255.0)
    for *rgb, alpha in reversed(layers):
        background = blend(rgb, alpha / 255, background)
    text = blend(color[:3], color[3] / 255 * opacity, background)
    light, dark = sorted((luminance(text), luminance(background)), reverse=True)
    return (light + 0.05) / (dark + 0.05)


def check_layout(report: list[dict]) -> list[str]:
    kinds = {
        "small": (lambda t: t["size"] < MIN_TEXT_PX - 0.5, f"under {MIN_TEXT_PX} px", lambda t: f' ({t["size"]:g} px)'),
        "outside": (lambda t: t["outside"], "outside the slide", lambda t: ""),
        "contrast": (
            lambda t: not t["image"] and contrast_ratio(t["color"], t["opacity"], t["layers"]) < MIN_CONTRAST,
            f"under {MIN_CONTRAST}:1 contrast",
            lambda t: f' ({contrast_ratio(t["color"], t["opacity"], t["layers"]):.1f}:1)',
        ),
    }
    problems = []
    for slide in sorted({t["slide"] for t in report}):
        texts = [t for t in report if t["slide"] == slide]
        for failing, label, detail in kinds.values():
            hits = [t for t in texts if failing(t)]
            if hits:
                problems.append(f'slide {slide}: {len(hits)} text(s) {label}, e.g. "{hits[0]["text"]}"{detail(hits[0])}')
    return problems


def check_fonts(missing: list[str]) -> list[str]:
    return [f"typeface {family} did not load: the render fell back to another font" for family in missing]


def check_measurement(report: dict | None) -> list[str]:
    if report is None:
        return ["the measure page wrote no report: text size, overflow, contrast and typefaces went unchecked"]
    return check_layout(report["texts"]) + check_fonts(report["missingFonts"])


def check_presenter(sections: list[str], presenter: str, team: str = "") -> list[str]:
    cover = plain(HIDDEN_TEXT.sub(" ", sections[0])).casefold() if sections else ""
    expected = [("presenter", presenter)]
    if team:
        expected.append(("team", team))
    return [
        f"the cover does not show the {role} {value}"
        for role, value in expected
        if not re.search(rf"(?<!\w){re.escape(value.casefold())}(?!\w)", cover)
    ]


def inside_git_work_tree(path: Path) -> bool:
    existing = next(p for p in (path.expanduser().resolve(), *path.expanduser().resolve().parents) if p.exists())
    if existing.is_file():
        existing = existing.parent
    git = shutil.which("git")
    if not git:
        sys.exit("git not found on PATH: install it, it tells whether the deck folder is tracked.")
    clean = {key: value for key, value in os.environ.items() if not key.startswith("GIT_")}
    found = subprocess.run(
        [git, "-C", str(existing), "rev-parse", "--is-inside-work-tree"], capture_output=True, text=True, env=clean
    )
    return found.stdout.strip() == "true"


def contact_groups(images: list[list[Path]]) -> list[list[Path]]:
    finals = [steps[-1] for steps in images]
    return [finals[start : start + SHEET_TILES] for start in range(0, len(finals), SHEET_TILES)]


def contact_sheets(images: list[list[Path]], renders: Path) -> None:
    from PIL import Image

    for number, group in enumerate(contact_groups(images), 1):
        sheet = Image.new("RGB", (TILE_WIDTH * 2, TILE_HEIGHT * 2), "white")
        for index, image in enumerate(group):
            tile = Image.open(image).convert("RGB").resize((TILE_WIDTH, TILE_HEIGHT))
            sheet.paste(tile, (index % 2 * TILE_WIDTH, index // 2 * TILE_HEIGHT))
        sheet.save(renders / f"contact-{number:02}.png")


def oversized(*files: Path) -> list[str]:
    return [f"{f.name} is over the 20 MiB sharing limit" for f in files if f.stat().st_size > MAX_FILE_BYTES]


def keep(images: list[list[Path]], renders: Path) -> None:
    shutil.rmtree(renders, ignore_errors=True)
    renders.mkdir()
    for image in (image for steps in images for image in steps):
        shutil.copyfile(image, renders / image.name)


def main(source: Path, out: Path, name: str, duration_min: int, presenter: str, team: str = "", keep_renders: bool = False) -> int:
    if inside_git_work_tree(source) or inside_git_work_tree(out):
        sys.exit(f"Keep the deck and its exports outside any repository: work in {TALKS_FOLDER}")
    html = source.read_text(encoding="utf-8")
    head, sections = split_deck(html)
    slides = read_slides(sections)
    out.mkdir(parents=True, exist_ok=True)
    pdf, pptx_file = out / f"{name}.pdf", out / f"{name}-presenter.pptx"
    with tempfile.TemporaryDirectory() as workdir:
        images, report = render(head, number_slides(sections, slides), Path(workdir), pdf)
        build_pptx(slides, images, pptx_file)
        problems = check(slides, sections, pdf, images)
        problems += check_timing(slides, duration_min) + check_sources(slides, sections) + check_presenter(sections, presenter, team)
        problems += check_measurement(report) + check_self_contained(html)
        if keep_renders:
            keep(images, out / "renders")
            contact_sheets(images, out / "renders")
    problems += oversized(pdf, pptx_file)
    steps = sum(len(s) for s in images)
    print(f"{len(slides)} slides, {steps} click steps -> {pdf.name}, {pptx_file.name}")
    for problem in problems:
        print(f"FIX: {problem}")
    return 1 if problems else 0


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    parser.add_argument("source", type=Path)
    parser.add_argument("out", type=Path)
    parser.add_argument("name")
    parser.add_argument("--duration", type=int, required=True, help="talk length in minutes")
    parser.add_argument("--presenter", required=True, help="first and last name, as on the cover")
    parser.add_argument("--team", default="", help="optional presenter team or org, as on the cover")
    parser.add_argument("--keep-renders", action="store_true")
    options = parser.parse_args()
    sys.exit(main(options.source, options.out, options.name, options.duration, options.presenter, options.team, options.keep_renders))
