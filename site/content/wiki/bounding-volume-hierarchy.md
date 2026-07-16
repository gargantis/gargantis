---
title: "Bounding Volume Hierarchy"
---

A **Bounding Volume Hierarchy (BVH)** is a tree of nested bounding volumes over
a set of geometry. Each leaf holds primitives; each interior node holds a volume
enclosing all of its children. A query — "what does this ray hit?", "what is
inside this box?" — descends from the root and prunes any subtree whose volume
already fails the test, so cost scales with the answer rather than with the size
of the world.

## Role in Gargantis

The BVH is what makes **locality of interest** implementable. A [node](node.md)
subscribes to the parts of a [realm](realm.md) it can currently see rather than
to the whole world: it walks the realm's BVH against its view volume and pulls
streams only for the partitions that survive. Traffic then scales with attention
rather than with world size — a precondition for a
[peer-to-peer network](peer-to-peer-network.md), where there is no server to do
that filtering on anyone's behalf.

The same structure serves the classic uses: view-frustum culling, collision and
picking queries, and level-of-detail selection.

## Construction

Build strategies trade query quality against rebuild cost, which matters because
a realm's contents move:

- **Top-down** splitting, typically with a surface-area heuristic — best query
  performance, most expensive to build.
- **Bottom-up** agglomerative merging.
- **Linear / Morton-code (LBVH)** — sorts primitives along a space-filling
  curve; cheap enough to rebuild continuously, at some query cost.

Alternative spatial indexes trade off differently: octrees and k-d trees
partition *space*, whereas a BVH partitions *objects* and lets sibling volumes
overlap.

## External links

Similar concepts and prior art:

* [Bounding volume hierarchy](https://en.wikipedia.org/wiki/Bounding_volume_hierarchy) on Wikipedia
* [Octree](https://en.wikipedia.org/wiki/Octree), [k-d tree](https://en.wikipedia.org/wiki/K-d_tree), and [binary space partitioning](https://en.wikipedia.org/wiki/Binary_space_partitioning) — space-partitioning alternatives
* [R-tree](https://en.wikipedia.org/wiki/R-tree) — the same nested-bounds idea in [spatial databases](https://en.wikipedia.org/wiki/Spatial_database)
* [Viewing frustum](https://en.wikipedia.org/wiki/Viewing_frustum) and [hidden-surface determination](https://en.wikipedia.org/wiki/Hidden-surface_determination)
* [Level of detail](https://en.wikipedia.org/wiki/Level_of_detail_(computer_graphics)) — the other thing a hierarchy of bounds is good for

## See also

- [Realm](realm.md) · [Node](node.md) ·
  [Gargantis Architecture](gargantis-architecture.md)
