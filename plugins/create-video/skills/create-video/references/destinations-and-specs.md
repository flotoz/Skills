# Destinations, Resolutions, FPS, Aspect Ratios & Safe Zones

## 1. Destination Presets

| Destination                   |                 Ratio                 |          Resolution          |     Delivery FPS     | Format / Codec                      | Typical Duration | Max Size (Target) |     Audio Target      |
| :---------------------------- | :-----------------------------------: | :--------------------------: | :------------------: | :---------------------------------- | :--------------: | :---------------: | :-------------------: |
| `youtube` / `web`             |     `16:9` (or `21:9` / `2.39:1`)     |  `1920×1080` (`480p`–`4K`)   | `24, 25, 30, 50, 60` | MP4 (`H.264` + `AAC`) / AV1         |     1–15 min     |     ≤ 250 MB      |      `-14 LUFS`       |
| `shorts` / `reels` / `tiktok` |                `9:16`                 | `1080×1920` (min `720×1280`) |     `30` or `60`     | MP4 (`H.264` + `AAC`)               |     15–60 s      |     ≤ 100 MB      |      `-14 LUFS`       |
| `linkedin`                    |            `1:1` or `4:5`             |  `1080×1080` or `1080×1350`  |         `30`         | MP4 (`H.264` + `AAC`)               |     30–90 s      |     ≤ 100 MB      | `-14 LUFS` (captions) |
| `metoz-article`               |                `16:9`                 |  `1280×720` or `1920×1080`   |         `30`         | **WebM** (`VP9` + `Opus` or silent) |      5–60 s      |    **≤ 8 MB**     | Silent or `-16 LUFS`  |
| `pr` / `github`               |                `16:9`                 |          `1280×720`          |     `24` or `30`     | WebM (`VP9`) or MP4 (`H.264`)       |      5–45 s      |    **≤ 10 MB**    | Silent or `-16 LUFS`  |
| `custom`                      | Any (`4:3`, `21:9`, `2.39:1`, `16:3`) |           Even W×H           |       `12–240`       | MP4 / WebM                          |       Any        |   User-defined    |  `-14` or `-16 LUFS`  |

## 2. Resolution & Aspect Ratio Presets (`render_html_video.mjs --preset`)

| Preset               | Dimensions  | Aspect Ratio | Best For                                                                               |
| :------------------- | :---------: | :----------: | :------------------------------------------------------------------------------------- |
| `480p`               |  `854×480`  |    `16:9`    | Lightweight drafts, low-bandwidth mobile previews                                      |
| `720p`               | `1280×720`  |    `16:9`    | Fast web embeds, GitHub PRs, lightweight explainers                                    |
| `1080p`              | `1920×1080` |    `16:9`    | Default YouTube, web, product demos                                                    |
| `1440p` / `2k`       | `2560×1440` |    `16:9`    | High-DPI code/UI demos, YouTube VP9/AV1 trigger                                        |
| `4k` / `2160p`       | `3840×2160` |    `16:9`    | Cinema masters, large screens (avoid self-hosting)                                     |
| `shorts`             | `1080×1920` |    `9:16`    | TikTok, YouTube Shorts, Instagram Reels                                                |
| `square`             | `1080×1080` |    `1:1`     | LinkedIn, social feeds                                                                 |
| `portrait`           | `1080×1350` |    `4:5`     | LinkedIn, Instagram feed                                                               |
| `cinema`             | `1920×804`  |   `2.39:1`   | Anamorphic film / trailer look                                                         |
| `ultrawide`          | `2560×1080` |    `21:9`    | Ultrawide monitors, cinematic banners                                                  |
| `4:3`                | `1440×1080` |    `4:3`     | Retro TV, VHS, archival look                                                           |
| `16:3` / `panoramic` | `1920×360`  |    `16:3`    | Ultra-panoramic banners / multi-screen walls _(heavily letterboxes on YouTube/TikTok)_ |

## 3. Verified FPS Standards (Checked 2026-12-22)

- **12 fps**: Cartoon _on twos_, stop-motion, claymation, hand-drawn anime beats.
- **24 fps**: Cinema, dramatic storytelling, trailers, slow narration.
- **25 / 30 fps**: Standard web embeds, UI demos, talking-head, LinkedIn, and **TikTok default** (recommended by TikTok for optimal mobile file size).
- **48 / 50 / 60 fps**: Smooth motion graphics, kinetic typography, particles, gaming, sports, fast action (**standard delivery ceiling on YouTube and TikTok** — TikTok officially supports `23–60 fps`; YouTube recommends matching source at `24, 25, 30, 48, 50, or 60 fps`).
- **100 / 120 / 240 fps**: **Capture & slow-motion mastering only** (`2×` to `8×` smooth slow-mo). Standard social platforms downsample uploads above `60 fps`; `check_video_plan.mjs` warns automatically if `fps > 60` targets a standard social/web destination.

## 4. Platform Safe Zones (Keep Titles & Captions Inside)

Never place crucial text, logos, or captions inside the shaded UI margins:

- **`9:16` (`1080×1920` — Shorts / Reels / TikTok)**: Top `220 px`, Bottom `380 px`, Right `160 px`, Left `80 px`.
- **`1:1` (`1080×1080`) / `4:5` (`1080×1350` — LinkedIn / Feed)**: Top & bottom `120 px`, Left & right `80 px`.
- **`16:9` (`1920×1080` — YouTube / Web / `metoz.fr`)**: Bottom `120 px` (player controls & captions), Top/left/right `60 px`.

## 5. `metoz.fr`-Specific Rules

- Store article screen recordings and animations under `apps/metoz-fr/web/articles/img/` strictly as **`.webm`** (`check_video_plan.mjs` enforces this).
- Keep file size small (≤ 8 MB; aim for ≤ 3 MB for short loops) using VP9 `-crf 30`–`34` and `-an` for silent clips.
- Pair embedded `<video>` tags with `width`, `height`, `poster="....webp"`, `preload="metadata"` (or `"none"` below the fold), `controls playsinline` (or `autoplay muted loop playsinline`), and a meaningful `aria-label`.
- Match the Inverted Craft palette (`#f7f6f9` canvas, `#23212d` body ink, `#13111b` titles/code, `#8f5c22` amber accent) for HTML-to-video motion graphics.

## 6. Reference Bitrates (SDR)

- **YouTube SDR upload targets**: 720p `5 / 7.5 Mbps` (30/60 fps) · 1080p `8 / 12 Mbps` · 1440p `16 / 24 Mbps` · 4K 2160p `35–45 / 53–68 Mbps` (closed GOP = `fps / 2`, 2 B-frames, 48 kHz stereo AAC/Opus).
- **Web embed targets (CWV)**: 720p `0.8–1.2 Mbps` (AV1) / `1.5–2 Mbps` (H.264) · 1080p `1.5–2.5 Mbps` (AV1) / `3–5 Mbps` (H.264). Avoid self-hosting 4K or videos longer than 1–2 minutes.
