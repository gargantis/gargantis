---
title: "JSON-3D"
---

**JSON-3D** is the JSON format for exchanging virtual-reality scenes and events
between [nodes](node.md). It is an extension of
[JSON-LD](https://en.wikipedia.org/wiki/JSON-LD), so a document carries its own
vocabulary context and can be read as linked data; the classes and properties
that vocabulary names are the [Gargontology](gargontology.md). It borrows
concepts from, but is not compatible with,
[GeoJSON](https://en.wikipedia.org/wiki/GeoJSON).

JSON-3D is what the [Scene Composition Protocol](scene-composition-protocol.md)
puts on the wire: the [scene hierarchy](scene-hierarchy.md) with its
[transforms](transform.md) and [meshes](mesh.md) as structure, plus the events
and value updates that flow over [structural](structural-stream.md) and
[parameter](parameter-stream.md) streams.

## Relationship to glTF and USD

The industry has since converged on formats that overlap JSON-3D's remit.
**glTF** in particular is a JSON scene format designed for efficient
transmission and for loading straight into GPU buffers, and it is now the
de-facto interchange format for 3D on the web; **USD** occupies the same ground
for composed, large-scale scenes.

Both are prior art for anything JSON-3D specifies, and any case for a distinct
format has to rest on what Gargantis needs and they do not: streamed *events*
and continuously-varying parameters with
[higher-order derivatives](parameter-stream.md), rather than a static scene
delivered as a file. That case is **not yet argued in detail**, and adopting or
profiling an existing format remains open.

## External links

Similar concepts and prior art:

* [glTF](https://www.khronos.org/gltf/) — Khronos; the [2.0 specification](https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html) and [Wikipedia](https://en.wikipedia.org/wiki/GlTF)
* [Universal Scene Description (USD)](https://openusd.org/) — [Wikipedia](https://en.wikipedia.org/wiki/Universal_Scene_Description)
* [JSON-LD](https://json-ld.org/) — the [playground](https://json-ld.org/playground/) and [Wikipedia](https://en.wikipedia.org/wiki/JSON-LD)
* [GeoJSON](https://en.wikipedia.org/wiki/GeoJSON) — the same "JSON for one domain of geometry" idea, and JSON-3D's acknowledged influence
* [X3D](https://www.web3d.org/x3d/what-x3d) and [VRML](https://en.wikipedia.org/wiki/VRML) — earlier web-3D scene languages, both with JSON and XML encodings
* [Open Metaverse Interoperability Group](https://github.com/omigroup/omigroup) — cross-world scene and identity interchange

## See also

- [Scene Composition Protocol](scene-composition-protocol.md) ·
  [Gargontology](gargontology.md) · [Scene Hierarchy](scene-hierarchy.md) ·
  [Structural Stream](structural-stream.md)
