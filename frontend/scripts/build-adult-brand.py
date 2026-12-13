#!/usr/bin/env python3
"""Recolour the ECHO logo mark and the Koto / Pip / Nami mascots for the adult app (2026-12-13 palette).

Input : public/brand/mascots/*.svg and public/brand/logo/mark-primary.svg (the original CI v2 art, untouched;
        the kids version keeps using them).
Output: public/brand/adult/{logo,mascots,mascots/sized}  (SVG, PNG fallbacks, WebP in 3 widths, line-up in 3 widths)
Needs : rsvg-convert (librsvg) and Pillow.   Run from frontend/:  python3 scripts/build-adult-brand.py
Only colours change; every path, size and pose is the original geometry.
"""
import re, subprocess, sys
from pathlib import Path
from PIL import Image

ROOT = Path(__file__).resolve().parent.parent / "public" / "brand"
OUT = ROOT / "adult"
# old CI v2 colour -> reference-palette colour (see docs/maturity/DECISIONS.md, 2026-12-13)
MAP = {
    "#392477": "#416B66",  # Koto purple      -> teal
    "#212033": "#2A4343",  # Pip ink          -> deep teal
    "#691F37": "#7A2E14",  # Nami wine        -> dark rust (keeps >=3:1 against the orange panel)
    "#D9F36B": "#F1D49A",  # lime             -> cream yellow
    "#CEC0FF": "#C0C29D",  # lilac            -> sage
    "#FF875B": "#D35E36",  # coral            -> orange
    "#FAF8F2": "#FBF4E2",  # paper            -> warm paper
}
KEEP = {"#FFFFFF"}
MASCOT_WIDTHS = [160, 320, 480]
LINEUP_WIDTHS = [320, 640, 960]


def recolour(svg: str) -> str:
    def sub(m):
        h = m.group(0).upper()
        if h in KEEP:
            return h
        if h not in MAP:
            sys.exit(f"unmapped colour {h}")
        return MAP[h]
    return re.sub(r"#[0-9A-Fa-f]{6}\b", sub, svg)


def render(svg_path: Path, png_path: Path, w: int, h: int):
    subprocess.run(["rsvg-convert", "-w", str(w), "-h", str(h), "-o", str(png_path), str(svg_path)], check=True)


def webp(png_path: Path, out: Path, w: int):
    im = Image.open(png_path).convert("RGBA")
    im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    im.save(out, "WEBP", quality=86, method=6)


def main():
    for d in ("logo", "mascots", "mascots/sized"):
        (OUT / d).mkdir(parents=True, exist_ok=True)
    mark = recolour((ROOT / "logo" / "mark-primary.svg").read_text())
    (OUT / "logo" / "mark-primary.svg").write_text(mark)
    for src in sorted((ROOT / "mascots").glob("*.svg")):
        name = src.stem
        dst = OUT / "mascots" / src.name
        dst.write_text(recolour(src.read_text()))
        big_w, big_h = (1920, 810) if name == "lingostep-lineup" else (720, 810)
        png = OUT / "mascots" / f"{name}.png"
        render(dst, png, big_w, big_h)
        for w in (LINEUP_WIDTHS if name == "lingostep-lineup" else MASCOT_WIDTHS):
            webp(png, OUT / "mascots" / "sized" / f"{name}-{w}.webp", w)
    print("ok")


if __name__ == "__main__":
    main()
