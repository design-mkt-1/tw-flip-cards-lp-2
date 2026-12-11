#!/usr/bin/env python3
"""Zip exactly what a server should serve, plus a note for whoever hosts it.

The deploy allowlist lives in .github/workflows/pages.yml and is the only
statement anywhere of what belongs on a public URL. This script READS that line
rather than restating it: a second copy of the list is a second thing to
forget, and the failure it produces -- tools/, docs/ or raw/ handed to a third
party -- is the one this repo's .gitignore already carries a comment about.

    python tools/handoff.py                 # -> dist/<repo>-<date>.zip
    python tools/handoff.py --out build     # somewhere else

The zip is what IT uploads: open index.html from any static server, no build
step, no runtime dependency, no third-party request. README-IT.md goes in with
it and says what still has to be wired.
"""

import argparse
import datetime as dt
import re
import sys
import zipfile
from pathlib import Path

if hasattr(sys.stdout, "reconfigure"):
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")

ROOT = Path(__file__).resolve().parent.parent
WORKFLOW = ROOT / ".github" / "workflows" / "pages.yml"

# Never shipped, whatever the workflow says. A belt for the allowlist's braces:
# if someone ever writes `cp -r . _site/`, this is what still refuses.
NEVER = ("tools", "docs", "raw", ".git", ".github", ".claude")

# Dev files that live INSIDE a directory the allowlist wants. campaign/ is
# staged because the mechanic is there, and the campaign's own Playwright check
# sits beside it -- served, it is the same mistake as publishing tools/, and it
# arrives through a door that is supposed to be open. .github/workflows/pages.yml
# deletes the same two after its copy.
SKIP_FILES = ("campaign/smoke.py",)
SKIP_DIRS = ("__pycache__",)


def allowlist():
    """The paths the Pages build stages, read out of the workflow."""
    text = WORKFLOW.read_text(encoding="utf-8")
    m = re.search(r"cp -r (.+?) _site/", text)
    if not m:
        sys.exit(f"handoff: no `cp -r ... _site/` line in {WORKFLOW}")
    names = [n for n in m.group(1).split() if n]
    bad = [n for n in names if n.split("/")[0] in NEVER or n == "."]
    if bad:
        sys.exit("handoff: the workflow stages something that must not ship: "
                 + ", ".join(bad))
    return names


README = """# {name} — for whoever hosts this

A static landing page (NL). No build step, no server-side code, no form and
no platform connection. Unzip it into one folder on any static server and open
index.html.

## The links

`redirect.json`, next to `index.html`, holds the two casino links:

    {{ "register": "https://...", "login": "https://..." }}

- `register`: the header "Registreren" button, the claim button under the
  cards and the CTA in the offer pop-up.
- `login`: the header "Inloggen" button (wide screens only).

If this archive was built with the file present, it is already inside. If not,
or to change a link, edit or upload that one file: nothing else changes. Without it the
buttons are shown with no link and the console says
`[links] redirect.json not loaded`.

The file is read from the same folder as `index.html`: a page served at
`/promo/index.html` reads `/promo/redirect.json`.

## Tracking

These query parameters on the landing URL are appended to every outbound link:
{passthrough}. Nothing else is sent anywhere; there is no analytics tag unless
one is added in `campaign.js`.

Source: {repo} (branch nl-redirect).
"""


def campaign_value(key):
    """One value out of campaign.js, read as text. Good enough for a README and
    deliberately not a JS parser.

    The trailing `// comment` is cut off first. Half the keys in campaign.js
    carry one, and a campaign that adds a comment after `passthrough` would
    otherwise hand IT a README with the comment inside the value -- which is
    exactly what happened at tw-flip-cards-lp with `offer.code`.
    """
    text = (ROOT / "campaign.js").read_text(encoding="utf-8")
    m = re.search(r"^\s*" + key + r":\s*(.+?),?\s*$", text, re.M)
    if not m:
        return ""
    value = re.sub(r"\s*//.*$", "", m.group(1)).strip()
    return value.rstrip(",").strip("'\"")


def shown(path: Path) -> str:
    """Repo-relative when inside the repo, absolute when --out points elsewhere."""
    try:
        return path.relative_to(ROOT).as_posix()
    except ValueError:
        return path.as_posix()


def main() -> int:
    ap = argparse.ArgumentParser(description=__doc__)
    ap.add_argument("--out", default="dist", help="where to write the zip (default: dist)")
    args = ap.parse_args()

    name = campaign_value("id") or ROOT.name
    stamp = dt.date.today().isoformat()
    out_dir = ROOT / args.out
    out_dir.mkdir(parents=True, exist_ok=True)
    zip_path = out_dir / f"{name}-{stamp}.zip"

    passthrough = campaign_value("passthrough") or "[]"
    readme = README.format(
        name=name,
        repo=f"https://github.com/design-mkt-1/{ROOT.name}",
        passthrough=passthrough,
    )

    staged = []
    with zipfile.ZipFile(zip_path, "w", zipfile.ZIP_DEFLATED) as z:
        for entry in allowlist():
            path = ROOT / entry
            if not path.exists():
                print(f"handoff: {entry} is in the workflow but not in the repo", file=sys.stderr)
                continue
            if path.is_file():
                z.write(path, entry)
                staged.append(entry)
            else:
                for f in sorted(path.rglob("*")):
                    if not f.is_file():
                        continue
                    rel = f.relative_to(ROOT).as_posix()
                    if rel in SKIP_FILES or any(d in f.parts for d in SKIP_DIRS):
                        continue
                    z.write(f, rel)
                    staged.append(rel)
        # The owner's casino links: never committed (gitignored), shipped here.
        links = ROOT / "redirect.json"
        if links.is_file():
            z.write(links, "redirect.json")
            staged.append("redirect.json")
        else:
            print("handoff: no redirect.json -- the buttons will have no link", file=sys.stderr)
        z.writestr("README-IT.md", readme)
        staged.append("README-IT.md")

    # The check. Cheap, and it is the whole reason to have a script rather than
    # a zip command someone types from memory once a quarter.
    with zipfile.ZipFile(zip_path) as z:
        names = z.namelist()
    assert "index.html" in names, "handoff: the archive has no index.html"
    leaked = [n for n in names if n.split("/")[0] in NEVER
              or n in SKIP_FILES or any(d in n.split("/") for d in SKIP_DIRS)]
    assert not leaked, "handoff: the archive contains " + ", ".join(leaked)

    size = zip_path.stat().st_size
    print(f"handoff: {shown(zip_path)} "
          f"— {len(names)} file(s), {size / 1024:.0f} kB")
    print("         staged: " + ", ".join(allowlist()))
    return 0


if __name__ == "__main__":
    sys.exit(main())
