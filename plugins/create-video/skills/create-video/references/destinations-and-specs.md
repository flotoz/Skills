# Destinations, Aspect Ratios & Safe Zones

## 1. Destination Presets

| Destination                   |     Ratio      |                  Resolution                  |      FPS      | Format / Codec                      | Typical Duration | Max Size (Target) |          Audio Target          |
| :---------------------------- | :------------: | :------------------------------------------: | :-----------: | :---------------------------------- | :--------------: | :---------------: | :----------------------------: |
| `youtube` / `web`             |     `16:9`     | `1920x1080` (or `2560x1440`, `3840x2160` 4K) | 24, 30, or 60 | MP4 (`H.264` + `AAC`) / AV1         |     1–15 min     |     ≤ 250 MB      |           `-14 LUFS`           |
| `shorts` / `reels` / `tiktok` |     `9:16`     |                 `1080x1920`                  |   30 or 60    | MP4 (`H.264` + `AAC`)               |     15–60 s      |     ≤ 100 MB      |           `-14 LUFS`           |
| `linkedin`                    | `1:1` or `4:5` |          `1080x1080` or `1080x1350`          |      30       | MP4 (`H.264` + `AAC`)               |     30–90 s      |     ≤ 100 MB      | `-14 LUFS` (captions required) |
| `metoz-article`               |     `16:9`     |          `1280x720` or `1920x1080`           |      30       | **WebM** (`VP9` + `Opus` or silent) |      5–60 s      |    **≤ 8 MB**     |      Silent or `-16 LUFS`      |
| `pr` / `github`               |     `16:9`     |                  `1280x720`                  |   24 or 30    | WebM (`VP9`) or MP4 (`H.264`)       |      5–45 s      |    **≤ 10 MB**    |      Silent or `-16 LUFS`      |

## 2. Platform Safe Zones (Keep Titles & Captions Inside)

Never place crucial text, logos, or captions inside the shaded UI margins:

- **`9:16` (`1080x1920` — Shorts / Reels / TikTok)**:
  - Top margin: **220 px** (status bar, Following/For You tabs, search icon).
  - Bottom margin: **380 px** (account handle, caption text, audio ticker, progress bar).
  - Right margin: **160 px** (like, comment, share, bookmark icons).
  - Left margin: **80 px** (edge breathing room).
- **`1:1` (`1080x1080`) / `4:5` (`1080x1350` — LinkedIn / Feed)**:
  - Top & bottom margins: **120 px** (scrub bar, mute toggle).
  - Left & right margins: **80 px**.
- **`16:9` (`1920x1080` — YouTube / Web / `metoz.fr`)**:
  - Bottom margin: **120 px** (player controls and sidecar captions).
  - Top, left, right margins: **60 px**.

## 3. `metoz.fr`-Specific Rules

- Store article screen recordings and animations under `apps/metoz-fr/web/articles/img/` strictly as **`.webm`**. `validate_article_images.js` blocks legacy raster formats (`.jpg`, `.jpeg`, `.png`, `.gif`, `.bmp`, `.tiff`), while `.mp4`/`.mov`/`.avi` are forbidden by `AGENTS.md` policy and rejected by `check_video_plan.mjs`.
- Keep file size small (≤ 8 MB; aim for ≤ 3 MB for short loops) using VP9 `-crf 30`–`34` and `-an` for silent clips.
- Pair embedded `<video>` tags with `width`, `height`, a lightweight `poster="....webp"`, `preload="metadata"` (or `"none"` below the fold), `controls playsinline` (or `autoplay muted loop playsinline` for silent loops), and a meaningful `aria-label` plus a fallback caption/link.
- Match the Inverted Craft palette (`#f7f6f9` canvas, `#23212d` body ink, `#13111b` titles/code, `#8f5c22` amber accent) for HTML-to-video motion graphics.

## 4. Reference Bitrates (SDR) & FPS Guidance

- **24/25 FPS**: cinema / slow narration. **30 FPS**: default for web embeds, UI demos, talking-head, and social (avoids doubling file size on static text/UI). **60 FPS**: fast motion graphics, particles, impacts, smooth scrolling, gaming.
- **YouTube SDR upload targets**: 720p `5 / 7.5 Mbps` (30/60 fps) · 1080p `8 / 12 Mbps` · 1440p `16 / 24 Mbps` · 4K 2160p `35–45 / 53–68 Mbps` (closed GOP = `fps / 2`, 2 B-frames, 48 kHz stereo AAC/Opus).
- **Web embed targets (CWV)**: 720p `0.8–1.2 Mbps` (AV1) / `1.5–2 Mbps` (H.264) · 1080p `1.5–2.5 Mbps` (AV1) / `3–5 Mbps` (H.264). Avoid self-hosting 4K or videos longer than 1–2 minutes.
