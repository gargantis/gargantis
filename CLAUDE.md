# Gargantis

Single monorepo, worked in alone. **Gargantis is a protocol**: a pure
peer-to-peer network of homogeneous browser nodes — every node ephemeral and
may vanish anytime; permanent nodes may exist but the network must never depend
on them; no central server — compute in JavaScript + WebGPU on Helia/IPFS. Data
lives in ordinary browser sessions, maintained by erasure coding; some loss is
accepted by design.
Goals: [README.md](README.md). The other `gargantis-*` repos and the legacy
wiki are historical reference — untouched, subsumed here as subdirectories over
time.

## Invariants

- **Durable rules & memory live in source control here** — this file, `brain/`,
  repo docs. Never the machine-local Claude memory store
  (`~/.claude/projects/.../memory/`): path-keyed, never in git, a disposable
  cache.
- **GitHub identity: `claudebitsy`**, Claude's dedicated account. git and `gh`
  use this machine's default SSH key and default `gh` login, both
  `claudebitsy`'s. Org `gargantis`, remote `origin` only, default branch
  `main`. The account also reaches the user's other repos, so the autonomy
  contract's stop-and-ask tier, not the credential, keeps work inside
  gargantis. If `gh` auth fails, ask the user to log `gh` in again as
  `claudebitsy`. Setup: [brain/github-identity.md](brain/github-identity.md).
- **Quality bar:** every artifact — code, docs, Claude's own config — tends
  toward highest accuracy/readability with low technical debt. Proactively
  surface improvements incl. pure refactors; apply + report low-risk reversible
  ones (per the autonomy tiers). Prefer simplifying/deleting over adding.

## The in-repo brain

Committed so it survives reinstall on any machine; split deliberately:

- `brain/MEMORY.md` — durable-facts index (auto-loaded).
- `brain/agent-operating-model.md` — autonomy/behavior contract (auto-loaded).
- `brain/LEARNINGS.md` — feedback→change archive; **not** auto-loaded (grows
  unbounded). Consult before similar work.
- `.claude/` — harness config only: `settings.json` (permissions, hooks) and
  what the vendored claude-kit renders (`.claude/kit.json` picks the slices;
  change a rendered file only via `/kit`). The brain lives at `brain/`, not
  `.claude/`, on purpose — **do not relocate it** (rationale:
  agent-operating-model.md "Why").

On feedback/correction: when it changes something, append a Feedback→Change
entry to `brain/LEARNINGS.md`; friction not yet acted on goes to
`brain/friction/` (kit `self-improvement` rule). If it is a durable fact,
add/update a `brain/` file + the `brain/MEMORY.md` index. Operate per the
autonomy tiers in `brain/agent-operating-model.md`.

@brain/MEMORY.md
@brain/agent-operating-model.md
