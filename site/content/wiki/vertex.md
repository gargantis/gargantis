---
title: "Vertex"
---

A **vertex** is a point of a [mesh](mesh.md) — the atom of renderable geometry.
It is a position, and usually more: a vertex commonly carries a
[normal](https://en.wikipedia.org/wiki/Surface_normal) for lighting,
[UV coordinates](https://en.wikipedia.org/wiki/UV_mapping) for texturing, and
sometimes a colour or skinning weights. These are its **attributes**, and naming
which attributes a vertex may carry is part of what the
[Gargontology](gargontology.md) has to do.

The **vertices** property of a mesh is an ordered list with elements of type
vertex. The ordering is load-bearing rather than incidental: triangles are
defined by *indices* into that list, so a vertex's position in it is its
identity, and sharing one vertex between adjacent triangles is what makes a mesh
a connected surface rather than a pile of loose triangles.

## External links

Similar concepts and prior art:

* [Vertex (computer graphics)](https://en.wikipedia.org/wiki/Vertex_(computer_graphics)) on Wikipedia
* [Vertex buffers](https://www.w3.org/TR/webgpu/#vertex-state) in WebGPU — how attribute arrays reach the GPU; OpenGL and WebGL have the [vertex buffer object](https://en.wikipedia.org/wiki/Vertex_buffer_object)
* [glTF accessors](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html#accessors) — a worked encoding of indexed, typed attribute arrays
* [UV mapping](https://en.wikipedia.org/wiki/UV_mapping) and [surface normals](https://en.wikipedia.org/wiki/Surface_normal) — the two attributes almost every vertex carries

## See also

- [Mesh](mesh.md) · [Transform](transform.md) ·
  [Gargontology](gargontology.md) ·
  [Scene Composition Protocol](scene-composition-protocol.md)
