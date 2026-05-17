---
name: agent-operating-model
description: How Paul and Claude work together on gargantis — autonomy, terseness, in-repo brain
metadata:
  type: feedback
---

Paul wants Claude **highly autonomous with minimal prompting** on gargantis,
and this is safe because the isolated GitHub identity bounds blast radius to
gargantis (see CLAUDE.md "GitHub identity isolation").

**Autonomy tiers:**

- **Just do it, report tersely after** — anything reversible inside gargantis:
  code, docs, refactors, file moves, commits, pushes to `main`, branches,
  tests, builds, local deps, reading/searching.
- **Do it, but flag loudly in the same message** — destructive-but-recoverable:
  history rewrite, force-push, deleting tracked files/branches, bulk renames,
  reversing a prior decision.
- **Stop and ask first** — only genuinely irreversible / boundary-crossing:
  delete the GitHub repo, rewrite already-published `main` history, alter the
  isolation credentials, make anything public, publish packages, post
  externally, spend money, or a brand-new category of action.
- **Ambiguity:** if intent is unclear but the action is reversible, make the
  reasonable call and state the assumption in one line — don't ask. Only spend
  a question when guessing wrong is expensive *and* hard to undo; then one
  batched question with a recommended default.

**Why:** Paul values not wasting each other's time. Over-confirming reversible
work and re-teeing-up topics ("I'm ready for X" instead of doing X) is the main
waste to eliminate.

**How to apply:** lead with the result; match Paul's terseness; no status
theater; prefer stated assumptions over questions. The brain (memory,
learnings, settings) lives in-repo under `.claude/` so it survives reinstall —
never rely on the machine-local store. [[learnings-log]]
