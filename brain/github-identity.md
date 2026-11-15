# GitHub identity — setup (reference)

Not auto-loaded. The invariant is in `CLAUDE.md`; this is the per-machine
recipe, needed only on a fresh machine or when debugging auth.

## Identifiers

- Account `claudebitsy` (id 347214911), Claude's dedicated GitHub account. It
  authors the commits and makes the pushes.
- Org `gargantis`; remote `origin` only:
  `git@github.com:gargantis/gargantis.git`. Default branch `main`.

## Per-machine setup (recreate on each machine)

1. **SSH:** `~/.ssh/id_ed25519`, added to `claudebitsy`. `origin` uses plain
   `github.com`, with no host alias. Check: `ssh -T git@github.com` greets
   `claudebitsy`.
2. **gh CLI:** the default config `~/.config/gh`, logged in as `claudebitsy`.
   No `GH_CONFIG_DIR`.
3. **Commit identity:** git's global `user.name` is `claudebitsy` and
   `user.email` is that account's regular address, not its GitHub noreply
   one. It applies to every repo on the machine. Commits are signed with the
   same key (`gpg.format ssh`), and `~/.ssh/allowed_signers` lists the address
   so signatures verify.

## What keeps work inside gargantis

Not the credential: `claudebitsy` also pushes to the user's other repos
(bitsy-services, uniteum). The stop-and-ask tier in
[agent-operating-model.md](agent-operating-model.md) does.

## If gh auth fails

The login has likely expired or been revoked. Ask the user to run
`gh auth login` as `claudebitsy` in their own terminal.

## History

Until 2026-10, the previous machine used a second account,
`claude-paul-reinholdtsen` (id 285327859), with its own SSH key, host alias
and gh config, to keep Claude out of the user's other repos. Older commits
carry its noreply address. It is retired: `claudebitsy` is the dedicated
account (`LEARNINGS.md`, 2026-11-14).
