<!-- BEGIN GARGANTIS SHARED RULES — managed by gargantis/scripts/sync-claude-rules.py; do not edit between markers -->
# Gargantis — shared rules (canonical)

This file is the **single source of truth** for rules that apply to *every*
gargantis repo. It is synced verbatim into each repo's `CLAUDE.md` between the
`SHARED RULES` markers by `gargantis/scripts/sync-claude-rules.sh`.

- Edit shared rules **only here**, then run the sync script.
- Never hand-edit the block between the markers in any repo's `CLAUDE.md`.
- Per-repo guidance goes *below* the markers in that repo's own `CLAUDE.md`.

## Rules & memory policy

All rules and durable project memory live **in source control**, not in the
machine-local Claude memory store (`~/.claude/projects/.../memory/`). That store
is keyed to a filesystem path and is never in git, so it is treated as a
disposable cache at most. If you learn a durable fact about gargantis, record it
**here** (or in the relevant repo's `CLAUDE.md` if repo-specific) and re-sync —
do not rely on the memory store as the source of truth.

## GitHub identity isolation (do not break)

The six gargantis repos use a deliberately sandboxed GitHub identity so
automated work here cannot reach the user's other (personal / bitsy) repos.

- Org `gargantis`; all work uses the dedicated machine account
  `claude-paul-reinholdtsen` (id 285327859) **only**.
- Git transport: SSH alias `github.com-gargantis` (`~/.ssh/config`) → dedicated
  key `~/.ssh/id_gargantis`. Remotes are
  `git@github.com-gargantis:gargantis/<repo>.git`. `origin` is the only remote.
- gh CLI: isolated config dir `~/.config/gh-gargantis`. Always run
  `GH_CONFIG_DIR=$HOME/.config/gh-gargantis gh ...`; the default `~/.config/gh`
  is intentionally logged into nothing.
- Commit identity: `git includeIf "gitdir:/home/paul/git/gargantis/"` sets the
  account's GitHub noreply email tree-wide; outside the tree identity stays
  `paul@bitsy.services`.
- Repo naming: local dir `gargantis.wiki` → GitHub repo `gargantis-wiki`
  (a literal `gargantis.wiki` repo collides with GitHub's built-in wiki routing).
- Default branch is `main` in all six.

**Why:** the separate account is the hard isolation boundary — the agent has
free rein on gargantis but is *physically incapable* of touching other repos.

**How to apply:** never use the default gh login or `~/.ssh/id_ed25519` for
gargantis work; never repoint `origin` to a shared credential. If gh auth fails
here, the PAT likely expired — ask the user to regenerate it on the
`claude-paul-reinholdtsen` account; do not fall back to default credentials.
<!-- END GARGANTIS SHARED RULES -->

# gargantis (monorepo)

The single home for all Gargantis work going forward. **Gargantis is a
protocol**: a pure peer-to-peer network of homogeneous browser nodes (some
optionally run as always-on services for stability; no central server), compute
in JavaScript + WebGL, built on Helia/IPFS. See [README.md](README.md) for the
high-level goals. The other `gargantis-*` repos and the legacy wiki are
historical reference and stay untouched.

_Stack, build/test, and protocol detail: deliberately not elaborated yet._
