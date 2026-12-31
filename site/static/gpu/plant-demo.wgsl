// Draws a few plants on the stage of stage.wgsl, every branch and leaf of them. The
// page joins this file to plant-look.wgsl, which says what those look like.

@group(1) @binding(0) var<uniform> look: Look;  // which the plants of one run share
@group(1) @binding(1) var<storage, read> branches: array<Branch>;
@group(1) @binding(2) var<storage, read> leaves: array<Leaf>;
@group(1) @binding(3) var<storage, read> placed: array<Plant>;

const SIDES = 6.0;
const RINGS = 10.0;  // ring 0 is at the branch's start and the last at its end

/// A tube, wound round the branch like tape: SIDES steps take the strip once
/// round and one ring along. The first turn is the flat foot, from its middle out
/// to ring 0; the last is the tip.
@vertex
fn branch_vertex(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Surface {
  let turns = f32(vertex / 2u) / SIDES;
  let edge = f32(vertex % 2u);
  let ring = select(clamp(turns - 2.0 + edge, 0.0, RINGS + 1.0), edge - 1.0, vertex < 2u * u32(SIDES));
  return on_tube(branches[instance], clamp(ring / RINGS, 0.0, 1.0), turns, max(-ring, 0.0), max(ring - RINGS, 0.0), look.bark);
}

@vertex
fn leaf_vertex(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Surface {
  let petal = instance >= look.first_petal;
  var blade = look.leaf;
  if (petal) { blade = look.petal; }
  return on_blade(leaves[instance], vertex, blade, petal);
}

struct Edge {
  @builtin(position) clip: vec4f,
}

/// The twelve edges of a plant's box, as separate lines.
@vertex
fn box_vertex(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Edge {
  let plant = placed[instance];
  let axis = vertex / 8u;
  let edge = (vertex / 2u) % 4u;
  var corner = vec3f(0.0);
  corner[axis] = f32(vertex % 2u);
  corner[(axis + 1u) % 3u] = f32(edge & 1u);
  corner[(axis + 2u) % 3u] = f32(edge >> 1u);
  let local = (corner - vec3f(0.5, 0.0, 0.5)) * plant.dimensions;
  return Edge(view.clip_from_world * vec4f(plant.position + rotated(local, plant.orientation), 1.0));
}

@fragment
fn box_fragment() -> @location(0) vec4f {
  return vec4f(0.11, 0.31, 0.72, 1.0);
}
