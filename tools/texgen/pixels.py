"""Pillow/NumPy image interchange for check.mjs and the grid fixture."""
from pathlib import Path
import sys

import numpy as np
from PIL import Image, ImageOps


def decode(path, size):
    with Image.open(path) as src:
        if src.width != src.height:
            raise ValueError("Preserve the square orthographic frame")
        image = ImageOps.exif_transpose(src).convert("RGBA")
    if image.getchannel("A").getextrema() == (255, 255):
        # For opaque input a plain matte must surround the whole subject.
        rgb = np.asarray(image.convert("RGB"), dtype=np.int16)
        border = np.concatenate((rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]))
        matte = np.median(border, axis=0).astype(np.int16)
        if np.mean(np.max(np.abs(border - matte), axis=1) > 20) > .02:
            raise ValueError("Supply an alpha mask or a solid contrasting background")
        mask = np.max(np.abs(rgb - matte), axis=2) > 20
        image.putalpha(Image.fromarray(mask.astype(np.uint8) * 255))
    return image.resize((size, size), Image.Resampling.LANCZOS)


def plate(image, path):
    """Give JPEG filtering a 12-pixel gutter filled with the nearest surface."""
    from scipy.ndimage import distance_transform_edt

    image = image.resize((1024, 1024), Image.Resampling.LANCZOS)
    rgb = np.array(image.convert("RGB"))
    outside = np.asarray(image.getchannel("A")) < 128
    distance, (y, x) = distance_transform_edt(outside, return_indices=True)
    gutter = outside & (distance <= 12)
    rgb[gutter] = rgb[y[gutter], x[gutter]]
    rgb[distance > 12] = 0
    path.parent.mkdir(parents=True, exist_ok=True)
    Image.fromarray(rgb).save(path, quality=86, optimize=True)


if __name__ == "__main__":
    mode, side, filename = sys.argv[1:]
    n = int(side)
    if mode == "decode":
        sys.stdout.buffer.write(decode(filename, n).tobytes())
    elif mode == "plate":
        plate(Image.frombytes("RGBA", (n, n), sys.stdin.buffer.read()), Path(filename))
