---
title: "Scene Composition Protocol"
---

The **Scene Composition Protocol (SCP)** specifies how a 3D scene is transferred
between [nodes](node.md) over the [peer-to-peer network](peer-to-peer-network.md)
and assembled into the [Scene Hierarchy](scene-hierarchy.md) a [node](node.md)
renders.

## Model

A world is modeled as a hierarchy. Each level has its own coordinate system and
a [transform](transform.md) mapping a contained coordinate system into its
container. Parameters may carry higher-order derivatives — e.g. a point's
position may also specify velocity and acceleration so motion can be
extrapolated between updates.

Core element classes (the [Gargontology](gargontology.md) defines the full
schema):

- Point / [Vertex](vertex.md)
- Line, Curve, Polygon
- [Mesh](mesh.md)
- Image
- Affine [Transform](transform.md) (position, rotation, scale)
- Rotation

## Transport

SCP is carried by two stream kinds — a [Structural Stream](structural-stream.md)
for slowly-varying structure and a [Parameter Stream](parameter-stream.md) for
quickly-varying values — both expressed in [JSON-3D](json-3d.md) and delivered
over the [Web Stream Message Protocol](web-stream-message-protocol.md) using
[log](the-log.md) semantics on [Helia / IPFS](helia-and-ipfs.md) pubsub.

## See also

- [JSON-3D](json-3d.md) · [Scene Hierarchy](scene-hierarchy.md) ·
  [Gargantis Architecture](gargantis-architecture.md)
