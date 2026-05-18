---
title: "Node"
---

A **node** is a single participant in the Gargantis
[peer-to-peer network](Peer-to-Peer-Network.md). Nodes are **homogeneous**:
every node runs essentially the same software, in the **browser**, using
**JavaScript** for logic and **WebGL** for rendering and GPU computation.

There is no client/server split. A node that renders a scene for a user and a
node run headless as an always-on peer are the *same software* in different
configurations. **Every node is ephemeral** — including the always-on one,
which may still vanish at any time; the protocol assumes this and **must never
depend on any node persisting**. An always-on configuration is not privileged:
it merely improves availability and discovery for others at the margin, while
the network stays correct with none.

## Responsibilities

- Join the [P2P network](Peer-to-Peer-Network.md) and discover peers via
  [Helia / IPFS](Helia-and-IPFS.md).
- Subscribe to the [realm](Realm.md) partitions currently of interest (visible),
  using the [Bounding Volume Hierarchy](Bounding-Volume-Hierarchy.md) to bound
  what it pulls.
- Assemble the [Scene Hierarchy](Scene-Hierarchy.md) from incoming
  [structural](Structural-Stream.md) and [parameter](Parameter-Stream.md)
  streams via the [Scene Composition Protocol](Scene-Composition-Protocol.md).
- Run the per-realm [game loop](Game-Loop.md) when it is contributing
  simulation, and render via WebGL.
- Represent the user through a [persona](Persona.md).

The browser-facing explorer that lets a person walk the
[Gargantisphere](Gargantisphere.md) is [Gargantis Scout](Gargantis-Scout.md).

## See also

- [Peer-to-Peer Network](Peer-to-Peer-Network.md) ·
  [Gargantis Architecture](Gargantis-Architecture.md)
