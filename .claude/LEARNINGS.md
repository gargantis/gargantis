# Gargantis — learnings & self-improvement log

Append-only feedback loop. When the user corrects or redirects, record it here
as **Feedback → Change** so the adjustment is durable, in git, and applied
going forward. **Paraphrase feedback neutrally and objectively — never quote
the user directly and never refer to them by name, especially when the
feedback is frustrated or annoyed.** Revisit before similar work. Newest at
top.

---

### 2026-05-17 — Session bootstrapping the monorepo

- **Feedback:** Don't build multi-repo machinery; gargantis is the only repo
  worked in, everything else gets subsumed as subdirs.
  **Change:** Default to single-repo solutions. No sync scripts / cross-repo
  config unless explicitly asked. Removed the shared-rules machinery.

- **Feedback:** Assuming a `docs/` directory was an unfounded structural
  assumption.
  **Change:** Don't invent directory structures or scaffolding. Propose the
  minimum; confirm structure before creating it.

- **Feedback:** All rules and memory must live in source control, not the
  machine-local store (must survive reinstall on another machine).
  **Change:** Brain lives in repo `.claude/` (memory, LEARNINGS, settings),
  loaded via `CLAUDE.md` `@import`. Machine-local store = disposable breadcrumb.

- **Feedback:** Be very autonomous; stop prompting for things that don't need
  it; don't waste time.
  **Change:** Adopted the autonomy tiers in
  [memory/agent-operating-model.md](memory/agent-operating-model.md). Lead with
  results, terse, no status theater, no re-teeing-up topics.

- **Feedback:** Keep responses high-level when asked; don't elaborate beyond
  the requested altitude.
  **Change:** Match requested altitude; don't pad with detail or options that
  weren't asked for.

- **Feedback:** All artifacts (code, docs, and Claude's own config) must tend
  toward highest accuracy/readability with low technical debt; proactively
  suggest improvements including pure refactors.
  **Change:** Added the "Quality bar" rule to `CLAUDE.md`; proactive
  improvement/refactor suggestions are now standing behavior.

- **Feedback:** Trailing optional questions (*"want me to apply it?"*, *"say
  the word"*) on reversible, fail-safe work counted as unwanted prompting.
  **Change:** Sharpened the autonomy tiers: "flag" = past tense (done +
  surfaced + undo offered), never "ask"; stop-and-ask only for
  irreversible / blast-radius-escaping / external-paid; "adjacent to
  isolation" is not a stop. Added explicit anti-patterns incl. no
  optional-question turn-enders. Applied immediately by executing the
  settings.json refactor instead of re-asking.

- **Feedback:** Proposing a git-ignored `settings.local.json` violated the
  everything-in-source-control principle.
  **Change:** Never create/write any file named `*local*` (e.g.
  `settings.local.json`). Machine-specific values that must persist go in the
  **committed** file with an absolute path, consistent with the `/home/paul/…`
  paths already hardcoded in `CLAUDE.md`/`includeIf`. Autonomy must respect
  foundational principles, not just reversibility. Put `env.GH_CONFIG_DIR` in
  committed `.claude/settings.json`.

- **Feedback:** Spending minutes on a simple question is too slow; be more
  responsive.
  **Change:** Triage every request by complexity. Simple/factual → immediate
  terse answer, no tools, no deep deliberation. Reserve investigation and long
  reasoning for risky, ambiguous, or multi-step work. (`/fast` is a user-side
  speed lever on Opus 4.7.)

- **Feedback:** Recurring permission prompts were unwanted; root cause was
  `git add/commit/push` permission dialogs fired 2–3×/turn by an
  encode-and-commit reflex on every piece of feedback.
  **Change:** Allowlisted routine git (add/commit/push/rm/mv/restore/switch/
  checkout) in `.claude/settings.json` — safe because gargantis is
  blast-radius-isolated and git is reversible. Behaviorally: batch durable
  edits, commit at meaningful units (not per sentence), don't narrate the
  ritual. The earlier skill rule "don't allowlist mutating git" is overridden
  for this isolated project.

- **Feedback:** Direct quotes and name references are unwanted, particularly
  when the wording is frustrated or annoyed.
  **Change:** Rewrote all entries as neutral paraphrases with no quotes and no
  name; refer to the requester only as "the user". Rule added to this header
  and the operating-model anti-patterns.

- **Feedback:** Prompts recurred; diagnose the root cause before fixing, and
  whenever a prompt occurs, ask whether it was appropriate and fix it if not
  (clearly).
  **Change:** Root-caused all three prompt channels (Bash-not-allowed,
  `sed -i`, `Edit`/`Write` tools) instead of patching one. Repo-scoped
  `Edit`/`Write` allowed in settings; prefer Edit tool over `sed -i`; minimize
  mutations per turn. Added a diagnosis-first rule and a post-prompt
  `PROMPT CHECK` protocol to the operating model.

- **Feedback:** Asked whether researching authoritative Claude Code mechanics
  would help.
  **Change:** Verified via the Claude Code guide. Corrected two wrong prior
  claims (settings `env` *does* reach the Bash tool, vindicating prefix
  removal; permission rules take effect immediately, no reload). Fixed the
  import graph: `CLAUDE.md` now auto-loads `agent-operating-model.md` (the
  behavioral contract) and no longer auto-loads the unbounded append-only
  `LEARNINGS.md`, which becomes the on-demand archive — keeping the
  always-loaded set lean per the <200-line guidance.
