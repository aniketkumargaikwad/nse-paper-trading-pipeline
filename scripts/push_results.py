"""Push a scheduled job's committed results, on top of whatever main has gained since.

    python scripts/push_results.py

WHY THIS EXISTS
---------------
On 24 Dec 2026 the retried paper-books job recomputed every account and then
lost the lot: the retry had started from the old copy of the repository, so
its commit conflicted with the one its own first attempt had pushed. The
workflows now check out the branch's newest commit, retry or not. What is
left is another job pushing in the minutes between, which this handles by
rebasing and trying again.

The research jobs were worse off: `git push || echo "nothing to push"` called
every rejected push a success, so a day's notes could vanish in a green run.
A push that cannot be made now fails the job, and the alert step says so.

Standard library only, like the other scripts the workflows lean on.
"""

from __future__ import annotations

import subprocess
import sys
import time
from collections.abc import Callable
from pathlib import Path

ATTEMPTS = 5
PAUSE_SECONDS = 5


def _git(*args: str, cwd: Path | None = None) -> subprocess.CompletedProcess[str]:
    return subprocess.run(["git", *args], cwd=cwd, capture_output=True, text=True, encoding="utf-8")


def push(cwd: Path | None = None, *, sleep: Callable[[float], None] = time.sleep) -> bool:
    """True when the branch's commits are on the remote (or there were none to push)."""
    said = ""
    for attempt in range(1, ATTEMPTS + 1):
        # A runner has no git identity, and a rebase rewrites the job's own commit.
        # --autostash: the job may leave tracked files changed that it does not commit.
        pulled = _git("-c", "user.name=research loop", "-c", "user.email=noreply@anthropic.com",
                      "pull", "--rebase", "--autostash", "-q", cwd=cwd)
        if pulled.returncode != 0:
            # A conflict does not heal by waiting. Leave the tree as it was found.
            _git("rebase", "--abort", cwd=cwd)
            said = pulled.stderr.strip() or pulled.stdout.strip()
        else:
            pushed = _git("push", "-q", cwd=cwd)
            if pushed.returncode == 0:
                return True
            said = pushed.stderr.strip()
        print(f"push attempt {attempt}/{ATTEMPTS} failed: {said[:500]}", file=sys.stderr)
        if attempt < ATTEMPTS:
            sleep(PAUSE_SECONDS * attempt)
    return False


def main() -> int:
    if push():
        print("results are on GitHub")
        return 0
    print("ERROR: the results were computed but could NOT be saved to GitHub", file=sys.stderr)
    return 1


if __name__ == "__main__":
    raise SystemExit(main())
