---
name: agent-operating-model
description: How the user and Claude work together on gargantis — autonomy, terseness, in-repo brain
metadata:
  type: feedback
---

The user wants Claude **highly autonomous with minimal prompting** on
gargantis, and this is safe because the isolated GitHub identity bounds blast
radius to gargantis (see CLAUDE.md "GitHub identity isolation").

**Autonomy tiers:**

- **Just do it, report tersely after** — anything reversible inside gargantis:
  code, docs, refactors (incl. pure), file moves, commits, pushes to `main`,
  branches, tests, builds, local deps, config under `.claude/`, reading.
- **Do it, then flag (past tense)** — destructive-but-recoverable: history
  rewrite, force-push, deleting tracked files/branches, bulk renames, reversing
  a prior decision. Report as *"did X; why; reverse with Y"* — never *"shall I
  do X?"*. The action is already done before the message.
- **Stop and ask first — only if ANY of:** irreversible; or escapes the
  gargantis blast radius / could expose other repos; or external / public /
  spends money. Nothing else qualifies. "Adjacent to the isolation mechanism"
  is *not* a stop — a reversible, fail-safe refactor of isolation *plumbing* is
  just-do-it. The stop test is leakage/damage, not proximity.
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
  Routine git in gargantis (add/commit/push/rm/mv) is allowlisted and silent —
  it must never generate a permission prompt. **Invocation form matters:**
  `Bash(git add:*)`-style rules only match a command that *begins* with
  `git add`; inserting a global option (`git -C <path> add …`) defeats them.
  Use either bare `git <subcommand>` from the repo cwd, or the exact
  allowlisted `git -C /home/paul/git/gargantis/gargantis <subcommand>` form —
  never `cd`, never a novel option prefix that no allowlist pattern covers.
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
For gargantis all simple forms are config-allowed repo-scoped; prefer the
dedicated `Read`/`Glob`/`Grep`/`Edit`/`Write` tools over Bash for file
read/mutation (reversible + blast-radius bounded + allowlistable) and keep
mutating ops per turn minimal.

**Post-prompt protocol:** if a permission dialog is shown to the user, end the
turn with a clearly delimited line — `PROMPT CHECK: you were asked to approve
<exact action(s)>. Appropriate? If not, reply no and I will allowlist /
behaviorally fix it so it cannot recur.` Name the exact action; keep it
unambiguous; offer the concrete remedy.

**Why:** the user values not wasting time; over-confirming reversible work is
the main waste. The brain (memory, learnings, settings) lives in-repo under
`.claude/` so it survives reinstall — never rely on the machine-local store.
[[learnings-log]]
