# 3D Animation, Motion Principles & Multi-Direction Turnaround Sheets

## Contents

1. [12 Principles of Animation (Anti-Slop Motion Standard)](#1-12-principles-of-animation-anti-slop-motion-standard)
2. [3D Quality Baseline (Blender CLI, Three.js, Remotion)](#2-3d-quality-baseline-blender-cli-threejs-remotion)
3. [AI-to-3D Pipelines: Hunyuan3D & MapAnything](#3-ai-to-3d-pipelines-hunyuan3d--mapanything)
4. [Game-Style Multi-Direction Character Turnaround & Sprite Sheets](#4-game-style-multi-direction-character-turnaround--sprite-sheets)

Read this guide whenever a video involves **3D animation**, **high-craft motion graphics**, or **multi-angle character turnaround / sprite sheets**.

---

## 1. 12 Principles of Animation (Anti-Slop Motion Standard)

Never ship linear robot motion (`linear` interpolation on every property). Apply the Disney animation principles across CSS/GSAP, Remotion, Three.js, and Blender — inspired by deterministic motion-design discipline (`motionmaxxing`):

- **Slow-In & Slow-Out (Easing)**: Always use cubic-bezier, spring physics (`spring()` in Remotion), or Blender Graph Editor Bezier handles. Reserve linear motion strictly for continuous loops (conveyors, constant camera pan).
- **Anticipation**: Add a 3–6 frame wind-up before major jumps, impacts, or UI card launches.
- **Follow-Through & Overlapping Action**: Secondary elements (capes, hair, shadows, subtitles, sub-labels) lag 2–6 frames behind the primary mass and settle with subtle overshoot.
- **Squash & Stretch**: Preserve volume on impacts and pops (e.g., `scaleX(1.08) scaleY(0.92)` on land, recovering via spring).
- **Arcs**: Move cameras, projectiles, and limbs along curved splines rather than straight point-to-point lines.
- **Staging & Hierarchy**: One clear focal point per beat; dim or blur background layers so the eye lands immediately on the message.
- **Timing & Spacing**: Vary shot rhythm (fast 0.25–0.4 s snap transitions, calm 1.5–2.5 s holds for reading); cut dead pauses.

---

## 2. 3D Quality Baseline (Blender CLI, Three.js, Remotion)

Never fake high-end 3D with flat 2D shapes or unlit primitives. Meet this five-point quality bar:

1. **Silhouette & Micro-Bevels**: Add `Bevel` modifiers to hard-surface edges so highlights catch light realistically.
2. **PBR Materials & 3-Point + HDRI Lighting**: Never rely on Blender's single default point light. Combine a Key light, soft Fill light, Rim/Backlight for silhouette separation, and an HDRI/IBL environment map. Use PBR maps (`Base Color`, `Roughness`, `Metallic`, `Normal`).
3. **Physical Camera & Composition**: Use realistic focal lengths (`35 mm` wide, `50 mm` natural, `85 mm` portrait), subtle depth of field (`f/2.8–f/4`), and one deliberate camera move per shot (dolly, orbit, crane).
4. **Denoised Deterministic Renders**: Output lossless PNG/EXR frame sequences and encode via FFmpeg so interrupted renders resume cleanly.
5. **Visual Gate**: Render 4–6 key frames first (contact sheet) to check lighting, anatomy, and framing before rendering full sequences.

### Headless Blender CLI Workflow (`bpy`)

Run Blender headlessly without opening a GUI:

```bash
blender --background scene.blend --python render_scene.py -- --fps 24 --samples 128
```

Key `bpy` setup checklist:

- **Cycles (recommended for headless servers)**: Set `scene.render.engine = 'CYCLES'`, `scene.cycles.use_denoising = True`, `scene.cycles.denoiser = 'OPENIMAGEDENOISE'`, and enable GPU (`OPTIX`, `CUDA`, `HIP`, or `METAL`).
- **EEVEE Next (fast stylized/PBR)**: Set `scene.render.engine = 'BLENDER_EEVEE_NEXT'`. On headless Linux without a display, wrap with `xvfb-run` or EGL headless context.
- **Paths**: Use absolute paths when generating a scene from scratch without a saved `.blend` file (`//` resolves relative to the `.blend` location).

### Browser / React 3D (`Three.js`, WebGL2 & `@remotion/three`)

- For a finished film, start from [`templates/style-studio-film.html`](../templates/style-studio-film.html) (depth of field, soft shadows, reflections, motion blur; see [`professional-motion.md`](./professional-motion.md)).
- For a quick test of one rotating object, use [`templates/style-3d-pbr.html`](../templates/style-3d-pbr.html): an offline, zero-dependency deterministic WebGL2 3D PBR scene (3-point + rim lighting, ACES filmic tone curve, eased anticipation motion, locked typography).
- Drive every rotation, camera spline, and shader uniform from `elapsedMs` (`window.__setVideoTime`) or `useCurrentFrame()` — never `Date.now()` or `requestAnimationFrame` delta.
- In Three.js, enable `ACESFilmicToneMapping`, soft PCF shadows, and an environment map (`PMREMGenerator`) so metallic and glass surfaces look grounded.

---

## 3. AI-to-3D Pipelines: Hunyuan3D & MapAnything

### Hunyuan3D-2 (`Tencent/Hunyuan3D-2` — Local GPU)

Use Hunyuan3D when you need a custom 3D character or prop without modeling from scratch (requires local NVIDIA GPU, ~24 GB VRAM recommended for full pipeline, or mini/quantized variants):

1. Start from a **clean multi-view turnaround sheet** (front, left, right, back) rather than a single image to lock geometry symmetry.
2. Run Hunyuan3D Multi-View via the local API server (`python api_server.py --port 8081 --device cuda`) or ComfyUI `Hunyuan3D-Wrapper` workflow to export `.glb` / `.obj` with PBR textures.
3. Import into **Blender**, inspect PBR maps in Material Preview, convert dense triangulation to quads (`Alt + J`), apply `Decimate` if polycount is excessive, and attach a Rigify rig before animating.

### MapAnything (`facebookresearch/map-anything` — Local GPU)

Use Meta's feed-forward **MapAnything** transformer when you have 1+ real photos or video frames and need metric 3D scene reconstruction and camera poses:

1. Feed input frames to recover metric depth maps, point clouds/meshes, and camera intrinsics/extrinsics in a single feed-forward pass.
2. Import the reconstructed geometry and camera trajectory into **Blender** or **Three.js** for smooth 3D flythroughs, object insertion, or matched-perspective VFX.

---

## 4. Game-Style Multi-Direction Character Turnaround & Sprite Sheets

Generate a multi-direction sheet (4 directions: Front, Left, Right, Back; or **8 game directions**: `N, NE, E, SE, S, SW, W, NW`) whenever a character must stay consistent across camera angles, 3D modeling, or game-style sprite animation.

### Method A — Blender 3D-to-2D Orthographic Turntable (Zero Drift — Best)

Use the bundled headless script [`scripts/render_turnaround_bpy.py`](../scripts/render_turnaround_bpy.py) directly:

```bash
blender --background character.blend --python "<skill-dir>/scripts/render_turnaround_bpy.py" -- \
  --directions 8 --elevation 35 --size 512 --frame-start 1 --frame-end 1 --out-dir ./turnaround
ffmpeg -y -pattern_type glob -i "./turnaround/*.png" -vf "tile=8x1" turnaround-sheet.png
```

It configures an **Orthographic Camera** (`ORTHO`), adds 3-point lighting if the scene has none, enables transparent film (`RGBA`), rotates in `45°` increments (`S, SW, W, NW, N, NE, E, SE`), and renders clean transparent PNG cells ready for FFmpeg `tile` packing or game engines.

### Method B — Unified 2D AI Turnaround Sheet (Fast Concept / Pre-3D)

Default when the host agent has a built-in image tool and exact angles or a mesh
are not required. Generate **all views in one single image** (never separate per-angle prompts, which cause asymmetric drift):

- Lock a neutral A-pose or T-pose, flat uniform background, orthographic side-by-side layout, and horizontal alignment guide lines (head, shoulders, waist, knees, feet).
- Prompt for **Front, 3/4 Front, Side (Left/Right), Back** (or 8-direction compass views) plus optional expression insets.
- Slice the approved sheet cleanly to feed **Hunyuan3D Multi-View** (Method A bridge) or **GenAI Image-to-Video**.
