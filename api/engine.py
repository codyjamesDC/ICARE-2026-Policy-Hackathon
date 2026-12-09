"""EDU-MONEYTOR API engine: recompute results for any user setting (PRD v1.2 §9).

The pipeline (``pipeline/build_sefwatch.py``) publishes the static inputs to
``outputs/``. This module loads them once and re-runs the same ``sefwatch.core``
method layer for the weights, threshold T, low years K, window and need weights
a user chooses, so every number the browser shows is computed in Python.
Results are cached per setting.
"""
from __future__ import annotations

import json
import sys
from dataclasses import dataclass, field
from functools import lru_cache
from pathlib import Path
from typing import Any

import pandas as pd

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from pipeline.build_sefwatch import (  # noqa: E402
    _build_action_prompts_table,
    _compute_lgu_suppression_reasons,
    _extract_parameters,
)
from sefwatch.core import (  # noqa: E402
    ACTION_GROUPS,
    assign_action_typology,
    compute_modified_z_scores,
    compute_need_gap,
    compute_regional_aggregates,
    compute_risk_and_sensitivity,
    compute_sef_per_learner,
    compute_window_metrics,
    load_rules,
)

OUTPUT_DIR = REPO_ROOT / "outputs"
RULES_PATH = REPO_ROOT / "config" / "rules.v1.json"
Z_COLUMNS = ["modified_z", "is_unusual_year", "z_suppression_reason"]
# Only the annual columns the method layer reads (keeps recomputation fast).
METHOD_COLUMNS = [
    "psgc10", "fiscal_year", "region_code", "region_name", "lgu_type",
    "collections_php", "total_spending_php", "general_admin_php", "others_php",
    "elementary_php", "secondary_php", "reporting_status", "untraceable_php", "school_php",
    "ratio", "ratio_capped", "gap_php", "low_year", "untraceable_share", "school_share",
    "is_valid_year", "is_zero_spending_verification", "verification_flag", "suppression_reason",
    "peer_group", "peer_eligible", "modified_z", "is_unusual_year", "z_suppression_reason",
]
PEER_COLUMNS = ["peer_group", "peer_eligible"]


class OutputsMissingError(RuntimeError):
    """Raised when the pipeline outputs have not been built yet."""


@dataclass(frozen=True)
class Setting:
    """One user setting. Frozen so it can key the result cache."""

    w_s: float
    w_t: float
    w_n: float
    w_v: float
    threshold_t: float
    low_years_k: int
    start_year: int
    end_year: int
    poverty_weight: float

    @property
    def weights(self) -> dict[str, float]:
        return {"spending": self.w_s, "traceability": self.w_t, "need": self.w_n, "volatility": self.w_v}

    def as_context(self) -> dict[str, Any]:
        total = self.w_s + self.w_t + self.w_n + self.w_v
        return {
            "weights": {"S": self.w_s, "T": self.w_t, "N": self.w_n, "V": self.w_v},
            "weights_normalized": {
                k: (v / total if total > 0 else None)
                for k, v in {"S": self.w_s, "T": self.w_t, "N": self.w_n, "V": self.w_v}.items()
            },
            "T": self.threshold_t,
            "K": self.low_years_k,
            "window": [self.start_year, self.end_year],
            "need_weights": {"poverty": self.poverty_weight, "crowding": round(1.0 - self.poverty_weight, 6)},
        }


@dataclass
class Result:
    """Everything the endpoints need for one setting."""

    lgus: pd.DataFrame
    spearman: dict[str, float]
    regional: pd.DataFrame
    province_gov: pd.DataFrame
    prompts: pd.DataFrame
    period_window: str
    params: dict[str, Any] = field(default_factory=dict)


@dataclass
class Store:
    """Static inputs loaded once from outputs/."""

    rules: dict[str, Any]
    params: dict[str, Any]
    meta: dict[str, Any]
    coverage: dict[str, Any]
    exceptions: Any
    lgu_dim: pd.DataFrame
    sef_annual: pd.DataFrame
    annual_method: pd.DataFrame
    lgu_poverty: pd.DataFrame
    lgu_enrolment: pd.DataFrame
    regional_context: pd.DataFrame
    sef_per_learner: pd.DataFrame
    data_version: str
    rule_version: str
    disclaimer: str
    periods: dict[str, Any]


def _read(name: str) -> pd.DataFrame:
    path = OUTPUT_DIR / f"{name}.parquet"
    if not path.exists():
        raise OutputsMissingError(
            f"Missing {path}. Build the outputs first: .venv/bin/python -m pipeline.build_sefwatch"
        )
    df = pd.read_parquet(path)
    if "psgc10" in df.columns:
        df["psgc10"] = df["psgc10"].astype(str)
    if "region_code" in df.columns:
        df["region_code"] = df["region_code"].astype(str)
    return df


def _slim(annual: pd.DataFrame) -> pd.DataFrame:
    """Keep only method columns; plain object strings are much faster to slice."""
    out = annual[[c for c in METHOD_COLUMNS if c in annual.columns]].copy()
    for col in out.columns:
        if pd.api.types.is_string_dtype(out[col]) and not pd.api.types.is_numeric_dtype(out[col]):
            out[col] = out[col].astype(object)
    return out.reset_index(drop=True)


@lru_cache(maxsize=1)
def store() -> Store:
    rules = load_rules(RULES_PATH)
    params = _extract_parameters(rules)
    meta = json.loads((OUTPUT_DIR / "meta.json").read_text(encoding="utf-8"))
    coverage = json.loads((OUTPUT_DIR / "coverage.json").read_text(encoding="utf-8"))
    exc_path = OUTPUT_DIR / "exceptions.json"
    exceptions = json.loads(exc_path.read_text(encoding="utf-8")) if exc_path.exists() else []

    lgu_dim = _read("lgu_dim")
    sef_annual = _read("sef_annual")
    lgu_enrolment = _read("lgu_enrolment")
    spl = compute_sef_per_learner(
        sef_annual,
        enrolment_df=lgu_enrolment,
        start_year=params["sef_per_learner_start_year"],
        end_year=params["sef_per_learner_end_year"],
        min_valid_years=params["sef_per_learner_min_valid_years"],
    )
    return Store(
        rules=rules,
        params=params,
        meta=meta,
        coverage=coverage,
        exceptions=exceptions,
        lgu_dim=lgu_dim,
        sef_annual=sef_annual,
        annual_method=_slim(sef_annual),
        lgu_poverty=_read("lgu_poverty"),
        lgu_enrolment=lgu_enrolment,
        regional_context=_read("regional_context"),
        sef_per_learner=spl,
        data_version=str(meta.get("data_version", "")),
        rule_version=str(meta.get("rule_version", params["rule_version"])),
        disclaimer=str(meta.get("mandatory_disclaimer", params["mandatory_disclaimer"])),
        periods=dict(meta.get("periods", {})),
    )


def default_setting() -> Setting:
    p = store().params
    w = p["default_weights"]
    return Setting(
        w_s=float(w.get("spending", 0.4)),
        w_t=float(w.get("traceability", 0.3)),
        w_n=float(w.get("need", 0.2)),
        w_v=float(w.get("volatility", 0.1)),
        threshold_t=float(p["threshold_t"]),
        low_years_k=int(p["low_years_k"]),
        start_year=int(p["start_year"]),
        end_year=int(p["end_year"]),
        poverty_weight=float(p["poverty_weight"]),
    )


@lru_cache(maxsize=16)
def _window_base(start_year: int, end_year: int) -> tuple[pd.DataFrame, pd.DataFrame]:
    """Slow step, cached per window: unusual years + PRD §6.2 window metrics at default T/K."""
    s = store()
    p = s.params
    annual = s.annual_method
    if (start_year, end_year) != (int(p["start_year"]), int(p["end_year"])):
        # Unusual-year flags depend on the window, so recompute them when it changes.
        base = annual.drop(columns=[c for c in Z_COLUMNS + PEER_COLUMNS if c in annual.columns])
        annual, _ = compute_modified_z_scores(
            base, peer_df=s.lgu_dim, start_year=start_year, end_year=end_year,
            z_threshold=p["modified_z_threshold"],
        )
    window = compute_window_metrics(
        annual,
        start_year=start_year,
        end_year=end_year,
        threshold_t=float(p["threshold_t"]),
        low_years_k=int(p["low_years_k"]),
        ratio_cap=p["ratio_cap"],
        min_valid_years=p["min_valid_years"],
        min_volatility_years=p["min_volatility_years"],
        peer_df=s.lgu_dim,
    )
    return annual, window


def annual_flags(start_year: int, end_year: int, psgc: str) -> pd.DataFrame:
    """One LGU's modified z-score and unusual-year flag per fiscal year, for the given window."""
    annual, _ = _window_base(start_year, end_year)
    mine = annual[annual["psgc10"].astype(str) == str(psgc)]
    return mine.set_index("fiscal_year")[["modified_z", "is_unusual_year"]]


def apply_threshold(window: pd.DataFrame, annual: pd.DataFrame, start_year: int, end_year: int,
                    threshold_t: float, low_years_k: int) -> pd.DataFrame:
    """Recompute only the T/K-dependent columns (PRD §6.1–6.2) without re-running the loop.

    ``low_year`` = valid year with ratio < T; ``low_years`` = count of low years;
    ``chronic`` = low_years >= K and coverage_eligible. Every other window metric
    is independent of T and K. tests/test_api.py checks this against the core
    function for a non-default T and K.
    """
    in_win = annual["fiscal_year"].between(start_year, end_year) & annual["is_valid_year"].astype(bool)
    low = annual.loc[in_win & (annual["ratio"] < threshold_t), "psgc10"].value_counts()
    out = window.copy()
    out["low_years"] = out["psgc10"].map(low).fillna(0).astype(int)
    out["chronic"] = (out["low_years"] >= int(low_years_k)) & out["coverage_eligible"].astype(bool)
    return out


@lru_cache(maxsize=64)
def _need_stage(start_year: int, end_year: int, threshold_t: float, low_years_k: int,
                poverty_weight: float) -> tuple[pd.DataFrame, pd.DataFrame]:
    s = store()
    annual, base = _window_base(start_year, end_year)
    window = apply_threshold(base, annual, start_year, end_year, threshold_t, low_years_k)
    sef_window = (
        window.merge(s.lgu_dim, on="psgc10", how="left", suffixes=("", "_dim"))
        .merge(s.sef_per_learner[["psgc10", "sef_per_learner", "school_sef_per_learner"]], on="psgc10", how="left")
        .sort_values("psgc10")
        .reset_index(drop=True)
    )
    sef_window = sef_window.drop(columns=[c for c in sef_window.columns if c.endswith("_dim")])
    need = compute_need_gap(
        sef_window, s.lgu_poverty, s.lgu_enrolment,
        poverty_weight=poverty_weight, crowding_weight=1.0 - poverty_weight,
    )
    return sef_window, need


@lru_cache(maxsize=64)
def compute(setting: Setting) -> Result:
    """Re-run the PRD §6 method for one setting (same functions as the pipeline).

    Stages are cached separately, so moving a weight slider only re-runs the
    risk/typology step, and changing T or K skips the slow window loop.
    """
    s = store()
    params = dict(s.params)
    params.update(
        threshold_t=setting.threshold_t,
        low_years_k=setting.low_years_k,
        start_year=setting.start_year,
        end_year=setting.end_year,
        poverty_weight=setting.poverty_weight,
        crowding_weight=1.0 - setting.poverty_weight,
    )
    annual, _ = _window_base(setting.start_year, setting.end_year)
    sef_window, need = _need_stage(
        setting.start_year, setting.end_year, setting.threshold_t, setting.low_years_k,
        setting.poverty_weight,
    )
    risk, spearman = compute_risk_and_sensitivity(
        sef_window,
        need,
        weights=setting.weights,
        robust_top_fraction=params["robust_top_fraction"],
        min_valid_years=params["min_valid_years"],
        min_volatility_years=params["min_volatility_years"],
    )
    typed = assign_action_typology(risk, need_gap_threshold=params["need_gap_threshold"])
    reasons, _ = _compute_lgu_suppression_reasons(typed, annual, params)
    typed["suppression_reasons"] = reasons

    period_window = f"FY {setting.start_year}-{setting.end_year}"
    prompts = _build_action_prompts_table(
        typed,
        params,
        data_version=s.data_version,
        period_window=period_window,
        period_need="Poverty 2023; Enrolment SY 2024-25; SEF/learner FY 2022-2024",
    )
    regional, province_gov = compute_regional_aggregates(typed, s.regional_context, annual)
    short = s.regional_context[["region_code", "region_short"]].drop_duplicates("region_code")
    regional = regional.merge(short, on="region_code", how="left")
    if not province_gov.empty:
        province_gov = province_gov.merge(short, on="region_code", how="left")

    return Result(
        lgus=typed,
        spearman={k: float(v) for k, v in spearman.items()},
        regional=regional,
        province_gov=province_gov,
        prompts=prompts,
        period_window=period_window,
        params=params,
    )


def warm() -> None:
    """Pre-compute the default setting so the first request is fast."""
    compute(default_setting())


def action_groups() -> list[str]:
    return list(ACTION_GROUPS)
