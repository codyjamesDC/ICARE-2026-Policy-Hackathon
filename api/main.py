"""EDU-MONEYTOR read-only JSON API (PRD v1.2 §9, ROADMAP Phase 3).

Run from the repository root (after building outputs with
``.venv/bin/python -m pipeline.build_sefwatch``):

    .venv/bin/uvicorn api.main:app --host 127.0.0.1 --port 8000

Every response carries a ``context`` block with the level, periods, setting
(weights, T, K, window, need weights), data version, rule version and the
mandatory disclaimer. All numbers are computed in Python; the browser only
displays them. Interactive docs: http://127.0.0.1:8000/docs
"""
from __future__ import annotations

import math
from contextlib import asynccontextmanager
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd
from fastapi import Depends, FastAPI, HTTPException, Query
from fastapi.middleware.gzip import GZipMiddleware
from fastapi.responses import FileResponse, JSONResponse

from api import engine

DIST = engine.REPO_ROOT / "web" / "dist"
LGU_TYPES = ["municipality", "component_city", "highly_urbanized_city", "province_government"]

GROUP_ACTIONS = {
    "Priority review": "DILG / DepEd division review first: high-need area with repeated low spending relative to collections",
    "Technical assistance": "Technical assistance to the Local School Board on planning and spending; request approved budget, obligations and balances",
    "National support candidate": "The LGU spends what it collects, but little SEF reaches each learner. Candidate for DepEd or equalization support",
    "Reporting fix": "Require SEF expenditure reporting by school level",
    "Insufficient data": "Data-verification prompt; no group assigned until verified",
    "No major flag": "Routine monitoring; compare with peers",
}

LGU_LAYERS: dict[str, tuple[str, str, str]] = {
    "risk": ("risk", "Risk score", "0–1 (peer-percentile mix)"),
    "action_group": ("action_group", "Action group", "category"),
    "pooled_ratio": ("pooled_ratio", "Pooled spending-to-collection ratio", "ratio"),
    "pct_low_years": ("pct_low_years", "Share of valid years below threshold T", "share"),
    "untraceable": ("untraceable_share_pooled", "Untraceable share (General Administration + Others)", "share of spending"),
    "gap_php": ("gap_php_total", "Collection–spending gap", "PHP"),
    "need_gap": ("need_gap", "Need gap (need − SEF per learner rank)", "−1 to 1"),
    "crowding_alert": ("crowding_alert", "Crowding alert (top quarter learners per school in peer group)", "flag"),
}
REGION_LAYERS: dict[str, tuple[str, str, str, str]] = {
    "pooled_ratio": ("pooled_ratio", "Pooled spending-to-collection ratio (cities + municipalities)", "ratio", "window"),
    "pct_chronic": ("pct_chronic", "Share of eligible LGUs flagged chronic", "share", "window"),
    "untraceable": ("untraceable_share_pooled", "Untraceable share (General Administration + Others)", "share of spending", "window"),
    "gap_php": ("gap_php_total", "Collection–spending gap", "PHP", "window"),
    "median_risk": ("median_risk", "Median risk score", "0–1", "window"),
    "need_gap": ("need_gap", "Regional Need gap (incl. low literacy)", "−1 to 1", "need"),
    "literacy": ("functional_literacy_pct", "Functional literacy, population 10–64 (PSA FLEMMS)", "%", "2024"),
    "poverty": ("poverty_incidence_pct", "Poverty incidence (PSA, regional)", "%", "2023"),
    "learners_per_school": ("learners_per_school", "Public learners per public school", "learners", "SY 2024–25"),
    "gaa_per_learner": ("gaa_per_learner_php", "DepEd GAA appropriation per public learner", "PHP", "FY 2024"),
}

TABLE_COLUMNS = [
    "risk_rank", "psgc10", "name", "province_name", "region_code", "region_name", "lgu_type", "income_class",
    "peer_group", "peer_group_size", "action_group", "group_rank", "secondary_tags", "risk", "S", "T", "N", "V",
    "pooled_ratio", "low_years", "years_valid", "total_window_years", "coverage_label", "coverage_eligible",
    "chronic", "gap_php_total", "untraceable_share_pooled", "school_share_pooled", "need_gap", "sef_per_learner",
    "crowding_alert", "robust_flag", "poverty_incidence_pct", "poverty_cv_gt_20", "learners_per_school",
]
SERIES_COLUMNS = [
    "fiscal_year", "collections_php", "total_spending_php", "ratio", "gap_php", "is_valid_year", "low_year",
    "reporting_status", "is_zero_spending_verification", "untraceable_share", "school_share", "modified_z",
    "is_unusual_year",
]
CATEGORY_COLUMNS = [
    "general_admin_php", "others_php", "elementary_php", "secondary_php", "education_subsidiary_services_php",
    "vocational_technical_php", "university_college_php", "adult_education_php", "sports_maintenance_php",
    "manpower_dev_tool_php", "loan_amortization_php", "interest_payment_php",
]


@asynccontextmanager
async def lifespan(_: FastAPI):
    try:
        engine.warm()
    except engine.OutputsMissingError:
        pass  # endpoints return a clear 503 until the pipeline has been run
    yield


app = FastAPI(
    title="EDU-MONEYTOR API",
    version="1.0",
    description="Read-only API for EDU-MONEYTOR (SEF accountability DSS). "
    "Associations and flags do not establish inefficiency or wrongdoing.",
    lifespan=lifespan,
)
app.add_middleware(GZipMiddleware, minimum_size=1000)


@app.exception_handler(engine.OutputsMissingError)
async def _missing_outputs(_, exc: engine.OutputsMissingError):
    return JSONResponse(status_code=503, content={"detail": str(exc)})


# ------------------------------------------------------------------ helpers
def clean(value: Any) -> Any:
    """Make pandas/numpy values JSON-safe (NaN/inf -> null)."""
    if isinstance(value, dict):
        return {str(k): clean(v) for k, v in value.items()}
    if isinstance(value, (list, tuple)):
        return [clean(v) for v in value]
    if isinstance(value, np.ndarray):
        return [clean(v) for v in value.tolist()]
    if isinstance(value, np.bool_):
        return bool(value)
    if isinstance(value, np.integer):
        return int(value)
    if isinstance(value, (np.floating, float)):
        f = float(value)
        return None if math.isnan(f) or math.isinf(f) else f
    if value is None or value is pd.NA or value is pd.NaT:
        return None
    return value


def records(df: pd.DataFrame, columns: list[str]) -> list[dict[str, Any]]:
    cols = [c for c in columns if c in df.columns]
    return [clean(r) for r in df[cols].to_dict("records")]


def setting_dep(
    w_s: float = Query(None, ge=0, le=1, description="Weight of spending score S"),
    w_t: float = Query(None, ge=0, le=1, description="Weight of traceability score T"),
    w_n: float = Query(None, ge=0, le=1, description="Weight of Need gap score N"),
    w_v: float = Query(None, ge=0, le=1, description="Weight of volatility score V"),
    t: float = Query(None, ge=0.1, le=1.5, description="Low-year threshold T (spending-to-collection ratio)"),
    k: int = Query(None, ge=1, le=17, description="Low years K for the chronic flag"),
    start: int = Query(None, ge=2009, le=2025, description="Window start fiscal year"),
    end: int = Query(None, ge=2009, le=2025, description="Window end fiscal year"),
    poverty_weight: float = Query(None, ge=0, le=1, description="Poverty share of the need score (crowding = 1 − this)"),
) -> engine.Setting:
    d = engine.default_setting()
    s = engine.Setting(
        w_s=d.w_s if w_s is None else round(float(w_s), 4),
        w_t=d.w_t if w_t is None else round(float(w_t), 4),
        w_n=d.w_n if w_n is None else round(float(w_n), 4),
        w_v=d.w_v if w_v is None else round(float(w_v), 4),
        threshold_t=d.threshold_t if t is None else round(float(t), 4),
        low_years_k=d.low_years_k if k is None else int(k),
        start_year=d.start_year if start is None else int(start),
        end_year=d.end_year if end is None else int(end),
        poverty_weight=d.poverty_weight if poverty_weight is None else round(float(poverty_weight), 4),
    )
    if s.w_s + s.w_t + s.w_n + s.w_v <= 0:
        raise HTTPException(400, "At least one weight must be greater than 0.")
    window_len = s.end_year - s.start_year + 1
    min_valid = int(engine.store().params["min_valid_years"])
    if window_len < min_valid:
        raise HTTPException(400, f"The window must cover at least {min_valid} fiscal years (coverage rule).")
    if s.low_years_k > window_len:
        raise HTTPException(400, "K cannot exceed the number of years in the window.")
    return s


def context(setting: engine.Setting, level: str, result: engine.Result | None = None) -> dict[str, Any]:
    st = engine.store()
    periods = dict(st.periods)
    periods["scoring_window"] = f"FY {setting.start_year}-{setting.end_year}"
    return clean({
        "level": level,
        "periods": periods,
        "setting": setting.as_context(),
        "is_default_setting": setting == engine.default_setting(),
        "data_version": st.data_version,
        "rule_version": st.rule_version,
        "disclaimer": st.disclaimer,
    })


def lgu_view(result: engine.Result) -> pd.DataFrame:
    df = result.lgus
    if "pct_low_years" not in df.columns:
        df = df.copy()
        yv = pd.to_numeric(df["years_valid"], errors="coerce")
        df["pct_low_years"] = np.where(yv > 0, df["low_years"] / yv, np.nan)
    return df


def filter_lgus(df: pd.DataFrame, level: str, region: str | None, lgu_type: str | None,
                group: str | None, q: str | None, income_class: str | None) -> pd.DataFrame:
    if level == "lgu":
        df = df[df["lgu_type"] != "province_government"]
    elif level == "province":
        df = df[df["lgu_type"] == "province_government"]
    if region:
        df = df[df["region_code"].astype(str) == str(region).zfill(2)]
    if lgu_type:
        df = df[df["lgu_type"] == lgu_type]
    if income_class:
        df = df[df["income_class"].astype(str) == income_class]
    if group:
        df = df[df["action_group"] == group]
    if q:
        ql = q.strip().lower()
        df = df[
            df["name"].astype(str).str.lower().str.contains(ql, regex=False)
            | df["psgc10"].astype(str).str.startswith(ql)
            | df["province_name"].fillna("").astype(str).str.lower().str.contains(ql, regex=False)
        ]
    return df


# ------------------------------------------------------------------ endpoints
@app.get("/api/health")
def health() -> dict[str, Any]:
    st = engine.store()
    return {"status": "ok", "data_version": st.data_version, "rule_version": st.rule_version}


@app.get("/api/meta")
def meta() -> JSONResponse:
    st = engine.store()
    d = engine.default_setting()
    regions = st.regional_context[["region_code", "region_short", "region_name"]].sort_values("region_code")
    peer = st.lgu_dim.groupby("peer_group", dropna=True).agg(size=("psgc10", "size")).reset_index()
    return JSONResponse(clean({
        "product": "EDU-MONEYTOR: Following the School Fund",
        "defaults": d.as_context(),
        "min_valid_years": st.params["min_valid_years"],
        "need_gap_threshold": st.params["need_gap_threshold"],
        "ratio_cap": st.params["ratio_cap"],
        "periods": st.periods,
        "action_groups": [{"group": g, "action": GROUP_ACTIONS.get(g, "")} for g in engine.action_groups()],
        "lgu_types": LGU_TYPES,
        "regions": regions.to_dict("records"),
        "peer_groups": peer.to_dict("records"),
        "map_layers": {
            "lgu": {k: {"label": v[1], "unit": v[2]} for k, v in LGU_LAYERS.items()},
            "region": {k: {"label": v[1], "unit": v[2], "period": v[3]} for k, v in REGION_LAYERS.items()},
        },
        "method": {
            "ratio": "spending ÷ collections; undefined if collections ≤ 0; capped at 1.5 for scoring only",
            "valid_year": "collections > 0 and spending > 0; zero spending with positive collections is a verification item, excluded from scoring",
            "coverage": f"at least {st.params['min_valid_years']} of 7 valid years for S, chronic and an action group",
            "S": "peer percentile of −min(pooled ratio, 1.5)",
            "T": "peer percentile of pooled (General Administration + Others) ÷ spending",
            "N": "peer percentile of Need gap = need score − SEF-per-learner percentile",
            "need_score": "LGU: poverty × w + crowding × (1 − w); default w = 0.75",
            "V": "peer percentile of std. dev. of capped yearly ratios (≥ 4 valid years)",
            "risk": "Σ wᵢ·componentᵢ ÷ Σ wᵢ over available components (never imputed)",
            "chronic": "low years ≥ K among valid years, where a low year has ratio < T",
            "robust_flag": "top 10% risk under the default and all five sensitivity settings",
            "typology_order": engine.action_groups(),
        },
        "wording_note": st.meta.get("wording_note"),
        "sources": st.meta.get("source_citations"),
        "data_version": st.data_version,
        "rule_version": st.rule_version,
        "disclaimer": st.disclaimer,
    }))


@app.get("/api/risk")
def risk(
    setting: engine.Setting = Depends(setting_dep),
    level: str = Query("lgu", pattern="^(lgu|province|all)$"),
    region: str | None = None,
    lgu_type: str | None = None,
    income_class: str | None = None,
    group: str | None = None,
    q: str | None = Query(None, description="Search by name, province or PSGC prefix"),
    sort: str = Query("risk_rank"),
    desc: bool = False,
    limit: int = Query(200, ge=1, le=2000),
    offset: int = Query(0, ge=0),
) -> JSONResponse:
    result = engine.compute(setting)
    df = filter_lgus(lgu_view(result), level, region, lgu_type, group, q, income_class)
    if sort not in df.columns:
        raise HTTPException(400, f"Unknown sort column: {sort}")
    df = df.sort_values([sort, "psgc10"], ascending=[not desc, True], na_position="last")
    lgu_set = result.lgus[result.lgus["lgu_type"] != "province_government"]
    return JSONResponse(clean({
        "context": context(setting, level, result),
        "total": int(len(df)),
        "offset": offset,
        "limit": limit,
        "rows": records(df.iloc[offset: offset + limit], TABLE_COLUMNS),
        "sensitivity": {
            "spearman_vs_current": result.spearman,
            "robust_count": int(lgu_set["robust_flag"].fillna(False).astype(bool).sum()),
        },
    }))


@app.get("/api/typology")
def typology(
    setting: engine.Setting = Depends(setting_dep),
    level: str = Query("all", pattern="^(lgu|province|all)$"),
    region: str | None = None,
    per_group: int = Query(25, ge=0, le=2000, description="Ranked LGUs returned per group"),
) -> JSONResponse:
    result = engine.compute(setting)
    df = filter_lgus(lgu_view(result), level, region, None, None, None, None)
    groups = []
    for g in engine.action_groups():
        sub = df[df["action_group"] == g].sort_values(["group_rank", "psgc10"], na_position="last")
        groups.append({
            "group": g,
            "action": GROUP_ACTIONS.get(g, ""),
            "count": int(len(sub)),
            "gap_php": float(sub["gap_php_total"].fillna(0).sum()),
            "lgus": records(sub.head(per_group), TABLE_COLUMNS),
        })
    return JSONResponse(clean({
        "context": context(setting, level, result),
        "total": int(len(df)),
        "groups": groups,
    }))


@app.get("/api/map/{level}")
def map_values(level: str, layer: str = "risk", setting: engine.Setting = Depends(setting_dep)) -> JSONResponse:
    result = engine.compute(setting)
    if level == "lgu":
        if layer not in LGU_LAYERS:
            raise HTTPException(400, f"layer must be one of {list(LGU_LAYERS)}")
        col, label, unit = LGU_LAYERS[layer]
        df = lgu_view(result)
        df = df[df["lgu_type"] != "province_government"]  # province governments are never shaded
        values = {r["psgc10"]: clean(r[col]) for r in df[["psgc10", col]].to_dict("records")}
        names = {
            r["psgc10"]: f"{r['name']}, {r['province_name'] or r['region_name']}"
            for r in df[["psgc10", "name", "province_name", "region_name"]].fillna("").to_dict("records")
        }
        period = "Need: poverty 2023, SY 2024-25, SEF/learner FY 2022-2024" if layer in {"need_gap", "crowding_alert"} \
            else f"FY {setting.start_year}-{setting.end_year}"
    elif level == "region":
        if layer not in REGION_LAYERS:
            raise HTTPException(400, f"layer must be one of {list(REGION_LAYERS)}")
        col, label, unit, per = REGION_LAYERS[layer]
        reg = result.regional
        values = {str(r["region_code"]): clean(r[col]) for r in reg[["region_code", col]].to_dict("records")}
        names = {str(r["region_code"]): r["region_short"] or r["region_name"]
                 for r in reg[["region_code", "region_short", "region_name"]].fillna("").to_dict("records")}
        period = f"FY {setting.start_year}-{setting.end_year}" if per == "window" else \
            ("Poverty 2023; SY 2024-25; SEF/learner FY 2022-2024; literacy 2024" if per == "need" else per)
    else:
        raise HTTPException(404, "level must be 'lgu' or 'region'")
    return JSONResponse(clean({
        "context": context(setting, level, result),
        "layer": layer, "label": label, "unit": unit, "period": period,
        "values": values, "names": names,
    }))


@app.get("/api/place/{psgc}")
def place(psgc: str, setting: engine.Setting = Depends(setting_dep)) -> JSONResponse:
    st = engine.store()
    result = engine.compute(setting)
    df = lgu_view(result)
    hit = df[df["psgc10"] == psgc]
    if hit.empty:
        raise HTTPException(404, f"Unknown PSGC code {psgc}")
    row = hit.iloc[0]
    level = "province" if row["lgu_type"] == "province_government" else "lgu"

    series = st.sef_annual[st.sef_annual["psgc10"] == psgc].sort_values("fiscal_year")
    in_win = series["fiscal_year"].between(setting.start_year, setting.end_year)
    series_out = series.copy()
    series_out["low_year"] = series_out["is_valid_year"].astype(bool) & (series_out["ratio"] < setting.threshold_t)
    # Unusual-year flags depend on the window, so take them from the same recalculation the queue uses.
    flags = engine.annual_flags(setting.start_year, setting.end_year, psgc)
    for col in flags.columns:
        series_out[col] = series_out["fiscal_year"].map(flags[col])
    ref_year = min(2024, setting.end_year)
    ref = series[series["fiscal_year"] == ref_year]
    pooled = series[in_win & series["is_valid_year"].astype(bool)]

    peers = df[(df["peer_group"] == row["peer_group"]) & (df["lgu_type"] == row["lgu_type"])]
    prompts = result.prompts[result.prompts["psgc10"] == psgc]
    reg = result.regional[result.regional["region_code"].astype(str) == str(row["region_code"])]
    regional_context = None
    if len(reg):
        r0 = reg.iloc[0]
        regional_context = clean({
            "region_code": r0["region_code"], "region": r0.get("region_short") or r0.get("region_name"),
            "functional_literacy_pct": r0.get("functional_literacy_pct"),
            "poverty_incidence_pct": r0.get("poverty_incidence_pct"),
            "learners_per_school": r0.get("learners_per_school"),
            "gaa_per_learner_php": r0.get("gaa_per_learner_php"),
            "nir_status": r0.get("nir_status"),
            "note": "Regional values are context for the whole region, never this LGU's own values.",
        })

    return JSONResponse(clean({
        "context": context(setting, level, result),
        "header": {k: row.get(k) for k in [
            "psgc10", "name", "province_name", "region_code", "region_name", "lgu_type", "income_class",
            "peer_group", "peer_group_size", "action_group", "group_rank", "secondary_tags", "risk_rank", "risk",
            "robust_flag", "coverage_label"]},
        "group_action": GROUP_ACTIONS.get(str(row["action_group"]), ""),
        "window_metrics": {k: row.get(k) for k in [
            "years_valid", "total_window_years", "coverage_eligible", "pooled_ratio", "low_years", "chronic",
            "gap_php_total", "volatility", "untraceable_share_pooled", "school_share_pooled",
            "total_collections_window_php", "total_spending_window_php", "has_zero_spending_verification",
            "zero_spending_verification_years", "has_unusual_year", "unusual_years", "suppression_reasons"]},
        "components": {c: {
            "percentile": row.get(c),
            "weight": row.get(f"weight_{c}_eff"),
            "contribution": row.get(f"contrib_{c}"),
        } for c in ("S", "T", "N", "V")},
        "missing_components": row.get("missing_components"),
        "series": records(series_out, SERIES_COLUMNS),
        "composition": {
            "reference_year": ref_year,
            "reference": {c: (clean(ref[c].iloc[0]) if len(ref) else None) for c in CATEGORY_COLUMNS if c in series},
            "pooled_window": {c: clean(pooled[c].sum()) for c in CATEGORY_COLUMNS if c in series},
        },
        "peer": {
            "group": row["peer_group"],
            "size": int(len(peers)),
            "median_pooled_ratio": clean(peers["pooled_ratio"].median()),
            "median_untraceable_share": clean(peers["untraceable_share_pooled"].median()),
            "median_sef_per_learner": clean(peers["sef_per_learner"].median()) if "sef_per_learner" in peers else None,
            "dots": records(peers, ["psgc10", "name", "pooled_ratio", "untraceable_share_pooled"]),
        },
        "need": None if level == "province" else {k: row.get(k) for k in [
            "poverty_incidence_pct", "poverty_cv_pct", "poverty_cv_gt_20", "public_learners", "public_schools",
            "learners_per_school", "poverty_pct", "crowding_pct", "need_score", "sef_per_learner",
            "school_sef_per_learner", "resource_pct", "need_gap", "crowding_alert"]},
        "regional_context": regional_context,
        "actions": records(prompts, ["rule", "condition_text", "follow_up", "suppression_reason", "rule_version"]),
        "sources": st.meta.get("source_citations"),
    }))


@app.get("/api/regions")
def regions(setting: engine.Setting = Depends(setting_dep)) -> JSONResponse:
    result = engine.compute(setting)
    df = lgu_view(result)
    cm = df[df["lgu_type"] != "province_government"]
    counts = cm.groupby(["region_code", "action_group"]).size().unstack(fill_value=0)
    reg = result.regional.copy()
    reg["action_group_counts"] = [
        {g: int(counts.loc[c, g]) if (c in counts.index and g in counts.columns) else 0 for g in engine.action_groups()}
        for c in reg["region_code"].astype(str)
    ]
    return JSONResponse(clean({
        "context": context(setting, "region", result),
        "regions": reg.to_dict("records"),
        "province_governments": result.province_gov.to_dict("records"),
        "notes": [
            "Regional aggregates use city and municipal LGUs only; province governments are listed separately.",
            "Functional literacy is PSA FLEMMS 2024 (population 10–64), regional only; never an LGU's own value.",
            "FY 2024 GAA has no NIR tag: Regions VI, VII and NIR share one combined GAA-per-learner value.",
        ],
    }))


@app.get("/api/regions/{region_code}")
def region_profile(region_code: str, setting: engine.Setting = Depends(setting_dep),
                   top: int = Query(20, ge=0, le=500)) -> JSONResponse:
    code = str(region_code).zfill(2)
    result = engine.compute(setting)
    reg = result.regional[result.regional["region_code"].astype(str) == code]
    if reg.empty:
        raise HTTPException(404, f"Unknown region code {region_code}")
    df = lgu_view(result)
    cm = df[(df["lgu_type"] != "province_government") & (df["region_code"].astype(str) == code)]
    prov = df[(df["lgu_type"] == "province_government") & (df["region_code"].astype(str) == code)]
    pg = result.province_gov[result.province_gov["region_code"].astype(str) == code]
    return JSONResponse(clean({
        "context": context(setting, "region", result),
        "summary": reg.iloc[0].to_dict(),
        "action_group_counts": {g: int((cm["action_group"] == g).sum()) for g in engine.action_groups()},
        "action_group_gap_php": {g: float(cm.loc[cm["action_group"] == g, "gap_php_total"].fillna(0).sum())
                                 for g in engine.action_groups()},
        "top_lgus": records(cm.sort_values(["risk_rank", "psgc10"], na_position="last").head(top), TABLE_COLUMNS),
        "province_governments": records(prov.sort_values("risk_rank", na_position="last"), TABLE_COLUMNS),
        "province_government_summary": pg.iloc[0].to_dict() if len(pg) else None,
    }))


@app.get("/api/actions")
def actions(
    setting: engine.Setting = Depends(setting_dep),
    rule: str | None = None,
    group: str | None = None,
    region: str | None = None,
    limit: int = Query(500, ge=1, le=10000),
    offset: int = Query(0, ge=0),
) -> JSONResponse:
    result = engine.compute(setting)
    p = result.prompts
    if group:
        p = p[p["action_group"] == group]
    if region:
        p = p[p["region_code"].astype(str) == str(region).zfill(2)]
    # Counts reflect the region/group scope, so chips match what the list can show.
    counts = {str(k): int(v) for k, v in p["rule"].value_counts().items()}
    if rule:
        p = p[p["rule"] == rule]
    return JSONResponse(clean({
        "context": context(setting, "lgu", result),
        "rule_counts": counts,
        "total": int(len(p)),
        "prompts": records(p.iloc[offset:offset + limit], [
            "psgc10", "name", "province_name", "region_code", "region_name", "lgu_type", "action_group",
            "rule", "condition_text", "follow_up", "suppression_reason", "rule_version"]),
    }))


@app.get("/api/coverage")
def coverage() -> JSONResponse:
    st = engine.store()
    exc = st.exceptions
    n_exc = len(exc) if isinstance(exc, list) else (len(exc.get("exceptions", [])) if isinstance(exc, dict) else None)
    return JSONResponse(clean({
        "context": {"level": "all", "periods": st.periods, "data_version": st.data_version,
                    "rule_version": st.rule_version, "disclaimer": st.disclaimer},
        "coverage": st.coverage,
        "exception_count": n_exc,
    }))


@app.get("/api/geo/{level}")
def geo(level: str) -> FileResponse:
    """Simplified PSGC-keyed GeoJSON for the map (built by pipeline.build_geometry)."""
    name = {"lgu": "geo_lgu.json", "region": "geo_regions.json"}.get(level)
    if name is None:
        raise HTTPException(404, "level must be 'lgu' or 'region'")
    path = engine.OUTPUT_DIR / name
    if not path.exists():
        raise HTTPException(503, "Map geometry not built. Run: .venv/bin/python -m pipeline.fetch_boundaries "
                                 "&& .venv/bin/python -m pipeline.build_geometry")
    return FileResponse(path, media_type="application/geo+json",
                        headers={"Cache-Control": "public, max-age=3600"})


# ------------------------------------------------------------------ built frontend (Phase 4)
if DIST.exists() and (DIST / "index.html").exists():
    @app.get("/{path:path}", include_in_schema=False)
    def spa(path: str):
        target = (DIST / path).resolve()
        if path and target.is_file() and DIST.resolve() in target.parents:
            return FileResponse(target)
        return FileResponse(DIST / "index.html")
