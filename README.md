# MINTS Explorer

A modern, dark, crystal-inspired web explorer for **Minerals in Thin Section (MINTS)** —
optical data, crystal drawings, n–Δn charts and photomicrograph series for rock-forming minerals.
Built with Flask + Tailwind CSS, deployed on Vercel.

## Attribution — read this first

All mineral data and photomicrographs belong to **Minerals In Thin Section (MINTS) —
Reinhardt, J. & Raith, M.M.** — https://mints.uwc.ac.za/mints/home

Cite MINTS as: *Reinhardt, J. & Raith, M.M., Minerals In Thin Section (MINTS).
https://mints.uwc.ac.za/mints/home*

This is a **non-commercial teaching explorer**. Photomicrographs and diagrams are
**hotlinked from the MINTS origin site** (`mints.uwc.ac.za`) and are **not re-hosted**
in this repository — the repo contains only code and the parsed JSON data
(`data/minerals.json`, ~0.6 MB). The full local image archive (1.7 GB) is not in
this repo and must not be added to it. The MINTS copyright statement forbids
wholesale copying and commercial use; every page of this site credits the source.

## How the data was built

The MINTS site is plain PHP with no public API (the only JSON endpoint is
`/mints/imagedata_ajax.php?id=<image_id>`, returning an image comment and its
full-size path). The data was scraped from the public pages:

- `list.php?search=…` → Mineral Index
- `view.php?id=<mineral_id>` → Mineral Data sheet (the 5 colour-coded blocks)
- `serieslist.php?id=<mineral_id>` → image-series gallery
- `view_series.php?id=<series_id>` → one series, one `loadPic()` entry per photo
- `imagedata_ajax.php?id=<image_id>` → comment + full-size image path

`build_data.py` reads the per-mineral `mineral.json` files from the local scrape
(`~/workspace/mints-scrape/minerals/*/mineral.json`, `complete==true` only),
cleans them (drops local file paths and download-status fields) and writes the
single bundled `data/minerals.json` the app serves from.

## Refresh the data

```bash
python3 build_data.py   # re-reads the scrape, rewrites data/minerals.json
```

Re-run after the scrape finishes to include the remaining minerals, then commit
and redeploy. On Vercel the build step runs `build_data.py` too — there the scrape
directory does not exist, so it keeps the committed `data/minerals.json`.

## Run locally

```bash
pip install -r requirements.txt
python3 api/index.py    # http://127.0.0.1:5000
```

## Pages

| Route | What it is |
| --- | --- |
| `/` | Hero, live stats, crystal-system chips, most-photographed minerals |
| `/minerals` | Browse + live search + filters (crystal system, has-images) |
| `/mineral/<id>` | Data sheet: 5 data blocks, diagrams, PPL / +Pol galleries, lightbox |

## API

Every JSON response carries a `source` / `source_url` attribution field.

| Endpoint | Description |
| --- | --- |
| `GET /api/minerals` | List (summaries). Filters: `?q=` `?system=` `?has_images=yes\|no` |
| `GET /api/minerals/<id>` | Full record for one mineral |
| `GET /api/search?q=` | Search by name / formula / system (top 20) |
| `GET /api/stats` | Counts: minerals, series, images, crystal systems |

## Deploy

Vercel Flask layout (verified): single entrypoint `api/index.py`, root
`pyproject.toml` + `requirements.txt`, `vercel.json` with `buildCommand` and
`functions.api/index.py.maxDuration: 60` — no `runtime` field, no `rewrites`.
Deploy from the GitHub repo; Vercel's Flask preset routes all requests to the app.
