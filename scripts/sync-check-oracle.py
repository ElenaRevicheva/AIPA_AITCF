"""Read-only: how each Oracle checkout compares with GitHub main, file by file (line endings ignored).
same      = identical to GitHub main
older     = an older GitHub version of the file (Oracle lags, deployed by named file)
oracle-only edit = this content was never on GitHub (lives in ONE place)
missing   = on GitHub main, not on disk here
untracked code = .py/.js/.ts/.cjs/.mjs/.sh not in git and not git-ignored (lives in ONE place)
Only `git fetch` is run (updates remote refs; the working tree is never touched).
Run by scripts/sync-check.sh (Elena, 6 Dec 2026: "live working products in their latest versions synced everywhere";
every session runs it before its closing message). Prints counts per checkout and ONLY the one-place-only CODE;
data files rewritten by cron jobs (reports, CSVs) are counted, not listed. KNOWN = checked leftovers no running bot
uses; they are reported as known, so a NEW one-place file stands out."""
import hashlib, os, subprocess, sys

def git(d, *a, inp=None):
    return subprocess.run(["git", "-C", d, *a], input=inp, capture_output=True).stdout

def blob(data):
    return hashlib.sha1(b"blob %d\0" % len(data) + data).hexdigest()

CODE = (".py", ".js", ".ts", ".cjs", ".mjs", ".sh")
SKIP = ("node_modules/", "venv/", ".venv/", "__pycache__/", "dist/")
KNOWN = {  # checked 6 Dec 2026: not imported or scheduled by any running bot
    "EspaLuzWhatsApp": {"check_subscribers.py", "whatsapp_mode_state.py"},
    "EspaLuzFamilybot": {"grant_manual_pf_payment.py"},
    "dragontrade-agent": {"test-tweet.js"},
    "cto-aipa": {"_incoming-podcast/podcast-feed.js", "_incoming-podcast/podcast-publish.js"},
}
for d in sys.argv[1:]:
    if not os.path.isdir(os.path.join(d, ".git")):
        continue
    subprocess.run(["git", "-C", d, "fetch", "-q", "origin"], capture_output=True, timeout=120)
    # compare with the branch this checkout tracks (OpenClaw's repo runs on `docs`), else origin's default branch
    ref = (git(d, "rev-parse", "--abbrev-ref", "@{u}").decode().strip()
           or git(d, "symbolic-ref", "-q", "--short", "refs/remotes/origin/HEAD").decode().strip() or "origin/main")
    head = git(d, "rev-parse", "--short", "HEAD").decode().strip()
    ab = git(d, "rev-list", "--left-right", "--count", f"HEAD...{ref}").decode().split()
    tree = {}
    for line in git(d, "ls-tree", "-r", ref).decode("utf8", "replace").splitlines():
        meta, path = line.split("\t", 1)
        tree[path] = meta.split()[2]
    same = older = 0; olders = []
    only, missing = [], []
    for path, bid in tree.items():
        fp = os.path.join(d, path)
        if not os.path.isfile(fp):
            missing.append(path); continue
        raw = open(fp, "rb").read()
        if blob(raw) == bid or blob(raw.replace(b"\r\n", b"\n")) == bid:
            same += 1; continue
        gh = git(d, "cat-file", "blob", bid)
        if gh.replace(b"\r\n", b"\n") == raw.replace(b"\r\n", b"\n"):
            same += 1; continue
        hist = set()
        for c in git(d, "log", "--format=%H", ref, "--", path).decode().split():
            hist.add(git(d, "rev-parse", f"{c}:{path}").decode().strip())
        if blob(raw) in hist or blob(raw.replace(b"\r\n", b"\n")) in hist:
            older += 1; olders.append(path)
        else:
            only.append(path)
    unt = [p for p in git(d, "ls-files", "--others", "--exclude-standard").decode("utf8", "replace").splitlines()
           if p not in tree and p.endswith(CODE) and not any(s in p for s in SKIP) and ".bak" not in p and "backup" not in p.lower()]
    known = KNOWN.get(os.path.basename(d.rstrip("/")), set())
    code_only = [p for p in only if p.endswith(CODE)]
    new = [p for p in code_only + unt if p not in known]
    print(f"{os.path.basename(d.rstrip('/')):26} same={same} older={older} one-place-code={len(new)} known-leftovers={len([p for p in code_only + unt if p in known])} data-edits={len(only) - len(code_only)}")
    for p in new[:40]:
        print(f"   ONE PLACE ONLY (Oracle): {p}")
