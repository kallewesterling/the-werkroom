"""No cell in the CSV downloads may read as a spreadsheet formula.

The tables come from pages anyone can edit, and a cell that starts with =, +, - or @ is run as a
formula when the file is opened in Excel or Sheets. The data are not changed to prevent this (a
quote mark put before the text would be wrong data for everyone reading the file with code): this
test fails instead, so the refresh stops and the cell is looked at (an erratum, or an exception here).
"""
import csv
import re
from pathlib import Path

import pytest

CSV = Path(__file__).resolve().parents[1] / "web" / "downloads" / "csv"
NUMBER = re.compile(r"[+-]?(\d+\.?\d*|\.\d+)([eE][+-]?\d+)?")
# (file, column, value) looked at and kept: text that only looks like a formula
KNOWN: set[tuple[str, str, str]] = set()


def formula_like(v: str) -> bool:
    return bool(v) and v[0] in "=+-@\t\r" and not NUMBER.fullmatch(v)


def test_formula_like():
    assert all(formula_like(v) for v in ("=1+1", "@SUM(A1)", "+cmd|' /C calc'!A0", "-2+3", "\t=1"))
    assert not any(formula_like(v) for v in ("", "-0.9", "+1", "1e-5", "Call Me Maybe", "a=b", "10–2"))


@pytest.mark.skipif(not CSV.exists(), reason="no CSV downloads")
def test_no_formulas_in_the_csv_downloads():
    found = []
    for p in sorted(CSV.glob("*.csv")):
        with p.open(newline="", encoding="utf-8") as f:
            for row in csv.DictReader(f):
                found += [(p.name, k, v) for k, v in row.items() if isinstance(v, str) and formula_like(v) and (p.name, k, v) not in KNOWN]
    assert not found, f"cells that a spreadsheet would run as formulas: {found[:10]}"
