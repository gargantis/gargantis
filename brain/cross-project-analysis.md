# Cross-project Claude setup: pain points & a productivity plan

Scope scanned (read-only): all repos under `~/git` — `uniteum/*` (25 repos),
`bitsy-services/wiki`, `gargantis*`, `nytime5*`, `gyrealm*`, `ottoquill`,
`reinholdtsen`. This file is the on-demand reference; the durable rules it
yields belong in [agent-operating-model.md](agent-operating-model.md).

## The core problem

Every new project re-pays the same setup cost because the hard-won
configuration is **fragmented and re-derived per repo**, never shared:

- 17 Solidity repos carry a byte-identical `settings.json`; `forge-fmt`
  troubleshooting is copy-pasted into 8 repos; the `commit-msg` command into
  6; the irreversible-action rule and "memory lives in-repo" rule are
  word-for-word in many. No inheritance/composition mechanism exists.
- `gargantis` (most evolved: `brain/`, LEARNINGS, operating model, post-prompt
  protocol, portable config) and `gyrealm` (Gen0→Gen1→Gen2 friction-promotion
  ladder + auto prompt-logging hook) each independently discovered pieces of
  the same answer. Neither knows about the other.
- User-level `~/.claude/settings.json` has accumulated 100+ one-off entries,
  many dead — pure prompt-driven sprawl.

## Recurring pain points (deduped, ranked)

1. **Config beats behavior — but it's relearned every repo.** Recurring
   prompts are config bugs, never fixable by a note-to-self. Only gargantis
   has internalized this; others still accrete behavioral rules.
2. **Allowlist matching gotchas, rediscovered repeatedly:**
   - `Bash(git add:*)` is prefix-matched, so `git -C <path> add …` defeats it
     → need nameless `Bash(git -C:*)`.
   - `**` globs skip leading-dot dirs → `.claude/**` needs an explicit rule.
   - Compound / `for`-loop Bash matches no pattern → must use parallel tool
     calls, never compound shell.
3. **`.claude/` writes are non-suppressibly prompted** (it's the
   permission dir). Fix: keep the frequently-written brain *outside* `.claude/`
   (gargantis's `brain/`); only `settings.json` stays guarded. Non-obvious;
   every repo hits it.
4. **Username / absolute-path leaks** in committed `settings.json` (e.g.
   `/home/paul/git/uniteum/...`, hardcoded `git -C <abs>` per subcommand).
   Non-portable; leaks identity in public repos.
5. **Permission sprawl with no consolidation** — dozens of granular
   per-subcommand rules where ~10 patterns suffice; no base+override model.
6. **`settings.local.json` temptation** — gyrealm/nytime5 use it; it is
   git-ignored and breaks everything-in-source-control + portability.
7. **Machine-setup fragility** — identity isolation (SSH alias, gh config dir,
   `includeIf`) is manual per machine and error-prone on reinstall.
8. **No friction→improvement loop in most repos** — gargantis appends to
   LEARNINGS; gyrealm has a real promotion ladder; the rest lose the signal.

## The productivity plan

**One canonical, portable, gotcha-proof baseline that new repos adopt in one
step, plus a friction loop that feeds improvements back into it instead of
re-deriving them.**

### 1. A shared baseline kit (single source of truth)

Hold the canonical kit in one versioned place (a dedicated `claude-baseline`
repo, or a top-level dir other repos `@import`/copy from). It contains the two
blocks below, project-agnostic and name-free.

**Baseline `CLAUDE.md` (skeleton — copy, then add only project specifics):**

```
# <Project>

## Operating model
@<baseline>/agent-operating-model.md   # autonomy tiers, anti-patterns,
                                        # diagnosis discipline, post-prompt
                                        # protocol, Bash discipline

## Brain & memory
Brain lives in `brain/` (NOT `.claude/` — `.claude/` writes are
non-suppressibly prompted). `brain/MEMORY.md` (index, lean, auto-loaded),
`brain/agent-operating-model.md` (always-loaded contract), `brain/LEARNINGS.md`
(on-demand feedback log). Only `.claude/settings.json` stays under `.claude/`.

## Project specifics
<deltas only: domain, build/test commands, identity isolation if any>
```

**Baseline `settings.json` (gotcha-proof, portable, copy verbatim):**

```json
{
  "permissions": {
    "defaultMode": "acceptEdits",
    "allow": [
      "Bash(git -C:*)",
      "Bash(git fetch)", "Bash(git fetch:*)",
      "Bash(git add:*)", "Bash(git commit:*)",
      "Bash(git push)", "Bash(git push:*)",
      "Bash(git rm:*)", "Bash(git mv:*)", "Bash(git restore:*)",
      "Bash(git switch:*)", "Bash(git checkout:*)",
      "Bash(git status)", "Bash(git status:*)",
      "Bash(git log)", "Bash(git log:*)", "Bash(git show:*)",
      "Bash(git diff)", "Bash(git diff:*)",
      "Bash(git branch)", "Bash(git branch:*)",
      "Bash(git merge:*)", "Bash(git cherry-pick:*)",
      "Bash(git rebase:*)", "Bash(git worktree:*)", "Bash(git tag:*)",
      "Bash(git rev-parse:*)", "Bash(git rev-list:*)",
      "Bash(git reflog:*)", "Bash(git stash:*)",
      "Bash(git remote)", "Bash(git remote:*)",
      "Bash(ls:*)", "Bash(cat:*)", "Bash(find:*)", "Bash(rg:*)",
      "Bash(grep:*)", "Bash(head:*)", "Bash(tail:*)", "Bash(wc:*)",
      "Edit(**)", "Edit(.claude/**)", "Write(**)", "Write(.claude/**)"
    ]
  }
}
```

Per-tool env (e.g. an isolated gh config dir) goes in a `SessionStart` hook
appending `export VAR=$HOME/...` to `$CLAUDE_ENV_FILE` — never a hardcoded
absolute path in `env` (not expanded; leaks username). Add domain commands
(`forge build/test/fmt`, `hugo`, `npm`) and a `deny` list per project on top.

### 2. Bootstrap recipe (new repo → configured in ~1 step)

1. Copy baseline `settings.json`; append project domain allows + `deny`.
2. Add `CLAUDE.md` that `@import`s the baseline operating model; fill only
   project deltas.
3. `mkdir brain/`; seed `brain/MEMORY.md` (index) + symlink/copy the baseline
   `agent-operating-model.md`; empty `brain/LEARNINGS.md`.
4. `.gitignore` runtime state (`.claude/usage.json`, `.worktrees/`, etc.).
5. Identity isolation only if the project needs it (own section).

### 3. Friction loop (stop re-deriving)

Adopt gyrealm's ladder, baseline-wide: a `PermissionRequest` hook auto-logs
every prompt to `brain/LEARNINGS.md` (Gen0). Recurring → consolidate into the
**baseline** `settings.json`/operating model (Gen2), not just the local repo,
so the fix propagates to all future projects. The post-prompt protocol already
enforces "fix config now"; this makes the fix land in the shared source.

### 4. Immediate consolidations (stop the bleeding)

- Replace per-subcommand `git -C * X *` sprawl everywhere with the single
  `Bash(git -C:*)` + bare-verb set above.
- Collapse the 100+ user-level one-offs to ~10 patterns + a `deny` for
  destructive ops.
- Standardize brain at `brain/`; migrate repos off `.claude/memory/`.
- Promote "no compound/loop Bash; parallel tool calls" to the baseline.
- Delete `settings.local.json` usage; portable committed forms only.
- De-duplicate `forge-fmt`/`commit-msg` into the baseline (or crucible),
  referenced not copied.

## Rollout (cross-repo — needs an explicit go)

Building the baseline kit *here* and inside `gargantis` is in-blast-radius and
safe. Applying it across `uniteum/*`, `gyrealm`, `nytime5`, etc. **escapes the
gargantis blast radius and touches other repos/identities** — that is
stop-and-ask. Recommended sequence once greenlit: (1) create the
`claude-baseline` repo from the blocks above; (2) migrate `gyrealm` and one
Solidity repo as pilots; (3) roll the rest; (4) prune the user-level sprawl.
```
