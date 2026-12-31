// tuft(): a tuft of grass, a clump of reeds or a fern, grown on the GPU. It is all
// blades from one foot, with no shoots, and its blades are leaves like any other.
// It is joined to plant.wgsl to make a whole module.

/// What every tuft of a species shares: the least and the most that a seed may draw.
struct Species {
  blades: vec2u,
  lean: vec2f,  // of the outermost blade, in degrees from upright
  wild: vec2f,  // how much chance there is in every length and angle
}

@group(0) @binding(0) var<uniform> species: Species;
@group(0) @binding(1) var<storage, read> tufts: array<Plant>;
@group(0) @binding(2) var<storage, read> rooms: array<u32>;  // where each tuft's blades begin
@group(0) @binding(3) var<storage, read_write> grown_leaves: array<Leaf>;

/// Each invocation grows one blade of one tuft.
@compute @workgroup_size(64)
fn grow(@builtin(global_invocation_id) id: vec3u) {
  let which = id.x / species.blades.y;
  if (which < arrayLength(&tufts)) {
    let t = tufts[which];
    tuft(t.position, t.orientation, t.dimensions, t.seed, id.x % species.blades.y, rooms[which]);
  }
}

/// Grow one blade of a tuft, in a box that it does not leave.
fn tuft(position: vec3f, orientation: vec4f, dimensions: vec3f, seed: u32, blade: u32, first: u32) {
  let key = scramble(seed);
  let blades = pick(species.blades, child(key, LEAVES));
  if (blade >= blades) {
    return;
  }
  let wild = mix(species.wild.x, species.wild.y, draw(key, WILD));
  let lean = mix(species.lean.x, species.lean.y, draw(key, LEAF_ANGLE));

  // From the middle, where blades are upright, out to the rim.
  let own = child(key, blade);
  let out = sqrt((f32(blade) + 0.5) / f32(blades));
  let away = heading(f32(blade) * GOLDEN_TURN + 0.1 * wild * spread(own, TURN));
  let angle = radians(lean * out * (1.0 + 0.5 * wild * spread(own, ANGLE)));
  let high = vec3f(0.5 * dimensions.x, dimensions.y, 0.5 * dimensions.z);

  var leaf: Leaf;
  leaf.base = 0.15 * out * away * high;
  leaf.axis = cos(angle) * vec3f(0.0, 1.0, 0.0) + sin(angle) * away;
  let size = dimensions.y * (1.0 - wild * draw(own, SIZE));
  leaf.length = size * room(leaf.base, size * leaf.axis, vec3f(-high.x, 0.0, -high.z), high);
  leaf.normal = sin(angle) * vec3f(0.0, 1.0, 0.0) - cos(angle) * away;  // so that it bends outwards
  leaf.openness = mix(0.6, 1.0, out);
  leaf.tint = draw(own, TINT);
  grown_leaves[first + blade] = placed_leaf(leaf, position, orientation);
}

// The traits' numbers, as in TRAITS of bush.mjs.
const LEAVES = 2003u;
const WILD = 2008u;
const LEAF_ANGLE = 2016u;
