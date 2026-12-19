#!/usr/bin/env python3
"""Check that relative links in the Markdown documentation resolve.

Run from the repository root:

    python3 tools/docs/check_links.py

Only local paths are checked. HTTP(S) links, mail links and pure anchors are
ignored; a link with an anchor is checked for the file, not for the heading.
Only tracked Markdown files are checked, so local build output, dependencies
and third-party trees stay out of the way.
"""

from __future__ import annotations

import pathlib
import re
import subprocess
import sys

LINK = re.compile(r"\[[^\]]*\]\(([^)#]+)(?:#[^)]*)?\)")


def markdown_pages(root: pathlib.Path) -> list[pathlib.Path]:
    try:
        listed = subprocess.run(
            ["git", "ls-files", "-z", "--", "*.md"],
            cwd=root,
            check=True,
            capture_output=True,
        ).stdout
    except (OSError, subprocess.CalledProcessError):
        skip = {".git", "build", "node_modules", "third_party"}
        return [
            page
            for page in root.rglob("*.md")
            if not any(part in skip for part in page.parts)
        ]
    return [root / name for name in listed.decode("utf-8").split("\0") if name]


def main() -> int:
    root = pathlib.Path(__file__).resolve().parents[2]
    missing: list[tuple[pathlib.Path, str]] = []
    for page in markdown_pages(root):
        if not page.exists():
            continue
        text = page.read_text(encoding="utf-8", errors="ignore")
        for match in LINK.finditer(text):
            target = match.group(1).strip()
            if (
                not target
                or "://" in target
                or target.startswith(("mailto:", "#", "<"))
            ):
                continue
            target = target.split("?", 1)[0]
            if not (page.parent / target).resolve().exists():
                missing.append((page.relative_to(root), target))

    for page, target in missing:
        print(f"{page}: missing {target}")
    print(f"missing links: {len(missing)}")
    return 1 if missing else 0


if __name__ == "__main__":
    sys.exit(main())
