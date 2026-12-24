"""The day's wiring that can be checked without a sweep."""

from __future__ import annotations

import json
import sys
from datetime import date
from pathlib import Path

import pytest

sys.path.insert(0, str(Path(__file__).resolve().parent.parent))

from research.brain import BrainStopped  # noqa: E402
from research.run_day import (  # noqa: E402
    nothing_to_commit,
    write_fallback,
    write_run_id,
)


def test_the_run_id_is_written_for_the_next_step(tmp_path):
    target = tmp_path / "deep" / "run-id.txt"
    write_run_id(str(target), "abc-123")
    assert target.read_text(encoding="utf-8") == "abc-123"


def test_no_path_means_no_file(tmp_path):
    write_run_id("", "abc-123")
    assert list(tmp_path.iterdir()) == []


def test_a_run_that_stored_nothing_writes_nothing(tmp_path):
    target = tmp_path / "run-id.txt"
    write_run_id(str(target), None)
    assert not target.exists()


# --- a day the database would not take ---------------------------------------


def test_a_refused_write_leaves_the_whole_day_on_disk(tmp_path):
    target = tmp_path / "out" / "research-fallback.json"
    payload = {"run": {"status": "completed"}, "versions": [{"idea_no": 1}], "notes": []}
    write_fallback(str(target), payload)
    assert json.loads(target.read_text(encoding="utf-8")) == payload


def test_dates_survive_the_dump(tmp_path):
    """A payload full of dates must not fail to serialise on the way out."""
    target = tmp_path / "research-fallback.json"
    write_fallback(str(target), {"run": {"data_end": date(2026, 7, 31)}})
    assert "2026-07-31" in target.read_text(encoding="utf-8")


def test_no_fallback_path_means_no_file(tmp_path):
    write_fallback("", {"run": {}})
    assert list(tmp_path.iterdir()) == []


# --- the journal commit ------------------------------------------------------


def test_every_way_git_says_there_was_nothing_to_do_is_quiet():
    """Re-running a day leaves the note unchanged, which is not a problem."""
    clean = "\n".join(["On branch main", "nothing to commit, working tree clean"])
    untracked = "\n".join([
        "On branch main",
        "Untracked files:",
        "\tnotes.md",
        "nothing added to commit but untracked files present",
    ])
    for output in (clean, untracked, "no changes added to commit"):
        assert nothing_to_commit(output) is True


def test_a_real_commit_failure_is_not_mistaken_for_silence():
    assert nothing_to_commit("fatal: could not read Username for 'https://github.com'") is False
    assert nothing_to_commit("") is False


# --- waiting for Claude's allowance (18, 21 and 23 Dec 2026 were lost to it) ------------------

class LimitedClaude:
    """Raises each given error in turn, then answers."""

    def __init__(self, *errors):
        self.errors, self.asked = list(errors), 0

    def ask(self, prompt, schema, *, instruction=""):
        self.asked += 1
        if self.errors:
            raise self.errors.pop(0)
        return {"ok": True}


def _limit(hours):
    from datetime import datetime, timedelta, timezone

    from research.brain import UsageLimit
    at = None if hours is None else datetime.now(timezone.utc) + timedelta(hours=hours)
    return UsageLimit("You've hit your session limit", at)


def _asking(monkeypatch, claude):
    from research import run_day as rd
    slept = []
    monkeypatch.setattr(rd.time, "sleep", slept.append)
    return rd.OpusBrain(claude, [], echo=lambda *a, **k: None), slept


def test_a_limit_that_resets_soon_is_waited_for(monkeypatch):
    brain, slept = _asking(monkeypatch, LimitedClaude(_limit(3.1)))
    assert brain._ask("p", {}, "i") == {"ok": True}
    assert len(slept) == 1 and 3.1 * 3600 < slept[0] < 3.2 * 3600


@pytest.mark.parametrize("hours", [17, None])
def test_a_limit_too_far_off_or_undated_stops_the_day_at_once(monkeypatch, hours):
    claude = LimitedClaude(_limit(hours))
    brain, slept = _asking(monkeypatch, claude)
    with pytest.raises(BrainStopped):
        brain._ask("p", {}, "i")
    assert slept == [] and claude.asked == 1


def test_the_waits_of_one_day_share_one_ceiling(monkeypatch):
    brain, slept = _asking(monkeypatch, LimitedClaude(_limit(2), _limit(2)))
    with pytest.raises(BrainStopped):
        brain._ask("p", {}, "i")
    assert len(slept) == 1


def test_waiting_costs_no_attempt(monkeypatch):
    from research.brain import BrainError
    brain, _ = _asking(monkeypatch, LimitedClaude(BrainError("x"), _limit(0.1), BrainError("x")))
    assert brain._ask("p", {}, "i") == {"ok": True}
