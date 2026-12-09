"""Phase 3 API tests (PRD v1.2 §9, ROADMAP Phase 3).

Requires the published outputs: run ``.venv/bin/python -m pipeline.build_sefwatch`` first.
"""
from __future__ import annotations

import time
from pathlib import Path

import pandas as pd
import pytest

OUTPUTS = Path(__file__).resolve().parent.parent / "outputs"
pytestmark = pytest.mark.skipif(
    not (OUTPUTS / "risk_results.parquet").exists() or not (OUTPUTS / "regional_context.parquet").exists(),
    reason="pipeline outputs not built",
)

from fastapi.testclient import TestClient  # noqa: E402

from api import engine  # noqa: E402
from api.main import app  # noqa: E402
from sefwatch.core import compute_window_metrics  # noqa: E402

CONTEXT_KEYS = {"level", "periods", "setting", "data_version", "rule_version", "disclaimer"}
FORBIDDEN = ("utilization", "idle", "unspent budget", "corrupt", "misuse")


@pytest.fixture(scope="module")
def client():
    with TestClient(app) as c:
        yield c


ENDPOINTS = [
    "/api/meta",
    "/api/risk",
    "/api/typology",
    "/api/map/lgu?layer=risk",
    "/api/map/region?layer=need_gap",
    "/api/place/0501721000",
    "/api/regions",
    "/api/regions/18",
    "/api/actions",
    "/api/coverage",
]


@pytest.mark.parametrize("url", ENDPOINTS)
def test_endpoints_ok_and_fast(client, url):
    client.get(url)  # warm
    t0 = time.perf_counter()
    r = client.get(url)
    assert r.status_code == 200, r.text
    assert time.perf_counter() - t0 < 1.0


@pytest.mark.parametrize("url", [u for u in ENDPOINTS if u not in ("/api/meta",)])
def test_every_response_carries_context(client, url):
    ctx = client.get(url).json()["context"]
    assert {"level", "periods", "data_version", "rule_version", "disclaimer"} <= set(ctx)
    assert ctx["disclaimer"] == "Associations and flags do not establish inefficiency or wrongdoing."
    if url != "/api/coverage":
        assert CONTEXT_KEYS <= set(ctx)
        assert {"weights", "T", "K", "window"} <= set(ctx["setting"])


def test_default_matches_published_pipeline_outputs(client):
    pub = pd.read_parquet(OUTPUTS / "risk_results.parquet")
    rows = client.get("/api/risk", params={"level": "all", "limit": 2000}).json()["rows"]
    api = pd.DataFrame(rows)
    m = pub[["psgc10", "risk", "action_group"]].merge(api[["psgc10", "risk", "action_group"]], on="psgc10",
                                                      suffixes=("_pub", "_api"))
    assert len(m) == len(pub)
    assert (m["action_group_pub"] == m["action_group_api"]).all()
    assert ((m["risk_pub"] - m["risk_api"]).abs().fillna(0) < 1e-12).all()


def test_typology_counts_match_table(client):
    data = client.get("/api/typology", params={"per_group": 0}).json()
    total = sum(g["count"] for g in data["groups"])
    assert total == data["total"] == len(pd.read_parquet(OUTPUTS / "risk_results.parquet"))
    assert [g["group"] for g in data["groups"]] == engine.action_groups()


def test_weights_change_recomputes_in_python(client):
    base = client.get("/api/risk", params={"limit": 5}).json()
    alt = client.get("/api/risk", params={"limit": 5, "w_s": 0.1, "w_t": 0.7, "w_n": 0.1, "w_v": 0.1}).json()
    assert alt["context"]["setting"]["weights"]["T"] == 0.7
    assert [r["psgc10"] for r in base["rows"]] != [r["psgc10"] for r in alt["rows"]]


def test_threshold_shortcut_matches_core():
    st = engine.store()
    p = st.params
    annual, base = engine._window_base(2019, 2025)
    core = compute_window_metrics(annual, 2019, 2025, 0.5, 3, p["ratio_cap"], p["min_valid_years"],
                                  p["min_volatility_years"], peer_df=st.lgu_dim).set_index("psgc10")
    fast = engine.apply_threshold(base, annual, 2019, 2025, 0.5, 3).set_index("psgc10").reindex(core.index)
    assert (core["low_years"] == fast["low_years"]).all()
    assert (core["chronic"] == fast["chronic"]).all()


def test_place_profile_contents(client):
    d = client.get("/api/place/0501721000").json()
    assert d["header"]["action_group"] in engine.action_groups()
    assert {s["fiscal_year"] for s in d["series"]} >= set(range(2009, 2026)) - {2009}  # panel years present
    contrib = sum((d["components"][c]["contribution"] or 0) for c in "STNV")
    assert contrib == pytest.approx(d["header"]["risk"])
    assert d["need"] is not None and "need_gap" in d["need"]
    assert "never this LGU's own values" in d["regional_context"]["note"]


def test_province_government_profile_has_no_need_and_is_not_on_lgu_map(client):
    d = client.get("/api/place/1400100000").json()  # Abra province government
    assert d["header"]["lgu_type"] == "province_government"
    assert d["need"] is None
    values = client.get("/api/map/lgu", params={"layer": "risk"}).json()["values"]
    assert "1400100000" not in values


def test_regions_are_18_and_province_governments_separate(client):
    d = client.get("/api/regions").json()
    assert len(d["regions"]) == 18
    assert all("action_group_counts" in r for r in d["regions"])
    nir = client.get("/api/regions/18").json()
    assert all(r["lgu_type"] == "province_government" for r in nir["province_governments"])
    assert all(r["lgu_type"] != "province_government" for r in nir["top_lgus"])


def test_validation_errors(client):
    assert client.get("/api/place/9999999999").status_code == 404
    assert client.get("/api/risk", params={"start": 2022, "end": 2024}).status_code == 400
    assert client.get("/api/risk", params={"w_s": 0, "w_t": 0, "w_n": 0, "w_v": 0}).status_code == 400
    assert client.get("/api/map/lgu", params={"layer": "nope"}).status_code == 400


def test_wording_rules_in_api_text(client):
    texts = []
    meta = client.get("/api/meta").json()
    texts += [g["action"] for g in meta["action_groups"]] + list(meta["method"].values())[:-1]
    texts += [p["follow_up"] for p in client.get("/api/actions", params={"limit": 3000}).json()["prompts"]]
    blob = " ".join(map(str, texts)).lower()
    for word in FORBIDDEN:
        assert word not in blob, word


@pytest.mark.skipif(not (OUTPUTS / "geo_lgu.json").exists(), reason="map geometry not built")
def test_geo_endpoints_cover_every_city_and_municipality(client):
    lgu = client.get("/api/geo/lgu").json()
    reg = client.get("/api/geo/region").json()
    assert len(reg["features"]) == 18
    ids = {f["id"] for f in lgu["features"]}
    values = client.get("/api/map/lgu", params={"layer": "risk"}).json()["values"]
    assert set(values) <= ids  # every shaded LGU has a shape
    assert client.get("/api/geo/nope").status_code == 404


@pytest.mark.parametrize("window", [(2019, 2025), (2021, 2025), (2015, 2021)])
def test_unusual_years_agree_between_queue_and_profile(client, window):
    query = {"start": window[0], "end": window[1]}
    queue = client.get("/api/actions", params={**query, "rule": "unusual_year", "limit": 10000}).json()
    assert queue["total"] > 0
    for prompt in queue["prompts"][:25]:
        profile = client.get(f"/api/place/{prompt['psgc10']}", params=query).json()
        marked = {y["fiscal_year"] for y in profile["series"] if y["is_unusual_year"]}
        listed = {int(y) for y in profile["window_metrics"]["unusual_years"].split(",") if y}
        assert marked == listed
        assert marked and all(window[0] <= y <= window[1] for y in marked)
        assert all(abs(y["modified_z"]) > 3.5 for y in profile["series"] if y["is_unusual_year"])

