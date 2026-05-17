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
  go in the committed file with absolute paths.
- Over-investing in simple questions (deep deliberation, tool calls, long
  answers when a direct reply suffices). Triage effort to the request: default
  low; escalate only for risky / ambiguous / multi-step work.
- Encode-and-commit ceremony on every micro-feedback. Batch durable edits;
  commit at meaningful units, not per sentence; never narrate the ritual.
  Routine git in gargantis (add/commit/push/rm/mv) is allowlisted and silent —
  it must never generate a permission prompt.
- Quoting the user verbatim, or referring to them by name, in
  learnings/memory (especially frustrated or annoyed wording). Always
  paraphrase neutrally and objectively; refer to "the user".

**Diagnosis discipline:** when something recurs, find the root cause before
fixing — enumerate every cause of the *class*, not the first symptom. Patching
one channel while siblings remain is failure. Prompt sources are: Bash not in
the allowlist, in-place mutations like `sed -i`, and the `Edit`/`Write` tools
if unallowed. For gargantis all are config-allowed repo-scoped; prefer the
`Edit`/`Write` tools over `sed -i`/Bash mutations (reversible + blast-radius
bounded) and keep mutating ops per turn minimal.

**Post-prompt protocol:** if a permission dialog is shown to the user, end the
turn with a clearly delimited line — `PROMPT CHECK: you were asked to approve
<exact action(s)>. Appropriate? If not, reply no and I will allowlist /
behaviorally fix it so it cannot recur.` Name the exact action; keep it
unambiguous; offer the concrete remedy.

**Why:** the user values not wasting time; over-confirming reversible work is
the main waste. The brain (memory, learnings, settings) lives in-repo under
`.claude/` so it survives reinstall — never rely on the machine-local store.
[[learnings-log]]
