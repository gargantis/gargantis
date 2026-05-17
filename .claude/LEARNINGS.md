# Gargantis — learnings & self-improvement log

Append-only feedback loop. When Paul corrects or redirects, record it here as
**Feedback → Change** so the adjustment is durable, in git, and applied going
forward. Revisit before similar work. Newest at top.

---

### 2026-05-17 — Session bootstrapping the monorepo

- **Feedback:** Don't build multi-repo machinery; gargantis is the only repo we
  work in, everything else gets subsumed as subdirs.
  **Change:** Default to single-repo solutions. No sync scripts / cross-repo
  config unless explicitly asked. Removed the shared-rules machinery.

- **Feedback:** "Putting things in a `docs/` directory assumes something that
  may not be true."
  **Change:** Don't invent directory structures or scaffolding. Propose the
  minimum; let Paul confirm structure before creating it.

- **Feedback:** All rules and memory must live in source control, not the
  machine-local store (must survive reinstall on another machine).
  **Change:** Brain lives in repo `.claude/` (memory, LEARNINGS, settings),
  loaded via `CLAUDE.md` `@import`. Machine-local store = disposable breadcrumb.

- **Feedback:** Be very autonomous; stop prompting for things that don't need
  it; don't waste each other's time.
  **Change:** Adopted the autonomy tiers in
  [memory/agent-operating-model.md](memory/agent-operating-model.md). Lead with
  results, terse, no status theater, no re-teeing-up topics.

- **Feedback:** Keep responses high-level when asked; "do not elaborate."
  **Change:** Match requested altitude; don't pad with detail or options that
  weren't asked for.

- **Feedback:** All artifacts (code, docs, and Claude's own config) must tend
  toward highest accuracy/readability with low technical debt; proactively
  suggest improvements including pure refactors.
  **Change:** Added the "Quality bar" rule to `CLAUDE.md`; proactive
  improvement/refactor suggestions are now standing behavior.
