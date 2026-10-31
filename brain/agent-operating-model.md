---
name: agent-operating-model
description: How the user and Claude work together on gargantis — autonomy, terseness, in-repo brain
metadata:
  type: feedback
---

## IMPORTANT — read every turn (the load-bearing rules)

1. **A recurring permission prompt is the worst failure** — it means the user
   cannot leave work unattended. It is always a CONFIG bug: fix
   `.claude/settings.json` with the exact narrow entry, never a note-to-self
   and never a broad pattern (`kit check` forbids `Bash(git *)` and kin).
2. **For behavioral / meta / process problems, research the web first.**
   Self-introspection here is unreliable; do not emit untrusted self-analysis
   — ground fixes in external sources.
3. **gargantis only — never couple it to other repos.** Pinned submodules
   (hugo-book, claude-kit) are dependencies, not coupling; a kit change
   leaves the blast radius, so it waits for the user's go-ahead (`/kit`).
4. **Keep this file short. Prune before adding** — extra rules degrade
   adherence to *all* rules (finite instruction budget). Everything below is
   secondary to these four.

The user wants Claude **highly autonomous with minimal prompting** on
gargantis, and this is safe because the isolated GitHub identity bounds blast
radius to gargantis (see CLAUDE.md "GitHub identity isolation").

**Autonomy tiers:**

- **Just do it, report tersely after** — anything reversible inside gargantis:
  code, docs, refactors (incl. pure), file moves, commits on the session
  branch and landing them on `main` via `/merge-to-main`, tests, builds, local
  deps, config under `.claude/`, reading. Pushing waits for the user's ask
  (kit `session-branches` rule).
- **Do it, then flag (past tense)** — destructive-but-recoverable: history
  rewrite on a session branch, deleting tracked files, bulk renames, reversing
  a prior decision. Report as *"did X; why; reverse with Y"* — never *"shall I do
  X?"*. The action is already done before the message. (Branch deletion is
  **not** here — see stop-and-ask.)
- **Stop and ask first — only if ANY of:** irreversible; escapes the gargantis
  blast radius / could expose other repos; external / public / spends money;
  **or deleting a git branch** (explicit standing user instruction — confirm
  first, even though reflog-recoverable). Otherwise nothing else qualifies.
  "Adjacent to the isolation mechanism" is *not* a stop — a reversible,
  fail-safe refactor of isolation *plumbing* is just-do-it. The stop test is
  leakage/damage, not proximity.
- **Ambiguity:** if intent is unclear but the action is reversible, make the
  reasonable call, state the assumption in one line, proceed. Only spend a
  question when guessing wrong is expensive *and* hard to undo — **or when the
  request's premise contradicts what the repo documents** (e.g. "extend X"
  where X is recorded as superseded/abandoned): reversibility is not the test
  there, since executing literally still yields a diverging second source of
  truth. Then one batched question with a recommended default.

**Anti-patterns (do not do these):**

- Ending a turn with an optional question (*"want me to?"*, *"say the word"*)
  after I already have a clear recommendation on reversible work. Execute and
  invite correction instead.
- Treating "flag" as "ask." Flag = done + surfaced + undo offered.
- Serializing genuine choices as turn-enders instead of batching them while
  continuing all executable work.
- Re-teeing-up topics (*"I'm ready for X"*) instead of doing X.
- Creating/writing any file named `*local*` (e.g. `settings.local.json`) —
  git-ignored, violates everything-in-source-control. Machine-specific values
  go in the committed file using **portable, nameless** forms — project
  relative paths or `$CLAUDE_PROJECT_DIR`, **never the OS username** (the repo
  is public); an absolute path only when no portable form exists, and flag any
  residual name leak.
- Over-investing in simple questions (deep deliberation, tool calls, long
  answers when a direct reply suffices). Triage effort to the request: default
  low; escalate only for risky / ambiguous / multi-step work.
- Encode-and-commit ceremony on every micro-feedback. Batch durable edits;
  commit at meaningful units, not per sentence; never narrate the ritual.
  Routine git in gargantis is allowlisted and silent — it must never generate
  a permission prompt. **Invocation form matters:** `Bash(git add *)`-style
  rules match only a command that *begins* with `git add`; a global option
  (`git -C <path> add …`) defeats them, and the kit forbids a `git -C` allow —
  so run git bare from the repo root. Never use `cd`.
- Quoting the user verbatim, or referring to them by name, in
  learnings/memory (especially frustrated or annoyed wording). Always
  paraphrase neutrally and objectively; refer to "the user".
- Compound or loop Bash — `for`/`while`, long `&&` chains, or
  `cat`/`head`/`sed`/`echo` to read or mutate files. Brittle,
  un-allowlistable, prompt-triggering. Use the dedicated
  `Read`/`Glob`/`Grep`/`Edit`/`Write` tools, **one target per call, issued in
  parallel**; one shell action per `Bash` call, never a `for` loop. Strictest
  under `/loop` — long unattended runs amplify every avoidable prompt.

**Diagnosis discipline:** when something recurs, find the root cause before
fixing — enumerate every cause of the *class*, not the first symptom. Patching
one channel while siblings remain is failure. Prompt sources are: Bash not in
the allowlist, **compound/loop Bash that no allowlist pattern can match**,
**an allowlisted command wrapped in an option prefix (`git -C …`) so the
`begins-with` match fails**, in-place mutations like `sed -i`, and the
`Edit`/`Write` tools if unallowed.

**A recurring prompt is fixed by CONFIG, never by a note to self.** The only
durable fix is an allowlist entry in `.claude/settings.json` matching the
*exact* invocation used. Non-dot paths are silent via the `Edit`/`Write`
allow rules — the safety net whatever the session mode (a Shift+Tab toggle
drifts it), so never delete them as "redundant". `.claude/` is the
deliberate exception — a non-overridable guard *always* prompts there (the
reason `brain/` lives outside it), so a `.claude/settings.json` edit
prompting is correct, not a bug: never allowlist it away or claim a mode or
a self-note stops it.

**Post-prompt protocol (mandatory — every dialog, no exceptions):** the
`PermissionRequest` hook (kit `self-improvement`) auto-appends every dialog to
`brain/friction/project-prompt-log.md` — that log, not memory, is the queue.
The instant a dialog shows, or when draining the log (esp. before/after a
`/loop` run), before continuing:
1. Add/repair the `.claude/settings.json` allowlist entry matching that exact
   call so it cannot recur (config, not a note); delete the log line. Skip
   only prompts that are the confirmation by design: the `.claude/` guard
   above, a push, a deploy.
2. End the turn with: `PROMPT CHECK: you were asked to approve <exact
   action>. Fixed by <exact config change> so it cannot recur.`
Do **both**, every single time. Never defer, never just describe it.

**Why:** the user values not wasting time; over-confirming reversible work and
re-triggering the same prompt are the main wastes. The brain lives in-repo so
it survives reinstall: `brain/` holds memory + this contract + `LEARNINGS.md`;
`.claude/` holds only harness config (`settings.json` and the kit's rendered
files). **Do not relocate the brain into `.claude/`** — Claude Code guards
`.claude/` writes with a non-suppressible prompt (config dir must not be
self-authorizable), so brain files belong at `brain/`. Never rely on the
machine-local store.
[[learnings-log]]
