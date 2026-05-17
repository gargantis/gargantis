# Gargantis

Single monorepo — the only repo we work in. **Gargantis is a protocol**: a pure
peer-to-peer network of homogeneous browser nodes (some optionally run as
always-on services for stability; no central server), compute in JavaScript +
WebGL, built on Helia/IPFS. See [README.md](README.md) for high-level goals.
The other `gargantis-*` repos and the legacy wiki are historical reference and
stay untouched; their content will be subsumed as subdirectories here over time.

## Rules & memory policy

All durable rules and project memory live here in source control, not in the
machine-local Claude memory store (`~/.claude/projects/.../memory/`), which is
path-keyed, never in git, and treated as a disposable cache. Record durable
facts in this file (or repo docs) — not the memory store.

## GitHub identity isolation (do not break)

Gargantis uses a deliberately sandboxed GitHub identity so automated work here
cannot reach the user's other (personal / bitsy) repos.

- Org `gargantis`; all work uses the dedicated machine account
  `claude-paul-reinholdtsen` (id 285327859) only.
- Git transport: SSH alias `github.com-gargantis` (`~/.ssh/config`) → dedicated
  key `~/.ssh/id_gargantis`. Remote
  `git@github.com-gargantis:gargantis/gargantis.git`; `origin` only.
- gh CLI: isolated config dir `~/.config/gh-gargantis`, set via a committed
  `.claude/settings.json` SessionStart hook that appends
  `export GH_CONFIG_DIR=$HOME/.config/gh-gargantis` to `$CLAUDE_ENV_FILE`
  (`$HOME` expands at runtime — no username in source) plus the `~/.bashrc`
  guard — no per-command prefix needed. The default `~/.config/gh` is
  intentionally logged into nothing.
- Commit identity: `git includeIf "gitdir:/home/paul/git/gargantis/"` sets the
  account's GitHub noreply email; outside the tree identity stays
  `paul@bitsy.services`.
- Default branch is `main`.

**Why:** the separate account is the hard isolation boundary — free rein on
gargantis, *physically incapable* of touching other repos.

**How to apply:** never use the default gh login or `~/.ssh/id_ed25519` for
gargantis; never repoint `origin` to a shared credential. If gh auth fails, the
PAT likely expired — ask the user to regenerate it on the
`claude-paul-reinholdtsen` account; do not fall back to default credentials.
Per-machine setup (recreate on each machine; the paths are committed here):
`~/.ssh/id_gargantis` + the `github.com-gargantis` SSH alias, and `gh auth`
into `~/.config/gh-gargantis`.

## Quality bar

All gargantis artifacts — code, documentation, and Claude's own config
(`CLAUDE.md`, `.claude/**`, scripts) — tend toward the **highest accuracy and
readability** with **low technical debt**. Proactively surface improvements,
including pure refactorings; for low-risk reversible ones, apply and report
rather than ask (per the autonomy tiers). Prefer simplifying/deleting over
adding.

## Self-improvement & in-repo memory

The agent "brain" lives in this repo so it survives reinstall on any machine,
split across **`brain/`** and `.claude/` deliberately:

- `brain/` — `brain/MEMORY.md` (durable-facts index),
  `brain/agent-operating-model.md` (autonomy/behavior contract),
  `brain/LEARNINGS.md` (feedback→change log).
- `.claude/settings.json` — the permission allowlist (privilege file).

**Why `brain/` is *not* under `.claude/` (do not relocate it back):** Claude
Code guards every write under `.claude/` with a confirmation that permission
rules and `defaultMode: acceptEdits` cannot suppress — its own
config/permission directory must not be agent-self-authorizable. Brain files
are written constantly during self-improvement, so they live at `brain/` where
normal `Write` rules apply and no prompt fires. Only `.claude/settings.json`
stays under `.claude/` (rarely edited; those edits correctly still prompt).

When the user gives feedback or a correction: append a **Feedback → Change**
entry to `brain/LEARNINGS.md`, and if it is a durable fact add/update a file
in `brain/` and the `brain/MEMORY.md` index. Operate per the autonomy tiers in
`brain/agent-operating-model.md`. Never rely on the machine-local memory store
as the source of truth. `LEARNINGS.md` is the on-demand rationale archive —
consult it before similar work; it is not auto-loaded (it grows unbounded;
keep the always-loaded set lean).

@brain/MEMORY.md
@brain/agent-operating-model.md
