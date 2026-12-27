---
title: "GPU Primitives"
---

A **GPU primitive** is a function that runs on the graphics processor (GPU) and
turns a few numbers into geometry. A [mesh](mesh.md) is a shape that has to be
stored and sent; a primitive is a shape that each [node](node.md) works out for
itself. (The word also names the points, lines and triangles that a GPU draws.
The primitives on this page are a level above those, and are made of them.)

Every primitive here takes the same arguments: a **position**, an
**orientation** and **dimensions**, which place it in the world, and a **seed**,
a whole number that picks one of its variations. A separate set of
**meta-parameters** holds what all the variations share.

This page is a workbench. It shows what primitives can do and settles nothing
about the protocol: how a scene would name one, in [JSON-3D](json-3d.md) or the
[Gargontology](gargontology.md), is **not yet specified**.

## Tree

A tree is a trunk, boughs on the trunk, twigs on the boughs and leaves on the
twigs; all but the leaves count as branches. The meta-parameters describe a
**species**, and each seed grows one individual of it.

<div data-gpu-primitive="tree">
<p>A live demo stands here on <a href="https://gargantis.com/wiki/gpu-primitives/">gargantis.com</a>. It needs JavaScript and <a href="https://github.com/gpuweb/gpuweb/wiki/Implementation-Status">a browser with WebGPU</a>, the newer way for a web page to use the GPU.</p>
</div>

### What each tree is given

| Argument | What it says |
|---|---|
| `position` | where the foot of the trunk stands |
| `orientation` | how the tree is turned, as four numbers called a unit quaternion |
| `dimensions` | the width, height and depth of the box that the tree fills |
| `seed` | which individual of the species it is |

No branch or leaf leaves the box. The bounds of a tree are therefore known
before it grows, and a [bounding volume hierarchy](bounding-volume-hierarchy.md)
could hold a forest that nobody has grown yet. The demo asks for yaw, pitch and
roll and works out the quaternion. That is this function's own choice; how
Gargantis represents rotation is
[still to be determined](transform.md#representing-rotation).

### What the seed varies

| Variation | What the seed decides |
|---|---|
| Branch count | how many boughs the trunk has, and how many twigs each bough has |
| Branch places | where a branch leaves its parent, and which way it heads |
| Branch sizes | how long and how thick a branch is |
| Leaf sizes | how long a leaf is |
| Leaf poses | where a leaf sits on its twig, and how it is angled and twisted |

The species sets how far a seed may stray in each of the five. With all of them
at 0%, every seed grows the same tree. At 100%, the number of boughs or the
length of a leaf may be up to half more or less than usual.

The two variations of the leaves never touch a branch. The boughs fill one
crown, whose outline the species sets: a change in their number moves them, and
a change in their number or places also changes how long and thick they are. The
shortest carry smaller leaves.

### What the species shares

The species holds the rest of the form: the height, thickness and lean of the
trunk; where the crown begins and where it is widest; how boughs rise and arch;
how long twigs are, and how they stand and droop; the size, width and angle of
leaves; the usual numbers of boughs, twigs and leaves; and two colours.

Lengths are shares of the tree's height, so a taller tree has a thicker trunk and
longer leaves. Three are measured against something closer: a twig against its
bough, a leaf's width against its length, and the height at which the crown is
widest against the crown's own height. A narrow box holds some of them back, so
that the tree still fits: the trunk is at most 40% as thick as the box's
narrowest side, and a typical leaf at most 15% as long.

The species in the demo are rough likenesses made from these settings, not
botanical models.

### How it grows

The function is [`tree()` in `tree.wgsl`](https://github.com/gargantis/gargantis/blob/main/site/static/gpu/tree.wgsl).
It runs through WebGPU, the newer way for a web page to use the GPU, and is
written in WebGPU's own language, WGSL:

```wgsl
fn tree(position: vec3f, orientation: vec4f, dimensions: vec3f,
        seed: u32, part: u32)
```

It is called from a **compute shader**: a program that the GPU runs for its
results rather than for a picture, many times at once. The last argument splits
the work. Each run grows one part of one tree, either the trunk or a bough with
its twigs and leaves, so all parts of all trees grow at the same time.

Each branch, a tapering curve, and each leaf goes into a buffer that stays on
the GPU. The counters that hand out places in the buffers also tell the GPU how
many branches and leaves to draw, so drawing needs nothing back from JavaScript.
The [vertex](vertex.md) shaders of
[`tree-demo.wgsl`](https://github.com/gargantis/gargantis/blob/main/site/static/gpu/tree-demo.wgsl)
then make a tube of every branch and a blade of every leaf, and no vertex is ever
stored.

The first oak in the demo grows from 48 bytes, which hold its four arguments, to
530 branches and 7,904 leaves, which fill 405 kB. The species adds 128 bytes
however many trees share it.

The seed is not the start of a sequence that the function works through. Each
part has a key, scrambled from its parent's key and its number among its
siblings, and each decision about the part scrambles that key with a number of
its own. No decision depends on how many were made before it, so parts can grow
in any order, and changing one setting does not reshuffle the rest.

From JavaScript, [`tree.mjs`](https://github.com/gargantis/gargantis/blob/main/site/static/gpu/tree.mjs)
packs the arguments and runs the shader:

```js
import { SPECIES, TreeGrower } from './tree.mjs';

const adapter = await navigator.gpu.requestAdapter();
const device = await adapter.requestDevice();
const source = await (await fetch('tree.wgsl')).text();
const grower = await TreeGrower.create(device, source);
const orientation = [0, 0, 0, 1]; // upright
grower.grow([
  { position: [0, 0, 0], orientation, dimensions: [9, 9, 9], seed: 1 },
  { position: [12, 0, 0], orientation, dimensions: [6, 14, 6], seed: 2 },
], SPECIES.Oak);
```

After that, `grower.buffers` holds the branches, the leaves and the arguments of
the two draws that show them.
[`tree-demo.mjs`](https://github.com/gargantis/gargantis/blob/main/site/static/gpu/tree-demo.mjs)
and `tree-demo.wgsl` put them on the screen.

### Limits

- **It runs on WebGPU.** The rest of this wiki has nodes reach the GPU through
  WebGL, which has no compute shaders. Which of the two a node should have is
  [OP-24](open-problems.md#op-24--the-wiki-says-webgl-and-the-gpu-primitives-use-webgpu).
- **GPUs agree on the numbers, not on the exact places.** The number of branches
  and leaves comes from whole-number arithmetic, which is exact everywhere.
  Positions are floating point: WGSL lets each GPU round in its own way and be
  slightly off in every sine and cosine, which can move a leaf by a few
  millimetres. A primitive can therefore decide how a [realm](realm.md) looks,
  but its geometry must not feed the [game loop](game-loop.md), which needs the
  same result on every node. How a simulation would then know that someone has
  walked into a tree is **not yet specified**.
- **One call grows a limited number of trees.** Their leaves share one buffer,
  which WebGPU caps at 128 MiB unless the page asks for more: that is 91 of the
  demo's spruces, or 204 of its poplars.
- **A distant tree costs as much as a near one.** There is no level of detail
  yet.

## External links

Similar concepts and prior art:

* [Procedural generation](https://en.wikipedia.org/wiki/Procedural_generation) on Wikipedia — making data by algorithm rather than by hand
* [L-system](https://en.wikipedia.org/wiki/L-system) on Wikipedia, and [*The Algorithmic Beauty of Plants*](http://algorithmicbotany.org/papers/#abop) — the grammar-based way to grow a plant
* [Creation and Rendering of Realistic Trees](https://doi.org/10.1145/218380.218427) — Weber and Penn, 1995; the method behind Blender's [Sapling Tree Gen](https://docs.blender.org/manual/en/3.6/addons/add_curve/sapling.html)
* [Real-Time GPU Tree Generation](https://gpuopen.com/download/Real-Time_GPU_Tree_Generation.pdf) — Kuth and others, 2025; a forest grown and drawn anew every frame, with level of detail
* [SpeedTree](https://en.wikipedia.org/wiki/SpeedTree) — trees and plants for games and films, as a commercial product
* [Hash Functions for GPU Rendering](https://jcgt.org/published/0009/03/02/) — Jarzynski and Olano, 2020; how to get good random numbers from a hash
* [WebGPU](https://www.w3.org/TR/webgpu/) and [WGSL](https://www.w3.org/TR/WGSL/) — the specifications; [which browsers have it](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status)

## See also

- [Mesh](mesh.md) · [Vertex](vertex.md) · [Transform](transform.md) ·
  [Bounding Volume Hierarchy](bounding-volume-hierarchy.md)
