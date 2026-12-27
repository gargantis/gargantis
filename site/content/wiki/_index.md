---
title: "Gargantis Wiki"
weight: 1
---

**Gargantis** is a [peer-to-peer](peer-to-peer-network.md) protocol for a web
of 3D virtual worlds, joined by [portals](portal.md) the way web pages are
joined by links. The aim is a shared universe that no one owns and no one can
shut down. There is no central server: users' own browsers store the worlds and
run them. Any browser may close at any moment, so the network never depends on
a particular one staying open. It spreads data across many of them and accepts
that some data will be lost. The protocol is still being designed.

This is the **Gargantis wiki**: plain Markdown, version-controlled with the
protocol and built into this Hugo static site (deployed on Cloudflare Workers
and publishable to IPFS). It supersedes the legacy `gargantis.wiki` repo, whose
content described an earlier, now-abandoned vision (a company building a
server-hosted "VR Web"). Entries here are **reframed to the current protocol
vision** — they are not verbatim copies.

## What Gargantis is

**Gargantis is a protocol** — not a company or a product. It defines a
**pure peer-to-peer network of homogeneous [browser nodes](node.md)**. Every
node runs essentially the same software and is **ephemeral** — any node may
disappear at any time, and the protocol assumes this. Some may run as always-on
services and so improve availability and discovery at the margin, but **the
network must never depend on them**, and there is **no central server** in the
architecture. Computation is **JavaScript** on the CPU and **WebGPU** on the
GPU. Content addressing, storage, and transport are built on
**[Helia / IPFS](helia-and-ipfs.md)**.

The network as a whole — the universe of all interconnected worlds — is the
**[Gargantisphere](gargantisphere.md)**. A single world (or region of one) is a
**[Realm](realm.md)**. Realms connect to one another through
**[Portals](portal.md)**, the way web pages link to one another.

## Backbone entries

- [Gargantis Architecture](gargantis-architecture.md) — how the pieces fit
- [Peer-to-Peer Network](peer-to-peer-network.md) — the network model
- [Node](node.md) — the homogeneous browser node
- [Helia and IPFS](helia-and-ipfs.md) — content addressing & transport
- [Gargantisphere](gargantisphere.md) — the universe of realms
- [Realm](realm.md) — a single world / region
- [Portal](portal.md) — links between realms
- [Scene Composition Protocol](scene-composition-protocol.md) — transferring 3D scenes
- [Gargantis Scout](gargantis-scout.md) — the browser-based explorer

## Data & streams

- [Scene Composition Protocol](scene-composition-protocol.md) — transferring 3D scenes
- [JSON-3D](json-3d.md) — the scene/event interchange format
- [Gargontology](gargontology.md) — the vocabulary a scene is built from
- [Structural Stream](structural-stream.md) — slowly-varying structure
- [Parameter Stream](parameter-stream.md) — quickly-varying values
- [Web Stream Message Protocol](web-stream-message-protocol.md) — replicated-log streams
- [The Log](the-log.md) — append-only records, and why they converge

## Scene & simulation

- [Scene Hierarchy](scene-hierarchy.md) — the tree of objects a node renders
- [Transform](transform.md) — position, rotation, scale
- [Mesh](mesh.md) — surfaces as triangles
- [Vertex](vertex.md) — points and their attributes
- [GPU Primitives](gpu-primitives.md) — geometry grown on the GPU from a few
  numbers, with a live demo
- [Bounding Volume Hierarchy](bounding-volume-hierarchy.md) — subscribing to what you can see
- [Game Loop](game-loop.md) — the per-realm simulation step
- [Persona](persona.md) — how a user is represented, and travels

Each entry carries an **External links** section pointing at the prior art for
its idea — the industry-standard formats, algorithms, and papers that solve a
similar problem — so an entry can be read against what already exists rather
than in isolation.

## Deferred (added in later passes)

Materials & lighting. Stale legacy pages (AWS/CloudFront origin, Steam client,
GitLab/Terraform, Aeron) are intentionally **not** migrated; their durable ideas
are folded into the entries above.

Several entries record an open question rather than a decision — rotation
representation, baselining, total order across peers, persona identity. These
are marked **not yet specified** in place; none is settled by being written
down here.

## Open problems

- [Open Problems](open-problems.md) — the register of known conceptual
  conflicts, gaps, and inconsistencies across these entries

The in-place **not yet specified** markers say *that* a question is open.
[Open Problems](open-problems.md) says *what breaks if it stays open*, and
carries the conflicts that span more than one entry — where entries contradict
each other, or assert as settled something no entry specifies.
