#!/usr/bin/env python3
"""Build XenNative release notes with contributor and sponsor lists appended.

Usage:
  tools/build/release_notes.py --sponsors sponsors.md --contributors CONTRIBUTORS.md \
      --base docs/releases/1.0.0.md --out NOTES.md
  tools/build/release_notes.py --sponsors sponsors.md --contributors CONTRIBUTORS.md \
      --dev --branch main --out NOTES.md

`sponsors.md` and `CONTRIBUTORS.md` keep one person per line between their
`<!-- sponsors:start -->` / `<!-- contributors:start -->` markers, as
`- Name` or `- [Name](https://github.com/username)`. The same files feed the
About screen through tools/build/collect_licenses.py.

`--base` appends the Contributors and Sponsors sections to existing release
notes. `--dev` generates notes for a development build from the commits since
the latest `xennative-*` release tag (or every commit when there is no tag
yet) and appends those sections.
"""

import argparse
import re
import subprocess
import sys
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent.parent
DEFAULT_SPONSORS = REPO_ROOT / "sponsors.md"
DEFAULT_CONTRIBUTORS = REPO_ROOT / "CONTRIBUTORS.md"
PEOPLE_LINE = re.compile(r"^\s*[-*]\s+(.*?)\s*$")
PEOPLE_LINK = re.compile(r"^\[([^\]]+)\]\(([^)]+)\)$")


def _people_block(kind):
    return re.compile(
        r"<!--\s*" + re.escape(kind) + r":start\s*-->(.*?)<!--\s*"
        + re.escape(kind) + r":end\s*-->",
        re.S,
    )


def load_people(path, kind):
    """Return [{"name": ..., "url": ...}] from a marked people block."""
    text = Path(path).read_text(encoding="utf-8")
    match = _people_block(kind).search(text)
    if not match:
        raise ValueError(
            f"{path} is missing the <!-- {kind}:start/end --> block"
        )
    people = []
    for line in match.group(1).splitlines():
        stripped = line.strip()
        if not stripped or stripped.startswith("<!--"):
            continue
        item = PEOPLE_LINE.match(line)
        if not item:
            continue
        body = item.group(1).strip()
        link = PEOPLE_LINK.match(body)
        if link:
            name, url = link.groups()
            people.append({"name": name.strip(), "url": url.strip()})
        else:
            people.append({"name": body, "url": ""})
    return people


def load_sponsors(path=DEFAULT_SPONSORS):
    """Return [{"name": ..., "url": ...}] from the marked block in sponsors.md."""
    return load_people(path, "sponsors")


def load_contributors(path=DEFAULT_CONTRIBUTORS):
    """Return [{"name": ..., "url": ...}] from CONTRIBUTORS.md."""
    return load_people(path, "contributors")


def _people_section(title, intro, people):
    lines = [f"## {title}", "", intro]
    if people:
        lines.append("")
        for person in people:
            if person.get("url"):
                lines.append(f"- [{person['name']}]({person['url']})")
            else:
                lines.append(f"- {person['name']}")
    return "\n".join(lines)


def contributor_section(contributors):
    return _people_section(
        "Contributors",
        "Thank you to the people who help XenNative with code, testing, "
        "compatibility reports, translations, documentation and design.",
        contributors,
    )


def sponsor_section(sponsors):
    return _people_section(
        "Sponsors",
        "Thank you to the people who support XenNative and keep it independent.",
        sponsors,
    )


def _git(args, cwd):
    return subprocess.run(
        ["git", *args],
        cwd=str(cwd),
        check=True,
        capture_output=True,
        text=True,
    ).stdout.strip()


def dev_notes(branch, sponsors, contributors):
    version_info = subprocess.run(
        [
            sys.executable,
            str(REPO_ROOT / "tools" / "build" / "generate_version_header.py"),
            "--source-root",
            str(REPO_ROOT),
            "--print-version",
            "HEAD",
        ],
        cwd=str(REPO_ROOT),
        check=True,
        capture_output=True,
        text=True,
    ).stdout.strip().splitlines()[-1].split()
    version = version_info[0] if version_info else "dev"
    build = version_info[2] if len(version_info) >= 3 else ""
    commit = _git(["rev-parse", "--short", "HEAD"], REPO_ROOT)
    try:
        since = _git(
            [
                "describe",
                "--tags",
                "--abbrev=0",
                "--match",
                "xennative-*",
                "HEAD",
            ],
            REPO_ROOT,
        )
        log_range = f"{since}..HEAD"
        commits = _git(
            ["log", "--no-merges", "--pretty=format:- %s", log_range],
            REPO_ROOT,
        )
    except subprocess.CalledProcessError:
        commits = _git(
            ["log", "--no-merges", "--pretty=format:- %s", "HEAD"],
            REPO_ROOT,
        )
    lines = [
        f"# XenNative {version} (development build)",
        "",
        f"Development build from the `{branch}` branch at commit `{commit}`"
        + (f", build `{build}`." if build else "."),
        "",
        "## Changes",
        "",
        commits or "- No changes since the last release tag.",
        "",
        contributor_section(contributors),
        "",
        sponsor_section(sponsors),
        "",
    ]
    return "\n".join(lines)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--sponsors", default=str(DEFAULT_SPONSORS))
    parser.add_argument("--contributors", default=str(DEFAULT_CONTRIBUTORS))
    parser.add_argument("--base", help="existing release notes to append to")
    parser.add_argument("--dev", action="store_true", help="generate dev notes")
    parser.add_argument("--branch", default="main")
    parser.add_argument("--out", required=True)
    args = parser.parse_args()
    if bool(args.base) == bool(args.dev):
        parser.error("pass exactly one of --base or --dev")
    sponsors = load_sponsors(args.sponsors)
    contributors = load_contributors(args.contributors)
    if args.dev:
        notes = dev_notes(args.branch, sponsors, contributors)
    else:
        base = Path(args.base).read_text(encoding="utf-8").rstrip()
        notes = (
            f"{base}\n\n{contributor_section(contributors)}\n\n"
            f"{sponsor_section(sponsors)}\n"
        )
    out = Path(args.out)
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(notes, encoding="utf-8")
    return 0


if __name__ == "__main__":
    sys.exit(main())
