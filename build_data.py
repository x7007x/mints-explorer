#!/usr/bin/env python3
"""Build data/minerals.json from the local MINTS scrape.

Reads ~/workspace/mints-scrape/minerals/*/mineral.json (complete==true only),
cleans each record down to what the website needs (no local file paths, no
download-status strings, no images), and writes one bundled JSON file.

Run:  python3 build_data.py
Re-run whenever the scrape adds more minerals. Also runs as the Vercel
build step — but on Vercel the scrape directory does not exist, so it keeps
the committed data/minerals.json untouched in that case.
"""
import glob
import json
import os

HERE = os.path.dirname(os.path.abspath(__file__))
SCRAPE_DIR = os.path.expanduser("~/workspace/mints-scrape/minerals")
OUT = os.path.join(HERE, "data", "minerals.json")

SOURCE = "Minerals In Thin Section (MINTS) — Reinhardt, J. & Raith, M.M."
SOURCE_URL = "https://mints.uwc.ac.za/mints/home"


def clean_image(im):
    return {
        "image_id": im.get("image_id"),
        "label": im.get("label", ""),
        "section": im.get("section"),
        "width_of_view": im.get("width_of_view", ""),
        "polarizer_orientation": im.get("polarizer_orientation", ""),
        "comment": im.get("comment", ""),
        "full_size_url": im.get("full_size_url", ""),
        "low_resolution_url": im.get("low_resolution_url", ""),
    }


def clean_series(s):
    return {
        "series_id": s.get("series_id"),
        "title": s.get("title", ""),
        "image_count_listed": s.get("image_count_listed"),
        "thumbnail_url": s.get("thumbnail_url", ""),
        "url": s.get("url", ""),
        "info": s.get("info", {}) or {},
        "images": [clean_image(im) for im in s.get("images", [])],
    }


def clean_mineral(d):
    return {
        "mineral_id": d.get("mineral_id"),
        "name": d.get("name", ""),
        "slug": d.get("slug", ""),
        "crystal_system": (d.get("crystal_system") or "").strip() or "Unknown",
        "diagram_images": [
            {"url": x.get("url", "")} for x in d.get("diagram_images", [])
        ],
        "data_blocks": d.get("data_blocks", {}) or {},
        "series": [clean_series(s) for s in d.get("series", [])],
        "series_count": len(d.get("series", [])),
        "image_count": len(d.get("all_images", [])),
        "source_urls": d.get("source_urls", {}) or {},
        "scraped_at": d.get("scraped_at", ""),
    }


def main():
    if not os.path.isdir(SCRAPE_DIR):
        print(f"scrape dir not found ({SCRAPE_DIR}); keeping committed data.")
        return
    minerals = []
    for path in sorted(glob.glob(os.path.join(SCRAPE_DIR, "*/mineral.json"))):
        try:
            with open(path) as f:
                d = json.load(f)
        except Exception as e:
            print(f"skip {path}: {e}")
            continue
        if not d.get("complete"):
            continue
        minerals.append(clean_mineral(d))
    minerals.sort(key=lambda m: m["name"].lower())
    total_series = sum(m["series_count"] for m in minerals)
    total_images = sum(m["image_count"] for m in minerals)
    scraped_at = max((m["scraped_at"] for m in minerals if m["scraped_at"]), default="")
    bundle = {
        "meta": {
            "source": SOURCE,
            "source_url": SOURCE_URL,
            "scraped_at": scraped_at,
            "count": len(minerals),
            "series_total": total_series,
            "images_total": total_images,
            "note": (
                "Non-commercial teaching explorer. All mineral data and "
                "photomicrographs belong to MINTS (Reinhardt & Raith); "
                "images are hotlinked from the origin site, not re-hosted. "
                "This bundle holds only the minerals whose scrape had "
                "finished when it was built; re-run build_data.py to add "
                "the rest once the scrape completes."
            ),
        },
        "minerals": minerals,
    }
    os.makedirs(os.path.dirname(OUT), exist_ok=True)
    with open(OUT, "w") as f:
        json.dump(bundle, f, ensure_ascii=False)
    print(
        f"wrote {OUT}: {len(minerals)} minerals, "
        f"{total_series} series, {total_images} images "
        f"({os.path.getsize(OUT)} bytes)"
    )


if __name__ == "__main__":
    main()
