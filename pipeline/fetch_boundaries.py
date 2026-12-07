"""Download the PSGC-coded map boundaries used by the EDU-MONEYTOR map (PRD v1.2 §5.1).

Source: faeldon/philippines-json-maps (MIT licence), PSGC 3Q 2026, low resolution.
Saves to data/External/boundaries/ with the source manifest and licence.

Run once from the repository root:
    .venv/bin/python -m pipeline.fetch_boundaries
"""
from __future__ import annotations

import json
import sys
import urllib.request
from pathlib import Path

REPO = "faeldon/philippines-json-maps"
RAW = f"https://raw.githubusercontent.com/{REPO}/master"
TREE = f"https://api.github.com/repos/{REPO}/git/trees/master?recursive=1"
ROOT = Path(__file__).resolve().parent.parent
DEST = ROOT / "data" / "External" / "boundaries"


def _get(url: str) -> bytes:
    req = urllib.request.Request(url, headers={"User-Agent": "sef-watch-boundary-fetch"})
    with urllib.request.urlopen(req, timeout=60) as resp:
        return resp.read()


def main() -> None:
    DEST.mkdir(parents=True, exist_ok=True)
    (DEST / "provdists").mkdir(exist_ok=True)
    manifest = json.loads(_get(f"{RAW}/latest/manifest.json"))
    if manifest.get("psgc") != "2026-3q":
        print(f"warning: boundary PSGC vintage is {manifest.get('psgc')}, expected 2026-3q", file=sys.stderr)
    (DEST / "manifest.json").write_text(json.dumps(manifest, indent=2), encoding="utf-8")
    (DEST / "LICENSE.txt").write_bytes(_get(f"{RAW}/LICENSE"))
    (DEST / "regions.0.001.json").write_bytes(_get(f"{RAW}/latest/geojson/country/lowres/country.0.001.json"))
    tree = json.loads(_get(TREE))["tree"]
    paths = [t["path"] for t in tree
             if t["type"] == "blob" and t["path"].startswith("latest/geojson/provdists/lowres/")]
    for p in paths:
        (DEST / "provdists" / Path(p).name).write_bytes(_get(f"{RAW}/{p}"))
    print(f"saved manifest, licence, regions and {len(paths)} province/district files to {DEST}")


if __name__ == "__main__":
    main()
