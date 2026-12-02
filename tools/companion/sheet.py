#!/usr/bin/env python3
"""Contact sheet for reviewing takes: python3 sheet.py out.jpg img1 img2 ... [--cols 3] [--w 420]

Each tile is labelled with its file name. Videos (.mp4) show three frames (start, middle, end)."""
import os
import sys

import cv2
import numpy as np

args = sys.argv[1:]
cols = int(args[args.index("--cols") + 1]) if "--cols" in args else 3
tw = int(args[args.index("--w") + 1]) if "--w" in args else 420
args = [a for i, a in enumerate(args) if a not in ("--cols", "--w") and (i == 0 or args[i - 1] not in ("--cols", "--w"))]
out, files = args[0], args[1:]


def frames(path):
    if not path.endswith(".mp4"):
        im = cv2.imread(path)
        return [im] if im is not None else []
    cap = cv2.VideoCapture(path)
    n = int(cap.get(cv2.CAP_PROP_FRAME_COUNT)) or 1
    got = []
    for f in (0, n // 2, max(0, n - 2)):
        cap.set(cv2.CAP_PROP_POS_FRAMES, f)
        ok, im = cap.read()
        if ok:
            got.append(im)
    return got


tiles = []
for f in files:
    ims = frames(f)
    if not ims:
        continue
    row = [cv2.resize(im, (tw, int(im.shape[0] * tw / im.shape[1]))) for im in ims]
    h = max(r.shape[0] for r in row)
    tile = np.hstack([np.pad(r, ((0, h - r.shape[0]), (0, 0), (0, 0)), constant_values=255) for r in row])
    label = os.path.relpath(f).replace(".work/story/", "")
    tile = np.vstack([np.full((28, tile.shape[1], 3), 255, np.uint8), tile])
    cv2.putText(tile, label, (6, 20), cv2.FONT_HERSHEY_SIMPLEX, 0.55, (0, 0, 0), 1, cv2.LINE_AA)
    tiles.append(tile)

if not tiles:
    sys.exit("no images")
W = max(t.shape[1] for t in tiles)
H = max(t.shape[0] for t in tiles)
tiles = [np.pad(t, ((0, H - t.shape[0]), (0, W - t.shape[1]), (0, 0)), constant_values=255) for t in tiles]
while len(tiles) % cols:
    tiles.append(np.full((H, W, 3), 255, np.uint8))
rows = [np.hstack(tiles[i:i + cols]) for i in range(0, len(tiles), cols)]
os.makedirs(os.path.dirname(out) or ".", exist_ok=True)
cv2.imwrite(out, np.vstack(rows), [cv2.IMWRITE_JPEG_QUALITY, 82])
print(out)
