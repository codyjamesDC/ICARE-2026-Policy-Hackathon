# SEF Watch local setup

This setup covers the Phase 0 environment and checks. The data pipeline, API and
dashboard features are later roadmap work; the frontend currently serves a
placeholder page. Docker is not required.

## Requirements

- Python 3.14
- Node.js 22.12 or newer and npm
- The supplied `data/` files, including the PSGC workbook and boundary GeoJSON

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
.venv/bin/python pipeline/validate_boundaries.py --output outputs/boundaries_validation.json
cd web
npm run build
npm run lint
```

For frontend development, run `npm run dev` from `web/` and open the local URL
Vite prints. The built frontend is in `web/dist/`. The FastAPI service and the
SEF analytical outputs will be added in later roadmap phases.

## Method contract

The selected thresholds, weights, coverage gates, peer rules and action prompts
are recorded in [`config/rules.v1.json`](../config/rules.v1.json). Change its
version when changing a decision rule. The data pipeline will record the rule
version with each result.
