#!/usr/bin/env python3
"""CarePill icon generator — emerald gradient tile with a white pill glyph."""
from PIL import Image, ImageDraw, ImageFilter
import numpy as np
import os

HERE = os.path.dirname(os.path.abspath(__file__))
OUT = os.path.dirname(HERE)

def gradient(size, c1, c2):
    y, x = np.mgrid[0:size, 0:size]
    t = ((x / (size - 1)) * 0.55 + (y / (size - 1)) * 0.45)
    t = np.clip(t, 0, 1)[..., None]
    a = np.array(c1, dtype=np.float64)
    b = np.array(c2, dtype=np.float64)
    rgb = a * (1 - t) + b * t
    return Image.fromarray(rgb.astype(np.uint8), "RGB")

def rounded_mask(size, radius):
    m = Image.new("L", (size * 4, size * 4), 0)
    d = ImageDraw.Draw(m)
    d.rounded_rectangle([0, 0, size * 4 - 1, size * 4 - 1], radius=radius * 4, fill=255)
    return m.resize((size, size), Image.LANCZOS)

def pill_layer(size, scale=1.0):
    S = size * 4
    layer = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    w, h = int(S * 0.60 * scale), int(S * 0.275 * scale)
    cx, cy = S // 2, S // 2
    box = [cx - w // 2, cy - h // 2, cx + w // 2, cy + h // 2]

    # soft shadow
    sh = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    ds = ImageDraw.Draw(sh)
    ds.rounded_rectangle([box[0], box[1] + S*0.028, box[2], box[3] + S*0.028],
                         radius=h // 2, fill=(3, 46, 36, 120))
    sh = sh.filter(ImageFilter.GaussianBlur(S * 0.026))

    body = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    d = ImageDraw.Draw(body)
    d.rounded_rectangle(box, radius=h // 2, fill=(255, 255, 255, 255))
    # left half: light mint
    d.rectangle([box[0] + h//2, box[1], cx, box[3]], fill=(214, 244, 234, 255))
    d.rounded_rectangle([box[0], box[1], box[0] + h, box[3]], radius=h // 2, fill=(214, 244, 234, 255))
    # seam
    d.line([(cx, box[1] + 2), (cx, box[3] - 2)], fill=(9, 122, 96, 220), width=max(3, int(S*0.011)))

    capsule = Image.new("RGBA", (S, S), (0, 0, 0, 0))
    mask = Image.new("L", (S, S), 0)
    ImageDraw.Draw(mask).rounded_rectangle(box, radius=h // 2, fill=255)
    capsule.paste(body, (0, 0), mask)
    capsule = Image.alpha_composite(Image.new("RGBA", (S, S), (0, 0, 0, 0)), capsule)
    layer = Image.alpha_composite(sh, capsule)
    return layer.rotate(-30, resample=Image.BICUBIC, expand=False)

def make(size, path, padding=0.0):
    bg = gradient(size, (18, 200, 148), (7, 105, 128)).convert("RGBA")
    tile = Image.new("RGBA", (size, size), (0, 0, 0, 0))
    tile.paste(bg, (0, 0), rounded_mask(size, int(size * 0.22)))
    glyph = pill_layer(size, scale=1.0 - padding).resize((size, size), Image.LANCZOS)
    tile = Image.alpha_composite(tile, glyph)
    tile.save(path, "PNG")
    print(path, tile.size)

make(192, os.path.join(OUT, "icon-192.png"))
make(512, os.path.join(OUT, "icon-512.png"))
make(512, os.path.join(OUT, "icon-512-maskable.png"), padding=0.16)
