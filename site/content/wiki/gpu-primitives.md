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

A tree has one **stem**, its trunk. Branches grow on the stem, twigs on the
branches and leaves on the twigs; all of these but the leaves are **shoots**. The
meta-parameters describe a **species**, and each seed grows one individual of it.

<div data-gpu-primitive="tree">
<p>A live demo stands here on <a href="https://gargantis.com/wiki/gpu-primitives/">gargantis.com</a>. It needs JavaScript and <a href="https://github.com/gpuweb/gpuweb/wiki/Implementation-Status">a browser with WebGPU</a>, the newer way for a web page to use the GPU.</p>
</div>

## Bush

A bush has several stems instead of one, and that is the whole difference. One
function grows both, so the two demos have the same controls, and all that
follows holds for either. Twigs of both can end in a flower.

<div data-gpu-primitive="bush">
<p>A live demo stands here on <a href="https://gargantis.com/wiki/gpu-primitives/#bush">gargantis.com</a>. Like the tree's, it needs JavaScript and a browser with WebGPU.</p>
</div>

## Forest

A forest is a plot of ground with all that grows on it: trees, bushes, grass and
flowers, or only some of these, as in a meadow. Nothing says where a plant goes.
Each kind has its needs, and [grows where the place meets them](#planting-a-forest).

<div data-gpu-primitive="forest">
<p>A live demo stands here on <a href="https://gargantis.com/wiki/gpu-primitives/#forest">gargantis.com</a>. Like the tree's, it needs JavaScript and a browser with WebGPU.</p>
</div>

## Growing a plant

### What each plant is given

| Argument | What it says |
|---|---|
| `position` | where its foot stands |
| `orientation` | how it is turned, as four numbers called a unit quaternion |
| `dimensions` | the width, height and depth of the box that it fills |
| `seed` | which individual of the species it is |

No branch or leaf leaves the box. The bounds of a plant are therefore known
before it grows, and a [bounding volume hierarchy](bounding-volume-hierarchy.md)
could hold a forest that nobody has grown yet. The demos ask for yaw, pitch and
roll and work out the quaternion. That is this function's own choice; how
Gargantis represents rotation is
[still to be determined](transform.md#representing-rotation).

### What the species sets

The outermost shoots of a plant, its **tips**, carry the leaves and the flowers.

The species holds a **range** for each of 33 traits, such as 14 to 20 stems, and
the seed draws a value from each. That gives every plant a character of its own:
azalea 3 in the demo flowers on more than half of its tips, and azalea 5 on a
quarter. Each trait has its own draw, so changing one range leaves what the seed
drew from the others. A species could instead hold one typical form and say how
far a seed may stray from it. Which of the two ways suits the protocol is **not
yet specified**.

| Traits of | What they say |
|---|---|
| the crown | where it is widest, how pointed its top is, how closely its shoots are trimmed and how wild it is |
| the wood | how many stems, branches and twigs there are; how thick stems and branches are; how stems arch and how much of their foot is bare; how long branches are, and how they lean and droop; how far twigs hang; a colour |
| the leaves | how many a tip carries; how long, wide and curled they are, where they are widest and how far they stand off their twig; a colour |
| the flowers | how many tips have one, how large it is and how many petals it has; a colour |

**Trim** at 0% lets shoots poke out of the crown's outline; at 100% they are cut
back to it, like a clipped hedge. **Wildness** is how much chance there is in
whatever no trait settles, such as the difference between two leaves. With no
wildness and every range closed to one value, every seed grows the same plant.

A colour is three traits: hue, chroma (how strong it is) and lightness, as in
the OKLCH colour space. A range of hues is then as strong in the middle as at its
ends.

The species also holds a range for each dimension, such as 6.5 to 11.5 m for the
height of an oak. The seed draws from these before the plant grows, and what it
draws is passed on as the plant's `dimensions`. The box is therefore still known
in advance, and a scene may give a plant a size that its seed would not.

Lengths are shares of the plant's height, so a taller tree has a thicker trunk
and longer leaves. Some are measured against something closer: a branch or a twig
against its parent, a leaf's width against its length. A narrow box holds back
thick stems, long leaves and large flowers, so that the plant still fits.

The demos' species are rough likenesses made from these settings, not botanical
models. Only *Anything*, among the bushes, resembles no plant: its wide ranges
show how much the function covers.

### How it grows

The function is
[`bush()` in `bush.wgsl`](https://github.com/gargantis/gargantis/blob/main/site/static/gpu/bush.wgsl).
It runs through WebGPU, the newer way for a web page to use the GPU and the one
that every node uses, and is written in WebGPU's own language, WGSL:

```wgsl
fn bush(position: vec3f, orientation: vec4f, dimensions: vec3f,
        seed: u32, part: u32, room: vec2u)
```

It is called from a **compute shader**: a program that the GPU runs for its
results rather than for a picture, many times at once. `part` splits the work.
Each run grows one shoot of one plant, with the leaves and the flower on it, so
all shoots of all plants grow at the same time. A shoot starts on its parent, yet
no run waits for another: it works the parents out again, from the ground up.

`room` says where the plant's shoots and leaves begin in the buffers that hold
the results. How many there will be follows from the seed by whole-number
arithmetic, so
[`bush.mjs`](https://github.com/gargantis/gargantis/blob/main/site/static/gpu/bush.mjs)
knows it before the GPU has grown any, and every part has its place from the
start.

The buffers stay on the GPU. A shoot in them is a tapering curve, and a petal is
a leaf of another shape and colour. When they are drawn,
[`plant-look.wgsl`](https://github.com/gargantis/gargantis/blob/main/site/static/gpu/plant-look.wgsl)
makes a tube of every shoot and a blade of every leaf, and no
[vertex](vertex.md) is ever stored.

The first azalea in the demo grows from 56 bytes, which hold its four arguments
and its room, to 1,095 shoots, 7,560 leaves and 383 flowers of five petals, which
fill 507 kB. The first oak has 775 shoots and 11,696 leaves, which fill 599 kB.
The species adds 168 bytes for 21 of its traits, however many plants share it.
The other twelve, which shape and colour what has grown, are used only to draw
it.

The seed is not the start of a sequence that the function works through. Each
part has a key, scrambled from its parent's key and its number among its
siblings, and each decision about the part scrambles that key with a number of
its own. No decision depends on how many were made before it, so parts can grow
in any order, and changing one setting does not reshuffle the rest.

From JavaScript, `BushGrower` in `bush.mjs` packs the arguments and runs the
shader, and `dimensionsOf()` gives the dimensions that a seed draws.
[`tree.mjs`](https://github.com/gargantis/gargantis/blob/main/site/static/gpu/tree.mjs)
holds the species of trees:

```js
import { BushGrower, dimensionsOf } from './bush.mjs';
import { SPECIES } from './tree.mjs';

const adapter = await navigator.gpu.requestAdapter();
const device = await adapter.requestDevice();
const grower = await BushGrower.create(device);
const orientation = [0, 0, 0, 1]; // upright
const { Oak } = SPECIES;
grower.grow([
  { position: [0, 0, 0], orientation, dimensions: dimensionsOf(Oak, 1), seed: 1 },
  { position: [12, 0, 0], orientation, dimensions: [6, 14, 6], seed: 2 },
], Oak);
```

After that, `grower.buffers` holds the shoots and the leaves, and `grower.runs`
says how to draw each plant.
[`plant-demo.mjs`](https://github.com/gargantis/gargantis/blob/main/site/static/gpu/plant-demo.mjs)
and `plant-demo.wgsl` put them on the screen.

### Limits

- **GPUs agree on the numbers, not on the exact places.** The number of shoots
  and leaves comes from whole-number arithmetic, which is exact everywhere.
  Positions are floating point: WGSL lets each GPU round in its own way and be
  slightly off in every sine and cosine, which can move a leaf by a few
  millimetres. A primitive can therefore decide how a [realm](realm.md) looks,
  but its geometry must not feed the [game loop](game-loop.md), which needs the
  same result on every node. How a simulation would then know that someone has
  walked into a tree is **not yet specified**.
- **One call grows a limited number of plants.** Their leaves and petals share
  one buffer, which WebGPU caps at 128 MiB unless the page asks for more. That
  holds at least 55 plants of any species in the demos, and at least 82 of any
  tree there.
- **Every plant needs two draws**, one for its shoots and one for its leaves and
  petals, because each has colours of its own.
- **A distant plant costs as much as a near one** in the demos of the tree and the
  bush. [A forest](#how-it-is-drawn) draws distant plants with less detail.

## Planting a forest

### What it is given

A forest takes the `position` of the middle of its plot, the `dimensions` of the
plot and a `seed`. It has no `orientation`: it lies square to the world's axes. Its
meta-parameters are the **lands** that it belongs to, a **map** of which land lies
where, and the **kinds** that grow there.

| A land's | What it says |
|---|---|
| `water` | how wet its ground is, from the driest place to the wettest |
| `cleared` | how often its ground is mown, grazed or burnt, from the least cleared place to the most: 0% is never, 100% every year |
| `grain` | about how far it is from one patch to the next |
| `shares` | how common each kind is where all suits it |

An oak wood, a spruce forest, a flower meadow and a river bank are four of the
demo's six lands. The map is a grid of spots a few metres apart, each with the
number of its land, or with none where nothing is to grow. Between two spots one
land gives way to the next along a line that wanders, so what was put down with a
round brush does not look round. Water and clearing change gradually across that
line, which leaves room for the bushes that live at the edge of a wood. A plot can
have eight lands. With only one, it needs no map.

The ground is level unless the map says otherwise. Each spot can also say where it
lies in space, which way is up there, and how wet it is at least. The forest is
worked out on a flat sheet all the same, and its plants are then stood on that
ground, so it can have hills and can bend. Where the map puts water, nothing grows.

A kind is a species with its needs: the ranges of light, water and clearing that
it lives with. Light is the share of full daylight that gets past taller plants. A
kind also says how much light its own crown takes, and how far it keeps to groves.
In the demo an oak needs at least 50% light and takes 70% of what falls on it. A
spruce does with 30% and takes 85%. Ferns live between 8% and 60%, and poppies
need 80%.

What grows at a place follows from the place, the seed and the map alone. A plot is
therefore a window on an endless forest. Two plots side by side meet without a
seam if they have the same map there, and a node can plant the one that it is in
without knowing the other.

### What grows where

The function is
[`forest.wgsl`](https://github.com/gargantis/gargantis/blob/main/site/static/gpu/forest.wgsl).
A forest grows in **storeys**, the tallest first: trees, young trees, bushes, then
grass and flowers. The ground of each storey is ruled in cells, from 5.5 m wide
for trees down to 0.55 m for grass, and at most one plant comes up in each cell.
That takes two steps:

1. A plant **sprouts** at a random point of the cell. The water, the clearing and
   the light that taller storeys leave there make each kind more or less likely,
   or rule it out.
2. The sprouts are **thinned**. One dies if taller sprouts of its own storey leave
   it less light than its kind needs.

The rest follows from these two steps. Trees that need light keep apart, and those
that bear shade stand closer. Young spruces come up under oaks, where young oaks
cannot. Bushes that need light line the edge of a wood, where trees no longer grow
and the ground is not yet cleared too often for them. Without trees there are no
ferns.

### How it is drawn

The demo's first plot has about 23,000 plants. Growing each by itself would fill
840 MB, so a plant in a forest **borrows a body**. Each kind has four, grown
once by `bush()`, or by `tuft()` in
[`tuft.wgsl`](https://github.com/gargantis/gargantis/blob/main/site/static/gpu/tuft.wgsl)
for grass, reeds and ferns. The plant's seed picks one, and the plant turns it,
stretches it to its own dimensions and shades its colours. The 80 bodies of the
demo's 20 kinds fill 37 MB, however many plants share them.

Before each picture,
[`crowd.wgsl`](https://github.com/gargantis/gargantis/blob/main/site/static/gpu/crowd.wgsl)
passes over the plants that are out of sight. It gives each of the others as many
leaves as its size in the picture calls for. The fewer there are, the larger each
is, so that together they cover as much, and a plant changes little by little as
the camera comes closer. In a picture of 800 by 400 pixels, the first plot is drawn
with 280,000 of its 16 million leaves and petals. Plants with about as many leaves
share one draw, whatever their species, so a forest takes 24 draws in all.

### Limits of a forest

- **Two GPUs may disagree on a plant.** Light and water are floating point, and
  each GPU may round them in its own way. A plant whose light is within a rounding
  error of its need can live on one and die on another, and so can those that
  depend on it. How nodes would agree on which plants stand is **not yet
  specified**.
- **Within a land the patches are random.** A scene says where a meadow goes, but
  the seed lays out its wet and its dry places.
- **Only the map knows of slopes and ponds.** The demo's own ground is level and
  dry. And a hill takes no light from what grows behind it, since light is worked
  out on the flat sheet.
- **A plant keeps its shape.** Its neighbours may make it smaller or kill it, but a
  tree at the edge of a wood does not lean out to the light.

## External links

Similar concepts and prior art:

* [Procedural generation](https://en.wikipedia.org/wiki/Procedural_generation) on Wikipedia — making data by algorithm rather than by hand
* [L-system](https://en.wikipedia.org/wiki/L-system) on Wikipedia, and [*The Algorithmic Beauty of Plants*](http://algorithmicbotany.org/papers/#abop) — the grammar-based way to grow a plant
* [Creation and Rendering of Realistic Trees](https://doi.org/10.1145/218380.218427) — Weber and Penn, 1995; the method behind Blender's [Sapling Tree Gen](https://docs.blender.org/manual/en/3.6/addons/add_curve/sapling.html)
* [Real-Time GPU Tree Generation](https://gpuopen.com/download/Real-Time_GPU_Tree_Generation.pdf) — Kuth and others, 2025; a forest grown and drawn anew every frame, with level of detail
* [SpeedTree](https://en.wikipedia.org/wiki/SpeedTree) — trees and plants for games and films, as a commercial product
* [Realistic modeling and rendering of plant ecosystems](https://doi.org/10.1145/280814.280898) — Deussen and others, 1998; whole landscapes whose plants compete for room, drawn from a few shared bodies
* [Stochastic simplification of aggregate detail](https://doi.org/10.1145/1276377.1276476) — Cook and others, 2007; fewer and larger leaves for a plant that is far away
* [Shade tolerance](https://en.wikipedia.org/wiki/Shade_tolerance) and [stratification](https://en.wikipedia.org/wiki/Stratification_(vegetation)) on Wikipedia — how light sorts the plants of a real forest
* [Oklab color space](https://en.wikipedia.org/wiki/Oklab_color_space) on Wikipedia — Ottosson, 2020; as OKLCH it gives the hue, chroma and lightness of the plants' colours
* [Hash Functions for GPU Rendering](https://jcgt.org/published/0009/03/02/) — Jarzynski and Olano, 2020; how to get good random numbers from a hash
* [WebGPU](https://www.w3.org/TR/webgpu/) and [WGSL](https://www.w3.org/TR/WGSL/) — the specifications; [which browsers have it](https://github.com/gpuweb/gpuweb/wiki/Implementation-Status)

## See also

- [Mesh](mesh.md) · [Vertex](vertex.md) · [Transform](transform.md) ·
  [Bounding Volume Hierarchy](bounding-volume-hierarchy.md)
