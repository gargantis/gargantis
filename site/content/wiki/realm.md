---
title: "Realm"
---

A **realm** is a region of the [Gargantisphere](gargantisphere.md) served by a
single [game loop](game-loop.md). It is the unit of world simulation and
authoring: a realm has its own scene, its own physics, and its own avatars.

A realm is **published into and replicated across** the
[peer-to-peer network](peer-to-peer-network.md) rather than hosted on a server.
Its scene is expressed via the [Scene Composition Protocol](scene-composition-protocol.md)
as a [Scene Hierarchy](scene-hierarchy.md), carried by
[structural](structural-stream.md) and [parameter](parameter-stream.md) streams.
[Nodes](node.md) subscribe only to the partitions of a realm they can currently
see, bounded by a [Bounding Volume Hierarchy](bounding-volume-hierarchy.md); a
large or busy realm may be split into multiple seamlessly-joined sub-realms to
spread load across peers.

Realms connect to other realms through [portals](portal.md). A visitor moving
between realms is the Gargantisphere's analogue of following a hyperlink.

## See also

- [Gargantisphere](gargantisphere.md) · [Portal](portal.md) ·
  [Game Loop](game-loop.md)
