// Draws what tree.wgsl has grown, on the stage of stage.wgsl. The page joins the
// three files into one module, so the structs and the curves are tree.wgsl's.
// No vertex is stored: each is worked out from the branch or leaf it belongs to.

@group(1) @binding(0) var<uniform> drawn: Species;
@group(1) @binding(1) var<storage, read> branches: array<Branch>;
@group(1) @binding(2) var<storage, read> leaves: array<Leaf>;

struct Surface {
  @builtin(position) clip: vec4f,
  @location(0) world: vec3f,
  @location(1) normal: vec3f,
  @location(2) colour: vec3f,
  @location(3) openness: f32,
}

const SIDES = 6.0;
const RINGS = 10.0;  // ring 0 is at the branch's start and the last at its end

/// A tube, wound round the branch like tape: SIDES steps take the strip once
/// round and one ring along. It is as thick as the branch all the way, because
/// others grow out of it. The first turn is a flat foot, from its middle out to
/// ring 0; the last closes the tube in a tip as long as it is thick there.
@vertex
fn branch_vertex(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Surface {
  let branch = branches[instance];
  let turns = f32(vertex / 2u) / SIDES;
  let edge = f32(vertex % 2u);
  let ring = select(clamp(turns - 2.0 + edge, 0.0, RINGS + 1.0), edge - 1.0, vertex < 2u * u32(SIDES));
  let along = clamp(ring / RINGS, 0.0, 1.0);
  let foot = max(-ring, 0.0);          // 1 at the middle of the foot, else 0
  let tip = max(ring - RINGS, 0.0);    // from 0 to 1 at the point of the tip
  let width = 1.0 - foot - tip;
  let axis = direction_at(branch, along);

  // The curve is flat, so the normal of its plane serves every ring and the tube
  // cannot twist. A straight branch lies in no one plane and takes any.
  let plane = cross(branch.bend - branch.start, branch.end - branch.start);
  let chord = branch.end - branch.start;
  let curved = dot(plane, plane) > 1e-8 * dot(chord, chord) * dot(chord, chord);
  let over = select(beside(axis, 0.0), unit(plane), curved);
  let normal = cos(angle_of(turns)) * over + sin(angle_of(turns)) * cross(axis, over);
  let radius = radius_at(branch, along);

  var out: Surface;
  out.world = point_on(branch, along) + radius * (tip * axis + width * normal);
  out.clip = view.clip_from_world * vec4f(out.world, 1.0);
  out.normal = unit(width * normal + (tip - foot) * axis);
  out.colour = drawn.bark.rgb * (0.8 + 0.4 * branch.tint);
  out.openness = 0.6;
  return out;
}

const LEAF_ROWS = 4.0;

/// A blade of LEAF_ROWS rows, pointed at both ends, that curls away from its
/// face towards the tip. No point of it is further from its base than its length.
@vertex
fn leaf_vertex(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Surface {
  let leaf = leaves[instance];
  let along = f32(vertex / 2u) / LEAF_ROWS;
  let side = f32(vertex % 2u) * 2.0 - 1.0;
  let across = cross(leaf.axis, leaf.normal);
  let half_width = 0.5 * drawn.leaf_width * sin(3.14159 * pow(along, 0.8));
  let curl = 0.5 * along;

  var out: Surface;
  out.world = leaf.base + leaf.length *
    (along * unit(leaf.axis - curl * leaf.normal) + side * half_width * across);
  out.clip = view.clip_from_world * vec4f(out.world, 1.0);
  out.normal = unit(leaf.normal + 2.0 * curl * leaf.axis + 0.35 * side * across);
  out.colour = drawn.foliage.rgb * mix(vec3f(0.75, 0.8, 0.75), vec3f(1.25, 1.15, 1.0), leaf.tint);
  out.openness = mix(0.45, 1.0, leaf.openness * leaf.openness);
  return out;
}

@fragment
fn branch_fragment(surface: Surface) -> @location(0) vec4f {
  let normal = normalize(surface.normal);
  let direct = max(dot(normal, sun.toward), 0.0) * sunlit(surface.world);
  return exposed(surface.colour * (SUNLIGHT * direct + ambient(normal) * surface.openness));
}

/// A leaf is thin: the face away from the sun glows with what comes through.
@fragment
fn leaf_fragment(surface: Surface) -> @location(0) vec4f {
  let towards_eye = view.eye - surface.world;
  let normal = normalize(surface.normal) * sign(dot(surface.normal, towards_eye) + 1e-9);
  let facing = dot(normal, sun.toward);
  let through = vec3f(1.1, 1.15, 0.45) * max(-facing, 0.0) * 0.7;
  let direct = (max(facing, 0.0) + through) * sunlit(surface.world);
  return exposed(surface.colour * (SUNLIGHT * direct + ambient(normal) * surface.openness));
}

struct Edge {
  @builtin(position) clip: vec4f,
}

@group(1) @binding(3) var<storage, read> placed: array<Tree>;

/// The twelve edges of a tree's box, as separate lines.
@vertex
fn box_vertex(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Edge {
  let tree = placed[instance];
  let axis = vertex / 8u;
  let edge = (vertex / 2u) % 4u;
  var corner = vec3f(0.0);
  corner[axis] = f32(vertex % 2u);
  corner[(axis + 1u) % 3u] = f32(edge & 1u);
  corner[(axis + 2u) % 3u] = f32(edge >> 1u);
  let local = (corner - vec3f(0.5, 0.0, 0.5)) * tree.dimensions;
  return Edge(view.clip_from_world * vec4f(tree.position + rotated(local, tree.orientation), 1.0));
}

@fragment
fn box_fragment() -> @location(0) vec4f {
  return vec4f(0.11, 0.31, 0.72, 1.0);
}
