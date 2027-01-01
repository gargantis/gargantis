// What growing a plant and drawing it share: the arguments that it grows from,
// the branches and leaves that it is made of, curves, directions and randomness.
// bush.wgsl and plant-demo.wgsl are each joined to this file to make a whole
// module.

/// The arguments of a primitive that grows a plant.
struct Plant {
  position: vec3f,     // of its foot
  seed: u32,
  orientation: vec4f,  // a unit quaternion: x, y, z, w
  dimensions: vec3f,   // width, height and depth of its box
  kind: u32,           // which kind of a forest's it is; a plant that is grown by itself needs none
}

/// The kind of a place in a forest where nothing grows.
const NOTHING = 0xffffffffu;

/// What a place in a forest is like, each from 0 to 1.
struct Site {
  light: f32,    // the share of full daylight that reaches it past taller plants
  water: f32,
  cleared: f32,  // how often it is mown, grazed or burnt: 0 never, 1 every year
  land: u32,     // which land most of it belongs to, or NOTHING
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
// Tints alone leave the seed out: they come from a part's place in its plant.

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

/// A random number at every whole point, and a smooth way between them.
fn lattice(at: vec2f, key: u32) -> f32 {
  let corner = vec2i(floor(at));
  let t = smoothstep(vec2f(0.0), vec2f(1.0), fract(at));
  let near = child(key, u32(corner.x));
  let far = child(key, u32(corner.x + 1));
  return mix(
    mix(draw(near, u32(corner.y)), draw(far, u32(corner.y)), t.x),
    mix(draw(near, u32(corner.y + 1)), draw(far, u32(corner.y + 1)), t.x), t.y);
}

/// Scramble a number so that near neighbours come out unrelated. This is
/// lowbias32, from Chris Wellons's hash-prospector.
fn scramble(n: u32) -> u32 {
  var x = n;
  x = (x ^ (x >> 16u)) * 0x7feb352du;
  x = (x ^ (x >> 15u)) * 0x846ca68bu;
  return x ^ (x >> 16u);
}
