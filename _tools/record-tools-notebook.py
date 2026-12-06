"""Records the Tools page's clips (img/tools/<clip>.mp4/.webm/.webp and -dark.*): one scene a tool, played in the real
Studio and captured at 2x. Made Dec 2, 2026 for the notebook's tools (script.md to Pruning).

It drives a real Studio the way the docs site's screenshots do: heurastudios-docs' scripts/screens (local_studio.py,
seed.py, quarry.py) run the app on 127.0.0.1 with stand-ins (a trainer that takes seconds, answers from quarry.py) and
build Fernbrook's demo notebooks (Quarry, Ledger, Scout). Quarry gets one small model on its Pruning tab, written as a
run leaves it (no torch needed): the real 300M run's size and layers, its answers the stand-in's v1 answers graded by
the Studio's own exam. Then each scene plays with the page's animations slowed SLOW times, a pointer the recording can
see (the notebook recorder's iris arrowhead), and a screencast of lossless frames; ffmpeg speeds the frames' times
back up and cuts each tool's piece of the window, at full size (H.264 CRF 12, VP9 for the .webm), first frame as poster.

heurastudios.com's clips are the app as it is (Heura Studios, Heura Arche): give --app a checkout of the app. For
corantic.com (the preview of the new name) record from a scratch copy with its display names changed: --rename-copy APP
DEST writes one (the Shear mark and "corantic" in Roboto Mono Light in its bar, "Heura Studios" -> "corantic",
"Heura Arche/Asteria/Aniketos" -> "Arche/Asteria/Aniketos", "Heura models" -> "corantic models").

usage (--out an absolute path: the harness runs in the app's folder):
  python3 _tools/record-tools-notebook.py --harness ../heurastudios-docs/scripts/screens --app ../heurastudios-app \
      --state /tmp/tools-state --theme light --out "$PWD/img/tools"     # then again with --theme dark, from a fresh --state
  python3 _tools/record-tools-notebook.py --rename-copy ../heurastudios-app /tmp/app-rec    # (corantic.com's copy)
  (--only script,pruning re-records some; scenes change the demo Studio, so a full run starts from a fresh --state)
Needs Python 3.11+, Playwright for Python with Chromium, Pillow and ffmpeg.
"""
import argparse, base64, json, os, random, re, shutil, subprocess, sys, time
from pathlib import Path

SITE = Path(__file__).resolve().parent.parent
ap = argparse.ArgumentParser()
ap.add_argument("--rename-copy", nargs=2, metavar=("APP", "DEST"))
ap.add_argument("--harness"); ap.add_argument("--app"); ap.add_argument("--state")
ap.add_argument("--theme", default="light"); ap.add_argument("--out", default=str(SITE / "img" / "tools"))
ap.add_argument("--only")
a = ap.parse_args()


# ── a scratch copy of the app with the new name on screen ────────────
# the Shear mark's six-line cut (the logo kit's, for 24 to 63 px), as the app's mask draws it
SHEAR_URI = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='11.2 11.2 97.6 97.6'%3E%3Cg fill='none' stroke='%23000' stroke-width='5.6' stroke-linecap='round' stroke-linejoin='round'%3E%3Cpath d='M14 16.6C14.3 16.6 15.3 16.5 16 16.4C16.6 16.4 17.3 16.4 18 16.3C18.6 16.3 19.3 16.2 20 16.2C20.6 16.1 21.3 16.1 22 16C22.6 16 23.3 15.9 24 15.9C24.6 15.8 25.3 15.8 26 15.7C26.6 15.7 27.3 15.6 28 15.6C28.6 15.6 29.3 15.5 30 15.5C30.6 15.4 31.3 15.4 32 15.4C32.6 15.3 33.3 15.3 34 15.3C34.6 15.2 35.3 15.2 36 15.2C36.6 15.1 37.3 15.1 38 15.1C38.6 15.1 39.3 15.1 40 15C40.6 15 41.3 15 42 15C42.6 15 43.3 15 44 15C44.6 15 45.3 15 46 15C46.6 15 47.3 15 48 15C48.6 15 49.3 15 50 15C50.6 15 51.3 15 52 15C52.6 15.1 53.3 15.1 54 15.1C54.6 15.1 55.3 15.1 56 15.2C56.6 15.2 57.3 15.2 58 15.3C58.6 15.3 59.3 15.3 60 15.4C60.6 15.4 61.3 15.4 62 15.5C62.6 15.5 63.3 15.6 64 15.6C64.6 15.6 65.3 15.7 66 15.7C66.6 15.8 67.3 15.8 68 15.9C68.6 15.9 69.3 16 70 16C70.6 16.1 71.3 16.1 72 16.2C72.6 16.2 73.3 16.3 74 16.3C74.6 16.4 75.3 16.4 76 16.4C76.6 16.5 77.3 16.5 78 16.6C78.6 16.6 79.3 16.7 80 16.7C80.6 16.8 81.3 16.8 82 16.9C82.6 16.9 83.3 17 84 17C84.6 17.1 85.3 17.1 86 17.1C86.6 17.2 87.3 17.2 88 17.3C88.6 17.3 89.3 17.4 90 17.4C90.6 17.4 91.3 17.5 92 17.5C92.6 17.6 93.3 17.6 94 17.6C94.6 17.7 95.3 17.7 96 17.7C96.6 17.8 97.3 17.8 98 17.8C98.6 17.9 99.3 17.9 100 17.9C100.6 18 101.3 18 102 18C102.6 18.1 103.3 18.1 104 18.1C104.6 18.1 105.6 18.2 106 18.2'/%3E%3Cpath d='M14 36.6C14.3 36.6 15.3 36.4 16 36.3C16.6 36.2 17.3 36.1 18 36C18.6 35.9 19.3 35.8 20 35.6C20.6 35.5 21.3 35.4 22 35.3C22.6 35.1 23.3 35 24 34.9C24.6 34.8 25.3 34.6 26 34.5C26.6 34.4 27.3 34.2 28 34.1C28.6 34 29.3 33.8 30 33.7C30.6 33.6 31.3 33.5 32 33.3C32.6 33.2 33.3 33.1 34 33C34.6 32.9 35.3 32.8 36 32.7C36.6 32.6 37.3 32.5 38 32.4C38.6 32.3 39.3 32.3 40 32.2C40.6 32.1 41.3 32.1 42 32.1C42.6 32 43.3 32 44 32C44.6 31.9 45.3 31.9 46 31.9C46.6 31.9 47.3 31.9 48 32C48.6 32 49.3 32 50 32.1C50.6 32.1 51.3 32.1 52 32.2C52.6 32.3 53.3 32.3 54 32.4C54.6 32.5 55.3 32.6 56 32.7C56.6 32.8 57.3 32.9 58 33C58.6 33.1 59.3 33.2 60 33.3C60.6 33.5 61.3 33.6 62 33.7C62.6 33.8 63.3 34 64 34.1C64.6 34.2 65.3 34.4 66 34.5C66.6 34.6 67.3 34.8 68 34.9C68.6 35 69.3 35.1 70 35.3C70.6 35.4 71.3 35.5 72 35.6C72.6 35.8 73.3 35.9 74 36C74.6 36.1 75.3 36.2 76 36.3C76.6 36.4 77.3 36.5 78 36.6C78.6 36.7 79.3 36.8 80 36.9C80.6 37 81.3 37 82 37.1C82.6 37.2 83.3 37.3 84 37.4C84.6 37.4 85.3 37.5 86 37.6C86.6 37.6 87.3 37.7 88 37.7C88.6 37.8 89.3 37.9 90 37.9C90.6 38 91.3 38 92 38.1C92.6 38.1 93.3 38.1 94 38.2C94.6 38.2 95.3 38.3 96 38.3C96.6 38.4 97.3 38.4 98 38.4C98.6 38.5 99.3 38.5 100 38.5C100.6 38.6 101.3 38.6 102 38.6C102.6 38.6 103.3 38.7 104 38.7C104.6 38.7 105.6 38.8 106 38.8'/%3E%3Cpath d='M14 54.2C14.3 54.2 15.3 54.1 16 54C16.6 53.9 17.3 53.9 18 53.8C18.6 53.7 19.3 53.5 20 53.4C20.6 53.3 21.3 53.1 22 52.9C22.6 52.7 23.3 52.5 24 52.3C24.6 52 25.3 51.7 26 51.4C26.6 51 27.3 50.6 28 50.2C28.6 49.8 29.3 49.3 30 48.9C30.6 48.4 31.3 47.9 32 47.5C32.6 47 33.3 46.6 34 46.2C34.6 45.8 35.3 45.4 36 45C36.6 44.7 37.3 44.4 38 44.1C38.6 43.9 39.3 43.6 40 43.4C40.6 43.2 41.3 43.1 42 42.9C42.6 42.8 43.3 42.7 44 42.6C44.6 42.6 45.3 42.5 46 42.5C46.6 42.5 47.3 42.6 48 42.6C48.6 42.7 49.3 42.8 50 42.9C50.6 43.1 51.3 43.2 52 43.4C52.6 43.6 53.3 43.9 54 44.1C54.6 44.4 55.3 44.7 56 45C56.6 45.4 57.3 45.8 58 46.2C58.6 46.6 59.3 47 60 47.5C60.6 47.9 61.3 48.4 62 48.9C62.6 49.3 63.3 49.8 64 50.2C64.6 50.6 65.3 51 66 51.4C66.6 51.7 67.3 52 68 52.3C68.6 52.5 69.3 52.7 70 52.9C70.6 53.1 71.3 53.3 72 53.4C72.6 53.5 73.3 53.7 74 53.8C74.6 53.9 75.3 53.9 76 54C76.6 54.1 77.3 54.2 78 54.2C78.6 54.3 79.3 54.4 80 54.4C80.6 54.5 81.3 54.5 82 54.5C82.6 54.6 83.3 54.6 84 54.6C84.6 54.7 85.3 54.7 86 54.7C86.6 54.8 87.3 54.8 88 54.8C88.6 54.8 89.3 54.9 90 54.9C90.6 54.9 91.3 54.9 92 54.9C92.6 54.9 93.3 55 94 55C94.6 55 95.3 55 96 55C96.6 55 97.3 55 98 55.1C98.6 55.1 99.3 55.1 100 55.1C100.6 55.1 101.3 55.1 102 55.1C102.6 55.1 103.3 55.1 104 55.1C104.6 55.1 105.6 55.2 106 55.2'/%3E%3Cpath d='M14 101.7C14.3 101.7 15.3 101.8 16 101.8C16.6 101.8 17.3 101.9 18 101.9C18.6 101.9 19.3 101.9 20 102C20.6 102 21.3 102 22 102.1C22.6 102.1 23.3 102.1 24 102.2C24.6 102.2 25.3 102.2 26 102.3C26.6 102.3 27.3 102.4 28 102.4C28.6 102.4 29.3 102.5 30 102.5C30.6 102.6 31.3 102.6 32 102.6C32.6 102.7 33.3 102.7 34 102.8C34.6 102.8 35.3 102.8 36 102.9C36.6 102.9 37.3 103 38 103C38.6 103.1 39.3 103.1 40 103.2C40.6 103.2 41.3 103.3 42 103.3C42.6 103.4 43.3 103.4 44 103.5C44.6 103.5 45.3 103.6 46 103.6C46.6 103.7 47.3 103.7 48 103.8C48.6 103.8 49.3 103.9 50 103.9C50.6 103.9 51.3 104 52 104C52.6 104.1 53.3 104.1 54 104.2C54.6 104.2 55.3 104.3 56 104.3C56.6 104.4 57.3 104.4 58 104.4C58.6 104.5 59.3 104.5 60 104.5C60.6 104.6 61.3 104.6 62 104.7C62.6 104.7 63.3 104.7 64 104.7C64.6 104.8 65.3 104.8 66 104.8C66.6 104.8 67.3 104.9 68 104.9C68.6 104.9 69.3 104.9 70 104.9C70.6 104.9 71.3 104.9 72 104.9C72.6 105 73.3 105 74 105C74.6 105 75.3 105 76 104.9C76.6 104.9 77.3 104.9 78 104.9C78.6 104.9 79.3 104.9 80 104.9C80.6 104.9 81.3 104.8 82 104.8C82.6 104.8 83.3 104.8 84 104.7C84.6 104.7 85.3 104.7 86 104.7C86.6 104.6 87.3 104.6 88 104.5C88.6 104.5 89.3 104.5 90 104.4C90.6 104.4 91.3 104.4 92 104.3C92.6 104.3 93.3 104.2 94 104.2C94.6 104.1 95.3 104.1 96 104C96.6 104 97.3 103.9 98 103.9C98.6 103.9 99.3 103.8 100 103.8C100.6 103.7 101.3 103.7 102 103.6C102.6 103.6 103.3 103.5 104 103.5C104.6 103.4 105.6 103.3 106 103.3'/%3E%3Cpath d='M14 81.1C14.3 81.1 15.3 81.2 16 81.2C16.6 81.2 17.3 81.3 18 81.3C18.6 81.3 19.3 81.4 20 81.4C20.6 81.4 21.3 81.4 22 81.5C22.6 81.5 23.3 81.6 24 81.6C24.6 81.6 25.3 81.7 26 81.7C26.6 81.8 27.3 81.8 28 81.9C28.6 81.9 29.3 82 30 82C30.6 82.1 31.3 82.1 32 82.2C32.6 82.2 33.3 82.3 34 82.4C34.6 82.4 35.3 82.5 36 82.6C36.6 82.6 37.3 82.7 38 82.8C38.6 82.9 39.3 82.9 40 83C40.6 83.1 41.3 83.2 42 83.3C42.6 83.4 43.3 83.5 44 83.6C44.6 83.7 45.3 83.8 46 83.9C46.6 84 47.3 84.2 48 84.3C48.6 84.4 49.3 84.5 50 84.6C50.6 84.8 51.3 84.9 52 85C52.6 85.2 53.3 85.3 54 85.4C54.6 85.6 55.3 85.7 56 85.8C56.6 85.9 57.3 86.1 58 86.2C58.6 86.3 59.3 86.5 60 86.6C60.6 86.7 61.3 86.8 62 86.9C62.6 87 63.3 87.1 64 87.2C64.6 87.3 65.3 87.4 66 87.5C66.6 87.6 67.3 87.6 68 87.7C68.6 87.8 69.3 87.8 70 87.9C70.6 87.9 71.3 87.9 72 88C72.6 88 73.3 88 74 88C74.6 88 75.3 88 76 88C76.6 87.9 77.3 87.9 78 87.9C78.6 87.8 79.3 87.8 80 87.7C80.6 87.6 81.3 87.6 82 87.5C82.6 87.4 83.3 87.3 84 87.2C84.6 87.1 85.3 87 86 86.9C86.6 86.8 87.3 86.7 88 86.6C88.6 86.5 89.3 86.3 90 86.2C90.6 86.1 91.3 85.9 92 85.8C92.6 85.7 93.3 85.6 94 85.4C94.6 85.3 95.3 85.2 96 85C96.6 84.9 97.3 84.8 98 84.6C98.6 84.5 99.3 84.4 100 84.3C100.6 84.2 101.3 84 102 83.9C102.6 83.8 103.3 83.7 104 83.6C104.6 83.5 105.6 83.4 106 83.3'/%3E%3Cpath d='M14 64.8C14.3 64.8 15.3 64.8 16 64.8C16.6 64.8 17.3 64.8 18 64.8C18.6 64.8 19.3 64.8 20 64.8C20.6 64.8 21.3 64.8 22 64.9C22.6 64.9 23.3 64.9 24 64.9C24.6 64.9 25.3 64.9 26 64.9C26.6 65 27.3 65 28 65C28.6 65 29.3 65 30 65C30.6 65.1 31.3 65.1 32 65.1C32.6 65.1 33.3 65.1 34 65.2C34.6 65.2 35.3 65.2 36 65.3C36.6 65.3 37.3 65.3 38 65.4C38.6 65.4 39.3 65.5 40 65.5C40.6 65.6 41.3 65.6 42 65.7C42.6 65.7 43.3 65.8 44 65.9C44.6 66 45.3 66 46 66.1C46.6 66.3 47.3 66.4 48 66.5C48.6 66.6 49.3 66.8 50 67C50.6 67.2 51.3 67.4 52 67.6C52.6 67.9 53.3 68.2 54 68.5C54.6 68.9 55.3 69.3 56 69.7C56.6 70.1 57.3 70.6 58 71C58.6 71.5 59.3 72 60 72.4C60.6 72.9 61.3 73.3 62 73.7C62.6 74.1 63.3 74.5 64 74.9C64.6 75.2 65.3 75.5 66 75.8C66.6 76 67.3 76.3 68 76.5C68.6 76.7 69.3 76.8 70 77C70.6 77.1 71.3 77.2 72 77.3C72.6 77.3 73.3 77.4 74 77.4C74.6 77.4 75.3 77.3 76 77.3C76.6 77.2 77.3 77.1 78 77C78.6 76.8 79.3 76.7 80 76.5C80.6 76.3 81.3 76 82 75.8C82.6 75.5 83.3 75.2 84 74.9C84.6 74.5 85.3 74.1 86 73.7C86.6 73.3 87.3 72.9 88 72.4C88.6 72 89.3 71.5 90 71C90.6 70.6 91.3 70.1 92 69.7C92.6 69.3 93.3 68.9 94 68.5C94.6 68.2 95.3 67.9 96 67.6C96.6 67.4 97.3 67.2 98 67C98.6 66.8 99.3 66.6 100 66.5C100.6 66.4 101.3 66.3 102 66.1C102.6 66 103.3 66 104 65.9C104.6 65.8 105.6 65.7 106 65.7'/%3E%3C/g%3E%3C/svg%3E"


def rename_copy(app, dest):
    app, dest = Path(app), Path(dest)
    shutil.copytree(app, dest, ignore=shutil.ignore_patterns(".git", "__pycache__", "outputs", "studio_data"))
    names = (("Heura Studios", "corantic"), ("Heura Arche", "Arche"), ("Heura Asteria", "Asteria"),
             ("Heura Aniketos", "Aniketos"), ("Heura models", "corantic models"))
    for p in dest.rglob("*"):
        if p.is_dir() or p.suffix not in (".py", ".js", ".html", ".css", ".txt", ".md", ".json") or "tests" in p.parts:
            continue
        try:
            x = p.read_text(encoding="utf-8")
        except Exception:
            continue
        y = x
        for old, new in names:
            y = y.replace(old, new)
        if y != x:
            p.write_text(y, encoding="utf-8")
    tokens = dest / "web" / "shared" / "tokens.css"
    css = tokens.read_text()
    css = re.sub(r'--mark: url\("data:image/svg\+xml,[^"]*"\);', '--mark: url("' + SHEAR_URI + '");', css, count=1)
    css = css.replace("aspect-ratio: 100.5 / 91.9;", "aspect-ratio: 1 / 1;", 1)
    tokens.write_text(css)
    studio = dest / "web" / "studio" / "studio.css"
    studio.write_text(studio.read_text().replace(
        "color: var(--side-ink); font-size: 14px; font-weight: 700;", "color: var(--side-ink); font-size: 14px; font-weight: 300;", 1))
    print(f"{dest}: the app with the new name on screen (add Roboto Mono 300 to web/shared/fonts and tokens.css for the "
          "bar's Light wordmark)")


if a.rename_copy:
    rename_copy(*a.rename_copy)
    raise SystemExit(0)
sys.path.insert(0, a.harness)
import local_studio, quarry, seed  # noqa: E402

VIEW, SCALE, SLOW, FPS = (1280, 800), 2, 4.0, 30
OUT = Path(a.out); OUT.mkdir(parents=True, exist_ok=True)
STATE = Path(a.state)
TINT = {"light": {"fill": "#907aa9", "rim": "#fffaf3", "shadow": "rgba(87,82,121,.42)", "ring": "144,122,169"},
        "dark": {"fill": "#cb9eff", "rim": "#f0f3f6", "shadow": "rgba(0,0,0,.7)", "ring": "203,158,255"}}[a.theme]
src = (SITE / '_tools' / 'record-notebook.py').read_text()   # (its page and pointer scripts)
PAGE = re.search(r'PAGE = """(.*?)"""', src, re.S).group(1)
CURSOR = re.search(r'CURSOR = """(.*?)""" % \{"tint": json.dumps\(TINT\)\}', src, re.S).group(1) % {"tint": json.dumps(TINT)}

STATE.mkdir(parents=True, exist_ok=True)
(STATE / "step_seconds").write_text("0.25")
url, stop = local_studio.start(a.app, STATE)
from studio.families import small  # noqa: E402  (the app, loaded by local_studio)
small.missing = lambda: []
api = seed.Api(url)
cookie = seed.signup(api)
from studio import billing  # noqa: E402
billing.cmd_comp(argparse.Namespace(email=seed.ACCOUNT["email"], plan="studio", note="tools recordings"))
if not (STATE / "ids.json").exists():
    print("building Fernbrook's notebooks", flush=True)
    built = seed.build(api, seed.create(api, quarry.SCRIPT))
    for key, color in {"quarry": "#1e40ff", "ledger": "#0e5e3a", "scout": "#6b2a6b"}.items():
        api.call("PATCH", f"/api/studio/ais/{built[key]}", {"color": color})
    (STATE / "ids.json").write_text(json.dumps(built))
ids = json.loads((STATE / "ids.json").read_text())
Q = ids["quarry"]
(STATE / "step_seconds").write_text(str(0.25 * SLOW))   # the stand-in trainer's steps, slowed with the rest


def make_small(quarry_id):
    """Quarry's Pruning tab with one small model, as a run leaves it (no torch here): the real 300M run's size and
    layers, its answers the stand-in's v1 answers graded by the Studio's own exam; the 8-bit file's answer to one test is
    the untrained model's, as packing changed one or two answers in the real runs"""
    from studio import exam, files, projects, pruning
    ai = projects.get_ai(quarry_id)
    if pruning.list_small(quarry_id):
        return
    rows, counts = pruning.lessons(quarry_id)
    tests = pruning.text_tests(quarry_id)
    seen = exam.seen_tests(quarry_id, tests=tests)
    big = pruning.big_run(ai)
    results = []
    for i, t in enumerate(tests):
        said = quarry.answer(t["q"], 1) or quarry.FALLBACK
        packed = (quarry.answer(t["q"], "base") or quarry.FALLBACK) if i == 2 else said
        g, gp = exam.grade(said, t), exam.grade(packed, t)
        results.append({"test_id": t["id"], "q": t["q"], "answer": said, "passed": g["passed"], "missing": g["missing"],
                        "forbidden": g["forbidden"], "held_out": t["id"] not in seen,
                        "big": None if big is None else big["by_test"].get(t["id"]),
                        "packed_answer": packed, "packed_passed": gp["passed"]})
    passed = sum(1 for r in results if r["passed"]); held = [r for r in results if r["held_out"]]
    keep = [i for i in range(32) if i not in (17, 19, 20, 22, 23, 25, 26)]
    record = {"time": files.now(), "size": 300_000_000, "base": "smollm2-360m", "base_name": "SmolLM2 360M Instruct",
              "base_repo": "HuggingFaceTB/SmolLM2-360M-Instruct", "base_revision": "a10cc1512eabd3dde888204e902eca88bddb4951",
              "license": "Apache-2.0", "layers": len(keep), "of": 32, "kept_layers": keep, "influence": [],
              "params": 293_019_840, "lessons": counts["lessons"], "rows": len(rows), "skipped": 0,
              "epochs": small.epochs_for(len(rows)), "loss": 0.41, "train_seconds": 379,
              "tests": {"passed": passed, "total": len(results),
                        "held_out": {"passed": sum(1 for r in held if r["passed"]), "total": len(held)}, "results": results},
              "big": pruning.compare(results, big),
              "packed": {"bytes": 342_000_000, "passed": sum(1 for r in results if r["packed_passed"])},
              "speed": {}, "by": None, "run": None}
    dest = pruning.small_dir(quarry_id, 1)
    files.make_dirs(dest)
    files.write_json(dest / "small.json", record)


make_small(Q)


def capture(ctx, page):
    cdp = ctx.new_cdp_session(page)
    got = []

    def on_frame(ev):
        got.append((ev["metadata"]["timestamp"], ev["data"]))
        try:
            cdp.send("Page.screencastFrameAck", {"sessionId": ev["sessionId"]})
        except Exception:
            pass

    def halt():
        got.append((time.time(), None))
        cdp.send("Page.stopScreencast")
    cdp.on("Page.screencastFrame", on_frame)
    cdp.send("Page.startScreencast", {"format": "png", "everyNthFrame": 1,
                                      "maxWidth": VIEW[0] * SCALE, "maxHeight": VIEW[1] * SCALE})
    return got, halt


def encode(got, name, crop, tail=None):
    """crop: (x, y, w) in CSS pixels, 4:3 from there, or "whole": the window, with its bars' colours above and below.
    tail: only the last this many seconds (as played)"""
    frames = OUT / f"_{name}"
    shutil.rmtree(frames, ignore_errors=True); frames.mkdir()
    end = max((ts for ts, b in got if b is None), default=None)
    got = sorted((ts, b) for ts, b in got if b is not None and (end is None or ts <= end))
    if tail:
        keep = [g for g in got if g[0] >= end - tail * SLOW]
        before = [g for g in got if g[0] < end - tail * SLOW]
        got = ([(end - tail * SLOW, before[-1][1])] if before else []) + keep
    for i, (ts, b) in enumerate(got):
        (frames / f"f{i:05d}.png").write_bytes(base64.b64decode(b))
    lines = []
    for i, (ts, _) in enumerate(got):
        nxt = got[i + 1][0] if i + 1 < len(got) else end
        lines.append(f"file 'f{i:05d}.png'\nduration {max(0.0005, (nxt - ts) / SLOW):.5f}")
    lines.append(f"file 'f{len(got) - 1:05d}.png'")
    (frames / "list.txt").write_text("\n".join(lines) + "\n")
    secs = (end - got[0][0]) / SLOW
    from PIL import Image
    first = Image.open(frames / "f00000.png").convert("RGB")
    if crop == "whole":
        top = "0x%02x%02x%02x" % first.getpixel((4, 4)); bot = "0x%02x%02x%02x" % first.getpixel((4, first.height - 4))
        vf = f"scale=1200:750:flags=lanczos,pad=1200:825:0:75:color={top},pad=1200:900:0:0:color={bot}"
    else:
        x, y, w = crop; h = round(w * 3 / 4)
        vf = f"crop={w * SCALE}:{h * SCALE}:{x * SCALE}:{y * SCALE}"
    vf = f"fps={FPS}," + vf + ",format=yuv420p"
    tag = name + ("-dark" if a.theme == "dark" else "")   # (the site's names: <clip>.* and <clip>-dark.*)
    dst = OUT / f"{tag}.mp4"
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(frames / "list.txt"),
                    "-vf", vf, "-c:v", "libx264", "-preset", "slow", "-crf", "12", "-tune", "animation", "-profile:v", "high",
                    "-movflags", "+faststart", "-an", str(dst)], check=True)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", str(frames / "f00000.png"), "-vf", vf.replace(f"fps={FPS},", "").replace(",format=yuv420p", ""), "-frames:v", "1", "-quality", "92",
                    str(OUT / f"{tag}.webp")], check=True)
    subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-f", "concat", "-safe", "0", "-i", str(frames / "list.txt"),
                    "-vf", vf, "-c:v", "libvpx-vp9", "-b:v", "0", "-crf", "30", "-deadline", "good", "-cpu-used", "5",
                    "-row-mt", "1", "-tile-columns", "2", "-an", str(OUT / f"{tag}.webm")], check=True)
    shutil.rmtree(frames, ignore_errors=True)
    print(f"  {tag}: {len(got)} frames, {secs:.1f} s, {len(got) / max(secs, .01):.1f} a second captured", flush=True)


class Scene:
    def __init__(self, pw):
        self.browser = pw.chromium.launch(args=[f"--force-device-scale-factor={SCALE}"])
        self.ctx = self.browser.new_context(viewport={"width": VIEW[0], "height": VIEW[1]}, device_scale_factor=SCALE,
                                            color_scheme=a.theme, reduced_motion="no-preference")
        n, v = cookie.split("=", 1)
        self.ctx.add_cookies([{"name": n, "value": v, "url": url}])
        self.ctx.add_init_script(PAGE); self.ctx.add_init_script(CURSOR)
        self.page = self.ctx.new_page()
        self.errors = []
        self.page.on("pageerror", lambda e: self.errors.append(str(e)))

    def go(self, route, ready):
        self.page.goto(url + "/studio" + route.format(q=Q))
        self.page.locator(ready).first.wait_for(timeout=20000)
        self.page.wait_for_timeout(900)
        cdp = self.ctx.new_cdp_session(self.page)
        cdp.send("Animation.enable"); cdp.send("Animation.setPlaybackRate", {"playbackRate": 1 / SLOW})
        self.page.mouse.move(VIEW[0] * 0.62, VIEW[1] * 0.7)

    def wait(self, ms):
        self.page.wait_for_timeout(ms * SLOW)

    def glide(self, x, y, ms=800):
        self.page.evaluate("([x, y, ms]) => Promise.race([window.__cursor.glide(x, y, ms), "
                           "new Promise((r) => setTimeout(r, ms + 2000))])", [x, y, ms * SLOW])
        self.page.mouse.move(x, y)

    def at(self, loc, dx=0.5, dy=0.5):
        loc.scroll_into_view_if_needed()
        b = loc.bounding_box()
        return b["x"] + b["width"] * dx, b["y"] + b["height"] * dy

    def click(self, loc, dx=0.5, dy=0.5, ms=800):
        self.glide(*self.at(loc, dx, dy), ms=ms)
        self.wait(120)
        self.page.mouse.down(); self.wait(110); self.page.mouse.up()
        self.wait(200)

    def type(self, text, base=34):
        rnd = random.Random(len(text))
        i = 0
        while i < len(text):
            chunk = text[i:i + rnd.choice((1, 2, 2, 3))]
            self.page.keyboard.insert_text(chunk)
            i += len(chunk)
            self.wait(max(10, rnd.gauss(base, 9) + (60 if chunk[-1] in ".,:" else 0)))

    def record(self, name, crop, act):
        got, halt = capture(self.ctx, self.page)
        try:
            self.wait(700)
            act(self)
        finally:
            halt()
            self.page.wait_for_timeout(80)
        for out_name, out_crop, tail in (crop if isinstance(crop, list) else [(name, crop, None)]):
            encode(list(got), out_name, out_crop, tail)
        if self.errors:
            print(f"  {name}: page errors {self.errors}", flush=True)

    def close(self):
        self.browser.close()


# ── the scenes ────────────────────────────────────────────────────────
def s_script(s):
    ed = s.page.locator(".nb-center textarea").first
    s.click(ed, 0.5, 0.9)
    s.page.keyboard.press("Control+End"); s.wait(250)
    s.page.keyboard.press("Enter"); s.wait(300)
    s.type("You always say how many rows the query returns.")
    s.wait(2600)


def s_examples(s):
    s.click(s.page.get_by_label("Question").first)
    s.type("Which products sold out last month?")
    s.wait(350)
    s.click(s.page.get_by_label("Answer").first)
    s.type("SELECT name FROM products WHERE stock = 0 AND sold_out_at >= date_trunc('month', now()) - interval '1 month';", base=22)
    s.wait(500)
    s.click(s.page.get_by_role("button", name="Add example"))
    s.wait(2200)


def s_rules(s):
    s.click(s.page.get_by_label("New rule").first)
    s.type("Name every table you use, once, under the query.")
    s.wait(400)
    s.click(s.page.get_by_role("button", name="Add rule"))
    s.wait(2400)


def s_datasets(s):
    s.click(s.page.get_by_role("button", name=re.compile(r"^Coding")).first)
    s.wait(1200)
    s.click(s.page.get_by_role("button", name=re.compile(r"^All")).first)
    s.wait(900)
    s.click(s.page.get_by_role("button", name="Preview").first)
    s.wait(2600)


def s_tests(s):
    s.click(s.page.locator(".nb-side :text-is('Run tests'):visible").first)
    s.wait(4200)


def s_chat(s):
    box = s.page.get_by_role("textbox", name="Message").first
    s.click(box)
    s.type("How many orders shipped this week?")
    s.wait(300)
    s.page.keyboard.press("Enter")
    s.page.get_by_role("button", name="Fix").last.wait_for(timeout=30000)
    s.wait(1400)
    s.click(s.page.get_by_role("button", name="Keep").last)
    s.wait(1800)


def s_train(s):
    s.click(s.page.get_by_role("button", name=re.compile(r"^Train")).first)
    s.page.locator(".nb-console").first.wait_for(timeout=20000)
    s.wait(600)
    s.glide(VIEW[0] * 0.7, VIEW[1] * 0.55, 900)
    s.page.locator(".nb-console .nbr-outcome").first.wait_for(timeout=240000)
    s.wait(2600)


def s_base(s):
    for name in ("Arche", "Asteria", "Aniketos"):   # (each box's own name; the family, "Heura", is a span of its own)
        s.glide(*s.at(s.page.locator(f":text-is('{name}'):visible").first), 800)
        s.wait(900)
    # (the app says "Build with Heura Arche"; a --rename-copy, "Build with Arche")
    s.glide(*s.at(s.page.get_by_text(re.compile(r"^Build with (Heura )?Arche$")).first), 900)
    s.wait(1000)
    s.glide(*s.at(s.page.get_by_text("Import a model").first), 900)
    s.wait(1400)


def s_pruning(s):
    s.wait(500)
    # the size, from the app's own list (since Dec 5, 2026; the browser's menu before): it slides out under its button
    s.click(s.page.locator("#pruning-size")); s.wait(700)
    sizes = s.page.locator(".pick-list .pick-item")
    if sizes.count():
        s.click(sizes.nth(min(2, sizes.count() - 1))); s.wait(900)
    else:   # (an app from before the list)
        s.page.locator("#pruning-size").select_option(index=2); s.wait(1000)
    s.click(s.page.get_by_text("Its answers to the tests").first)
    s.wait(2600)


def s_engines(s):
    s.click(s.page.get_by_role("button", name="Add a connection").first)
    s.wait(2600)


def s_downloads(s):
    out = s.page.locator(".nb-section[data-section=output]").first
    # (the last is "Pruning" since Dec 5, 2026; "Pruning: a small copy to run on its own" before)
    for text in ("Download LoRA", "Download the runtime", re.compile(r"^Pruning")):
        s.glide(*s.at(out.get_by_text(text).first), 900)
        s.wait(1100)
    s.wait(800)


def s_website(s):
    s.click(s.page.locator(".pp-canvas").get_by_text("website", exact=True).first)
    s.wait(1500)
    s.click(s.page.get_by_text("Ask Quarry").first)
    s.wait(1600)


def s_pipeline(s):
    for label in ("data.md", "train.md", "gate.md", "deploy.md"):
        s.click(s.page.locator(".pp-canvas").get_by_text(label, exact=True).first)
        s.wait(1300)


# name: (route, ready, crop (CSS px: x, y, width; 4:3), scene)
SCENES = {
    "script":    ("#/ai/{q}/script", ".se-mark", (0, 67, 768), s_script),
    "examples":  ("#/ai/{q}/examples", ".example-row", (0, 60, 900), s_examples),
    "rules":     ("#/ai/{q}/rules", ".nb-center", (0, 60, 900), s_rules),
    "datasets":  ("#/datasets", ".ds-card", (0, 64, 880), s_datasets),
    "tests":     ("#/ai/{q}/tests", ".hexagon", (0, 100, 900), s_tests),
    "chat":      ("#/ai/{q}/chat", ".nb-center", (720, 200, 560), s_chat),
    "base-models": ("#/models", ".models-section", (0, 67, 960), s_base),
    "pruning":   ("#/ai/{q}/pruning", ".pruning-card", (0, 120, 928), s_pruning),
    "outside-engines": ("#/settings/connections", ".settings-dialog", (144, 48, 896), s_engines),
    "downloads": ("#/ai/{q}/script", ".nb-side", (680, 330, 600), s_downloads),
    "website-agent": ("#/ai/{q}/pipeline", ".pp-node", (304, 64, 976), s_website),
    "pipeline":  ("#/ai/{q}/pipeline", ".pp-node", (0, 64, 960), s_pipeline),
    "fine-tuning": ("#/ai/{q}/script", ".se-mark", [("fine-tuning", (0, 140, 880), None), ("release-gate", (0, 350, 600), 4.5)], s_train),
}

from playwright.sync_api import sync_playwright  # noqa: E402
want = [k for k in SCENES if not a.only or k in a.only.split(",")]
with sync_playwright() as pw:
    for name in want:
        route, ready, crop, act = SCENES[name]
        t0 = time.time()
        s = Scene(pw)
        try:
            s.go(route, ready)
            s.record(name, crop, act)
        except Exception as e:
            print(f"  {name}: FAILED {type(e).__name__}: {str(e)[:300]}", flush=True)
        finally:
            s.close()
        print(f"{name} done in {time.time() - t0:.0f}s", flush=True)
stop()
