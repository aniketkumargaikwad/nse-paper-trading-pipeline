"""The risk-free rate for a date: an approximate yearly 91-day T-bill average."""

from __future__ import annotations

import warnings
from datetime import date
from functools import lru_cache
from pathlib import Path

import yaml

RATES_FILE = Path(__file__).with_name("rates.yaml")


@lru_cache(maxsize=1)
def _table() -> dict[int, float]:
    return {int(k): float(v) for k, v in yaml.safe_load(RATES_FILE.read_text(encoding="utf-8")).items()}


def risk_free(day: date) -> float:
    """The rate for `day`'s year. A year after the last one listed uses the last one.

    On 1 Jan 2027 the table ended at 2026 and the paper books stopped updating. The
    rate only discounts option prices (a point of error moves a 30-day option by under
    0.1%), so last year's figure is far better than no books. A year BEFORE the table,
    or missing inside it, is still refused: that is a mistake, not a new year.
    """
    table = _table()
    if day.year in table:
        return table[day.year]
    last = max(table)
    if day.year > last:
        warnings.warn(f"no risk-free rate for {day.year}; using {last}'s. Add it to {RATES_FILE.name}", stacklevel=2)
        return table[last]
    raise LookupError(f"no risk-free rate for {day.year}; add it to {RATES_FILE.name}")
