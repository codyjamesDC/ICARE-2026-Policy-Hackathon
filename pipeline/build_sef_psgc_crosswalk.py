"""Build the SEF -> PSGC crosswalk (one official 10-digit PSGC code per SEF LGU name).

The SEF panel identifies LGUs by name only. This script assigns each unique
(province, LGU name, LGU type) in the SEF panel an official PSGC code so it can be
joined to PSA poverty (SAE) and population data by code, not by name.

Matching order (first rule that applies wins):
  1. Reviewed name-fix table      data/External/sef_psgc_name_fixes.csv (human-checked)
  2. Automatic match              official PSGC name or a listed old name, within
                                  the same province (province names resolved through
                                  data/External/sef_psgc_province_fixes.csv where needed)
  3. Otherwise UNRESOLVED         listed in data/External/sef_psgc_review_queue.csv with
                                  suggested candidates, for a person to decide

Outputs:
  data/External/sef_psgc_crosswalk.csv     one row per SEF (province, LGU name, LGU type)
  data/External/sef_psgc_review_queue.csv  only written while unresolved names remain

Validation (the script exits with an error if any check fails):
  * every fix-table code exists in the PSGC file
  * no PSGC code is claimed by two different SEF names in the same fiscal year
  * the crosswalk has exactly one row per SEF key

Run from the repository root:  python3 pipeline/build_sef_psgc_crosswalk.py
"""
import csv
import difflib
import re
import sys
import unicodedata
from collections import defaultdict
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parent))
from xlsx_reader import read_sheet  # noqa: E402

ROOT = Path(__file__).resolve().parent.parent
DATA = ROOT / "data"
EXT = DATA / "External"  # team-added supplemental sources and derived crosswalk files
SEF_CSV = DATA / "LGF" / "SEF" / "lgu_sef_2009_2025.csv"
PSGC_XLSX = EXT / "PSGC-3Q-2026-Publication-Datafile.xlsx"
PROVINCE_FIXES = EXT / "sef_psgc_province_fixes.csv"
NAME_FIXES = EXT / "sef_psgc_name_fixes.csv"
OUT_CROSSWALK = EXT / "sef_psgc_crosswalk.csv"
OUT_REVIEW = EXT / "sef_psgc_review_queue.csv"

TYPE_TO_LEVEL = {"City": "City", "Municipality": "Mun", "Province": "Prov"}


# ---------------------------------------------------------------- normalisation
def clean(name: str) -> str:
    """Strip PSGC footnote markers such as 'City of Lucenaa/' and extra spaces."""
    name = re.sub(r"[a-z]/\s*$", "", name.strip())
    return re.sub(r"\s+", " ", name).strip()


def norm(name: str) -> str:
    """Comparison key for LGU names. Never used to compare a province with a city."""
    s = unicodedata.normalize("NFKD", clean(name)).encode("ascii", "ignore").decode().lower()
    s = re.sub(r"\s+", " ", re.sub(r"\(.*?\)", " ", s)).strip()  # drop parenthetical old names
    s = re.sub(r"^(science )?city of |^municipality of ", "", s)
    s = re.sub(r" city$", "", s)
    for short, full in (("sto.", "santo"), ("sta.", "santa"), ("gen.", "general"),
                        ("pres.", "president"), ("dr.", "doctor")):
        s = s.replace(short, full)
    return re.sub(r"[^a-z0-9]", "", s)


# ---------------------------------------------------------------- inputs
def load_psgc():
    rows = read_sheet(str(PSGC_XLSX), "PSGC")
    header = [h.strip() for h in rows[0]]
    col = {name: header.index(name) for name in
           ("10-digit PSGC", "Name", "Correspondence Code", "Geographic Level", "Old names", "City Class")}
    units = {}
    for r in rows[1:]:
        r = r + [""] * (len(header) - len(r))
        code = r[col["10-digit PSGC"]].strip()
        level = r[col["Geographic Level"]].strip()
        if re.fullmatch(r"\d{10}", code) and level in ("Prov", "City", "Mun"):
            units[code] = {
                "psgc10": code,
                "name": clean(r[col["Name"]]),
                "level": level,
                "city_class": r[col["City Class"]].strip(),
                "old_names": [clean(x) for x in re.split(r"[,;]", r[col["Old names"]]) if x.strip()],
                "prov5": code[:5],
            }
    provinces = {u["prov5"]: u for u in units.values() if u["level"] == "Prov"}
    for u in units.values():  # HUCs, NCR cities and Isabela City have no parent province row
        u["has_province"] = u["prov5"] in provinces
    return units, provinces


def load_sef_keys():
    """Unique (province, LGU name, LGU type) with the fiscal years each appears in."""
    years = defaultdict(set)
    with open(SEF_CSV, newline="", encoding="utf-8") as f:
        for r in csv.DictReader(f):
            if r["source_sheet"] == "Income":
                years[(r["Province"].strip(), r["LGU Name"].strip(), r["LGU Type"].strip())].add(int(r["fiscal_year"]))
    return years


def read_csv(path):
    if not path.exists():
        return []
    with open(path, newline="", encoding="utf-8") as f:
        return [r for r in csv.DictReader(f) if any(v.strip() for v in r.values() if v)]


# ---------------------------------------------------------------- matching
def build_alias_index(units):
    index = defaultdict(list)  # norm(name) -> [(unit, via_old_name)]
    for u in units.values():
        if u["level"] == "Prov":
            continue
        index[norm(u["name"])].append((u, False))
        for old in u["old_names"]:
            if norm(old) != norm(u["name"]):
                index[norm(old)].append((u, True))
    return index


def resolve_provinces(sef_province, provinces, province_fixes):
    """Return the set of PSGC 5-digit province prefixes an SEF province name refers to."""
    if sef_province in province_fixes:
        names = [n.strip() for n in province_fixes[sef_province].split(";") if n.strip()]
    else:
        names = [sef_province]
    wanted = {norm(n) for n in names}
    return {p5 for p5, u in provinces.items() if norm(u["name"]) in wanted}


def auto_match(key, prov_codes, alias_index, provinces):
    sef_province, name, lgu_type = key
    if lgu_type == "Province":
        hits = [provinces[p5] for p5 in prov_codes]
        return (hits[0], "auto_province") if len(hits) == 1 else (None, None)

    candidates = alias_index.get(norm(name), [])
    in_prov = [(u, old) for u, old in candidates if u["has_province"] and u["prov5"] in prov_codes]
    if not in_prov and (lgu_type == "City" or not prov_codes):
        # HUCs, NCR LGUs and Isabela City have no parent province in PSGC
        in_prov = [(u, old) for u, old in candidates if not u["has_province"]]
    if len(in_prov) > 1:  # a current official name beats someone else's old name (e.g. Maguing)
        current = [(u, old) for u, old in in_prov if not old]
        in_prov = current or in_prov
    if len(in_prov) > 1:  # break ties on City vs Municipality
        same_type = [(u, old) for u, old in in_prov if u["level"] == TYPE_TO_LEVEL[lgu_type]]
        in_prov = same_type or in_prov
    unique = {u["psgc10"]: (u, old) for u, old in in_prov}
    if len(unique) == 1:
        u, old = next(iter(unique.values()))
        return u, ("auto_old_name" if old else "auto_name")
    return None, None


def suggest(key, prov_codes, units, k=3):
    _, name, lgu_type = key
    pool = [u for u in units.values() if u["level"] != "Prov"
            and ((u["has_province"] and u["prov5"] in prov_codes) or not u["has_province"])]
    if lgu_type == "Province":
        pool = [u for u in units.values() if u["level"] == "Prov"]
    keyed = {}
    for u in pool:
        for nm in [u["name"]] + u["old_names"]:
            keyed.setdefault(norm(nm), u)
    best = difflib.get_close_matches(norm(name), list(keyed), n=k, cutoff=0.5)
    return [f'{keyed[b]["psgc10"]} {keyed[b]["name"]} ({keyed[b]["level"]})' for b in best]


# ---------------------------------------------------------------- main
def main():
    units, provinces = load_psgc()
    sef = load_sef_keys()
    province_fixes = {r["sef_province"].strip(): r["psgc_provinces"] for r in read_csv(PROVINCE_FIXES)}
    name_fixes = {(r["sef_province"].strip(), r["sef_lgu_name"].strip(), r["sef_lgu_type"].strip()): r
                  for r in read_csv(NAME_FIXES)}
    alias_index = build_alias_index(units)
    errors = []

    for fk, fr in name_fixes.items():
        code = fr["psgc10"].strip()
        if fr["action"].strip() == "map" and code not in units:
            errors.append(f"Fix table maps {fk} to unknown PSGC code {code!r}")
        if fk not in sef:
            print(f"WARNING: fix-table row {fk} does not occur in the SEF data (stale row?)")

    out, review = [], []
    for key in sorted(sef):
        prov_codes = resolve_provinces(key[0], provinces, province_fixes)
        unit, method, note = None, None, ""
        if key in name_fixes:
            fr = name_fixes[key]
            if fr["action"].strip() == "exclude":
                method, note = "excluded", fr["reason"]
            else:
                unit, method, note = units.get(fr["psgc10"].strip()), "fix_table", fr["reason"]
        else:
            unit, method = auto_match(key, prov_codes, alias_index, provinces)
            if unit is None:
                method = "UNRESOLVED"
                review.append({"sef_province": key[0], "sef_lgu_name": key[1], "sef_lgu_type": key[2],
                               "years": f"{min(sef[key])}-{max(sef[key])}",
                               "suggestions": " | ".join(suggest(key, prov_codes, units))})
        ys = sorted(sef[key])
        out.append({
            "sef_province": key[0], "sef_lgu_name": key[1], "sef_lgu_type": key[2],
            "first_year": ys[0], "last_year": ys[-1], "n_years": len(ys),
            "psgc10": unit["psgc10"] if unit else "",
            "psgc_name": unit["name"] if unit else "",
            "psgc_level": unit["level"] if unit else "",
            "city_class": unit["city_class"] if unit else "",
            "match_method": method, "note": note,
        })

    # A PSGC code may be shared by two SEF names only if they never appear in the same year
    # (e.g. 'Baliuag' as a Municipality before 2022 and as a City afterwards).
    by_code_year = defaultdict(list)
    for row in out:
        if row["psgc10"]:
            for y in sef[(row["sef_province"], row["sef_lgu_name"], row["sef_lgu_type"])]:
                by_code_year[(row["psgc10"], y)].append(row["sef_lgu_name"])
    for (code, y), names in sorted(by_code_year.items()):
        if len(names) > 1:
            errors.append(f"PSGC {code} claimed by {names} in {y}")
    if len(out) != len(sef):
        errors.append(f"Crosswalk has {len(out)} rows but SEF has {len(sef)} keys")

    fields = list(out[0].keys())
    with open(OUT_CROSSWALK, "w", newline="", encoding="utf-8") as f:
        w = csv.DictWriter(f, fieldnames=fields)
        w.writeheader()
        w.writerows(out)
    if review:
        with open(OUT_REVIEW, "w", newline="", encoding="utf-8") as f:
            w = csv.DictWriter(f, fieldnames=list(review[0].keys()))
            w.writeheader()
            w.writerows(review)
    elif OUT_REVIEW.exists():
        OUT_REVIEW.unlink()

    counts = defaultdict(int)
    for row in out:
        counts[row["match_method"]] += 1
    print(f"SEF keys: {len(out)}  ->  " + ", ".join(f"{k}: {v}" for k, v in sorted(counts.items())))
    for y in (2018, 2021, 2023):
        rows = [r for r in out if y in sef[(r["sef_province"], r["sef_lgu_name"], r["sef_lgu_type"])]]
        print(f"  {y}: {len(rows)} LGUs, {sum(1 for r in rows if r['psgc10'])} with a PSGC code, "
              f"{sum(1 for r in rows if r['match_method'] == 'excluded')} excluded, "
              f"{sum(1 for r in rows if r['match_method'] == 'UNRESOLVED')} unresolved")
    print(f"Wrote {OUT_CROSSWALK.relative_to(ROOT)}"
          + (f" and {OUT_REVIEW.relative_to(ROOT)} ({len(review)} to review)" if review else ""))
    if errors:
        print("\nVALIDATION FAILED:")
        for e in errors:
            print("  -", e)
        sys.exit(1)
    print("Validation passed.")


if __name__ == "__main__":
    main()
