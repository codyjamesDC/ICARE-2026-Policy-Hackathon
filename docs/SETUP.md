# EDU-Moneytor local setup

This setup covers the Phase 0 environment and checks. The data pipeline, API and
dashboard features are later roadmap work; the frontend currently serves a
placeholder page. Docker is not required.

## Requirements

- Python 3.14
- Node.js 22.12 or newer and npm
- The supplied `data/` files, including the PSGC workbook

## Install

From the repository root:

```bash
python3 -m venv .venv
.venv/bin/python -m pip install -r requirements.txt
cd web
npm ci
cd ..
```

`requirements.txt` pins the Python packages; `web/package-lock.json` pins the
npm dependency tree. On Windows, use `.venv\Scripts\python` in place of
`.venv/bin/python`.

## Check the setup

```bash
cd web
npm run build
npm run lint
```

For frontend development, run `npm run dev` from `web/` and open the local URL
Vite prints. The built frontend is in `web/dist/`.

## Map boundaries (once)

```bash
.venv/bin/python -m pipeline.fetch_boundaries   # faeldon/philippines-json-maps, PSGC 3Q 2026, MIT
```

## Build the data and run the API

```bash
.venv/bin/python -m pipeline.build_sefwatch      # writes outputs/ (about 25 s)
.venv/bin/python -m pytest -q                    # pipeline tests read outputs/, so build first
.venv/bin/uvicorn api.main:app --host 127.0.0.1 --port 8000
```

Open http://127.0.0.1:8000/docs for the interactive API documentation.
Main endpoints: `/api/meta`, `/api/risk`, `/api/typology`, `/api/map/{lgu|region}`,
`/api/place/{psgc}`, `/api/regions`, `/api/regions/{code}`, `/api/actions`,
`/api/coverage`. Settings are query parameters: `w_s`, `w_t`, `w_n`, `w_v`
(weights), `t` (threshold T), `k` (low years K), `start`, `end` (window) and
`poverty_weight`. If `web/dist/` exists, the same server also serves the built
frontend at `/`.

## Run the full dashboard (one server)

```bash
cd web && npm ci && npm run build && cd ..          # writes web/dist
.venv/bin/uvicorn api.main:app --host 127.0.0.1 --port 8000
```

Open http://127.0.0.1:8000/. For frontend development instead, keep the API
running and use `cd web && npm run dev`; Vite proxies `/api` to port 8000.

## Method contract

The selected thresholds, weights, coverage gates, peer rules and action prompts
are recorded in [`config/rules.v1.json`](../config/rules.v1.json). Change its
version when changing a decision rule. The data pipeline will record the rule
version with each result.
