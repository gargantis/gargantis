<img src="site/static/favicon.svg" alt="" width="96" align="right">

# Gargantis

**Gargantis is a protocol** — not a company or product name.

## High-level goals

- A **pure peer-to-peer** network of **browser-based nodes**. The node software
  is homogeneous, and **every node is ephemeral** — any node may disappear at
  any time, and the protocol assumes this as the normal case. Some nodes may
  run as an always-on service and so improve availability and discovery at the
  margin, but they run the same software and **the network must never depend on
  them**: correctness and liveness must hold with none. There is no central
  server in the architecture.
- **Data persistence is redundant and best-effort, not guaranteed.** Content
  lives in ordinary (possibly long-lived) browser sessions, held across the
  ephemeral swarm with redundancy via **erasure coding** and continuously
  re-replicated as nodes churn. Durability is therefore probabilistic and
  **some data will be lost** — an accepted property of an all-ephemeral
  network, not a defect.
- Computation in **JavaScript** on the CPU and **WebGPU** on the GPU. WebGPU is
  required: a browser without it cannot run a node.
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
`gargantis.wiki` are historical reference; their durable ideas are folded in
here over time. Nothing in this project couples to any other repository.

**The wiki lives at `site/content/wiki/`** — that is the live one, and the only
one to edit. It supersedes the legacy `gargantis.wiki` repo, whose content
describes the earlier, abandoned vision (a company building a server-hosted "VR
Web") and now contradicts the protocol outright: servers multicasting to
clients, an S3/CloudFront origin, a subscription revenue model. Read
`gargantis.wiki` only as an archive of where the ideas came from.

## Repository layout

| Path | Purpose |
|------|---------|
| `README.md` | High-level goals and this orientation map. |
| `CLAUDE.md` | Agent operating rules; auto-loaded by Claude Code (imports `brain/`). |
| `brain/` | Agent durable memory, in source control so it survives reinstall: `MEMORY.md` (index), `agent-operating-model.md` (autonomy/behavior contract), `LEARNINGS.md` (feedback→change log), `friction/` and `patterns/` (claude-kit self-improvement notes and the permission-prompt log). |
| `.claude/` | Claude Code harness config — the permission allowlist, plus the rules, skills and hooks rendered from the shared [claude-kit](https://github.com/bitsy-services/claude-kit) (submodule `vendor/kit`; slices chosen in `kit.json`). |
| `site/` | Documentation site — Hugo with the **hugo-book** theme (git submodule under `site/themes/`, TOML config), the same setup as the other repos' Hugo sites (`bitsy-services/wiki`, `uniteum/docs`, …). The live wiki (superseding `gargantis.wiki`) is GitHub-renderable plain Markdown in `site/content/wiki/`, page names lowercase; a Goldmark render hook keeps `[text](page.md)` links valid on both GitHub and Hugo, and renders a not-yet-written target as muted text so entries can link ahead of themselves. A page's frontmatter `title` is its h1, so a page body starts at `##`. The logo is `site/static/favicon.svg`; `python3 site/favicons.py` renders the PNG and ICO favicons from it. The live demos on the wiki's GPU Primitives page are plain files in `site/static/gpu/`; `node site/gpu-check.mjs` checks them in a headless browser. Build with `hugo -s site`; output `site/public/` (git-ignored) deploys to Cloudflare Workers and is publishable to IPFS. |
| `wrangler.jsonc` | Deploy config: the site as an assets-only Cloudflare Worker (no Worker script, request logs off). Cloudflare builds every push with `site/build.sh`, which pins Hugo: `main` goes to gargantis.com, any other branch to a Preview at `<branch>.gargantis.com`. |
| `package.json` | Pins the wrangler that Cloudflare's builds run, with `package-lock.json`. |
| `LICENSE` | Project license. |
| `gargantis.code-workspace` | Multi-root VS Code workspace; also mounts the legacy `gargantis-*` repos read-only for reference. |

### Planned

- **Protocol implementation** — the JavaScript + WebGPU node software (built on
  Helia/IPFS) lands as additional top-level packages.
- **Legacy `gargantis-*` content** — subsumed as subdirectories incrementally.
