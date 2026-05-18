---
title: "Scene Composition Protocol"
---

The **Scene Composition Protocol (SCP)** specifies how a 3D scene is transferred
between [nodes](Node.md) over the [peer-to-peer network](Peer-to-Peer-Network.md)
and assembled into the [Scene Hierarchy](Scene-Hierarchy.md) a [node](Node.md)
renders.

## Model

A world is modeled as a hierarchy. Each level has its own coordinate system and
a [transform](Transform.md) mapping a contained coordinate system into its
container. Parameters may carry higher-order derivatives — e.g. a point's
position may also specify velocity and acceleration so motion can be
extrapolated between updates.

Core element classes (the [Gargontology](Gargontology.md) defines the full
schema):

- Point / [Vertex](Vertex.md)
- Line, Curve, Polygon
- [Mesh](Mesh.md)
- Image
- Affine [Transform](Transform.md) (position, rotation, scale)
- Rotation

## Transport

SCP is carried by two stream kinds — a [Structural Stream](Structural-Stream.md)
for slowly-varying structure and a [Parameter Stream](Parameter-Stream.md) for
quickly-varying values — both expressed in [JSON-3D](JSON-3D.md) and delivered
over the [Web Stream Message Protocol](Web-Stream-Message-Protocol.md) using
[log](The-Log.md) semantics on [Helia / IPFS](Helia-and-IPFS.md) pubsub.

## See also

- [JSON-3D](JSON-3D.md) · [Scene Hierarchy](Scene-Hierarchy.md) ·
  [Gargantis Architecture](Gargantis-Architecture.md)
