#!/usr/bin/env python3
"""Web-ready story assets from the reviewed picks (PUP-002).

  python3 story-export.py [out_dir]          # default .work/story/export

Writes, for every chapter in story.json, its three picked pictures (WebP, 1024x768)
and its clip (H.264, 640 wide, no sound), the contest scenes and clips, a
manifest.json the app can read, and index.html: a gallery to review everything in a
browser. The grown stages' companion clips and the growth moments are built with
build.py (green screen keyed out, colour stacked over alpha), as today's companion is.
"""
import json
import os
import subprocess
import sys

import cv2

HERE = os.path.dirname(os.path.abspath(__file__))
WORK = os.environ.get("COMPANION_WORK") or os.path.join(HERE, ".work")  # COMPANION_WORK: use the main checkout's .work from a worktree
STORY = os.path.join(WORK, "story")
ARGS = [a for a in sys.argv[1:] if not a.startswith("--")]
OUT = os.path.abspath(ARGS[0]) if ARGS else os.path.join(STORY, "export")
# --companion-only: build just the grown stages' companion sets into OUT/companion/<stage>/
# (e.g. client/public, to ship new moves) and stop.
COMPANION_ONLY = "--companion-only" in sys.argv
S = json.load(open(os.path.join(HERE, "story.json")))
SEL = json.load(open(os.path.join(HERE, "story-selection.json")))
CLIPS = os.path.join(STORY, "clips", "final")


def webp(src, dst, w=1024):
    im = cv2.imread(src)
    h = int(round(im.shape[0] * w / im.shape[1]))
    cv2.imwrite(dst, cv2.resize(im, (w, h), interpolation=cv2.INTER_AREA), [cv2.IMWRITE_WEBP_QUALITY, 78])
    return os.path.getsize(dst)


def mp4(src, dst, w=640):
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", src, "-vf", f"scale={w}:-2", "-c:v", "libx264", "-preset", "slow",
                    "-crf", "27", "-pix_fmt", "yuv420p", "-movflags", "+faststart", "-an", dst], check=True)
    return os.path.getsize(dst)


def build(name, clips, out, meta=None):
    """Key a green-screen set with build.py into out/ (clips: id -> path under .work/)."""
    sel = {"version": 1, "width": 480, "pad": 16, "crf": 24, "clips": clips, **({"meta": meta} if meta else {})}
    path = os.path.join(STORY, f"build-{name}.json")
    json.dump(sel, open(path, "w"), indent=1)
    env = {**os.environ, "COMPANION_SELECTION": path, "COMPANION_OUT": out}
    py = os.path.join(WORK, "venv", "bin", "python")
    subprocess.run([py if os.path.exists(py) else "python3", os.path.join(HERE, "build.py")], check=True, env=env)
    return json.load(open(os.path.join(out, "manifest.json")))


# The clip notes of today's set (loop, mood, gaze, facing), for the grown stages too.
BASE_META = json.load(open(os.path.join(HERE, "selection.json"))).get("meta", {})


def companion_set(st):
    """A grown stage's companion set: the seated clips, and its walk when one is picked
    (story-selection.json "walkLoop": the frames that loop, found as for s1). No filmed
    stand-up or sit-down: the video model spun the dog round in all eight takes (two
    seeds), so the page cross-fades between the walk and the seated pose under a hop."""
    d = os.path.join(CLIPS, "companion", st["id"])
    if not os.path.isdir(d):
        return None
    clips = {f[:-4]: f"story/clips/final/companion/{st['id']}/{f}" for f in sorted(os.listdir(d)) if f.endswith(".mp4")}
    # A pick is [first, last] frame of the "final" take, or {"take": "walk-b", "range": [...]}.
    loop = SEL.get("walkLoop", {}).get(st["id"])
    take = loop.get("take", "final") if isinstance(loop, dict) else "final"
    loop = loop.get("range") if isinstance(loop, dict) else loop
    walk = f"story/clips/{take}/moves/{st['id']}/walk.mp4"
    # The talk is cut to its frames near the home pose ("talkCut"): in s2 to s4 the model
    # ducked or tilted the head deeply mid-clip, which played as a jumpy dog while the
    # voice spoke. {"take": "talk-b", "range": [[69, 96], [0, 2]]}
    cut = SEL.get("talkCut", {}).get(st["id"])
    if cut:
        clips["talk"] = {"src": f"story/clips/{cut.get('take', 'final')}/companion/{st['id']}/talk.mp4", "range": cut["range"]}
    if loop and os.path.exists(os.path.join(WORK, walk)):
        clips["walk"] = {"src": walk, "seg": True, "hold": True, "range": loop, "unmix": True}
    if not clips:
        return None
    return build(st["id"], clips, os.path.join(OUT, "companion", st["id"]), {k: v for k, v in BASE_META.items() if k in clips})


if COMPANION_ONLY:
    for st in S["stages"]:
        if not st.get("keep") and companion_set(st):
            print(f"companion set {st['id']} -> {os.path.join(OUT, 'companion', st['id'])}")
    sys.exit(0)


os.makedirs(OUT, exist_ok=True)
manifest = {"version": 1, "note": "Made with AI tools (Replicate: PrunaAI p-image-edit and p-video) and reviewed by the Learnigo team. No words in any picture.",
            "stages": [{"id": s["id"], "name": s["name"]} for s in S["stages"]], "chapters": [], "contests": [], "growth": [], "companion": {}}
total = 0

for ch in S["chapters"]:
    pick = SEL["scenes"][ch["id"]]
    d = os.path.join(OUT, "chapters", ch["id"])
    os.makedirs(d, exist_ok=True)
    pics = []
    for k in ("shot1", "shot2", "shot3"):
        total += webp(os.path.join(STORY, "chapters", ch["id"], f"{pick[k]}.png"), os.path.join(d, f"{k[-1]}.webp"))
        pics.append(f"chapters/{ch['id']}/{k[-1]}.webp")
    clip = os.path.join(CLIPS, "chapters", f"{ch['id']}.mp4")
    entry = {"id": ch["id"], "world": ch["world"], "skill": ch["skill"], "n": int(ch["id"].split("-")[-1]), "title": ch["title"],
             "learns": ch["learns"], "stage": S["chapterStages"][ch["id"].split("-")[-1]], "pictures": pics, "clipFrom": pick.get("clip", "shot2")}
    if os.path.exists(clip):
        total += mp4(clip, os.path.join(d, "clip.mp4"))
        entry["clip"] = f"chapters/{ch['id']}/clip.mp4"
    manifest["chapters"].append(entry)
    print(f"chapter {ch['id']}{'' if 'clip' in entry else '  (no clip yet)'}")

os.makedirs(os.path.join(OUT, "contests"), exist_ok=True)
for c in S["contests"]:
    total += webp(os.path.join(STORY, "contests", f"{SEL['contests'][c['id']]}.png"), os.path.join(OUT, "contests", f"{c['id']}.webp"))
    entry = {"id": c["id"], "title": c["title"], "picture": f"contests/{c['id']}.webp"}
    clip = os.path.join(CLIPS, "contests", f"{c['id']}.mp4")
    if os.path.exists(clip):
        total += mp4(clip, os.path.join(OUT, "contests", f"{c['id']}.mp4"))
        entry["clip"] = f"contests/{c['id']}.mp4"
    manifest["contests"].append(entry)

# Stage portraits (green screen, as made) for review and for the grown-up's view.
os.makedirs(os.path.join(OUT, "stages"), exist_ok=True)
for st in S["stages"]:
    src = os.path.join(WORK, "home.png") if st["id"] == "s1" else os.path.join(STORY, f"{st['id']}.png")
    total += webp(src, os.path.join(OUT, "stages", f"{st['id']}.webp"), w=512)

# Growth moments and each grown stage's companion set, keyed like today's companion.
growth = {f"{a['id']}-{b['id']}": f"story/clips/final/growth/{a['id']}-{b['id']}.mp4" for a, b in zip(S["stages"], S["stages"][1:])}
growth = {k: v for k, v in growth.items() if os.path.exists(os.path.join(WORK, v))}
if growth:
    m = build("growth", growth, os.path.join(OUT, "growth"))
    manifest["growth"] = [{"id": k, "clip": f"growth/{v['src']}", "bytes": v["bytes"]} for k, v in m["clips"].items()]
    total += sum(v["bytes"] for v in m["clips"].values())
for st in S["stages"]:
    if st.get("keep"):
        manifest["companion"][st["id"]] = "companion/ (today's set)"
        continue
    m = companion_set(st)
    if m:
        manifest["companion"][st["id"]] = f"companion/{st['id']}/manifest.json"
        total += sum(v["bytes"] for v in m["clips"].values())

manifest["bytes"] = total
json.dump(manifest, open(os.path.join(OUT, "manifest.json"), "w"), indent=1)

# A review gallery: open index.html in a browser.
W = {k: v["name"] for k, v in S["worlds"].items()}
rows = []
for st in S["stages"]:
    rows.append(f'<figure><img src="stages/{st["id"]}.webp" loading="lazy"><figcaption>{st["id"]} · {st["name"]}</figcaption></figure>')
html = ['<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Puppy story assets</title>',
        '<style>body{font:15px system-ui;margin:16px;background:#f7f7fb;color:#1f2937}h2{margin:28px 0 8px}section{display:grid;grid-template-columns:repeat(auto-fill,minmax(220px,1fr));gap:10px}figure{margin:0;background:#fff;border-radius:10px;padding:6px;box-shadow:0 1px 3px #0002}img,video{width:100%;border-radius:6px;display:block}figcaption{font-size:12px;padding:4px 2px}.ch{grid-template-columns:repeat(auto-fill,minmax(160px,1fr))}</style>',
        f'<h1>The puppy\'s story</h1><p>{len(manifest["chapters"])} chapters, {len(manifest["contests"])} contests, {len(manifest["growth"])} growth moments. Total {total / 1048576:.1f} MB.</p>',
        '<h2>Stages</h2><section>' + "".join(rows) + '</section>']
if manifest["growth"]:
    html.append('<h2>Growth moments (cut out)</h2><section>' + "".join(f'<figure><video src="{g["clip"]}" muted loop autoplay playsinline style="background:#cde"></video><figcaption>{g["id"]}</figcaption></figure>' for g in manifest["growth"]) + '</section>')
for sid, path in manifest["companion"].items():
    if path.endswith("manifest.json"):
        cm = json.load(open(os.path.join(OUT, path)))
        html.append(f'<h2>Companion, stage {sid}</h2><section class="ch">' + "".join(f'<figure><video src="companion/{sid}/{c["src"]}" muted loop autoplay playsinline style="background:#cde"></video><figcaption>{cid} (colour over alpha)</figcaption></figure>' for cid, c in cm["clips"].items()) + '</section>')
html.append('<h2>Contests</h2><section>' + "".join(f'<figure><img src="{c["picture"]}" loading="lazy">' + (f'<video src="{c["clip"]}" muted loop controls playsinline></video>' if "clip" in c else "") + f'<figcaption>{c["title"]}</figcaption></figure>' for c in manifest["contests"]) + '</section>')
for ch in manifest["chapters"]:
    html.append(f'<h2>{W[ch["world"]]} · {ch["skill"].title()} {ch["n"]}: {ch["title"]}</h2><p>The puppy learns: {ch["learns"]} ({ch["stage"]})</p><section>'
                + "".join(f'<figure><img src="{p}" loading="lazy"><figcaption>picture {i + 1}</figcaption></figure>' for i, p in enumerate(ch["pictures"]))
                + (f'<figure><video src="{ch["clip"]}" muted loop controls playsinline preload="none" poster="{ch["pictures"][1]}"></video><figcaption>clip (from picture 2)</figcaption></figure>' if "clip" in ch else "")
                + '</section>')
open(os.path.join(OUT, "index.html"), "w").write("\n".join(html))
print(f"exported to {OUT}: {total / 1048576:.1f} MB")
