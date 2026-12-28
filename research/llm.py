"""The only AI these jobs use: free models on OpenRouter (owner, 28 Dec 2026: nothing on the Claude plan).

The free tier allows 50 requests a day for the whole account, shared by every job and every repo. So instead of an agent
that takes hundreds of small turns, each job makes a few BIG requests:
  ask(prompt, role, images)   one request; up to 3 models are tried inside it, failed tries are not counted
  ask_json(...)               the same, the reply read as JSON
  work(task, folder, ...)     the whole job in one request: every file it needs goes in, every file it writes comes back
                              in full; the free checks (score, cues, engine gates) run after it, and only a failed check
                              costs one more request (`rounds`)
  research(task)              one request for search queries; Wikipedia is then read for free and the notes go into the job

Environment: OPENROUTER_API_KEY (the GitHub secret). Optional: LLM_RESERVE = free requests this job must leave for the
others (it stops when fewer remain); LLM_CODE / LLM_WRITE / LLM_VISION / LLM_REASON = comma-separated model ids that
replace a role's list (set them as repo Variables). Stdlib only, so every venv can import it. Never prints the key.
"""
import base64, json, os, re, subprocess, sys, time, urllib.error, urllib.parse, urllib.request
from pathlib import Path

API = "https://openrouter.ai/api/v1"
# Free models, best first. Checked live on 28 Dec 2026; the free list changes, so every role ends with OpenRouter's own
# free router, which picks any free model that can do the job. Three are tried per request.
ROLES = {
    "code": ["z-ai/glm-5.3:free", "~z-ai/glm-latest:free", "prime-intellect/intellect-4:free",
             "nvidia/nemotron-3-ultra-550b-a55b:free", "nvidia/nemotron-3.5-super-vl:free", "recursive/flint-v1.1:free",
             "openrouter/free"],
    "write": ["z-ai/glm-5.3:free", "nvidia/nemotron-3-ultra-550b-a55b:free", "prime-intellect/intellect-4:free",
              "nvidia/nemotron-3.5-super-vl:free", "google/gemma-4-31b-it:free", "particle-ai/particle-1:free",
              "openrouter/free"],
    "vision": ["nvidia/nemotron-3.5-super-vl:free", "google/gemma-4-31b-it:free", "google/gemma-4-26b-a4b-it:free",
               "nvidia/nemotron-3-nano-omni-30b-a3b-reasoning:free", "particle-ai/particle-1:free", "openrouter/free"],
    "reason": ["nvidia/nemotron-3-ultra-550b-a55b:free", "z-ai/glm-5.3:free", "prime-intellect/intellect-4:free",
               "nvidia/nemotron-3.5-super-vl:free", "recursive/flint-v1.1:free", "openrouter/free"],
}
MAX_TOKENS = {"code": 64000, "write": 32000, "vision": 8000, "reason": 16000}
UA = "free-llm-jobs/1.0"


class Unavailable(RuntimeError):
    """No free answer now: today's free requests are used up (or kept for other jobs), or no free model answered.
    Not the job's fault: the next run carries on."""


def log(m):
    print(f"[llm] {m}", flush=True)


def models(role):
    own = os.environ.get(f"LLM_{role.upper()}", "").strip()
    return [m.strip() for m in own.split(",") if m.strip()] if own else list(ROLES[role])


def _key():
    k = os.environ.get("OPENROUTER_API_KEY", "").strip()
    if not k:
        raise Unavailable("no OPENROUTER_API_KEY: add it as a GitHub secret (or to the project's .env)")
    return k


def _http(path, body=None, timeout=900):
    req = urllib.request.Request(API + path, data=json.dumps(body).encode() if body is not None else None,
                                 headers={"Authorization": f"Bearer {_key()}", "Content-Type": "application/json",
                                          "X-Title": UA})
    try:
        with urllib.request.urlopen(req, timeout=timeout) as r:
            return r.status, json.load(r)
    except urllib.error.HTTPError as e:
        try:
            return e.code, json.loads(e.read().decode("utf-8", "replace"))
        except ValueError:
            return e.code, {"error": {"message": str(e)}}
    except (urllib.error.URLError, TimeoutError, OSError) as e:
        return 599, {"error": {"message": f"network: {e}"}}


def remaining():
    """Free requests left today (UTC day) for the whole account, or None when OpenRouter does not say. Free to ask."""
    code, d = _http("/key", timeout=60)
    try:
        return int(d["data"]["free_model_daily_requests"]["remaining"]) if code == 200 else None
    except (KeyError, TypeError, ValueError):
        return None


def _guard():
    keep = int(os.environ.get("LLM_RESERVE", "0") or 0)
    left = remaining()
    if left is not None and left <= keep:
        raise Unavailable(f"{left} free requests left today and this job keeps {keep} for the others; "
                          f"they return at 00:00 UTC")


def _err(d):
    e = d.get("error") or {}
    raw = ((e.get("metadata") or {}).get("raw") or "") if isinstance(e, dict) else ""
    return f"{e.get('message', '') if isinstance(e, dict) else e} {raw}".strip()


def _image(p):
    p = Path(p); kind = "png" if p.suffix.lower() == ".png" else "jpeg"
    return {"type": "image_url", "image_url": {"url": f"data:image/{kind};base64," + base64.b64encode(p.read_bytes()).decode()}}


def ask(prompt, role="write", images=(), max_tokens=None, system=None):
    """One request (3 models tried inside it); if every model of every group is busy, waits and goes round again.
    Requests that fail are not counted by OpenRouter, so going round costs nothing."""
    _guard()
    content = [{"type": "text", "text": prompt}, *map(_image, images)] if images else prompt
    msgs = ([{"role": "system", "content": system}] if system else []) + [{"role": "user", "content": content}]
    chain = models(role); groups = [chain[i:i + 3] for i in range(0, len(chain), 3)]
    want, last = max_tokens or MAX_TOKENS[role], "nothing tried"
    for rnd in range(4):
        for g in groups:
            mt = want
            for _ in range(3):
                code, d = _http("/chat/completions", {"models": g, "messages": msgs, "max_tokens": mt})
                err = _err(d) if code != 200 else ""
                if code == 400 and re.search(r"max_tokens|maximum|context length|too (long|large)", err, re.I) and mt > 4000:
                    mt //= 2; continue   # this model allows less output: ask again smaller (a 400 costs nothing)
                break
            if code == 200:
                ch = (d.get("choices") or [{}])[0]; text = ((ch.get("message") or {}).get("content") or "").strip()
                u = d.get("usage") or {}
                log(f"{role}: answered by {d.get('model')} ({u.get('prompt_tokens', '?')} in, {u.get('completion_tokens', '?')} out, "
                    f"{ch.get('finish_reason')})")
                if text:
                    return text if ch.get("finish_reason") != "length" else text + "\n<<<CUT>>>"
                last = f"{d.get('model')} gave an empty answer ({ch.get('finish_reason')})"; continue
            if code == 429 and re.search(r"per.?day|daily|free-models-per", err, re.I):
                raise Unavailable("today's free requests are used up; they return at 00:00 UTC")
            if code in (401, 402):
                raise Unavailable(f"OpenRouter refused the key ({code}): {err[:200]}")
            last = f"{code} from {', '.join(g)}: {err[:200]}"
            log(f"{role}: no answer from {', '.join(g)} ({code})")
        if rnd < 3:
            time.sleep(45 * (rnd + 1))
    raise Unavailable(f"no free model answered ({last})")


def parse_json(text):
    t = re.sub(r"^```(?:json)?\s*|\s*```$", "", text.replace("<<<CUT>>>", "").strip(), flags=re.M)
    for a, b in (("{", "}"), ("[", "]")):
        i, j = t.find(a), t.rfind(b)
        if i != -1 and j > i:
            try:
                return json.loads(t[i:j + 1])
            except ValueError:
                pass
    raise ValueError(f"the answer is not JSON: {text[:300]}")


def ask_json(prompt, role="write", images=(), max_tokens=None):
    return parse_json(ask(prompt + "\n\nAnswer with the JSON only, no other text.", role, images, max_tokens))


# ---------------------------------------------------------------- research: Wikipedia, read for free
def _wiki(q, n=2):
    base = "https://en.wikipedia.org/w/api.php?"
    get = lambda p: json.load(urllib.request.urlopen(urllib.request.Request(base + urllib.parse.urlencode({**p, "format": "json"}),
                                                                           headers={"User-Agent": UA}), timeout=60))
    try:
        hits = get({"action": "query", "list": "search", "srsearch": q, "srlimit": n})["query"]["search"]
        out = []
        for h in hits:
            pages = get({"action": "query", "prop": "extracts", "explaintext": 1, "titles": h["title"]})["query"]["pages"]
            text = next(iter(pages.values())).get("extract", "")
            out.append((h["title"], text[:7000]))
        return out
    except Exception as e:  # noqa: BLE001
        log(f"wikipedia '{q}': {e}")
        return []


def research(task, n=6):
    """One request for the searches that would check this task's facts, then Wikipedia (free) for each."""
    try:
        q = ask_json("Before doing the task below, you may look things up. List up to "
                     f"{n} short English web searches whose answers would let you do it with checked facts, numbers and "
                     'dates. JSON: {"queries": ["...", "..."]}\n\nTHE TASK:\n' + task[:14000], "write", max_tokens=1500)
        queries = [str(x) for x in (q.get("queries") or [])][:n]
    except (ValueError, AttributeError):
        queries = []
    seen, notes = set(), []
    for qq in queries:
        for title, text in _wiki(qq):
            if title not in seen and text:
                seen.add(title)
                notes.append(f"## {title} (https://en.wikipedia.org/wiki/{urllib.parse.quote(title.replace(' ', '_'))})\n{text}")
    log(f"research: {len(queries)} searches, {len(notes)} Wikipedia articles")
    return ("WEB NOTES (Wikipedia, read just now; use them to check every fact, number and date):\n\n" + "\n\n".join(notes))[:60000] if notes else ""


# ---------------------------------------------------------------- work: a whole job in one request
SKIP = {"node_modules", ".git", "out", "dist", "__pycache__", ".venv", "venv", ".next", "build", ".cache"}
TEXT = {".md", ".ts", ".tsx", ".js", ".mjs", ".cjs", ".json", ".py", ".txt", ".yml", ".yaml", ".css", ".html", ".sh", ".csv", ".toml", ".ini", ".srt", ".ass"}
PREFACE = """HOW YOU WORK IN THIS RUN
You have no tools: you cannot run commands, search, open files or look at renders. Everything you need from the project
is copied below (FILES FROM THE PROJECT), together with web notes where facts matter. Where the task tells you to read a
file, use its copy below; where it tells you to run a check or look at frames, those checks run automatically after you
answer and any failure comes back to you. Plan the whole job first, then do ALL of it in this one answer, to the
quality bar: there is no second look around.

HOW TO ANSWER
Write every file you create or change IN FULL (never a diff, never "unchanged parts here"), each as:
<<<FILE path/relative/to/the/working/folder>>>
the whole file
<<<END>>>
Only files inside the working folder can be written. End with one line: SUMMARY: what you did, or what is missing.
"""


def _within(p, root):
    try:
        p.resolve().relative_to(root.resolve()); return True
    except ValueError:
        return False


def _find(name, cwd, limit=40000):
    n = 0
    for dp, dns, fns in os.walk(cwd):
        dns[:] = [d for d in dns if d not in SKIP]
        if name in fns:
            return Path(dp) / name
        n += len(fns)
        if n > limit:
            return None
    return None


def _resolve(word, cwd):
    w = word.strip("'\"`,;:()[]").rstrip(".")
    if not w or re.search(r"[{}<>*$|]", w) or w.startswith(("http", "-")) or len(w) > 200:
        return None
    tries = [w, w[5:] if w.startswith("code/") else None, w[3:] if w.startswith("../") else None]
    for t in filter(None, tries):
        for base in (cwd, cwd.parent):
            p = base / t
            if p.exists() and _within(p, cwd.parent):
                return p
    if "/" not in w and "." in w:
        return _find(w, cwd)
    return None


def gather(task, cwd, also=(), cap=None):
    """The project files the task names (in `backticks` or as paths), whole folders included, within a size budget."""
    cap = cap or int(os.environ.get("LLM_MAX_CONTEXT", "550000"))
    words = []
    for tok in re.findall(r"`([^`\n]{1,300})`", task) + re.findall(r"(?<![\w/])(?:\.\./|code/)?[\w.-]+(?:/[\w.-]+)+/?", task):
        words += tok.split()
    paths, seen = [Path(a) for a in also], set()
    for w in words:
        p = _resolve(w, cwd)
        if p:
            paths.append(p)
    files, listed = [], []
    for p in paths:
        p = p if p.is_absolute() else cwd / p
        if not p.exists():
            continue
        if p.is_dir():
            for dp, dns, fns in os.walk(p):
                dns[:] = sorted(d for d in dns if d not in SKIP)
                if Path(dp).relative_to(p).parts.__len__() > 3:
                    continue
                for f in sorted(fns):
                    files.append(Path(dp) / f)
        else:
            files.append(p)
    out, size = [], 0
    for f in files:
        k = str(f.resolve())
        if k in seen:
            continue
        seen.add(k)
        rel = os.path.relpath(f, cwd).replace("\\", "/")
        big = f.stat().st_size > 150000
        if f.suffix.lower() not in TEXT or big or size > cap:
            listed.append(rel + (" (large)" if big and f.suffix.lower() in TEXT else "")); continue
        t = f.read_text(encoding="utf-8", errors="replace")
        size += len(t); out.append(f"----- BEGIN {rel} -----\n{t}\n----- END {rel} -----")
    if listed:
        out.append("OTHER FILES THAT EXIST (names only): " + ", ".join(listed[:400]))
    return "\n\n".join(out)


def tree(cwd, depth=2):
    lines = []
    for dp, dns, fns in os.walk(cwd):
        rel = Path(dp).relative_to(cwd)
        dns[:] = sorted(d for d in dns if d not in SKIP and not d.startswith("."))
        if len(rel.parts) >= depth:
            dns[:] = []
        lines.append(f"{rel.as_posix() or '.'}/: " + ", ".join(sorted(fns)[:30]) + (" ..." if len(fns) > 30 else ""))
        if len(lines) > 150:
            break
    return "\n".join(lines)


BLOCK = re.compile(r"<<<FILE\s+(.+?)>>>\r?\n(.*?)\r?\n<<<END>>>", re.S)


def apply(text, cwd):
    """Write the files of an answer. Inside the working folder only; never .git, .github, node_modules or .env files."""
    done = []
    for rel, body in BLOCK.findall(text):
        rel = rel.strip().strip("`'\"")
        rel = rel[2:] if rel.startswith("./") else rel
        rel = rel[5:] if rel.startswith("code/") and not (cwd / rel).parent.exists() else rel
        p = (cwd / rel)
        if not _within(p, cwd) or {".git", ".github", "node_modules"} & set(Path(rel).parts) or Path(rel).name.startswith(".env"):
            log(f"refused to write {rel}"); continue
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(body + ("\n" if not body.endswith("\n") else ""), encoding="utf-8", newline="\n")
        done.append(rel)
    return done


def _check(check, cwd):
    if callable(check):
        return check()
    p = subprocess.run([str(c) for c in check], cwd=cwd, capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=1800)
    return p.returncode == 0, (p.stdout + p.stderr)[-8000:]


def work(task, cwd, role="code", research_first=False, check=None, rounds=1, also=()):
    """The whole job in as few requests as possible: 1 (+1 for research) (+1 per failed check, at most `rounds`)."""
    cwd = Path(cwd).resolve()
    notes = research(task) if research_first else ""
    written, feedback, summary = [], "", ""
    for r in range(rounds + 1):
        ctx = gather(task, cwd, also=[*also, *(cwd / w for w in written)])
        prompt = (f"{PREFACE}\nWORKING FOLDER: {cwd.name}\nFOLDER MAP:\n{tree(cwd)}\n\nTHE TASK:\n{task}\n\n{feedback}"
                  f"{notes}\n\nFILES FROM THE PROJECT:\n{ctx}")
        text = ask(prompt, role)
        if text.endswith("<<<CUT>>>"):   # the answer ran out of room: one more request for the files that are missing
            got = apply(text, cwd); written += got
            more = ask(prompt + f"\n\nYOUR ANSWER WAS CUT OFF. You already wrote, and they are saved: {', '.join(got) or 'nothing'}. "
                       "Now write only the files you had not finished or not started, in full, in the same format.", role)
            text += "\n" + more
        got = apply(text, cwd); written += [g for g in got if g not in written]
        m = re.findall(r"SUMMARY:\s*(.+)", text); summary = (m[-1] if m else text[-300:]).strip()
        log(f"wrote {len(got)} file(s): {', '.join(got)[:300]} | {summary[:200]}")
        if not check:
            break
        ok, out = _check(check, cwd)
        if ok:
            log("check passed"); break
        log(f"check failed (round {r + 1}): {out[-400:]}")
        if r == rounds:
            break
        feedback = ("YOUR LAST ANSWER IS SAVED (its files are in FILES FROM THE PROJECT below), BUT THE CHECK FAILED. "
                    f"Fix the cause; write every file you change in full.\nCHECK OUTPUT:\n{out}\n\n")
    return summary


if __name__ == "__main__":   # python llm.py  -> how many free requests are left today
    print(f"free requests left today: {remaining()}")
    sys.exit(0)
