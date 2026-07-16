# The live wiki

This is **the** Gargantis wiki (the `gargantis.wiki` repo is a dead archive of
the abandoned server/company vision — never edit it, never cite it as current).
Plain Markdown, GitHub-renderable, page names lowercase, `[text](page.md)` links.

## open-problems.md is a living register — keep it current

[open-problems.md](open-problems.md) records every known conceptual conflict,
gap, and inconsistency across these entries. It is only worth having if it is
true right now, so **update it in the same change that affects it** — never as a
follow-up.

- **Numbers are permanent.** `OP-7` means one issue forever. Never renumber,
  never reuse a retired number; a new issue takes the next unused one.
- **Resolving = moving, not deleting.** Move the entry to `## Resolved`, keep its
  number, and record what settled it. The decision is the point of the register.
- **Discovering an inconsistency means recording it.** When editing any entry,
  ask whether the change resolves an open issue or creates a new one, and say so.
  A conceptual conflict spotted in passing gets an `OP-` entry — do not silently
  fix it, and do not fix it *without* recording it.
- Cite the number in commit messages and discussion (`OP-13`).

## Do not quietly resolve a conflict by editing prose

Most issues here are real design questions, not wording bugs. Rewriting an entry
so two pages *sound* consistent, without deciding the underlying question, is
the worst outcome: it destroys the evidence that the question exists. If you
cannot settle it, sharpen the register entry instead.

## Premise-level issues: stop and ask

Some issues (marked **premise-level**) conflict with goals stated in
`README.md` / `CLAUDE.md` — erasure coding, never depending on permanent nodes,
accepted data loss. Those cannot be resolved by editing a wiki entry: doing so
just creates a second, diverging source of truth. Surface the conflict and ask;
resolving one means changing the premise *and* the wiki together.

## Conventions

- Entries are **reframed to the protocol vision**, not copied from the legacy
  wiki. Legacy framings (servers, origins, native clients, subscriptions) appear
  only as explicitly-labelled prior art.
- Open questions are marked **not yet specified** *in place*, in the entry that
  owns them. `open-problems.md` complements that; it does not replace it — it
  carries the conflicts that span entries and so have no single page to live on.
- Non-backbone entries carry an **External links** section of prior art (see
  `OP-19` — the backbone entries do not yet).
- Adding an entry means adding it to the section list in [_index.md](_index.md).
