---
title: "Gargantis Wiki"
weight: 1
---

# Gargantis Wiki

This is the **Gargantis wiki**: plain Markdown, version-controlled with the
protocol and built into this Hugo static site (deployed on Cloudflare Workers
and publishable to IPFS). It supersedes the legacy `gargantis.wiki` repo, whose
content described an earlier, now-abandoned vision (a company building a
server-hosted "VR Web"). Entries here are **reframed to the current protocol
vision** — they are not verbatim copies.

## What Gargantis is

**Gargantis is a protocol** — not a company or a product. It defines a
**pure peer-to-peer network of homogeneous [browser nodes](Node.md)**. Every
node runs essentially the same software and is **ephemeral** — any node may
disappear at any time, and the protocol assumes this. Some may run as always-on
services and so improve availability and discovery at the margin, but **the
network must never depend on them**, and there is **no central server** in the
architecture. Computation is **JavaScript** on the CPU and the **GPU via
WebGL**. Content addressing, storage, and transport are built on
**[Helia / IPFS](Helia-and-IPFS.md)**.

The network as a whole — the universe of all interconnected worlds — is the
**[Gargantisphere](Gargantisphere.md)**. A single world (or region of one) is a
**[Realm](Realm.md)**. Realms connect to one another through
**[Portals](Portal.md)**, the way web pages link to one another.

## Backbone entries

- [Gargantis Architecture](Gargantis-Architecture.md) — how the pieces fit
- [Peer-to-Peer Network](Peer-to-Peer-Network.md) — the network model
- [Node](Node.md) — the homogeneous browser node
- [Helia and IPFS](Helia-and-IPFS.md) — content addressing & transport
- [Gargantisphere](Gargantisphere.md) — the universe of realms
- [Realm](Realm.md) — a single world / region
- [Portal](Portal.md) — links between realms
- [Scene Composition Protocol](Scene-Composition-Protocol.md) — transferring 3D scenes
- [Gargantis Scout](Gargantis-Scout.md) — the browser-based explorer

## Deferred (added in later passes)

JSON-3D, Scene Hierarchy, Structural Stream, Parameter Stream, The Log,
Web Stream Message Protocol, Game Loop, Persona, Gargontology, Transform,
Mesh, Vertex, Bounding Volume Hierarchy, materials & lighting. Stale legacy
pages (AWS/CloudFront origin, Steam client, GitLab/Terraform, Aeron) are
intentionally **not** migrated; their durable ideas are folded into the
entries above.
