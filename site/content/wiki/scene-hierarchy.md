---
title: "Scene Hierarchy"
---

The **Scene Hierarchy** is the hierarchical set of objects making up the scene a
[node](node.md) renders. Each level has its own coordinate system, and a
[transform](transform.md) maps a contained object's coordinates into its
container's — so moving a parent moves everything beneath it, and an object's
world placement is the composition of the transforms along its path to the root.

It is the structure the
[Scene Composition Protocol](scene-composition-protocol.md) assembles from
incoming streams: the [structural stream](structural-stream.md) adds, removes,
and re-parents objects, while the [parameter stream](parameter-stream.md) drives
values on objects already present. A [realm](realm.md)'s
[bounding volume hierarchy](bounding-volume-hierarchy.md) is indexed over this
tree, which is what lets a node subscribe to a subtree it can see and ignore the
rest.

Elsewhere this structure is called a **scene graph** — "graph" rather than
"tree" because instancing one subtree in many places (the same [mesh](mesh.md)
drawn a hundred times) makes it a directed acyclic graph.

## External links

Similar concepts and prior art:

* [Scene graph](https://en.wikipedia.org/wiki/Scene_graph) on Wikipedia
* [`Object3D`](https://threejs.org/docs/#api/en/core/Object3D) — the scene-graph node in three.js, which the legacy [Scout](gargantis-scout.md) demos were built on
* [glTF scenes and nodes](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#scenes) — the same parent/child transform tree, serialised
* [X3D](https://www.web3d.org/x3d/what-x3d) and [VRML](https://en.wikipedia.org/wiki/VRML) — declarative scene-graph languages for the web

## See also

- [Scene Composition Protocol](scene-composition-protocol.md) ·
  [Transform](transform.md) · [Mesh](mesh.md) ·
  [Bounding Volume Hierarchy](bounding-volume-hierarchy.md)
