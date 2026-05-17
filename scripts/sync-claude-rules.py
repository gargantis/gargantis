#!/usr/bin/env python3
"""Sync the canonical shared rules into every gargantis repo's CLAUDE.md.

Canonical source : gargantis/CLAUDE.shared.md
Targets          : every immediate subdir of the gargantis tree root that is a
                   git repo (auto-discovered; robust to renames).
The shared block is delimited by the BEGIN/END markers below. Content outside
the markers (each repo's own guidance) is preserved untouched.

Usage:
  sync-claude-rules.py          # write/update the block in every repo
  sync-claude-rules.py --check  # exit 1 if any repo is out of sync (CI-friendly)
"""
from __future__ import annotations
import sys
from pathlib import Path

BEGIN = "<!-- BEGIN GARGANTIS SHARED RULES — managed by gargantis/scripts/sync-claude-rules.py; do not edit between markers -->"
END = "<!-- END GARGANTIS SHARED RULES -->"

SCRIPT_DIR = Path(__file__).resolve().parent          # <gargantis>/scripts
CANONICAL = SCRIPT_DIR.parent / "CLAUDE.shared.md"     # <gargantis>/CLAUDE.shared.md
TREE_ROOT = SCRIPT_DIR.parent.parent                   # /home/paul/git/gargantis


def shared_block() -> str:
    body = CANONICAL.read_text(encoding="utf-8").strip()
    return f"{BEGIN}\n{body}\n{END}"


def discover_repos() -> list[Path]:
    return sorted(
        p for p in TREE_ROOT.iterdir()
        if p.is_dir() and (p / ".git").exists()
    )


def render(existing: str | None, repo_name: str, block: str) -> str:
    """Return desired CLAUDE.md content for a repo."""
    if existing is None:
        return (
            f"{block}\n\n# {repo_name}\n\n"
            "_Repo-specific guidance. Add stack, build/test commands, and "
            "architecture notes here (below the shared block)._\n"
        )
    if BEGIN in existing and END in existing:
        pre = existing.split(BEGIN, 1)[0]
        post = existing.split(END, 1)[1]
        return f"{pre}{block}{post}"
    # has content but no markers: prepend block, keep existing as repo section
    return f"{block}\n\n{existing.lstrip()}"


def main() -> int:
    check = "--check" in sys.argv[1:]
    if not CANONICAL.is_file():
        print(f"ERROR: canonical file missing: {CANONICAL}", file=sys.stderr)
        return 2
    block = shared_block()
    repos = discover_repos()
    if not repos:
        print(f"ERROR: no git repos found under {TREE_ROOT}", file=sys.stderr)
        return 2

    drift = []
    for repo in repos:
        md = repo / "CLAUDE.md"
        existing = md.read_text(encoding="utf-8") if md.is_file() else None
        desired = render(existing, repo.name, block)
        if existing == desired:
            print(f"ok      {repo.name}")
            continue
        if check:
            drift.append(repo.name)
            print(f"DRIFT   {repo.name}")
        else:
            md.write_text(desired, encoding="utf-8")
            print(f"synced  {repo.name}{'  (created)' if existing is None else ''}")

    if check and drift:
        print(f"\n{len(drift)} repo(s) out of sync: {', '.join(drift)}",
              file=sys.stderr)
        return 1
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
