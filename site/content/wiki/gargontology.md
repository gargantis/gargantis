---
title: "Gargontology"
---

The **Gargontology** is the ontology, or abstract schema, underlying the
[Scene Composition Protocol](scene-composition-protocol.md) of the
[Gargantisphere](gargantisphere.md). It names the classes and properties a scene
is built from, so that independently-authored [realms](realm.md) and
independently-written [nodes](node.md) mean the same thing by "mesh" or
"rotation".

## List of classes

* [Vertex](vertex.md)
* Line
* Curve
* Polygon
* [Mesh](mesh.md)
* Image
* Affine [Transform](transform.md)
* Rotation

## Why an ontology rather than a fixed schema

[JSON-3D](json-3d.md) extends [JSON-LD](https://json-ld.org/), and the
Gargontology is the vocabulary its `@context` points at. That buys two things a
fixed struct definition does not, both of which matter here specifically.

Terms are identified by IRI, so a realm can introduce vocabulary nobody has seen
without colliding with anyone else's and without a registry to allocate names —
and a network with [no central authority](peer-to-peer-network.md) has nowhere
to put a registry. And a node that does not understand a term can still parse
the document and render what it does understand, which is the only workable
stance when every node is ephemeral, versions are never uniform, and no one can
force an upgrade.

The class list above is the legacy sketch and it is thin: it names geometry but
not materials, lighting, or events, all of which the protocol needs. It is
**not yet a specification**.

## External links

Similar concepts and prior art:

* [Ontology (information science)](https://en.wikipedia.org/wiki/Ontology_(information_science)) on Wikipedia
* [RDF](https://en.wikipedia.org/wiki/Resource_Description_Framework) and [OWL](https://en.wikipedia.org/wiki/Web_Ontology_Language) — the standard vocabulary stack JSON-LD descends from
* [JSON-LD](https://json-ld.org/) — contexts, IRIs, and the `@context` mechanism; [playground](https://json-ld.org/playground/)
* [schema.org](https://en.wikipedia.org/wiki/Schema.org) — a large shared vocabulary that works in practice at web scale
* [Open Metaverse Interoperability Group](https://github.com/omigroup/omigroup) — vocabulary for objects and identity across worlds

## See also

- [Scene Composition Protocol](scene-composition-protocol.md) ·
  [JSON-3D](json-3d.md) · [Mesh](mesh.md) · [Vertex](vertex.md) ·
  [Transform](transform.md)
