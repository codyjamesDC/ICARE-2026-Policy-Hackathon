"""End-to-end Stages 1-6 build pipeline for EDU-MONEYTOR (PRD v1.1).

Wires:
- Stages 1-5: ``pipeline.sef_ingest.run_sef_ingest``
- Need & regional context: ``pipeline.need_and_context.run_need_and_context``
- Stage 6 method layer: ``sefwatch.core`` (peer groups, annual metrics,
  NIST modified z-scores, window metrics, SEF per learner, Need gap,
  risk + sensitivity + robust flags, action typology + prompts, and
  18-region aggregates with province governments isolated)

Publishes versioned Parquet, CSV, and JSON outputs to ``outputs/`` without
modifying any raw files under ``data/``, ``config/rules.v1.json``, or
``outputs/boundaries_validation.json``.
"""

from __future__ import annotations

import argparse
import hashlib
import json
import math
import sys
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

import numpy as np
import pandas as pd

REPO_ROOT = Path(__file__).resolve().parent.parent
if str(REPO_ROOT) not in sys.path:
    sys.path.insert(0, str(REPO_ROOT))

from pipeline.need_and_context import run_need_and_context  # noqa: E402
from pipeline.sef_ingest import (  # noqa: E402
    GEOGRAPHY_VERSION,
    PIPELINE_VERSION,
    run_sef_ingest,
)
from sefwatch.core import (  # noqa: E402
    ACTION_GROUPS,
    DEFAULT_WEIGHTS,
    MANDATORY_DISCLAIMER,
    assign_action_typology,
    assign_peer_groups,
    compute_annual_metrics,
    compute_modified_z_scores,
    compute_need_gap,
    compute_regional_aggregates,
    compute_risk_and_sensitivity,
    compute_sef_per_learner,
    compute_window_metrics,
    load_rules,
)

# PRD v1.1 resolved coverage & scoring defaults (7 Dec 2026)
RESOLVED_MIN_VALID_YEARS = 5
DEFAULT_NEED_GAP_THRESHOLD = 0.50
DEFAULT_POVERTY_WEIGHT = 0.75
DEFAULT_CROWDING_WEIGHT = 0.25
SEF_PER_LEARNER_START_YEAR = 2022
SEF_PER_LEARNER_END_YEAR = 2024
SEF_PER_LEARNER_MIN_VALID_YEARS = 2
MODIFIED_Z_THRESHOLD = 3.5
SETTING_KEY = "default"


def _compute_sha256(path: Path) -> str | None:
    """Return SHA-256 hex digest for an existing file, or None if absent."""
    if not path.exists():
        return None
    digest = hashlib.sha256()
    with path.open("rb") as fh:
        for chunk in iter(lambda: fh.read(65536), b""):
            digest.update(chunk)
    return digest.hexdigest()


def _json_safe(obj: Any) -> Any:
    """Recursively convert pandas/numpy values into strict RFC-8259 JSON types."""
    if obj is None or obj is pd.NA:
        return None
    if isinstance(obj, dict):
        return {str(k): _json_safe(v) for k, v in obj.items()}
    if isinstance(obj, (list, tuple, set)):
        return [_json_safe(v) for v in obj]
    if isinstance(obj, np.ndarray):
        return [_json_safe(v) for v in obj.tolist()]
    if isinstance(obj, (np.integer,)):
        return int(obj)
    if isinstance(obj, (np.floating, float)):
        val = float(obj)
        return None if (math.isnan(val) or math.isinf(val)) else val
    if isinstance(obj, (np.bool_, bool)):
        return bool(obj)
    if isinstance(obj, Path):
        return str(obj)
    try:
        if pd.isna(obj):
            return None
    except (TypeError, ValueError):
        pass
    return obj


def _write_table(df: pd.DataFrame, output_dir: Path, stem: str) -> dict[str, str]:
    """Write a DataFrame to both Parquet and CSV under *output_dir*."""
    parquet_path = output_dir / f"{stem}.parquet"
    csv_path = output_dir / f"{stem}.csv"
    df.to_parquet(parquet_path, index=False)
    df.to_csv(csv_path, index=False)
    return {"parquet": str(parquet_path), "csv": str(csv_path)}


def _write_json(payload: dict[str, Any], path: Path) -> str:
    """Serialize *payload* as strict JSON without NaN/Inf literals."""
    clean_payload = _json_safe(payload)
    with path.open("w", encoding="utf-8") as fh:
        json.dump(clean_payload, fh, indent=2, ensure_ascii=False, allow_nan=False)
        fh.write("\n")
    return str(path)


def _extract_parameters(rules: dict[str, Any]) -> dict[str, Any]:
    """Resolve runtime parameters from rules.v1.json and PRD v1.1 defaults."""
    window_cfg = rules.get("window", {})
    metrics_cfg = rules.get("metrics", {})
    peers_cfg = rules.get("peers", {})
    risk_cfg = rules.get("risk", {})

    start_year = int(window_cfg.get("start_fiscal_year", 2019))
    end_year = int(window_cfg.get("end_fiscal_year", 2025))
    # PRD v1.1 (7 Dec 2026) resolved rule requires >= 5 valid years in FY 2019-2025.
    min_valid_years = max(
        int(window_cfg.get("min_valid_years_for_score", RESOLVED_MIN_VALID_YEARS)),
        RESOLVED_MIN_VALID_YEARS,
    )
    min_volatility_years = int(metrics_cfg.get("min_valid_years_for_volatility", 4))
    threshold_t = float(metrics_cfg.get("low_ratio_threshold", 0.60))
    low_years_k = int(metrics_cfg.get("chronic_low_year_count", 4))
    ratio_cap = float(metrics_cfg.get("ratio_score_cap", 1.5))
    min_cohort_size = int(peers_cfg.get("minimum_cohort_size", 15))
    default_weights = dict(risk_cfg.get("default_weights", DEFAULT_WEIGHTS))
    robust_top_fraction = float(risk_cfg.get("robust_top_fraction", 0.10))

    return {
        "rule_version": str(rules.get("version", "1.0.0")),
        "start_year": start_year,
        "end_year": end_year,
        "min_valid_years": min_valid_years,
        "min_volatility_years": min_volatility_years,
        "threshold_t": threshold_t,
        "low_years_k": low_years_k,
        "ratio_cap": ratio_cap,
        "min_cohort_size": min_cohort_size,
        "default_weights": default_weights,
        "sensitivity_weights": dict(risk_cfg.get("sensitivity_weights", {})),
        "robust_top_fraction": robust_top_fraction,
        "need_gap_threshold": DEFAULT_NEED_GAP_THRESHOLD,
        "poverty_weight": DEFAULT_POVERTY_WEIGHT,
        "crowding_weight": DEFAULT_CROWDING_WEIGHT,
        "poverty_cv_cutoff_pct": float(
            risk_cfg.get("poverty_cv_sensitivity_cutoff_pct", 20)
        ),
        "sef_per_learner_start_year": SEF_PER_LEARNER_START_YEAR,
        "sef_per_learner_end_year": SEF_PER_LEARNER_END_YEAR,
        "sef_per_learner_min_valid_years": SEF_PER_LEARNER_MIN_VALID_YEARS,
        "modified_z_threshold": MODIFIED_Z_THRESHOLD,
        "mandatory_disclaimer": str(
            rules.get("mandatory_label", MANDATORY_DISCLAIMER)
        ),
    }


def _prepare_annual_for_core(sef_annual: pd.DataFrame) -> pd.DataFrame:
    """Propagate Stage 5 sheet and reconciliation gates cleanly to core metrics."""
    work = sef_annual.copy()
    if "missing_sheet_status" in work.columns:
        work["missing_sheet"] = (
            work["missing_sheet_status"].fillna("both_present") != "both_present"
        )
    if "suppression_reasons" in work.columns:
        work["category_mismatch"] = (
            work["suppression_reasons"]
            .fillna("")
            .astype(str)
            .str.contains("category_total_mismatch", regex=False)
        )
    return work


def _build_peer_groups_table(
    lgu_peers: pd.DataFrame,
    *,
    min_cohort_size: int,
    rule_version: str,
    data_version: str,
) -> pd.DataFrame:
    """Summarize resolved LGU peer cohorts and small-cohort merges."""
    cols = [
        "peer_group",
        "lgu_type",
        "income_classes_merged",
        "peer_group_size",
        "peer_eligible",
        "merge_note",
        "peer_suppression_reason",
        "minimum_cohort_size",
        "geography_version",
        "rule_version",
        "data_version",
    ]
    valid = lgu_peers[lgu_peers["peer_group"].notna()].copy()
    if valid.empty:
        return pd.DataFrame(columns=cols)

    grouped = (
        valid.groupby("peer_group", as_index=False)
        .agg(
            lgu_type=("lgu_type", "first"),
            income_classes_merged=("income_classes_merged", "first"),
            peer_group_size=("peer_group_size", "first"),
            peer_eligible=("peer_eligible", "first"),
            merge_note=("merge_note", "first"),
            peer_suppression_reason=("peer_suppression_reason", "first"),
            geography_version=("geography_version", "first"),
        )
        .sort_values(["lgu_type", "peer_group"])
        .reset_index(drop=True)
    )
    grouped["minimum_cohort_size"] = int(min_cohort_size)
    grouped["rule_version"] = rule_version
    grouped["data_version"] = data_version
    return grouped[cols]


def _compute_lgu_suppression_reasons(
    risk_typology_df: pd.DataFrame,
    annual_with_z: pd.DataFrame,
    params: dict[str, Any],
) -> tuple[pd.Series, Counter[str]]:
    """Derive machine-readable LGU-level suppression reasons from scoring gates."""
    start_yr = params["start_year"]
    end_yr = params["end_year"]
    min_valid = params["min_valid_years"]
    min_vol = params["min_volatility_years"]

    win_z = annual_with_z[
        (annual_with_z["fiscal_year"] >= start_yr)
        & (annual_with_z["fiscal_year"] <= end_yr)
    ]
    zero_mad_psgc = set(
        win_z.loc[
            win_z["z_suppression_reason"] == "zero_median_absolute_deviation", "psgc10"
        ]
        .astype(str)
        .unique()
    )

    reason_counts: Counter[str] = Counter()
    reasons_out: list[str] = []

    for row in risk_typology_df.itertuples(index=False):
        reasons: list[str] = []
        years_valid = int(row.years_valid)
        total_years = int(row.total_window_years)
        if years_valid < min_valid:
            reasons.append("insufficient_valid_years")
        if years_valid < total_years:
            reasons.append("incomplete_window")
        if bool(getattr(row, "has_zero_spending_verification", False)):
            reasons.append("positive_collections_zero_spending_pending_verification")
        if not bool(getattr(row, "peer_eligible", False)):
            peer_reason = str(getattr(row, "peer_suppression_reason", "") or "")
            reasons.append(peer_reason or "peer_group_below_minimum")
        if min_valid <= years_valid < min_vol:
            reasons.append("insufficient_valid_years_for_volatility")
        if str(row.lgu_type) == "province_government":
            reasons.append("province_need_component_unavailable")
        elif pd.isna(row.need_gap) or bool(getattr(row, "poverty_cv_gt_20", False)):
            reasons.append("missing_or_unreliable_need_context")
        if str(row.psgc10) in zero_mad_psgc:
            reasons.append("zero_median_absolute_deviation")

        for r in reasons:
            reason_counts[r] += 1
        reasons_out.append(";".join(reasons))

    return pd.Series(reasons_out, index=risk_typology_df.index, dtype="object"), reason_counts


def _build_action_prompts_table(
    risk_typology_df: pd.DataFrame,
    params: dict[str, Any],
    *,
    data_version: str,
    period_window: str,
    period_need: str,
) -> pd.DataFrame:
    """Explode fired LGU action rules into the canonical action_prompts table."""
    condition_texts = {
        "chronic_low_ratio": (
            f"coverage_eligible (years_valid >= {params['min_valid_years']}) and "
            f"low_years >= {params['low_years_k']} (ratio < {params['threshold_t']:.2f})"
        ),
        "high_need_chronic": (
            f"chronic_low_ratio and need_gap >= {params['need_gap_threshold']:.2f}"
        ),
        "national_support_candidate": (
            f"coverage_eligible, not chronic, and need_gap >= {params['need_gap_threshold']:.2f}"
        ),
        "crowding_alert": (
            "city/municipality in top quartile (crowding_pct >= 0.75) for learners per school within peer group"
        ),
        "high_traceability_share": (
            "coverage_eligible and (T >= 0.90 or untraceable_share_pooled == 1.0)"
        ),
        "robust_risk": (
            "risk in top 10% under default and all five sensitivity settings"
        ),
        "unusual_year": (
            f"|modified_z| > {params['modified_z_threshold']:.1f} within peer-year cohort with nonzero MAD"
        ),
        "data_verification": (
            f"years_valid < {params['min_valid_years']}, positive collections with zero reported spending, or poverty CV > {params['poverty_cv_cutoff_pct']:.0f}%"
        ),
    }

    cols = [
        "psgc10",
        "name",
        "province_name",
        "region_code",
        "region_name",
        "lgu_type",
        "action_group",
        "rule",
        "condition_text",
        "follow_up",
        "suppression_reason",
        "disclaimer",
        "setting_key",
        "rule_version",
        "data_version",
        "period_window",
        "period_need",
    ]

    records: list[dict[str, Any]] = []
    for row in risk_typology_df.itertuples(index=False):
        actions = getattr(row, "fired_actions", []) or []
        for act in actions:
            rule_id = str(act["id"])
            if rule_id == "data_verification":
                dv_reasons: list[str] = []
                if not bool(row.coverage_eligible):
                    dv_reasons.append("insufficient_valid_years")
                if bool(getattr(row, "has_zero_spending_verification", False)):
                    dv_reasons.append("positive_collections_zero_spending_pending_verification")
                if bool(getattr(row, "poverty_cv_gt_20", False)):
                    dv_reasons.append("poverty_cv_gt_20")
                supp_reason = ";".join(dv_reasons) or str(row.suppression_reasons)
            else:
                supp_reason = str(row.suppression_reasons)

            records.append(
                {
                    "psgc10": str(row.psgc10),
                    "name": row.name,
                    "province_name": row.province_name,
                    "region_code": str(row.region_code),
                    "region_name": row.region_name,
                    "lgu_type": str(row.lgu_type),
                    "action_group": str(row.action_group),
                    "rule": rule_id,
                    "condition_text": condition_texts.get(rule_id, ""),
                    "follow_up": str(act["follow_up"]),
                    "suppression_reason": supp_reason,
                    "disclaimer": str(row.disclaimer),
                    "setting_key": SETTING_KEY,
                    "rule_version": params["rule_version"],
                    "data_version": data_version,
                    "period_window": period_window,
                    "period_need": period_need,
                }
            )

    if not records:
        return pd.DataFrame(columns=cols)
    return (
        pd.DataFrame(records, columns=cols)
        .sort_values(["psgc10", "rule"])
        .reset_index(drop=True)
    )


def _source_citations(root: Path) -> list[dict[str, Any]]:
    """Return structured source metadata, paths, and SHA-256 checksums."""
    specs = [
        (
            "blgf_sef",
            "BLGF Special Education Fund Panel (FY 2009-2025)",
            "data/LGF/SEF/lgu_sef_2009_2025.csv",
            "supplied_dataset",
        ),
        (
            "blgf_sre",
            "BLGF Statement of Receipts and Expenditures (FY 1992-2025)",
            "data/LGF/SRE/lgu_finance_1992_2025.csv",
            "supplied_dataset",
        ),
        (
            "blgf_ari",
            "BLGF Annual Regular Income / Income Class (FY 2009-2025)",
            "data/LGF/ARI/lgu_ari_2009_2025.csv",
            "supplied_dataset",
        ),
        (
            "psa_psgc",
            "PSA Philippine Standard Geographic Code 3Q 2026",
            "data/External/PSGC-3Q-2026-Publication-Datafile.xlsx",
            "https://psa.gov.ph/classification/psgc",
        ),
        (
            "sef_psgc_crosswalk",
            "Reviewed SEF-to-PSGC Crosswalk",
            "data/External/sef_psgc_crosswalk.csv",
            "repository_derived_reviewed",
        ),
        (
            "psa_sae_2023",
            "PSA 2023 Municipal Small Area Poverty Estimates",
            "data/External/2_2023 SAE_with PSGC_noHUC_06Feb2026.xlsx",
            "https://psa.gov.ph/statistics/poverty-sae/stat-tables",
        ),
        (
            "psa_subnational_poverty",
            "PSA Subnational Poverty Incidence (2018-2023)",
            "data/PSA/Poverty/Poverty_Thresholds_Incidence/subnational_poverty_incidence_2018_2023.csv",
            "supplied_dataset",
        ),
        (
            "deped_enrolment",
            "DepEd Public School Enrolment (SY 2024-25)",
            "data/External/Enrollment/Enrollment-in-SY-2024-2025/Enrollment in SY 2024-2025/enrollment_2024-25.csv",
            "supplied_external_dataset",
        ),
        (
            "psa_flemms",
            "PSA Functional Literacy, Education and Mass Media Survey (2013-2024)",
            "data/PSA/Education/Regional_Learning_Literacy/region_learning_literacy_2013_2024.csv",
            "supplied_dataset",
        ),
        (
            "bettergov_gaa",
            "BetterGov Open Budget DepEd OSEC GAA Panel (FY 2020-2026)",
            "data/BetterGov/Open_Budget_Data/open_budget_gaa_agency_region_panel_2020_2026.csv",
            "supplied_dataset",
        ),
    ]
    out: list[dict[str, Any]] = []
    for key, title, rel_path, reference in specs:
        full_path = root / rel_path
        out.append(
            {
                "key": key,
                "title": title,
                "path": rel_path,
                "reference": reference,
                "sha256": _compute_sha256(full_path),
            }
        )
    return out


def build_sefwatch(
    root_dir: Path | None = None,
    output_dir: Path | None = None,
) -> dict[str, Any]:
    """Execute Stages 1-6 end-to-end and publish versioned outputs to *output_dir*."""
    root = Path(root_dir) if root_dir is not None else REPO_ROOT
    out_dir = Path(output_dir) if output_dir is not None else (root / "outputs")
    out_dir.mkdir(parents=True, exist_ok=True)

    # 1. Stages 1-5 ingestion & SRE validation
    sef_ingest = run_sef_ingest(root)

    # 2. Need inputs & 18-region context
    need_ctx = run_need_and_context(root, lgu_dim=sef_ingest["lgu_dim"])

    # 3. Load versioned rule sheet and resolve PRD v1.1 parameters
    rules_path = root / "config" / "rules.v1.json"
    rules = load_rules(rules_path)
    params = _extract_parameters(rules)
    rule_version = params["rule_version"]

    sef_sha = str(sef_ingest["profile"]["sha256"])
    data_version = f"BLGF-SEF-2009-2025|{GEOGRAPHY_VERSION}|{sef_sha[:12]}"
    generated_at = datetime.now(timezone.utc).isoformat()
    period_panel = (
        f"FY {sef_ingest['profile']['fiscal_year_min']}-"
        f"{sef_ingest['profile']['fiscal_year_max']}"
    )
    period_window = f"FY {params['start_year']}-{params['end_year']}"
    period_need = "Poverty 2023; Enrolment SY 2024-25; SEF/learner FY 2022-2024"
    period_context = "Literacy 2024; Poverty 2023; Enrolment SY 2024-25; GAA FY 2024"

    # 4. Stage 6 method layer (sefwatch.core)
    lgu_peers = assign_peer_groups(
        sef_ingest["lgu_dim"],
        min_cohort_size=params["min_cohort_size"],
    )
    peer_groups_df = _build_peer_groups_table(
        lgu_peers,
        min_cohort_size=params["min_cohort_size"],
        rule_version=rule_version,
        data_version=data_version,
    )

    annual_input = _prepare_annual_for_core(sef_ingest["sef_annual"])
    annual_metrics = compute_annual_metrics(
        annual_input,
        threshold_t=params["threshold_t"],
        ratio_cap=params["ratio_cap"],
    )
    annual_with_z, _ = compute_modified_z_scores(
        annual_metrics,
        peer_df=lgu_peers,
        start_year=params["start_year"],
        end_year=params["end_year"],
        z_threshold=params["modified_z_threshold"],
    )
    for helper_col in ("missing_sheet", "category_mismatch"):
        if helper_col in annual_with_z.columns and helper_col not in sef_ingest["sef_annual"].columns:
            annual_with_z = annual_with_z.drop(columns=[helper_col])

    sef_window_base = compute_window_metrics(
        annual_with_z,
        start_year=params["start_year"],
        end_year=params["end_year"],
        threshold_t=params["threshold_t"],
        low_years_k=params["low_years_k"],
        ratio_cap=params["ratio_cap"],
        min_valid_years=params["min_valid_years"],
        min_volatility_years=params["min_volatility_years"],
        peer_df=lgu_peers,
    )
    spl_df = compute_sef_per_learner(
        annual_with_z,
        enrolment_df=need_ctx["lgu_enrolment"],
        start_year=params["sef_per_learner_start_year"],
        end_year=params["sef_per_learner_end_year"],
        min_valid_years=params["sef_per_learner_min_valid_years"],
    )

    sef_window = (
        sef_window_base.merge(lgu_peers, on="psgc10", how="left")
        .merge(
            spl_df[["psgc10", "sef_per_learner", "school_sef_per_learner"]],
            on="psgc10",
            how="left",
        )
        .sort_values("psgc10")
        .reset_index(drop=True)
    )

    need_df = compute_need_gap(
        sef_window,
        need_ctx["lgu_poverty"],
        need_ctx["lgu_enrolment"],
        poverty_weight=params["poverty_weight"],
        crowding_weight=params["crowding_weight"],
    )

    risk_df, spearman_stability = compute_risk_and_sensitivity(
        sef_window,
        need_df,
        weights=params["default_weights"],
        robust_top_fraction=params["robust_top_fraction"],
        min_valid_years=params["min_valid_years"],
        min_volatility_years=params["min_volatility_years"],
    )

    risk_typology_df = assign_action_typology(
        risk_df,
        need_gap_threshold=params["need_gap_threshold"],
    )
    suppression_series, lgu_suppression_counts = _compute_lgu_suppression_reasons(
        risk_typology_df, annual_with_z, params
    )
    risk_typology_df["suppression_reasons"] = suppression_series
    risk_typology_df["setting_key"] = SETTING_KEY
    risk_typology_df["rule_version"] = rule_version
    risk_typology_df["data_version"] = data_version
    risk_typology_df["period_window"] = period_window
    risk_typology_df["period_need"] = period_need

    action_prompts_df = _build_action_prompts_table(
        risk_typology_df,
        params,
        data_version=data_version,
        period_window=period_window,
        period_need=period_need,
    )

    regional_summary_df, province_gov_summary_df = compute_regional_aggregates(
        risk_typology_df,
        need_ctx["regional_context"],
        annual_with_z,
    )

    # Attach short region label & provenance to regional tables
    reg_ctx = need_ctx["regional_context"]
    if "region_short" in reg_ctx.columns:
        short_map = reg_ctx[["region_code", "region_short"]].drop_duplicates("region_code")
        regional_summary_df = regional_summary_df.merge(
            short_map, on="region_code", how="left"
        )
        if not province_gov_summary_df.empty:
            province_gov_summary_df = province_gov_summary_df.merge(
                short_map, on="region_code", how="left"
            )

    regional_summary_df["rule_version"] = rule_version
    regional_summary_df["data_version"] = data_version
    regional_summary_df["period_window"] = period_window
    regional_summary_df["period_context"] = period_context
    regional_summary_df["disclaimer"] = params["mandatory_disclaimer"]

    province_gov_summary_df["rule_version"] = rule_version
    province_gov_summary_df["data_version"] = data_version
    province_gov_summary_df["period_window"] = period_window
    province_gov_summary_df["disclaimer"] = params["mandatory_disclaimer"]

    # Attach provenance to remaining output tables
    lgu_dim_out = lgu_peers.copy()
    lgu_dim_out["rule_version"] = rule_version
    lgu_dim_out["data_version"] = data_version

    sef_annual_out = annual_with_z.copy()
    sef_annual_out["source_version"] = "BLGF_SEF_2009_2025"
    sef_annual_out["rule_version"] = rule_version
    sef_annual_out["data_version"] = data_version
    sef_annual_out["period_panel"] = period_panel

    sre_check_out = sef_ingest["sre_check"].copy()
    sre_check_out["rule_version"] = rule_version
    sre_check_out["data_version"] = data_version
    sre_check_out["period_panel"] = period_panel

    lgu_poverty_out = need_ctx["lgu_poverty"].copy()
    lgu_poverty_out["rule_version"] = rule_version
    lgu_poverty_out["data_version"] = data_version
    lgu_poverty_out["period_poverty"] = "2023"

    lgu_enrolment_out = need_ctx["lgu_enrolment"].copy()
    lgu_enrolment_out["rule_version"] = rule_version
    lgu_enrolment_out["data_version"] = data_version
    lgu_enrolment_out["period_enrolment"] = "SY 2024-25"

    sef_window_out = sef_window.copy()
    sef_window_out["rule_version"] = rule_version
    sef_window_out["data_version"] = data_version
    sef_window_out["period_window"] = period_window
    sef_window_out["threshold_t"] = params["threshold_t"]
    sef_window_out["low_years_k"] = params["low_years_k"]
    sef_window_out["ratio_cap"] = params["ratio_cap"]

    # 5. Write tabular outputs (.parquet & .csv)
    written_tables = {
        "lgu_dim": _write_table(lgu_dim_out, out_dir, "lgu_dim"),
        "peer_groups": _write_table(peer_groups_df, out_dir, "peer_groups"),
        "sef_annual": _write_table(sef_annual_out, out_dir, "sef_annual"),
        "sre_check": _write_table(sre_check_out, out_dir, "sre_check"),
        "lgu_poverty": _write_table(lgu_poverty_out, out_dir, "lgu_poverty"),
        "lgu_enrolment": _write_table(lgu_enrolment_out, out_dir, "lgu_enrolment"),
        "sef_window": _write_table(sef_window_out, out_dir, "sef_window"),
        "risk_results": _write_table(risk_typology_df, out_dir, "risk_results"),
        "action_prompts": _write_table(action_prompts_df, out_dir, "action_prompts"),
        "regional_summary": _write_table(
            regional_summary_df, out_dir, "regional_summary"
        ),
        "province_gov_summary": _write_table(
            province_gov_summary_df, out_dir, "province_gov_summary"
        ),
        # Published so the API can recompute regional aggregates for any setting.
        "regional_context": _write_table(
            reg_ctx.assign(rule_version=rule_version, data_version=data_version,
                           period_context=period_context),
            out_dir,
            "regional_context",
        ),
    }

    # Build JSON reports
    sources = _source_citations(root)
    typology_counts_raw = risk_typology_df["action_group"].value_counts().to_dict()
    typology_counts = {
        grp: int(typology_counts_raw.get(grp, 0)) for grp in ACTION_GROUPS
    }
    typology_gap = {
        grp: float(
            risk_typology_df.loc[
                risk_typology_df["action_group"] == grp, "gap_php_total"
            ]
            .fillna(0.0)
            .sum()
        )
        for grp in ACTION_GROUPS
    }

    periods_payload = {
        "panel": period_panel,
        "scoring_window": period_window,
        "sef_per_learner": f"FY {params['sef_per_learner_start_year']}-{params['sef_per_learner_end_year']}",
        "poverty": "2023",
        "enrolment": "SY 2024-25",
        "literacy": "2024",
        "gaa": "FY 2024",
    }

    coverage_payload = {
        "pipeline_version": PIPELINE_VERSION,
        "rule_version": rule_version,
        "prd_v1_1_coverage_rule_applied": True,
        "data_version": data_version,
        "geography_version": GEOGRAPHY_VERSION,
        "generated_at": generated_at,
        "periods": periods_payload,
        "sources": sources,
        "key_audit": sef_ingest["key_audit"],
        "joins": {
            "sef_to_psgc": sef_ingest["crosswalk_stats"],
            "sae_to_psgc": need_ctx["join_stats"]["lgu_poverty"]["sae_2023"],
            "huc_to_psgc": need_ctx["join_stats"]["lgu_poverty"]["huc_2023"],
            "lgu_poverty_combined": need_ctx["join_stats"]["lgu_poverty"],
            "enrolment_to_psgc": need_ctx["join_stats"]["lgu_enrolment"],
            "lgu_dim_need_coverage": need_ctx["join_stats"].get("lgu_dim_coverage", {}),
            "regional_context": need_ctx["join_stats"]["regional_context"],
        },
        "reconciliation_and_sre": {
            "sef_annual_rows": sef_ingest["coverage"]["sef_annual_rows"],
            "unique_lgu_count": sef_ingest["coverage"]["unique_lgu_count"],
            "eligible_for_scoring_rows": sef_ingest["coverage"][
                "eligible_for_scoring_rows"
            ],
            "suppressed_rows": sef_ingest["coverage"]["suppressed_rows"],
            "excluded_from_panel_rows": sef_ingest["coverage"][
                "excluded_from_panel_rows"
            ],
            "duplicate_annual_keys": sef_ingest["coverage"]["duplicate_annual_keys"],
            "apparent_duplicates_without_lgu_type": sef_ingest["coverage"][
                "apparent_duplicates_without_lgu_type"
            ],
            "missing_sheet_counts": sef_ingest["coverage"]["missing_sheet_counts"],
            "reporting_status_counts": sef_ingest["coverage"][
                "reporting_status_counts"
            ],
            "suppression_reason_counts": sef_ingest["coverage"][
                "suppression_reason_counts"
            ],
            "category_reconciliation": sef_ingest["coverage"][
                "category_reconciliation"
            ],
            "sre_validation": sef_ingest["coverage"]["sre_validation"],
            "structural_breaks": sef_ingest["coverage"]["structural_breaks"],
            "by_fiscal_year": sef_ingest["coverage"]["by_fiscal_year"],
        },
        "scoring_and_typology": {
            "total_lgus": int(len(risk_typology_df)),
            "coverage_eligible_count": int(
                risk_typology_df["coverage_eligible"].sum()
            ),
            "insufficient_coverage_count": int(
                (~risk_typology_df["coverage_eligible"]).sum()
            ),
            "chronic_count": int(risk_typology_df["chronic"].sum()),
            "robust_flag_count": int(risk_typology_df["robust_flag"].sum()),
            "unusual_year_lgu_count": int(
                risk_typology_df["has_unusual_year"].sum()
            ),
            "action_group_counts": typology_counts,
            "action_group_gap_php": typology_gap,
            "spearman_stability": spearman_stability,
            "peer_groups": peer_groups_df.to_dict(orient="records"),
            "lgu_suppression_summary": dict(sorted(lgu_suppression_counts.items())),
            "regional_summary_count": int(len(regional_summary_df)),
            "province_gov_summary_count": int(len(province_gov_summary_df)),
        },
    }

    ingest_exceptions = sef_ingest["exceptions"].to_dict(orient="records")
    lgu_suppressions = [
        {
            "psgc10": str(r.psgc10),
            "name": r.name,
            "lgu_type": str(r.lgu_type),
            "action_group": str(r.action_group),
            "years_valid": int(r.years_valid),
            "suppression_reasons": str(r.suppression_reasons),
        }
        for r in risk_typology_df.itertuples(index=False)
        if str(r.suppression_reasons) != ""
    ]

    exceptions_payload = {
        "pipeline_version": PIPELINE_VERSION,
        "rule_version": rule_version,
        "data_version": data_version,
        "generated_at": generated_at,
        "summary": {
            "ingest_exceptions_count": int(len(ingest_exceptions)),
            "need_and_context_exceptions_count": int(len(need_ctx["exceptions"])),
            "lgus_with_suppression_reasons_count": int(len(lgu_suppressions)),
            "scoring_suppression_counts": dict(sorted(lgu_suppression_counts.items())),
        },
        "ingest_exceptions": ingest_exceptions,
        "need_and_context_exceptions": need_ctx["exceptions"],
        "scoring_suppressions": lgu_suppressions,
    }

    meta_payload = {
        "pipeline_version": PIPELINE_VERSION,
        "rule_version": rule_version,
        "prd_v1_1_coverage_rule_applied": True,
        "data_version": data_version,
        "geography_version": GEOGRAPHY_VERSION,
        "generated_at": generated_at,
        "periods": periods_payload,
        "default_parameters": {
            "setting_key": SETTING_KEY,
            "window": [params["start_year"], params["end_year"]],
            "min_valid_years_for_score": params["min_valid_years"],
            "min_valid_years_for_chronic": params["min_valid_years"],
            "min_volatility_years": params["min_volatility_years"],
            "threshold_t": params["threshold_t"],
            "low_years_k": params["low_years_k"],
            "ratio_cap": params["ratio_cap"],
            "min_cohort_size": params["min_cohort_size"],
            "need_gap_threshold": params["need_gap_threshold"],
            "poverty_weight": params["poverty_weight"],
            "crowding_weight": params["crowding_weight"],
            "poverty_cv_sensitivity_cutoff_pct": params["poverty_cv_cutoff_pct"],
            "sef_per_learner_window": [
                params["sef_per_learner_start_year"],
                params["sef_per_learner_end_year"],
            ],
            "sef_per_learner_min_valid_years": params[
                "sef_per_learner_min_valid_years"
            ],
            "default_weights": params["default_weights"],
            "sensitivity_weights": params["sensitivity_weights"],
            "robust_top_fraction": params["robust_top_fraction"],
            "modified_z_threshold": params["modified_z_threshold"],
        },
        "mandatory_disclaimer": params["mandatory_disclaimer"],
        "wording_note": (
            "All indicators use spending-to-collection ratio, collection-spending gap, "
            "and traceability gap as review prompts only. Ratios above 100% can reflect "
            "carried-over balances and are never penalized."
        ),
        "source_citations": sources,
    }

    written_json = {
        "coverage": _write_json(coverage_payload, out_dir / "coverage.json"),
        "exceptions": _write_json(exceptions_payload, out_dir / "exceptions.json"),
        "meta": _write_json(meta_payload, out_dir / "meta.json"),
    }

    return {
        "lgu_dim": lgu_dim_out,
        "peer_groups": peer_groups_df,
        "sef_annual": sef_annual_out,
        "sre_check": sre_check_out,
        "lgu_poverty": lgu_poverty_out,
        "lgu_enrolment": lgu_enrolment_out,
        "sef_window": sef_window_out,
        "risk_results": risk_typology_df,
        "action_prompts": action_prompts_df,
        "regional_summary": regional_summary_df,
        "province_gov_summary": province_gov_summary_df,
        "coverage": coverage_payload,
        "exceptions": exceptions_payload,
        "meta": meta_payload,
        "written_files": {"tables": written_tables, "json": written_json},
    }


def _parse_args(argv: list[str] | None = None) -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Build EDU-MONEYTOR Stages 1-6 outputs.")
    parser.add_argument("--root-dir", type=Path, default=None, help="Repository root.")
    parser.add_argument("--output-dir", type=Path, default=None, help="Output directory.")
    return parser.parse_args(argv)


def main(argv: list[str] | None = None) -> None:
    args = _parse_args(argv)
    result = build_sefwatch(root_dir=args.root_dir, output_dir=args.output_dir)
    cov = result["coverage"]
    scoring = cov["scoring_and_typology"]
    sre = cov["reconciliation_and_sre"]["sre_validation"]

    print(f"EDU-MONEYTOR pipeline complete (rule_version={cov['rule_version']})")
    print(f"LGUs in panel: {scoring['total_lgus']}")
    print(f"Coverage eligible (>=5/7): {scoring['coverage_eligible_count']}")
    print(f"Action groups: {json.dumps(scoring['action_group_counts'])}")
    print(f"SRE agreement rate: {sre['agreement_rate']:.6f}")
    print(f"Spearman stability: {json.dumps(scoring['spearman_stability'])}")
    print(f"Regional summary rows: {scoring['regional_summary_count']}")
    print(f"Province gov summary rows: {scoring['province_gov_summary_count']}")

    # Map geometry for the interactive map (needs data/External/boundaries/).
    from pipeline.build_geometry import build_geometry

    out_dir = args.output_dir or ((args.root_dir or REPO_ROOT) / "outputs")
    try:
        geo = build_geometry(Path(out_dir))
        print(f"Map shapes: {geo.get('with_shape')} of {geo.get('city_municipality_lgus')} cities/municipalities; "
              f"{geo['region_shapes']} regions")
    except FileNotFoundError as exc:
        print(f"Map geometry skipped: {exc}")


if __name__ == "__main__":
    main()
