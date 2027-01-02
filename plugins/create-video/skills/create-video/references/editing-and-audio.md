# Editing, CLI Toolkit, Film Filters & Audio Recipes

## Contents

1. [CLI Video Editing Toolkit](#1-cli-video-editing-toolkit)
2. [Probe First (Mandatory)](#2-probe-first-mandatory)
3. [Cutting, Silence Removal & Scene Detection](#3-cutting-silence-removal--scene-detection)
4. [Talking-Head Polish & Reframing](#4-talking-head-polish--reframing)
5. [Film Styles & FFmpeg Visual Filters](#5-film-styles--ffmpeg-visual-filters)
6. [Audio Mastering](#6-audio-mastering)
7. [Subtitles (SRT / WebVTT / Dynamic Word-Highlight ASS)](#7-subtitles-srt--webvtt--dynamic-word-highlight-ass)
8. [Final Exports & Visual Verification](#8-final-exports--visual-verification)

Always write to a new output file. Never overwrite raw source footage.

---

## 1. CLI Video Editing Toolkit

Combine specialized local CLI tools instead of forcing everything into one brittle command:

| Tool               | Best For                                                                                   | Example Command                                                   |
| :----------------- | :----------------------------------------------------------------------------------------- | :---------------------------------------------------------------- |
| **FFmpeg**         | Stream cutting, filters, color grading, audio mastering, final encoding                    | `ffmpeg -i in.mp4 -c:v libx264 -crf 18 out.mp4`                   |
| **Auto-Editor**    | Automatic silence, dead-air, and static-frame removal on talking-head/podcasts             | `auto-editor raw.mp4 --edit audio:threshold=4% -o tight.mp4`      |
| **PySceneDetect**  | Frame-accurate shot boundary detection (`ContentDetector`, `AdaptiveDetector`) & splitting | `scenedetect -i raw.mp4 detect-content split-video`               |
| **MLT (`melt`)**   | Scripted multi-track NLE timelines, layered tracks, transitions (Kdenlive engine)          | `melt a.mp4 b.mp4 -mix 15 -mixer luma -consumer avformat:out.mp4` |
| **OpenTimelineIO** | Interchange `.otio` timelines between Python pipelines and Resolve/Premiere/Kdenlive       | Export `.otio` via Python `opentimelineio` API                    |
| **Faster-Whisper** | Local transcripts with the time of each word (section 7)                                   | `uv run "<skill-dir>/scripts/transcribe.py" in.mp4 words.json`    |

---

## 2. Probe First (Mandatory)

```bash
ffprobe -v error -show_format -show_streams -of json input.mp4
```

Check: `width`, `height`, `r_frame_rate` vs. `avg_frame_rate` (detect VFR), `pix_fmt`, `codec_name`, `duration`, and audio `sample_rate` / `channels`.

If input is VFR, normalize to constant frame rate (CFR) before frame-accurate cutting:

```bash
ffmpeg -i input.mp4 -fps_mode cfr -r 30 -c:v libx264 -crf 18 -preset medium -pix_fmt yuv420p -c:a aac -b:a 192k input-cfr.mp4
```

---

## 3. Cutting, Silence Removal & Scene Detection

**Lossless keyframe-aligned trim:**

```bash
ffmpeg -ss 00:00:12 -to 00:00:45 -i input.mp4 -c copy clip.mp4
```

**Frame-accurate trim (re-encode):**

```bash
ffmpeg -i input.mp4 -ss 00:00:12.400 -to 00:00:45.100 -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a aac -b:a 192k clip.mp4
```

**Concatenate matching streams (`list.txt` with `file 'clip1.mp4'`):**

```bash
ffmpeg -f concat -safe 0 -i list.txt -c copy merged.mp4
```

**Crossfade between two clips (0.4 s transition, first clip 5.0 s):**

```bash
ffmpeg -i a.mp4 -i b.mp4 -filter_complex "[0:v][1:v]xfade=transition=fade:duration=0.4:offset=4.6[v];[0:a][1:a]acrossfade=d=0.4[a]" -map "[v]" -map "[a]" -pix_fmt yuv420p out.mp4
```

**Detect silences (below -35 dB for ≥ 0.5 s):**

```bash
ffmpeg -i input.mp4 -af silencedetect=noise=-35dB:d=0.5 -f null -
```

---

## 4. Talking-Head Polish & Reframing

**Subtle punch-in (1.12× zoom to hide jump cuts on alternating segments; keeps even dimensions):**

```bash
ffmpeg -i clip.mp4 -vf "scale=trunc(iw*1.12/2)*2:trunc(ih*1.12/2)*2,crop=1920:1080" -pix_fmt yuv420p -c:a copy clip-punch.mp4
```

**Reframe 16:9 to 9:16 (center crop, 1080×1920):**

```bash
ffmpeg -i input.mp4 -vf "crop=ih*9/16:ih,scale=1080:1920" -c:a copy vertical.mp4
```

**Ken Burns slow zoom on a still image (6 s at 30 fps, 1920×1080):**

```bash
ffmpeg -loop 1 -i photo.webp -vf "scale=3840:-1,zoompan=z='min(zoom+0.0008,1.12)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=180:s=1920x1080:fps=30,format=yuv420p" -t 6 -c:v libx264 -crf 18 still-motion.mp4
```

---

## 5. Film Styles & FFmpeg Visual Filters

Apply look treatments deterministically in post-production instead of re-rendering from scratch:

- **Cinema 2.39:1 + subtle 35 mm film grain + vignette:**

  ```bash
  ffmpeg -i in.mp4 -vf "crop=iw:trunc(iw/2.39/2)*2,eq=contrast=1.08:saturation=0.92,noise=alls=7:allf=t+u,vignette=PI/5" -pix_fmt yuv420p -c:a copy cinema.mp4
  ```

- **B&W Film Noir (high contrast, deep shadows, grain):**

  ```bash
  ffmpeg -i in.mp4 -vf "hue=s=0,eq=contrast=1.28:brightness=-0.04,noise=alls=9:allf=t+u,vignette=PI/4" -pix_fmt yuv420p -c:a copy noir.mp4
  ```

- **Warm Vintage / Documentary (warm highlights, lifted blacks):**

  ```bash
  ffmpeg -i in.mp4 -vf "colorbalance=rs=0.04:gs=0.01:bs=-0.05:rh=0.06:bh=-0.04,eq=contrast=1.05:saturation=0.88,noise=alls=6:allf=t+u" -pix_fmt yuv420p -c:a copy vintage.mp4
  ```

- **Custom 3D LUT color grade (`.cube`):**

  ```bash
  ffmpeg -i in.mp4 -vf "lut3d=grade.cube" -pix_fmt yuv420p -c:a copy graded.mp4
  ```

- **Retro VHS (chroma shift + soft blur + subtle scanlines):**

  ```bash
  ffmpeg -i in.mp4 -vf "rgbashift=rh=-3:bh=3,boxblur=1:1,drawgrid=w=0:h=4:t=1:c=black@0.18,noise=alls=14:allf=t+u" -pix_fmt yuv420p -c:a copy vhs.mp4
  ```

---

## 6. Audio Mastering

- **Web / YouTube / LinkedIn target**: `-14 LUFS`, true peak `-1.5 dBTP`, LRA `11`.
- **Podcast target**: `-16 LUFS`, true peak `-1.5 dBTP`, LRA `11`.

**Single-pass loudnorm (fast) — use two-pass for final release:**

```bash
ffmpeg -i input.mp4 -c:v copy -af "highpass=f=80,loudnorm=I=-14:TP=-1.5:LRA=11" -c:a aac -b:a 192k normalized.mp4
```

**Duck background music under voiceover:**

```bash
ffmpeg -i voice.wav -i music.mp3 -filter_complex "[0:a]aformat=channel_layouts=stereo,asplit[v][k];[1:a]volume=0.22[bg];[bg][k]sidechaincompress=threshold=0.03:ratio=6:attack=25:release=300[ducked];[v][ducked]amix=inputs=2:duration=first:dropout_transition=2,loudnorm=I=-14:TP=-1.5:LRA=11[a]" -map "[a]" -c:a aac -b:a 192k mix.m4a
```

---

## 7. Subtitles (SRT / WebVTT / Dynamic Word-Highlight ASS)

Prefer sidecar `.vtt` / `.srt` tracks for web accessibility (`<track kind="captions">`). Burn in captions when the user wants animated ones, or when the destination plays without sound and without reliable sidecar support.

```bash
ffmpeg -i input.mp4 -vf "subtitles=captions.srt:force_style='FontName=Inter,FontSize=20,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BorderStyle=3,Outline=1,MarginV=48'" -c:a copy subtitled.mp4
```

### Transcribe With Word Times

```bash
uv run "<skill-dir>/scripts/transcribe.py" take.mp4 words.json --language fr --prompt "Names, brands said"
```

- Needs [`uv`](https://docs.astral.sh/uv/), which installs the two fixed packages apart from the user's Python; the
  caption script needs Node.js. The first run downloads the model (about 500 MB for `small`): say it, then go on.
  After that it works offline, without a GPU.
- **Words heard wrong**: names and figures most of all. Read the whole text and the words listed after `CHECK`, correct
  what the sense makes certain, and give the user the doubtful ones with their times: you cannot hear the sound. Write
  the corrections in a copy, `{"words": [{"word": "cent", "start": 1.2, "end": 1.4}]}` is enough. Too many errors:
  `--model large-v3-turbo`, slower.
- Another tool is already there? Its file works too, when it holds the time of **each word**:
  `whisper --word_timestamps True --output_format json`, `whisper-cli -ojf` (whisper.cpp),
  `auto-editor whisper in.wav model.bin -sw -f json`. These give no `CHECK` list: read the text with more care. Where
  their words start with a space, a correction keeps it: without it, the word sticks to the one before.
- Captions on a horizontal video: `whisper_to_ass.mjs words.json captions.ass --preset 1080p --max-words 4`, then
  `ffmpeg -i in.mp4 -vf "ass=captions.ass" -c:v libx264 -crf 18 -pix_fmt yuv420p -c:a copy out.mp4`.

### Long-to-Shorts Commands (16:9 → 9:16 with `.ass` Captions)

The choice of the clips is a paper edit ([`raw-footage-editing.md`](./raw-footage-editing.md)); these are its commands. Transcribe again after a cut.

1. **Transcribe with word timestamps**: `scripts/transcribe.py`, above.
2. **Pick 1–3 high-retention clips** (30–60 s) matching `Hook → Problem → Solution → CTA`, and trim each segment cleanly with `ffmpeg` + strip dead air via `auto-editor`.
3. **Generate locked-font, safe-zone `.ass` captions** (2–4 word phrases, active-word accent highlight, zero font/color chaos):

   ```bash
   node "<skill-dir>/scripts/whisper_to_ass.mjs" clip-transcript.json captions.ass --preset shorts --font Inter --max-words 3
   ```

   `--style`: `highlight` (default, spoken word coloured), `pop` (each phrase jumps in), `word` (one large
   word at a time, short bursts only), `clean` (no colour, serious films). `--key free,"40%"` keeps the key
   words coloured. One style per video. In a language that a viewer may not follow by ear, prefer `clean`.

4. **Reframe to `9:16`, burn `.ass`, and master to `-14 LUFS`**:

   ```bash
   ffmpeg -i clip-tight.mp4 -vf "crop=ih*9/16:ih,scale=1080:1920,ass=captions.ass" -af "highpass=f=80,loudnorm=I=-14:TP=-1.5:LRA=11" -c:v libx264 -crf 20 -pix_fmt yuv420p -movflags +faststart -c:a aac -b:a 192k short-final.mp4
   ```

---

## 8. Final Exports & Visual Verification

**MP4 (universal H.264 + AAC, faststart for web streaming):**

```bash
ffmpeg -i input.mkv -c:v libx264 -crf 20 -preset slow -pix_fmt yuv420p -movflags +faststart -c:a aac -b:a 192k final.mp4
```

**WebM (VP9 + Opus — required for `web-article`):**

```bash
ffmpeg -i input.mkv -c:v libvpx-vp9 -crf 30 -b:v 0 -row-mt 1 -pix_fmt yuv420p -c:a libopus -b:a 128k final.webm
```

**Silent WebM loop (drops audio stream to save bytes):**

```bash
ffmpeg -i input.mkv -an -c:v libvpx-vp9 -crf 32 -b:v 0 -row-mt 1 -pix_fmt yuv420p final.webm
```

**Contact sheet for visual verification (1 frame every 2 s, 4-column grid):**

```bash
ffmpeg -i final.mp4 -vf "fps=0.5,scale=480:-1,tile=4x4" -frames:v 1 contact-sheet.png
```

Delete temporary contact sheets and intermediate PNG frames after verification so they never leak into the repository.
