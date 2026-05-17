# Gargantis

**Gargantis is a protocol** — not a company or product name.

## High-level goals

- A **pure peer-to-peer** network of **browser-based nodes**. The node software
  is homogeneous: some nodes may run as an always-on service to provide a more
  stable base, but they run essentially the same software. There is no central
  server in the architecture.
- Computation in **JavaScript** and on the **GPU via WebGL**.
- Built on **Helia** (IPFS in JavaScript) as a core building block.
- This **monorepo is the single home for everything** going forward. The other
  `gargantis-*` repositories and the legacy wiki are historical reference and
  are left untouched.
- **Documentation** (including a wiki) is built with **Hugo** as a static site,
  deployed on **Cloudflare Workers** (statically — Cloudflare Pages is
  deprecated) and also deployable to **IPFS**.

_This is intentionally high-level; detail is deferred._

## Scope

This monorepo is the **single home for the entire Gargantis protocol** going
forward: its implementation, its documentation, and the agent configuration
used to develop it. The legacy `gargantis-*` repositories and the old
`gargantis.wiki` are historical reference only and are left untouched; their
durable ideas are folded in here over time. Nothing in this project couples to
any other repository.

## Repository layout

| Path | Purpose |
|------|---------|
| `README.md` | High-level goals and this orientation map. |
| `CLAUDE.md` | Agent operating rules; auto-loaded by Claude Code (imports `brain/`). |
| `brain/` | Agent durable memory, in source control so it survives reinstall: `MEMORY.md` (index), `agent-operating-model.md` (autonomy/behavior contract), `LEARNINGS.md` (feedback→change log). |
| `.claude/` | Claude Code harness config — the permission allowlist and the SessionStart hook enforcing GitHub-identity isolation. |
| `wiki/` | Protocol documentation, authored as plain Markdown (GitHub-renderable). Becomes Hugo content (see below). |
| `LICENSE` | Project license. |
| `gargantis.code-workspace` | Multi-root VS Code workspace; also mounts the legacy `gargantis-*` repos read-only for reference. |

### Planned

- **`site/`** — the documentation static site, built with **Hugo** using the
  **standard single-tree layout** (`site/hugo.toml`, `site/content/`,
  `site/layouts/`, theme, generated `site/public/` git-ignored). The wiki
  Markdown moves under `site/content/wiki/`; a Goldmark link render hook keeps
  the `[Page](Page.md)` wiki-link style valid on both GitHub and Hugo. Built
  output deploys to **Cloudflare Workers** (static; Pages is deprecated) and is
  also publishable to **IPFS**.
- **Protocol implementation** — the JavaScript + WebGL node software (built on
  Helia/IPFS) lands as additional top-level packages.
- **Legacy `gargantis-*` content** — subsumed as subdirectories incrementally.
