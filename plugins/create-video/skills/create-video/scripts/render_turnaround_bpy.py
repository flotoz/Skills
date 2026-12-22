"""Headless Blender CLI script: 4- or 8-direction orthographic turnaround sprite sheet renderer.

Usage:
  blender --background character.blend --python scripts/render_turnaround_bpy.py -- \
    --directions 8 --elevation 35 --size 512 --frame-start 1 --frame-end 1 --out-dir ./turnaround

Pack rendered frames into a grid sprite sheet with FFmpeg:
  ffmpeg -y -pattern_type glob -i "./turnaround/*.png" -vf "tile=8x1" turnaround-sheet.png
"""

import argparse
import math
import os
import sys
import bpy
from mathutils import Vector

DIRECTION_LABELS_8 = ["S", "SW", "W", "NW", "N", "NE", "E", "SE"]
DIRECTION_LABELS_4 = ["S", "W", "N", "E"]


def parse_args():
    argv = sys.argv
    custom = argv[argv.index("--") + 1 :] if "--" in argv else []
    parser = argparse.ArgumentParser(description="Render orthographic multi-direction turnaround PNGs.")
    parser.add_argument("--directions", type=int, choices=[4, 8], default=8)
    parser.add_argument("--elevation", type=float, default=35.0, help="Camera elevation angle in degrees (0=side, 35=isometric)")
    parser.add_argument("--size", type=int, default=512, help="Square cell resolution in pixels")
    parser.add_argument("--ortho-scale", type=float, default=3.2, help="Orthographic camera scale")
    parser.add_argument("--distance", type=float, default=6.0, help="Camera distance from origin")
    parser.add_argument("--frame-start", type=int, default=1)
    parser.add_argument("--frame-end", type=int, default=1)
    parser.add_argument("--samples", type=int, default=64)
    parser.add_argument("--engine", choices=["CYCLES", "BLENDER_EEVEE_NEXT"], default="CYCLES")
    parser.add_argument("--out-dir", type=str, required=True)
    return parser.parse_args(custom)


def ensure_three_point_lighting():
    if any(obj.type == "LIGHT" for obj in bpy.context.scene.objects):
        return
    lights = [
        ("Turnaround_Key", "AREA", (4.0, -4.0, 5.0), 400.0, (1.0, 0.96, 0.9)),
        ("Turnaround_Fill", "AREA", (-4.5, -2.5, 3.0), 140.0, (0.85, 0.92, 1.0)),
        ("Turnaround_Rim", "AREA", (0.0, 5.0, 4.5), 260.0, (0.9, 0.95, 1.0)),
    ]
    for name, kind, loc, energy, color in lights:
        data = bpy.data.lights.new(name=name, type=kind)
        data.energy = energy
        data.color = color
        obj = bpy.data.objects.new(name=name, object_data=data)
        bpy.context.collection.objects.link(obj)
        obj.location = Vector(loc)
        direction = Vector((0.0, 0.0, 1.0)) - obj.location
        obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()


def setup_camera_and_render(args):
    scene = bpy.context.scene
    scene.render.engine = args.engine
    scene.render.resolution_x = args.size
    scene.render.resolution_y = args.size
    scene.render.resolution_percentage = 100
    scene.render.film_transparent = True
    scene.render.image_settings.file_format = "PNG"
    scene.render.image_settings.color_mode = "RGBA"

    if args.engine == "CYCLES":
        scene.cycles.samples = args.samples
        scene.cycles.use_denoising = True
        scene.cycles.denoiser = "OPENIMAGEDENOISE"
    elif hasattr(scene, "eevee"):
        scene.eevee.taa_render_samples = args.samples

    cam_data = bpy.data.cameras.new("Turnaround_OrthoCam")
    cam_data.type = "ORTHO"
    cam_data.ortho_scale = args.ortho_scale
    cam_obj = bpy.data.objects.new("Turnaround_OrthoCam", cam_data)
    bpy.context.collection.objects.link(cam_obj)
    scene.camera = cam_obj
    return cam_obj


def main():
    args = parse_args()
    out_dir = os.path.abspath(args.out_dir)
    os.makedirs(out_dir, exist_ok=True)

    ensure_three_point_lighting()
    cam_obj = setup_camera_and_render(args)
    labels = DIRECTION_LABELS_8 if args.directions == 8 else DIRECTION_LABELS_4
    elev_rad = math.radians(args.elevation)
    step_deg = 360.0 / args.directions
    target = Vector((0.0, 0.0, 0.9))

    for dir_index, label in enumerate(labels):
        azim_rad = math.radians(dir_index * step_deg)
        horiz = args.distance * math.cos(elev_rad)
        cam_obj.location = Vector(
            (
                target.x + horiz * math.sin(azim_rad),
                target.y - horiz * math.cos(azim_rad),
                target.z + args.distance * math.sin(elev_rad),
            )
        )
        direction = target - cam_obj.location
        cam_obj.rotation_euler = direction.to_track_quat("-Z", "Y").to_euler()

        for frame in range(args.frame_start, args.frame_end + 1):
            bpy.context.scene.frame_set(frame)
            filename = f"turnaround_{dir_index:02d}_{label}_f{frame:03d}.png"
            bpy.context.scene.render.filepath = os.path.join(out_dir, filename)
            bpy.ops.render.render(write_still=True)

    print(f"OK rendered {args.directions} directions x {args.frame_end - args.frame_start + 1} frame(s) -> {out_dir}")


if __name__ == "__main__":
    main()
