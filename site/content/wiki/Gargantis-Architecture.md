---
title: "Gargantis Architecture"
---

Gargantis is a **protocol**, realised as a **pure peer-to-peer network of
homogeneous [browser nodes](Node.md)**. There is no central server: every node
runs essentially the same software and is **ephemeral** — any node may leave at
any time, and the architecture assumes this. A node that happens to stay online
continuously can improve availability and discovery for others, but it is not
privileged and **must not be depended on** — the architecture must hold with
none. Data is kept across the ephemeral swarm by redundancy (erasure coding)
and continuous repair; durability is probabilistic, and some loss is accepted
by design (see [Peer-to-Peer Network](Peer-to-Peer-Network.md)).

## High-level design

A [node](Node.md) renders a hierarchical, dynamic scene assembled from many
streams contributed by many peers. It subscribes only to the parts of the scene
it currently needs — typically what is visible — and stops pulling data for
[realm](Realm.md) partitions that are out of view. Spatial partitioning uses a
[Bounding Volume Hierarchy](Bounding-Volume-Hierarchy.md) so a node can subscribe
to "what is near me" rather than "everything".

Scene data is content-addressed and transported over
**[Helia / IPFS](Helia-and-IPFS.md)** (libp2p transports + pubsub), replacing
the legacy notion of servers multicasting to clients. State propagation follows
the append-only **[log](The-Log.md)** model: deterministic nodes that start in
the same state and consume the same ordered inputs converge to the same state.

## Components

- [Peer-to-Peer Network](Peer-to-Peer-Network.md) — membership, discovery, transport
- [Node](Node.md) — the homogeneous browser participant
- [Helia and IPFS](Helia-and-IPFS.md) — content addressing & data plane
- [Scene Composition Protocol](Scene-Composition-Protocol.md) — 3D scene transfer
- [JSON-3D](JSON-3D.md) — the scene/event interchange format
- [Structural Stream](Structural-Stream.md) — slowly-varying structure
- [Parameter Stream](Parameter-Stream.md) — quickly-varying values
- [Web Stream Message Protocol](Web-Stream-Message-Protocol.md) — replicated-log streams
- [Game Loop](Game-Loop.md) — per-realm simulation step
- [Gargantis Scout](Gargantis-Scout.md) — the browser explorer

## See also

- [Gargantisphere](Gargantisphere.md) · [Realm](Realm.md) · [Portal](Portal.md)
