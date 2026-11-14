# GitHub identity isolation — setup & mechanism (reference)

Not auto-loaded. The load-bearing invariants are in `CLAUDE.md`; this is the
recreate-per-machine recipe and the mechanism detail, needed only on a fresh
machine or when debugging auth.

## Why

The dedicated machine account is the hard isolation boundary: free rein on
gargantis, *physically incapable* of touching the user's other (personal /
bitsy) repos. Never weaken it to a shared credential.

## Identifiers

- Org `gargantis`; dedicated machine account `claude-paul-reinholdtsen`
  (id 285327859) — all work here, nowhere else.
- Commit author `claudebitsy` (id 347214911), a different account: commits
  carry its regular address (setup step 3).
- Remote `origin` only: `git@github.com-gargantis:gargantis/gargantis.git`.
- Default branch `main`.

## Per-machine setup (recreate on each machine; paths are committed, portable)

1. **SSH:** dedicated key `~/.ssh/id_gargantis` + a `github.com-gargantis`
   `Host` alias in `~/.ssh/config` pointing at it.
2. **gh CLI:** isolated config dir `~/.config/gh-gargantis`; `gh auth` into it.
   The default `~/.config/gh` is intentionally logged into nothing.
3. **Commit identity:** git's global `user.name` is `claudebitsy` and
   `user.email` is that account's regular address, not its GitHub noreply
   one. It applies to every repo on the machine, and
   `~/.ssh/allowed_signers` lists the address so commit signatures verify.

## How `GH_CONFIG_DIR` is wired (no per-command prefix)

A committed `.claude/settings.json` SessionStart hook appends
`export GH_CONFIG_DIR=$HOME/.config/gh-gargantis` to `$CLAUDE_ENV_FILE`
(`$HOME` expands at runtime — no username in source), backed by a `~/.bashrc`
guard. No per-command prefix is needed.

## If gh auth fails

The PAT on `claude-paul-reinholdtsen` likely expired — ask the user to
regenerate it on that account. Never fall back to default credentials, the
default `gh` login, or `~/.ssh/id_ed25519`; never repoint `origin`.
