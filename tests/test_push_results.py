"""Saving a job's results (scripts/push_results.py), against real git repositories."""

from __future__ import annotations

import re
import subprocess
import sys
from pathlib import Path

import pytest

ROOT = Path(__file__).resolve().parent.parent
sys.path.insert(0, str(ROOT / "scripts"))

import push_results as pr  # noqa: E402

WORKFLOWS = ROOT / ".github" / "workflows"
SAVING = ("research.yml", "fno-research.yml", "paper-books.yml", "momentum-paper.yml")


def git(cwd: Path, *args: str) -> str:
    done = subprocess.run(["git", "-c", "user.name=t", "-c", "user.email=t@example.com", *args],
                          cwd=cwd, capture_output=True, text=True)
    assert done.returncode == 0, done.stderr
    return done.stdout


def commit(repo: Path, name: str, text: str) -> None:
    (repo / name).write_text(text, encoding="utf-8")
    git(repo, "add", name)
    git(repo, "commit", "-q", "-m", f"{name}: {text}")


@pytest.fixture
def repos(tmp_path):
    """A remote with one commit, and two clones of it: this job's, and another's."""
    remote, mine, other = tmp_path / "remote.git", tmp_path / "mine", tmp_path / "other"
    git(tmp_path, "init", "-q", "--bare", "-b", "main", str(remote))
    git(tmp_path, "clone", "-q", str(remote), str(mine))
    git(mine, "checkout", "-q", "-B", "main")
    commit(mine, "book.json", "monday")
    git(mine, "push", "-q", "-u", "origin", "main")
    git(tmp_path, "clone", "-q", str(remote), str(other))
    return remote, mine, other


def test_results_land_on_top_of_another_jobs_push(repos):
    remote, mine, other = repos
    commit(other, "notes.md", "options")
    git(other, "push", "-q")
    commit(mine, "book.json", "tuesday")
    (mine / "notes.tmp").write_text("left behind", encoding="utf-8")
    assert pr.push(mine, sleep=lambda s: None)
    assert git(remote, "show", "main:book.json") == "tuesday"
    assert git(remote, "show", "main:notes.md") == "options"


def test_nothing_to_push_is_fine(repos):
    assert pr.push(repos[1], sleep=lambda s: None)


def test_a_conflict_is_reported_not_called_a_success(repos):
    """24 Dec 2026: the retry started from the old copy, so it clashed with its own first attempt."""
    remote, mine, other = repos
    commit(other, "book.json", "first attempt")
    git(other, "push", "-q")
    commit(mine, "book.json", "retry")
    assert not pr.push(mine, sleep=lambda s: None)
    assert git(remote, "show", "main:book.json") == "first attempt"
    assert "rebase" not in git(mine, "status")             # left as it was found


def test_a_retry_that_starts_from_the_newest_commit_saves(repos):
    """What `ref: github.ref_name` gives every run, retry or not."""
    remote, mine, other = repos
    commit(other, "book.json", "first attempt")
    git(other, "push", "-q")
    git(mine, "pull", "-q")
    commit(mine, "book.json", "retry")
    assert pr.push(mine, sleep=lambda s: None)
    assert git(remote, "show", "main:book.json") == "retry"


@pytest.mark.parametrize("name", SAVING)
def test_every_job_that_saves_starts_from_the_newest_commit_and_uses_this(name):
    text = (WORKFLOWS / name).read_text(encoding="utf-8")
    assert re.search(r"actions/checkout@v4\n\s+with:\n\s+ref: \$\{\{ github\.ref_name \}\}", text)
    assert "python scripts/push_results.py" in text and "git push" not in text


def test_no_other_workflow_pushes_by_itself():
    for path in WORKFLOWS.glob("*.yml"):
        assert "git push" not in path.read_text(encoding="utf-8"), path.name


def test_the_two_research_jobs_pin_the_same_claude():
    pins = {re.search(r"claude-code@(\S+)", (WORKFLOWS / n).read_text(encoding="utf-8"))[1]
            for n in ("research.yml", "fno-research.yml")}
    assert len(pins) == 1


def test_the_research_jobs_run_on_claude():
    """28 Dec 2026: a rule meant for the owner's other projects moved this one to free models."""
    for name in ("research.yml", "fno-research.yml"):
        text = (WORKFLOWS / name).read_text(encoding="utf-8")
        assert "CLAUDE_CODE_OAUTH_TOKEN: ${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}" in text, name
        assert "OPENROUTER" not in text, name
