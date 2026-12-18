# Editing, Audio & Verification Recipes (FFmpeg)

Always write to a new output file. Never overwrite raw source footage.

## 1. Probe First (Mandatory)

```bash
ffprobe -v error -show_format -show_streams -of json input.mp4
```

Check: `width`, `height`, `r_frame_rate` vs. `avg_frame_rate` (detect variable frame rate), `pix_fmt`, `codec_name`, `duration`, and audio `sample_rate` / `channels`.

If input is VFR, normalize to constant frame rate (CFR) before frame-accurate cutting:

```bash
ffmpeg -i input.mp4 -vsync cfr -r 30 -c:v libx264 -crf 18 -preset medium -pix_fmt yuv420p -c:a aac -b:a 192k input-cfr.mp4
```

## 2. Cutting & Concatenation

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

## 3. Talking-Head Polish

**Detect silences (below -35 dB for at least 0.5 s):**

```bash
ffmpeg -i input.mp4 -af silencedetect=noise=-35dB:d=0.5 -f null -
```

**Subtle punch-in (1.12x zoom to hide jump cuts on alternating segments; keeps even dimensions):**

```bash
ffmpeg -i clip.mp4 -vf "scale=trunc(iw*1.12/2)*2:trunc(ih*1.12/2)*2,crop=1920:1080" -pix_fmt yuv420p -c:a copy clip-punch.mp4
```

**Reframe 16:9 to 9:16 (center crop, 1080x1920):**

```bash
ffmpeg -i input.mp4 -vf "crop=ih*9/16:ih,scale=1080:1920" -c:a copy vertical.mp4
```

**Ken Burns slow zoom on a still image (6 s at 30 fps, 1920x1080):**

```bash
ffmpeg -loop 1 -i photo.webp -vf "scale=3840:-1,zoompan=z='min(zoom+0.0008,1.12)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)':d=180:s=1920x1080:fps=30,format=yuv420p" -t 6 -c:v libx264 -crf 18 still-motion.mp4
```

## 4. Audio Mastering

- **Web / YouTube / LinkedIn target**: `-14 LUFS`, true peak `-1.0 dBTP`, LRA `11`.
- **Mobile / Podcast target**: `-16 LUFS`, true peak `-1.5 dBTP`, LRA `11`.

**Single-pass loudnorm (fast) — use two-pass for final release:**

```bash
ffmpeg -i input.mp4 -c:v copy -af "highpass=f=80,loudnorm=I=-14:TP=-1:LRA=11" -c:a aac -b:a 192k normalized.mp4
```

**Duck background music under voiceover:**

```bash
ffmpeg -i voice.wav -i music.mp3 -filter_complex "[1:a]volume=0.22[bg];[bg][0:a]sidechaincompress=threshold=0.03:ratio=6:attack=25:release=300[ducked];[0:a][ducked]amix=inputs=2:duration=first:dropout_transition=2,loudnorm=I=-14:TP=-1:LRA=11[a]" -map "[a]" -c:a aac -b:a 192k mix.m4a
```

## 5. Subtitles (SRT / WebVTT / Burn-in)

Prefer sidecar `.vtt` / `.srt` tracks for web accessibility (`<track kind="captions">`). Burn in captions only when the destination forces muted autoplay without reliable sidecar support.

```bash
ffmpeg -i input.mp4 -vf "subtitles=captions.srt:force_style='FontName=Inter,FontSize=20,PrimaryColour=&H00FFFFFF,OutlineColour=&H00000000,BorderStyle=3,Outline=1,MarginV=48'" -c:a copy subtitled.mp4
```

## 6. Final Exports

**MP4 (universal H.264 + AAC, faststart for web streaming):**

```bash
ffmpeg -i input.mkv -c:v libx264 -crf 20 -preset slow -pix_fmt yuv420p -movflags +faststart -c:a aac -b:a 192k final.mp4
```

**WebM (VP9 + Opus — required for `metoz.fr/articles/img/`):**

```bash
ffmpeg -i input.mkv -c:v libvpx-vp9 -crf 30 -b:v 0 -row-mt 1 -pix_fmt yuv420p -c:a libopus -b:a 128k final.webm
```

**Silent WebM loop (drops audio stream to save bytes):**

```bash
ffmpeg -i input.mkv -an -c:v libvpx-vp9 -crf 32 -b:v 0 -row-mt 1 -pix_fmt yuv420p final.webm
```

## 7. Contact Sheet for Visual Verification

Extract 1 frame every 2 seconds into a 4-column grid and inspect it before shipping:

```bash
ffmpeg -i final.mp4 -vf "fps=0.5,scale=480:-1,tile=4x4" -frames:v 1 contact-sheet.png
```

Delete temporary contact sheets and intermediate PNG frames after verification so they never leak into the repository.
