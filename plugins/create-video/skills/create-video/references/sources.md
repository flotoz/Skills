# Sources & Conceptual Inspiration

Authored 100% from scratch under the MIT license. The repositories below served
as conceptual inspiration or documented external tools only (zero code copied;
verified 2026-12-22):

- `https://github.com/heygen-com/hyperframes` (Apache-2.0) — agent-native HTML-to-video and overflow linting
- `https://github.com/remotion-dev/skills` (verify repo license) — modular React programmatic motion rules and `@remotion/three`
- `https://github.com/Tejashmakwana/motionmaxxing` (verify repo license) — anti-slop motion design discipline, measured timing curves, and automated DOM/layout quality gates
- `https://github.com/Tencent/Hunyuan3D-2` (Tencent Hunyuan3D Community License) — local multi-view turnaround-to-3D `.glb`/PBR generation
- `https://github.com/facebookresearch/map-anything` (Apache-2.0 / verify weights license) — feed-forward universal metric 3D scene reconstruction and camera pose estimation
- `https://github.com/WyattBlue/auto-editor` (Public Domain / Unlicense) — CLI silence and dead-air removal
- `https://github.com/Breakthrough/PySceneDetect` (BSD-3-Clause) — CLI shot-boundary and scene-cut detection
- `https://github.com/mltframework/mlt` (LGPL-2.1) — CLI multi-track NLE timeline composition (`melt`)
- `https://github.com/AcademySoftwareFoundation/OpenTimelineIO` (Apache-2.0) — editorial timeline interchange (`.otio`)
- `https://github.com/kajisho5/ffmpeg-skill` (MIT) — `probe -> edit -> check -> verify` contract
- `https://github.com/Vincentwei1021/video-shotcraft` (Apache-2.0) — shot recipe cards and beat sync
- `https://github.com/social-media-skills/video-editing-skill` (MIT) — `-14 LUFS` and silence/filler cuts
- `https://github.com/tenfoldmarc/video-edit-skill` (unlicensed / verify) — `9:16` safe-zone checks and punch-ins
- `https://github.com/roeea2/Generate-Video` (unlicensed / NOASSERTION) — 3×3 keyframe consistency grid for image-to-video
- `https://github.com/LuoJiangYong/muse-video-skill` (MIT) — multi-role review gates
- `https://github.com/OpenMontageInc/OpenMontage` (AGPL-3.0) — high-level pipeline concept only; zero code reused
- `https://github.com/langfuse/skills` (MIT) — progressive disclosure reference layout and optional tracing note

Official documentation behind [`native-generation.md`](./native-generation.md)
(read 2026-12-23):

- `https://learn.chatgpt.com/docs/image-generation` and `https://github.com/openai/skills` (`imagegen` system skill) — Codex image tool, local references, output folder, no automatic paid fallback
- `https://antigravity.google/docs/sdk/tools/` — Antigravity built-in tools: image generation, no video tool listed
- `https://platform.claude.com/docs/en/build-with-claude/vision` — Claude reads images and does not generate them

Explainer practice behind [`explainer-video.md`](./explainer-video.md)
(ideas studied 2026-12-24, no code copied):

- `https://kurzgesagt.org/youtube/` — primary sources, experts, published source sheet
- `https://support.google.com/youtube/answer/9314415`, `/9884579`, `/12340300` — retention report, chapters, titles and thumbnails
- `https://ads.tiktok.com/help/article/creative-best-practices` — hook early, sound, safe zone (written for advertisers)
- `https://github.com/Jakeschincariol/youtube-agent-skill` (MIT) — hooks scored, one loss and one change from a retention curve
- `https://github.com/manoletre/explainer-video` and `https://github.com/baskb/explainer-video` (MIT) — script reviewed before the build
- `https://github.com/iqbalatvideogen-png/johnny-harris-style` (MIT) — maps, documents and labels as evidence
- `https://github.com/Vincentwei1021/anything2explainer` (licence unclear) — one spine, situation before definition

Editing practice behind [`raw-footage-editing.md`](./raw-footage-editing.md)
(ideas studied 2026-12-24, no code copied):

- `https://github.com/browser-use/video-use` (MIT) — transcript first, plan approved before cutting, captions last, checks at each cut
- `https://github.com/petergyang/video-short` and `https://github.com/louisedesadeleer/cut-video` (MIT) — last complete take, short inserts over the voice, proxy first
- `https://github.com/Prateekiiitg56/video-editing-skills` (MIT) and `https://github.com/vidmoat/skills` (Apache-2.0) — range of kinds of video
- `https://support.google.com/youtube/answer/15424877` — length and shape of YouTube Shorts
- `https://www.pexels.com/api/documentation/` — Pexels API, link and credit guidelines

Direction, launch and outlier practice behind [`choose-direction.md`](./choose-direction.md),
[`product-launch.md`](./product-launch.md), [`outlier-study.md`](./outlier-study.md) and sections 8 and 9 of
[`engines.md`](./engines.md) (read 2026-12-26, no code or text copied):

- `https://www.skills.sh/heygen-com/hyperframes`, `/remotion-dev/skills`, `/greensock/gsap-skills` — the most installed motion skills, and how they divide the work (launch, short unnarrated graphic, explainer)
- `https://hyperframes.heygen.com/guides/gsap-animation.md` — paused timeline registered on `window.__timelines`
- `https://gsap.com/community/standard-license/`, `https://www.remotion.dev/docs/license` — licences
- `https://motion.dev/docs/animate`, `https://animejs.com/documentation/timeline/timeline-methods/seek`, `https://github.com/airbnb/lottie-web/wiki/Usage` — how each library is moved to an instant
- `https://www.overseeros.com/blog/youtube-outlier-reliability-study` — multiplier against the median of the same channel and format; a vendor's study, which measures no future success
- `https://www.tiktok.com/legal/page/us/terms-of-service/en` (2026-07-15), `https://www.youtube.com/t/terms` — no automated collection without permission
- `https://ads.tiktok.com/help/article/creative-center` — Top Ads, open without an account
- `https://support.google.com/youtube/answer/10059070` — Shorts views counted at every start or replay since 2025-03-31

Voice and YouTube practice behind [`youtube-channel.md`](./youtube-channel.md) and `scripts/speak.py` (read 2027-01-02, no code copied):

- `https://support.google.com/youtube/answer/1311392`, `/14328491`, `/13861714`, `/72431`, `/56100` — monetisation, AI label, title and thumbnail tests, thumbnail size, download of one's own videos
- `https://github.com/thewh1teagle/kokoro-onnx` (MIT) and `https://huggingface.co/hexgrad/Kokoro-82M` (Apache-2.0; French voice from the SIWIS corpus, CC BY) — local voice and the time of each phoneme
