"""Minimal standard-library .xlsx reader.

Used so the pipeline can read PSA workbooks without requiring openpyxl.
Returns each sheet as a list of rows (lists of strings); empty cells are "".
"""
import re
import zipfile
import xml.etree.ElementTree as ET

_NS = {
    "m": "http://schemas.openxmlformats.org/spreadsheetml/2006/main",
    "r": "http://schemas.openxmlformats.org/officeDocument/2006/relationships",
}
_REL = "{http://schemas.openxmlformats.org/package/2006/relationships}Relationship"


def _col_index(cell_ref: str) -> int:
    n = 0
    for ch in re.match(r"[A-Z]+", cell_ref).group():
        n = n * 26 + ord(ch) - 64
    return n - 1


def read_sheet(path: str, sheet_name: str) -> list[list[str]]:
    """Return all rows of one sheet as lists of strings."""
    with zipfile.ZipFile(path) as z:
        shared = []
        if "xl/sharedStrings.xml" in z.namelist():
            root = ET.fromstring(z.read("xl/sharedStrings.xml"))
            for si in root.findall("m:si", _NS):
                shared.append("".join(t.text or "" for t in si.iter(f"{{{_NS['m']}}}t")))

        workbook = ET.fromstring(z.read("xl/workbook.xml"))
        rels = ET.fromstring(z.read("xl/_rels/workbook.xml.rels"))
        targets = {r.get("Id"): r.get("Target") for r in rels.iter(_REL)}
        target = None
        for sheet in workbook.find("m:sheets", _NS):
            if sheet.get("name") == sheet_name:
                target = targets[sheet.get(f"{{{_NS['r']}}}id")].lstrip("/")
                target = target if target.startswith("xl/") else "xl/" + target
        if target is None:
            raise KeyError(f"Sheet {sheet_name!r} not found in {path}")

        rows = []
        for row in ET.fromstring(z.read(target)).iter(f"{{{_NS['m']}}}row"):
            cells = {}
            for c in row.findall("m:c", _NS):
                kind, v = c.get("t"), c.find("m:v", _NS)
                if kind == "s" and v is not None:
                    value = shared[int(v.text)]
                elif kind == "inlineStr":
                    value = "".join(t.text or "" for t in c.iter(f"{{{_NS['m']}}}t"))
                else:
                    value = v.text if v is not None else ""
                cells[_col_index(c.get("r"))] = value
            if cells:
                rows.append([cells.get(i, "") for i in range(max(cells) + 1)])
        return rows
