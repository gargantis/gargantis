---
name: agent-operating-model
description: How the user and Claude work together on gargantis — autonomy, terseness, in-repo brain
metadata:
  type: feedback
---

## IMPORTANT — read every turn (the load-bearing rules)

1. **A recurring permission prompt is the worst failure** — it means the user
   cannot leave work unattended. It is always a CONFIG bug: fix
   `.claude/settings.json` with one broad pattern (e.g. `Bash(git:*)`), never
   a note-to-self. Prefer a broad allow + narrow `ask`/`deny` over enumerating
   commands.
2. **For behavioral / meta / process problems, research the web first.**
   Self-introspection here is unreliable; do not emit untrusted self-analysis
   — ground fixes in external sources.
3. **gargantis only — never couple it to other repos.**
4. **Keep this file short. Prune before adding** — extra rules degrade
   adherence to *all* rules (finite instruction budget). Everything below is
   secondary to these four.

The user wants Claude **highly autonomous with minimal prompting** on
gargantis, and this is safe because the isolated GitHub identity bounds blast
radius to gargantis (see CLAUDE.md "GitHub identity isolation").

**Autonomy tiers:**

- **Just do it, report tersely after** — anything reversible inside gargantis:
  code, docs, refactors (incl. pure), file moves, commits, pushes to `main`,
  creating branches, tests, builds, local deps, config under `.claude/`,
  reading.
- **Do it, then flag (past tense)** — destructive-but-recoverable: history
  rewrite, force-push, deleting tracked files, bulk renames, reversing a prior
  decision. Report as *"did X; why; reverse with Y"* — never *"shall I do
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
  question when guessing wrong is expensive *and* hard to undo; then one
  batched question with a recommended default.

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
  a permission prompt. **Invocation form matters:** `Bash(git add:*)`-style
  rules match only a command that *begins* with `git add`; a global option
  (`git -C <path> add …`) defeats them — so the nameless rule
  `Bash(git -C:*)` is allowlisted to cover the `-C` form for *any* path. Never
  use `cd`.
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

**A recurring prompt is fixed by CONFIG, never by a note to self.**
Behavioral self-instructions in this file do **not** reliably change
behavior. The only durable fix is an allowlist entry in
`.claude/settings.json` that matches the *exact* invocation actually used (if
unsure which form will be used, allowlist all of them, including the bare and
`-C` forms). `.claude` Edit/Write is silent **solely** because
`defaultMode: acceptEdits` is set — that is the structural reason, not any
instruction; never claim a self-note will stop a prompt.

**Post-prompt protocol (mandatory — every dialog, no exceptions):** the
instant a permission dialog is shown, before continuing the task:
1. Add or repair the `.claude/settings.json` allowlist entry matching that
   exact call so it cannot recur (config, not a note).
2. End the turn with: `PROMPT CHECK: you were asked to approve <exact
   action>. Fixed by <exact config change> so it cannot recur.`
Do **both**, every single time. Never defer, never just describe it.

**Why:** the user values not wasting time; over-confirming reversible work and
re-triggering the same prompt are the main wastes. The brain lives in-repo so
it survives reinstall: `brain/` holds memory + this contract + `LEARNINGS.md`;
only `.claude/settings.json` stays under `.claude/`. **Do not relocate the
brain into `.claude/`** — Claude Code guards `.claude/` writes with a
non-suppressible prompt (config dir must not be self-authorizable), so brain
files belong at `brain/`. Never rely on the machine-local store.
[[learnings-log]]
