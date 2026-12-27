---
title: "Node"
---

A **node** is a single participant in the Gargantis
[peer-to-peer network](peer-to-peer-network.md). Nodes are **homogeneous**:
every node runs essentially the same software, in the **browser**, using
**JavaScript** for logic and **WebGPU**, the newer way for a web page to use the
graphics processor (GPU), for rendering and GPU computation. There is no
fallback to the older WebGL, so a browser that does not have WebGPU yet cannot
run a node ([OP-24](open-problems.md#op-24--the-wiki-says-webgl-and-the-gpu-primitives-use-webgpu)).

There is no client/server split. A node that renders a scene for a user and a
node run headless as an always-on peer are the *same software* in different
configurations. **Every node is ephemeral** — including the always-on one,
which may still vanish at any time; the protocol assumes this and **must never
depend on any node persisting**. An always-on configuration is not privileged:
it merely improves availability and discovery for others at the margin, while
the network stays correct with none.

## Responsibilities

- Join the [P2P network](peer-to-peer-network.md) and discover peers via
  [Helia / IPFS](helia-and-ipfs.md).
- Subscribe to the [realm](realm.md) partitions currently of interest (visible),
  using the [Bounding Volume Hierarchy](bounding-volume-hierarchy.md) to bound
  what it pulls.
- Assemble the [Scene Hierarchy](scene-hierarchy.md) from incoming
  [structural](structural-stream.md) and [parameter](parameter-stream.md)
  streams via the [Scene Composition Protocol](scene-composition-protocol.md).
- Run the per-realm [game loop](game-loop.md) when it is contributing
  simulation, and render via WebGPU.
- Represent the user through a [persona](persona.md).

The browser-facing explorer that lets a person walk the
[Gargantisphere](gargantisphere.md) is [Gargantis Scout](gargantis-scout.md).

## See also

- [Peer-to-Peer Network](peer-to-peer-network.md) ·
  [Gargantis Architecture](gargantis-architecture.md)
