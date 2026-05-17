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
