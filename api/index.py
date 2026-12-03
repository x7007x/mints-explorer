"""MINTS Explorer — Flask app (single Vercel entrypoint).

Data: data/minerals.json, built by build_data.py from the local MINTS scrape.
All mineral data and photomicrographs belong to Minerals In Thin Section
(MINTS), Reinhardt, J. & Raith, M.M. — https://mints.uwc.ac.za/mints/home
Images are hotlinked from the origin site, never re-hosted here.
"""
import json
import os
from urllib.parse import quote

from flask import Flask, abort, jsonify, render_template, request

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
DATA_PATH = os.path.join(ROOT, "data", "minerals.json")

app = Flask(
    __name__,
    template_folder=os.path.join(ROOT, "templates"),
    static_folder=os.path.join(ROOT, "static"),
    static_url_path="/static",
)

SOURCE = "Minerals In Thin Section (MINTS) — Reinhardt, J. & Raith, M.M."
SOURCE_URL = "https://mints.uwc.ac.za/mints/home"


def load_data():
    with open(DATA_PATH) as f:
        bundle = json.load(f)
    minerals = bundle["minerals"]
    by_id = {m["mineral_id"]: m for m in minerals}
    systems = sorted({m["crystal_system"] for m in minerals})
    return bundle, minerals, by_id, systems


BUNDLE, MINERALS, BY_ID, SYSTEMS = load_data()
META = BUNDLE["meta"]


@app.template_filter("urlenc")
def urlenc(value):
    """URL-encode an origin image URL (spaces, &, commas in filenames)."""
    return quote(value or "", safe=":/")


@app.template_filter("formula")
def formula_of(mineral):
    block = (mineral.get("data_blocks") or {}).get("formula_and_optical_data") or {}
    return block.get("Formula", "")


def _has_images(m):
    return m["image_count"] > 0


def filter_minerals(q="", system="", has_images=""):
    q = (q or "").strip().lower()
    out = MINERALS
    if system:
        out = [m for m in out if m["crystal_system"] == system]
    if has_images == "yes":
        out = [m for m in out if _has_images(m)]
    elif has_images == "no":
        out = [m for m in out if not _has_images(m)]
    if q:
        out = [
            m
            for m in out
            if q in m["name"].lower()
            or q in (formula_of(m) or "").lower()
            or q in m["crystal_system"].lower()
        ]
    return out


def summary(m):
    return {
        "mineral_id": m["mineral_id"],
        "name": m["name"],
        "slug": m["slug"],
        "crystal_system": m["crystal_system"],
        "formula": formula_of(m),
        "series_count": m["series_count"],
        "image_count": m["image_count"],
        "thumbnail_url": (m["series"][0]["thumbnail_url"] if m.get("series") else ""),
        "url": f"/mineral/{m['mineral_id']}",
    }


def stats():
    with_images = sum(1 for m in MINERALS if _has_images(m))
    return {
        "minerals": len(MINERALS),
        "series": META.get("series_total", sum(m["series_count"] for m in MINERALS)),
        "images": META.get("images_total", sum(m["image_count"] for m in MINERALS)),
        "crystal_systems": len(SYSTEMS),
        "minerals_with_images": with_images,
        "minerals_without_images": len(MINERALS) - with_images,
        "source": SOURCE,
        "source_url": SOURCE_URL,
    }


# ---------------------------------------------------------------- pages
@app.route("/")
def index():
    featured = sorted(MINERALS, key=lambda m: m["image_count"], reverse=True)[:8]
    return render_template(
        "index.html",
        stats=stats(),
        systems=SYSTEMS,
        featured=featured,
        source=SOURCE,
        source_url=SOURCE_URL,
    )


@app.route("/minerals")
def minerals():
    q = request.args.get("q", "")
    system = request.args.get("system", "")
    has_images = request.args.get("has_images", "")
    results = filter_minerals(q, system, has_images)
    return render_template(
        "minerals.html",
        minerals=results,
        q=q,
        system=system,
        has_images=has_images,
        systems=SYSTEMS,
        total=len(MINERALS),
        source=SOURCE,
        source_url=SOURCE_URL,
    )


@app.route("/mineral/<mineral_id>")
def mineral_detail(mineral_id):
    m = BY_ID.get(mineral_id)
    if not m:
        abort(404)
    blocks = [
        ("formula_and_optical_data", "Formula & Optical Data", "violet"),
        ("morphology", "Morphology", "sky"),
        ("reaction_features", "Reaction Features", "emerald"),
        ("occurrence", "Occurrence", "zinc"),
        ("distinctive_properties", "Distinctive Properties", "amber"),
    ]
    return render_template(
        "mineral.html",
        mineral=m,
        blocks=blocks,
        source=SOURCE,
        source_url=SOURCE_URL,
    )


# ---------------------------------------------------------------- API
@app.route("/api/minerals")
def api_minerals():
    q = request.args.get("q", "")
    system = request.args.get("system", "")
    has_images = request.args.get("has_images", "")
    results = filter_minerals(q, system, has_images)
    return jsonify(
        {
            "source": SOURCE,
            "source_url": SOURCE_URL,
            "count": len(results),
            "minerals": [summary(m) for m in results],
        }
    )


@app.route("/api/minerals/<mineral_id>")
def api_mineral(mineral_id):
    m = BY_ID.get(mineral_id)
    if not m:
        return jsonify({"error": "mineral not found", "source": SOURCE}), 404
    return jsonify({"source": SOURCE, "source_url": SOURCE_URL, "mineral": m})


@app.route("/api/search")
def api_search():
    q = (request.args.get("q", "") or "").strip()
    results = filter_minerals(q=q) if q else []
    return jsonify(
        {
            "source": SOURCE,
            "source_url": SOURCE_URL,
            "q": q,
            "count": len(results),
            "results": [summary(m) for m in results[:20]],
        }
    )


@app.route("/api/stats")
def api_stats():
    return jsonify(stats())


@app.errorhandler(404)
def not_found(e):
    if request.path.startswith("/api/"):
        return jsonify({"error": "not found", "source": SOURCE}), 404
    return render_template(
        "404.html", source=SOURCE, source_url=SOURCE_URL
    ), 404


if __name__ == "__main__":
    app.run(host="127.0.0.1", port=5000, debug=True)
