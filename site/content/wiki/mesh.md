---
title: "Mesh"
---

A **mesh** is a graphical object that represents a surface as a two-dimensional
web-like network of interconnected [vertices](vertex.md), lines, and triangles.
It is how a [realm](realm.md)'s geometry reaches the GPU: triangles are the only
surfaces that WebGPU draws, so any richer surface is reduced to them first.

A mesh sits in the [scene hierarchy](scene-hierarchy.md) beneath a
[transform](transform.md) that places it. Its geometry is **bulk data** — large,
immutable, and typically reused across many placements — which makes it the part
of a scene that content addressing suits best: a mesh is fetched once by hash
from any peer holding it via [Helia / IPFS](helia-and-ipfs.md) and instanced
wherever it is needed, rather than travelling in the
[parameter stream](parameter-stream.md) alongside values that change every
frame. Structure and bulk move on different terms; see
[Structural Stream](structural-stream.md).

## Properties

* [vertices](vertex.md) — an ordered list with elements of type
  [vertex](vertex.md)

## External links

Similar concepts and prior art:

* [Polygon mesh](https://en.wikipedia.org/wiki/Polygon_mesh) and [triangle mesh](https://en.wikipedia.org/wiki/Triangle_mesh) on Wikipedia
* [glTF meshes](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#meshes) — how the de-facto web-3D format encodes the same thing
* [Wavefront .obj](https://en.wikipedia.org/wiki/Wavefront_.obj_file) — the long-lived plain-text mesh interchange format
* [Doubly connected edge list](https://en.wikipedia.org/wiki/Doubly_connected_edge_list) — connectivity structures for meshes that must be edited rather than only drawn

## See also

- [Vertex](vertex.md) · [Scene Hierarchy](scene-hierarchy.md) ·
  [Transform](transform.md) · [Gargontology](gargontology.md)
