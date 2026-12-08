#!/usr/bin/env python3
# Imports the surfaces and art the Chronicles Library's hall draws from the creator's "Astra - The Great Library"
# (github.com/swarogan/astra-library-3d), used with the creator's permission (21 November 2026):
#   - three CC0 Poly Haven surfaces Astra ships (Wood Table 001, White Sandstone Bricks, Monastery Stone Floor):
#     albedo, normal and an ORM map (occlusion 1, Poly Haven's roughness in G, metalness 0), at 1024 and 512;
#     The wood is graded to a mid oak (Astra's albedo is a near-black red) and given a grain: its normal map is
#     derived from the albedo's figure (Astra's own is almost flat), and its roughness and occlusion follow the
#     grain, so the oak reads under the hall's candles;
#   - the creator's own art: the long runner and the medallion rug from the woven-rugs atlas, the quatrefoil
#     panel of the stained-glass atlas, two of the four book covers (the tree and the sun; the heraldic lion and
#     fleur-de-lis stay out), and four illuminated pages (botany, the bestiary's lion and stag, the alchemist's
#     apparatus, musical instruments), cropped and resized;
#   - the creator's two models, the ornate candlestick and the library guardian, quantized (and the guardian
#     simplified) by import-library-models.mjs, run from here.
# Writes WebP files to main game/public/assets/chronicles/library/ and library/sources.json, which the archive
# texture generator folds into provenance.json (generate-archive-textures.ts --manifest-only).
#
#   python3 -I scripts/chronicles/textures/import-library-art.py /path/to/astra-library-3d
import hashlib
import json
import os
import subprocess
import sys

import numpy as np
from PIL import Image, ImageFilter

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), "..", "..", ".."))
OUT = os.path.join(ROOT, "main game", "public", "assets", "chronicles", "library")
REPO = "github.com/swarogan/astra-library-3d"
CREATOR = "The Crownfall creator's own work from \"Astra - The Great Library\", used with the creator's permission (21 November 2026); AI-generated per its README"
POLYHAVEN = "CC0 1.0 (Poly Haven, as shipped in \"Astra - The Great Library\"; used with the creator's permission, 21 November 2026)"

SURFACES = [
    ("wood", "Wood Table 001 (Poly Haven)", "wood"),
    ("sandstone", "White Sandstone Bricks (Poly Haven)", "stone"),
    ("flagstone", "Monastery Stone Floor (Poly Haven)", "floor"),
]
ART = [
    # (output id, atlas, crop box, size, what)
    ("runner", "rugs-woven-atlas.png", (6, 0, 274, 1086), (256, 1024), "the long runner from the woven-rugs atlas"),
    ("rug", "rugs-woven-atlas.png", (330, 0, 990, 1086), (512, 1024), "the medallion rug from the woven-rugs atlas"),
    ("rose-glass", "stained-glass-atlas.png", (653, 0, 1254, 610), (1024, 1024), "the quatrefoil panel from the stained-glass atlas"),
]
# Sheets packed from several cells: (output name, size, [(atlas, crop box)], what). Cells sit side by side.
SHEETS = [
    ("covers-512x352.webp", (512, 352), [("book-covers-atlas.png", (78, 820, 466, 1352)), ("book-covers-atlas.png", (621, 820, 1009, 1352))],
     "the centres of two of the book covers atlas's four designs (the tree, the sun; their ornamented borders cut away), each in a plain gilt double rule drawn here, side by side at 256x352"),
    ("manuscript-pages-2048x768.webp", (2048, 768), [("manuscript-art-atlas.png", (4, 631, 413, 1250)), ("manuscript-art-atlas.png", (841, 631, 1250, 1250)),
     ("manuscript-science-atlas.png", (4, 4, 587, 883)), ("manuscript-science-atlas.png", (1186, 4, 1770, 883))],
     "four illuminated pages (botany and the lion and stag from the art atlas, the alchemist's apparatus and the instruments from the science atlas), each 512x768, side by side"),
]
MODELS = [
    ("ornate-candlestick.glb", "models/ornate-candlestick/ornate-candlestick.glb", "its LOD1 meshes only, merged by material, quantized (KHR_mesh_quantization), brass normal maps dropped"),
    ("library-guardian.glb", "models/library-guardian/library-guardian.glb", "simplified to about 36% of its triangles with meshoptimizer, quantized (KHR_mesh_quantization)"),
]


def oak(albedo, normal, rough, size):
    """Wood Table 001, graded to a mid oak with its grain carried into the normal, roughness and occlusion maps."""
    a = np.asarray(albedo.resize((size, size), Image.LANCZOS)).astype(np.float32) / 255.0
    linear = np.power(a, 2.2)
    luma = linear @ np.array([0.2126, 0.7152, 0.0722], np.float32)
    # Grade: lift the near-black red toward a warm mid oak, keeping the figure's contrast.
    mean = linear.reshape(-1, 3).mean(0)
    target = np.array([0.15, 0.092, 0.054], np.float32)
    figure = luma / max(luma.mean(), 1e-4)
    graded = target[None, None, :] * np.power(np.clip(figure, 0, 4), 0.85)[..., None] * (0.82 + 0.18 * (linear / np.maximum(mean, 1e-4)))
    out_albedo = Image.fromarray((np.power(np.clip(graded, 0, 1), 1 / 2.2) * 255 + 0.5).astype(np.uint8))
    # Height from the figure: the darker late wood sits lower; a high-pass keeps it a surface, not a slope.
    height = np.asarray(Image.fromarray((np.clip(luma / max(luma.max(), 1e-4), 0, 1) * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(0.6))).astype(np.float32) / 255.0
    low = np.asarray(Image.fromarray((height * 255).astype(np.uint8)).filter(ImageFilter.GaussianBlur(size / 40))).astype(np.float32) / 255.0
    detail = height - low
    gx = (np.roll(detail, -1, 1) - np.roll(detail, 1, 1)) * 0.5
    gy = (np.roll(detail, -1, 0) - np.roll(detail, 1, 0)) * 0.5
    strength = 9.0 * size / 1024
    base = np.asarray(normal.resize((size, size), Image.LANCZOS)).astype(np.float32) / 127.5 - 1.0
    nx, ny = base[..., 0] - gx * strength, base[..., 1] + gy * strength
    nz = np.ones_like(nx)
    length = np.sqrt(nx * nx + ny * ny + nz * nz)
    out_normal = Image.fromarray((np.stack([nx, ny, nz], -1) / length[..., None] * 127.5 + 127.5).clip(0, 255).astype(np.uint8))
    r = np.asarray(rough.resize((size, size), Image.LANCZOS)).astype(np.float32) / 255.0
    pores = np.clip(-detail * 6.0, 0, 1)
    rough_out = np.clip(0.34 + r * 0.9 + pores * 0.28, 0, 1)
    occlusion = np.clip(1.0 - pores * 0.35, 0, 1)
    orm = Image.merge("RGB", (Image.fromarray((occlusion * 255).astype(np.uint8)), Image.fromarray((rough_out * 255).astype(np.uint8)), Image.new("L", (size, size), 0)))
    return out_albedo, out_normal, orm


def save(image, name, quality, entries, source, licence, what):
    path = os.path.join(OUT, name)
    image.save(path, "WEBP", quality=quality, method=6)
    data = open(path, "rb").read()
    entries.append({"file": name, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(), "source": source, "licence": licence, "processing": what})


def main():
    astra = sys.argv[1] if len(sys.argv) > 1 else "/home/user/swarogan/astra-library-3d"
    textures = os.path.join(astra, "textures")
    os.makedirs(OUT, exist_ok=True)
    entries = []
    for out_id, title, stem in SURFACES:
        albedo = Image.open(os.path.join(textures, f"{stem}-diff.jpg")).convert("RGB")
        normal = Image.open(os.path.join(textures, f"{stem}-normal.jpg")).convert("RGB")
        rough = Image.open(os.path.join(textures, f"{stem}-rough.jpg")).convert("L")
        for size in (1024, 512):
            src = f"{REPO}/textures/{stem}-*.jpg ({title})"
            if out_id == "wood":
                graded, grain, orm = oak(albedo, normal, rough, size)
                save(graded, f"{out_id}-albedo-{size}.webp", 86, entries, src, POLYHAVEN, f"albedo resized to {size}, graded from its near-black red to a mid oak (linear light, figure kept), WebP")
                save(grain, f"{out_id}-normal-{size}.webp", 90, entries, src, POLYHAVEN, f"normal map (OpenGL) resized to {size}, with the grain derived from the albedo's high-passed figure added (the source's own is almost flat), WebP")
                save(orm, f"{out_id}-orm-{size}.webp", 88, entries, src, POLYHAVEN, f"ORM at {size}: occlusion from the grain's pores in R, Poly Haven's roughness raised to a satin finish and roughened in the pores in G, metalness 0 in B, WebP")
                continue
            save(albedo.resize((size, size), Image.LANCZOS), f"{out_id}-albedo-{size}.webp", 86, entries, src, POLYHAVEN, f"albedo resized to {size} and encoded as WebP")
            save(normal.resize((size, size), Image.LANCZOS), f"{out_id}-normal-{size}.webp", 90, entries, src, POLYHAVEN, f"normal map (OpenGL) resized to {size} and encoded as WebP")
            r = rough.resize((size, size), Image.LANCZOS)
            orm = Image.merge("RGB", (Image.new("L", (size, size), 255), r, Image.new("L", (size, size), 0)))
            save(orm, f"{out_id}-orm-{size}.webp", 88, entries, src, POLYHAVEN, f"roughness packed as an ORM map (occlusion 1 in R, roughness in G, metalness 0 in B) at {size}, WebP")
    for out_id, atlas, box, size, what in ART:
        image = Image.open(os.path.join(textures, atlas)).convert("RGB").crop(box).resize(size, Image.LANCZOS)
        save(image, f"{out_id}-{size[0]}x{size[1]}.webp" if size[0] != size[1] else f"{out_id}-{size[0]}.webp", 86, entries,
             f"{REPO}/textures/{atlas}", CREATOR, f"{what}: cropped to {box} and resized to {size[0]}x{size[1]}, WebP")
    for name, size, cells, what in SHEETS:
        sheet = Image.new("RGB", size)
        cell_w = size[0] // len(cells)
        for index, (atlas, box) in enumerate(cells):
            cell = Image.open(os.path.join(textures, atlas)).convert("RGB").crop(box).resize((cell_w, size[1]), Image.LANCZOS)
            if name.startswith("covers"):
                # A plain gilt double rule where the cut-away border was.
                from PIL import ImageDraw
                draw = ImageDraw.Draw(cell)
                for inset, width in ((9, 3), (17, 1)):
                    draw.rectangle((inset, inset, cell_w - 1 - inset, size[1] - 1 - inset), outline=(196, 156, 84), width=width)
            sheet.paste(cell, (index * cell_w, 0))
        sources = ", ".join(sorted({f"{REPO}/textures/{atlas}" for atlas, _ in cells}))
        save(sheet, name, 86, entries, sources, CREATOR, f"{what}: crops {[box for _, box in cells]}, WebP")
    subprocess.run(["node", os.path.join(os.path.dirname(os.path.abspath(__file__)), "import-library-models.mjs"), astra, OUT], check=True, cwd=ROOT)
    for name, source, what in MODELS:
        data = open(os.path.join(OUT, name), "rb").read()
        entries.append({"file": name, "bytes": len(data), "sha256": hashlib.sha256(data).hexdigest(), "source": f"{REPO}/{source}", "licence": CREATOR.replace("; AI-generated per its README", ""),
                        "processing": f"{what}; by scripts/chronicles/textures/import-library-models.mjs"})
    manifest = {"note": "Imported by scripts/chronicles/textures/import-library-art.py from the creator's Astra - The Great Library.", "files": entries}
    open(os.path.join(OUT, "sources.json"), "w").write(json.dumps(manifest, indent=2) + "\n")
    total = sum(entry["bytes"] for entry in entries)
    print(f"wrote {len(entries)} files, {total / 1048576:.2f} MB")


if __name__ == "__main__":
    main()
