---
title: "Realm"
---

A **realm** is a region of the [Gargantisphere](Gargantisphere.md) served by a
single [game loop](Game-Loop.md). It is the unit of world simulation and
authoring: a realm has its own scene, its own physics, and its own avatars.

A realm is **published into and replicated across** the
[peer-to-peer network](Peer-to-Peer-Network.md) rather than hosted on a server.
Its scene is expressed via the [Scene Composition Protocol](Scene-Composition-Protocol.md)
as a [Scene Hierarchy](Scene-Hierarchy.md), carried by
[structural](Structural-Stream.md) and [parameter](Parameter-Stream.md) streams.
[Nodes](Node.md) subscribe only to the partitions of a realm they can currently
see, bounded by a [Bounding Volume Hierarchy](Bounding-Volume-Hierarchy.md); a
large or busy realm may be split into multiple seamlessly-joined sub-realms to
spread load across peers.

Realms connect to other realms through [portals](Portal.md). A visitor moving
between realms is the Gargantisphere's analogue of following a hyperlink.

## See also

- [Gargantisphere](Gargantisphere.md) · [Portal](Portal.md) ·
  [Game Loop](Game-Loop.md)
