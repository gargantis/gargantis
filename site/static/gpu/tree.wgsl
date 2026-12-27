// tree(): a tree, grown on the GPU.
//
// A placement and a seed go in; branches and leaves come out. The species says
// what kind of tree it is, and every tree of a dispatch shares it. The seed
// says which individual: equal seeds grow equal trees.
//
// A tree is a trunk, boughs on the trunk, twigs on the boughs and leaves on the
// twigs. It grows in a frame of its own, foot at the origin and y up, in a box
// of the given dimensions that no branch or leaf leaves. The orientation and
// the position then carry the finished parts into the world.

/// One tree: the arguments of tree().
struct Tree {
  position: vec3f,     // of its foot
  seed: u32,
  orientation: vec4f,  // a unit quaternion: x, y, z, w
  dimensions: vec3f,   // width, height and depth of its box
}

/// What every tree of a species shares. A length is a share of the tree's
/// height and an angle is in degrees, unless the field says otherwise.
struct Species {
  bark: vec4f,     // linear RGB
  foliage: vec4f,  // linear RGB

  boughs: vec2u,  // on the trunk: a seed picks a number from the first to the second
  twigs: vec2u,   // on each bough: likewise
  leaves: u32,    // on each twig

  // The form of a typical tree.
  trunk_height: f32,
  trunk_radius: f32, // at its foot; at most 0.2 of the narrowest side of the box
  trunk_lean: f32,   // how far its top stands off the vertical
  crown_base: f32,   // the height of the lowest boughs' tips
  crown_peak: f32,   // where the crown is widest: 0 at its base, 1 at its top
  bough_rise: f32,   // above the horizontal
  bough_arch: f32,   // above 0 the tip droops, below 0 it turns up
  twig_length: f32,  // share of its bough's length, at the bough's foot; half that at its tip
  twig_angle: f32,   // away from its bough, at the bough's foot; half that at its tip
  twig_droop: f32,   // above 0 it hangs, below 0 it reaches up
  leaf_length: f32,  // at most 0.15 of the narrowest side of the box
  leaf_width: f32,   // share of its length
  leaf_angle: f32,   // away from its twig

  // How far a seed may stray from that form: 0 not at all, 1 a long way.
  vary_branch_place: f32,  // where a branch starts and which way it goes
  vary_branch_size: f32,   // how long and thick it is
  vary_leaf_size: f32,
  vary_leaf_pose: f32,     // how a leaf sits on its twig
}

/// A branch: a quadratic Bézier curve that tapers from its start to its end.
struct Branch {
  start: vec3f,
  start_radius: f32,
  bend: vec3f,  // the control point: the curve sets out towards it
  end_radius: f32,
  end: vec3f,
  tint: f32,  // 0 to 1, for the drawing to vary its colour by
}

/// A leaf: a blade that runs from its base along its axis, facing its normal.
struct Leaf {
  base: vec3f,
  length: f32,
  axis: vec3f,
  openness: f32,  // 0 at the heart of the crown, 1 at its side and at its top
  normal: vec3f,
  tint: f32,  // 0 to 1, for the drawing to vary its colour by
}

/// The arguments of an indirect draw. Its instances are the parts that grew.
struct Draw {
  vertices: u32,
  instances: atomic<u32>,
  first_vertex: u32,
  first_instance: u32,
}

struct Draws {
  branches: Draw,
  leaves: Draw,
}

@group(0) @binding(0) var<uniform> species: Species;
@group(0) @binding(1) var<storage, read> trees: array<Tree>;
@group(0) @binding(2) var<storage, read_write> grown_branches: array<Branch>;
@group(0) @binding(3) var<storage, read_write> grown_leaves: array<Leaf>;
@group(0) @binding(4) var<storage, read_write> draws: Draws;

/// The most that a seed makes a leaf longer or shorter, as a share of its length.
const LEAF_STRAY = 0.5;

/// Each invocation grows one part of one tree, so all parts of all trees grow
/// at the same time.
@compute @workgroup_size(64)
fn grow(@builtin(global_invocation_id) id: vec3u) {
  let parts = species.boughs.y + 1u;
  let which = id.x / parts;
  if (which < arrayLength(&trees)) {
    let t = trees[which];
    tree(t.position, t.orientation, t.dimensions, t.seed, id.x % parts);
  }
}

/// Grow one part of a tree: part 0 is the trunk, and part n is the n-th bough
/// with its twigs and their leaves.
fn tree(position: vec3f, orientation: vec4f, dimensions: vec3f, seed: u32, part: u32) {
  let key = scramble(seed);
  let bough_count = pick(species.boughs, key);
  if (part > bough_count) {
    return;
  }

  // Branches keep the longest leaf's length away from the walls of the box, so
  // that a leaf on the outermost twig still ends inside. Where they turn back
  // does not depend on the seed.
  let height = dimensions.y;
  let narrowest = min(height, min(dimensions.x, dimensions.z));
  let leaf_length = min(species.leaf_length * height, 0.15 * narrowest);
  let widest_trunk = min(species.trunk_radius * height, 0.2 * narrowest);
  let margin = max((1.0 + LEAF_STRAY) * leaf_length, widest_trunk);
  let high = vec3f(0.5 * dimensions.x, height, 0.5 * dimensions.z) - margin;
  let low = vec3f(-high.x, margin, -high.z);

  // The trunk sets out straight up, so its height grows evenly along it.
  let lean = species.trunk_lean * height * heading(species.vary_branch_place * draw(key, TURN));
  let top = clamp(vec3f(0.0, species.trunk_height * height, 0.0) + lean, low, high);
  let trunk_radius = widest_trunk * (1.0 - 0.4 * species.vary_branch_size * draw(key, SIZE));
  var trunk: Branch;
  trunk.start_radius = trunk_radius;
  trunk.end_radius = trunk_radius * mix(1.0, 0.1, species.trunk_height);
  trunk.bend = vec3f(0.0, 0.5 * top.y, 0.0);
  trunk.end = top;
  trunk.tint = 0.5;
  if (part == 0u) {
    let at = atomicAdd(&draws.branches.instances, 1u);
    grown_branches[at] = placed_branch(trunk, position, orientation);
    return;
  }

  // A bough's tip comes first, on the outline of the crown, so the crown keeps
  // its shape wherever the seed puts the boughs. The last bough tops the crown.
  // Where the outline narrows it closes in on the trunk, so the crown leans too.
  let bough_key = child(key, part);
  let place = species.vary_branch_place;
  let crown_low = clamp(species.crown_base * height, low.y, 0.9 * high.y);
  let lower = select(place * draw(bough_key, PLACE), 0.0, part == bough_count);
  let up = (f32(part) - lower) / f32(bough_count);
  let turn = f32(part) * GOLDEN_TURN + place * (draw(key, FIRST_TURN) + 0.12 * spread(bough_key, TURN));
  let twigs_reach = 0.25 * species.twig_length / (1.0 + abs(species.twig_droop));
  let tip_height = mix(crown_low, high.y, up);
  let trunk_there = point_on(trunk, min(tip_height / top.y, 1.0));
  let stem = vec3f(trunk_there.x, 0.0, trunk_there.z);
  let out = crown_reach(up) / (1.0 + twigs_reach) * (high * heading(turn) - stem);
  let tip = stem + out + vec3f(0.0, tip_height, 0.0);

  // The rise says how far below its tip the bough leaves the trunk. Boughs that
  // would leave it too low, or above its end, are spread over the stretch inside
  // that limit instead, each at a height of its own; the low ones no more than
  // halfway up to their tips, so that they still rise.
  let rise = radians(min(species.bough_rise + 15.0 * place * spread(bough_key, ANGLE), 85.0));
  let wanted = tip.y - length(out) * tan(rise);
  let lowest = max(min(0.5 * crown_low, 0.65 * top.y), low.y);
  let limit = clamp(wanted, lowest, top.y);
  let stretch = min(0.35 * top.y, top.y - lowest);
  let inside = clamp(limit - wanted, -stretch, min(stretch, 0.5 * (tip.y - lowest))) * fract(f32(part) * GOLDEN_TURN);
  let start = (limit + inside) / top.y;

  // Its size shortens and thins it, but does not turn it.
  let bough_size = 1.0 - 0.6 * species.vary_branch_size * draw(bough_key, SIZE);
  var bough: Branch;
  bough.start = point_on(trunk, start);
  let chord = bough_size * (tip - bough.start);
  bough.end = bough.start + chord;
  let bough_length = length(chord);
  let sway = 0.25 * place * spread(bough_key, SWAY) * vec3f(-chord.z, 0.0, chord.x);
  let arch = vec3f(0.0, 0.5 * species.bough_arch * bough_length, 0.0);
  bough.bend = clamp(bough.start + 0.5 * chord + arch + sway, low, high);
  bough.start_radius = min(0.7 * radius_at(trunk, start), trunk_radius * bough_length / height) * bough_size;
  bough.end_radius = 0.2 * bough.start_radius;
  bough.tint = draw(part, TINT);

  // Short boughs carry smaller leaves, which keeps the top of a crown slender.
  let leaf_size = leaf_length * clamp(length(tip - bough.start) / (5.0 * leaf_length), 0.4, 1.0);

  let twig_count = pick(species.twigs, bough_key);
  let first_branch = atomicAdd(&draws.branches.instances, 1u + twig_count);
  grown_branches[first_branch] = placed_branch(bough, position, orientation);

  for (var i = 0u; i < twig_count; i++) {
    let twig_key = child(bough_key, i);
    let along = mix(0.2, 1.0, (f32(i) + 0.5 + 0.5 * place * spread(twig_key, PLACE)) / f32(twig_count));
    let twig_turn = f32(i) * GOLDEN_TURN + place * (draw(bough_key, FIRST_TURN) + 0.12 * spread(twig_key, TURN));
    let angle = species.twig_angle * (1.0 - 0.5 * along) + 20.0 * place * spread(twig_key, ANGLE);
    let twig_size = 1.0 - 0.5 * species.vary_branch_size * draw(twig_key, SIZE);
    let twig_length = species.twig_length * bough_length * (1.0 - 0.5 * along) * twig_size;

    // It sets out at its angle to the bough, then gravity or light pulls it.
    let sets_out = leaning(direction_at(bough, along), twig_turn, angle);
    let ends_up = unit(sets_out - vec3f(0.0, species.twig_droop, 0.0));
    var twig: Branch;
    twig.start = point_on(bough, along);
    let to_bend = 0.5 * twig_length * sets_out;
    let to_end = twig_length * ends_up;
    let fits = min(room(twig.start, to_bend, low, high), room(twig.start, to_end, low, high));
    twig.bend = twig.start + fits * to_bend;
    twig.end = twig.start + fits * to_end;
    twig.start_radius = 0.4 * radius_at(bough, along) * twig_size;
    twig.end_radius = 0.4 * twig.start_radius;
    twig.tint = draw(child(part, i), TINT);
    grown_branches[first_branch + 1u + i] = placed_branch(twig, position, orientation);

    let first_leaf = atomicAdd(&draws.leaves.instances, species.leaves);
    for (var j = 0u; j < species.leaves; j++) {
      let leaf_key = child(twig_key, j);
      let pose = species.vary_leaf_pose;
      let on_twig = mix(0.1, 1.0, (f32(j) + 1.0 - pose * draw(leaf_key, PLACE)) / f32(species.leaves));
      let leaf_turn = f32(j) * GOLDEN_TURN + pose * (draw(twig_key, FIRST_TURN) + 0.2 * spread(leaf_key, TURN));
      let leaf_angle = species.leaf_angle + 40.0 * pose * spread(leaf_key, ANGLE);

      // Untwisted, a blade faces as nearly up as its axis lets it.
      var leaf: Leaf;
      leaf.base = point_on(twig, on_twig);
      leaf.length = leaf_size * (1.0 + LEAF_STRAY * species.vary_leaf_size * spread(leaf_key, SIZE));
      leaf.axis = leaning(direction_at(twig, on_twig), leaf_turn, leaf_angle);
      let across = unit(cross(leaf.axis, vec3f(0.0, 1.0, 0.0)));
      let twist = radians(60.0 * pose * spread(leaf_key, SWAY));
      leaf.normal = unit(cos(twist) * cross(across, leaf.axis) + sin(twist) * across);
      let level = (leaf.base.y - crown_low) / (high.y - crown_low);
      let outward = length(leaf.base.xz / high.xz) / max(crown_reach(level), 0.1);
      let upward = (level - species.crown_peak) / max(1.0 - species.crown_peak, 0.01);
      leaf.openness = clamp(max(outward, upward), 0.0, 1.0);
      leaf.tint = draw(child(child(part, i), j), TINT);
      grown_leaves[first_leaf + j] = placed_leaf(leaf, position, orientation);
    }
  }
}

/// How far out the crown reaches at a share of its height: 1 where it is widest.
fn crown_reach(share: f32) -> f32 {
  let peak = clamp(species.crown_peak, 0.01, 0.99);
  let up = clamp(share, 0.001, 0.999);
  return pow(up / peak, peak) * pow((1.0 - up) / (1.0 - peak), 1.0 - peak);
}

/// How much of a stretch from a point inside the walls stays inside them, up to 1.
fn room(inside: vec3f, stretch: vec3f, low: vec3f, high: vec3f) -> f32 {
  let wall = select(low, high, stretch > vec3f(0.0));
  let shares = abs(wall - inside) / max(abs(stretch), vec3f(1e-6));
  return min(1.0, min(shares.x, min(shares.y, shares.z)));
}

// Curves.

fn point_on(b: Branch, t: f32) -> vec3f {
  return mix(mix(b.start, b.bend, t), mix(b.bend, b.end, t), t);
}

fn direction_at(b: Branch, t: f32) -> vec3f {
  return unit(mix(b.bend - b.start, b.end - b.bend, t));
}

fn radius_at(b: Branch, t: f32) -> f32 {
  return mix(b.start_radius, b.end_radius, t);
}

// Directions. A turn is a share of a full circle.

const TAU = 6.2831853;

/// The golden angle: turned by it each time, no two branches or leaves round a
/// stem ever line up.
const GOLDEN_TURN = 0.38196601;

/// The angle of a turn, kept from -pi to pi, where WGSL bounds the error of sin
/// and cos.
fn angle_of(turn: f32) -> f32 {
  return (fract(turn + 0.5) - 0.5) * TAU;
}

/// The level direction at a turn round the y axis.
fn heading(turn: f32) -> vec3f {
  return vec3f(cos(angle_of(turn)), 0.0, sin(angle_of(turn)));
}

/// The direction square to an axis at a turn round it. Turn 0 is where +x lands
/// when +y is swung onto the axis, so it moves smoothly as the axis does, except
/// near straight down.
fn beside(axis: vec3f, turn: f32) -> vec3f {
  let k = 1.0 / max(1.0 + axis.y, 1e-6);
  let x = vec3f(1.0 - axis.x * axis.x * k, -axis.x, -axis.x * axis.z * k);
  let z = vec3f(-axis.x * axis.z * k, -axis.z, 1.0 - axis.z * axis.z * k);
  return unit(cos(angle_of(turn)) * x + sin(angle_of(turn)) * z);
}

/// The direction at an angle to an axis, at a turn round it.
fn leaning(axis: vec3f, turn: f32, degrees_away: f32) -> vec3f {
  let away = radians(degrees_away);
  return unit(cos(away) * axis + sin(away) * beside(axis, turn));
}

/// A vector's direction, or zero if it has none.
fn unit(v: vec3f) -> vec3f {
  return v / max(length(v), 1e-9);
}

fn rotated(v: vec3f, q: vec4f) -> vec3f {
  let t = 2.0 * cross(q.xyz, v);
  return v + q.w * t + cross(q.xyz, t);
}

fn placed_branch(b: Branch, position: vec3f, orientation: vec4f) -> Branch {
  var placed = b;
  placed.start = position + rotated(b.start, orientation);
  placed.bend = position + rotated(b.bend, orientation);
  placed.end = position + rotated(b.end, orientation);
  return placed;
}

fn placed_leaf(l: Leaf, position: vec3f, orientation: vec4f) -> Leaf {
  var placed = l;
  placed.base = position + rotated(l.base, orientation);
  placed.axis = rotated(l.axis, orientation);
  placed.normal = rotated(l.normal, orientation);
  return placed;
}

// Randomness. Every part has a key, made from its parent's key and its place
// among its siblings. Every decision about it scrambles that key with a number
// of its own, so no decision depends on how many others were made before it.
// Tints alone leave the seed out: they come from a part's place in the tree.

const COUNT = 1000u;
const PLACE = 1001u;
const TURN = 1002u;
const ANGLE = 1003u;
const SIZE = 1004u;
const SWAY = 1005u;
const TINT = 1006u;
const FIRST_TURN = 1007u;  // where the turns of its children start

/// The key of the n-th part to grow from the part with this key.
fn child(key: u32, n: u32) -> u32 {
  return scramble(key ^ (n * 0x9e3779b9u));
}

/// A number from 0 up to 1 for one decision.
fn draw(key: u32, decision: u32) -> f32 {
  return f32(child(key, decision) >> 8u) / 16777216.0;
}

/// A number from -1 up to 1 for one decision.
fn spread(key: u32, decision: u32) -> f32 {
  return 2.0 * draw(key, decision) - 1.0;
}

/// A whole number from range.x to range.y, chosen without floating point so that
/// every GPU chooses the same one. The key stands for a share of the range, so
/// a range that ends one higher moves the choice by one at most.
fn pick(range: vec2u, key: u32) -> u32 {
  return range.x + (((child(key, COUNT) >> 16u) * (range.y - range.x + 1u)) >> 16u);
}

/// Scramble a number so that near neighbours come out unrelated. This is
/// lowbias32, from Chris Wellons's hash-prospector.
fn scramble(n: u32) -> u32 {
  var x = n;
  x = (x ^ (x >> 16u)) * 0x7feb352du;
  x = (x ^ (x >> 15u)) * 0x846ca68bu;
  return x ^ (x >> 16u);
}
