// Draws a great many plants out of a few bodies. The page joins this file to
// plant-look.wgsl, which says what branches and leaves look like.
//
// A plant in a crowd is not grown by itself. It borrows the body of one that was,
// of the same species, turned and stretched to its own dimensions. And it is drawn
// with no more leaves than its size in the picture calls for: the fewer there are,
// the larger each is, so that together they cover as much.
//
// sift() works that out for every plant at once, before each picture. It passes
// over those out of sight and puts each of the others on a list, by how many
// leaves it is to have. One draw then serves a whole list, whatever its species.

struct Body {
  dimensions: vec3f,  // of the box that it was grown in
  first_shoot: u32,
  stems: u32,
  inner: u32,         // its stems and branches
  shoots: u32,        // and its twigs besides
  first_leaf: u32,
  leaves: u32,        // and its petals, which come last
  step: u32,          // from each leaf to the next, so that the first few are spread all over
  look: Look,         // its first petal is counted from its own first leaf
}

@group(1) @binding(0) var<storage, read> plants: array<Plant>;
@group(1) @binding(1) var<storage, read> sites: array<Site>;
@group(1) @binding(2) var<storage, read> stock: array<vec2u>;  // the first body of each kind, and how many it has
@group(1) @binding(3) var<storage, read> bodies: array<Body>;
@group(1) @binding(4) var<storage, read> shoots: array<Branch>;
@group(1) @binding(5) var<storage, read> leaves: array<Leaf>;

fn body_of(plant: Plant) -> u32 {
  return stock[plant.kind].x + plant.seed % stock[plant.kind].y;
}

// Sifting.

struct Sight {
  half_height: f32,  // of the picture, in pixels
  places: u32,       // how many plants there may be
  room: u32,         // how many of them a list can hold
}

/// The arguments of an indexed draw, in the order that the GPU reads them.
struct Draw {
  indices: u32,
  instances: atomic<u32>,
  first_index: u32,
  base_vertex: u32,
  first_instance: u32,
}

@group(2) @binding(0) var<uniform> sight: Sight;
@group(2) @binding(1) var<storage, read_write> lists: array<vec2u>;  // a plant, and how many of its parts to draw
@group(2) @binding(2) var<storage, read_write> draws: array<Draw>;

// The first list of leaves, and the first of shoots, draws whatever number there is
// in full detail. The one after it draws up to so many, simply, and each after that
// half as many as the one before. As in crowd.mjs.
const LISTS = 12u;  // of leaves, and as many of shoots
const MOST_LEAVES = 16384u;
const MOST_SHOOTS = 1024u;

/// How tall a plant is in the picture, in pixels, when it is first drawn in full
/// detail, with its twigs, with its branches, and with its stems.
const NEAR = 500.0;
const TWIGS_SHOW = 260.0;
const BRANCHES_SHOW = 45.0;
const STEMS_SHOW = 8.0;

const LEAVES_PER_PIXEL = 0.2;
const LONGEST_IN_PIXELS = 4.0;
const FEWEST_LEAVES = 10.0;

@compute @workgroup_size(64)
fn sift(@builtin(global_invocation_id) id: vec3u) {
  if (id.x >= sight.places) {
    return;
  }
  let plant = plants[id.x];
  if (plant.kind == NOTHING) {
    return;
  }

  // The ball round its box, in the picture. The sun sees all from the same
  // distance, and there clip.w is always 1.
  let middle = plant.position + rotated(vec3f(0.0, 0.5 * plant.dimensions.y, 0.0), plant.orientation);
  let radius = 0.5 * length(plant.dimensions);
  let to_clip = view.clip_from_world;
  let clip = to_clip * vec4f(middle, 1.0);
  let across = length(vec3f(to_clip[0].x, to_clip[1].x, to_clip[2].x));
  let upward = length(vec3f(to_clip[0].y, to_clip[1].y, to_clip[2].y));
  if (abs(clip.x) > clip.w + radius * (1.0 + across) || abs(clip.y) > clip.w + radius * (1.0 + upward)) {
    return;
  }
  let pixels = upward * sight.half_height / max(clip.w, 0.5);  // to a metre
  let tall = pixels * plant.dimensions.y;
  let near = tall > NEAR;
  let body = body_of(plant);

  let all_leaves = bodies[body].leaves;
  if (all_leaves > 0u) {
    let wanted = LEAVES_PER_PIXEL * tall * pixels * 0.5 * (plant.dimensions.x + plant.dimensions.z);
    let count = min(select(u32(clamp(wanted, FEWEST_LEAVES, f32(MOST_LEAVES))), all_leaves, near), all_leaves);
    enlist(select(shortest(count, MOST_LEAVES), 0u, near), vec2u(id.x, count));
  }

  var count = 0u;
  if (tall > STEMS_SHOW) { count = bodies[body].stems; }
  if (tall > BRANCHES_SHOW) { count = bodies[body].inner; }
  if (tall > TWIGS_SHOW) { count = bodies[body].shoots; }
  if (count > 0u) {
    enlist(LISTS + select(shortest(min(count, MOST_SHOOTS), MOST_SHOOTS), 0u, near), vec2u(id.x, count));
  }
}

/// The list whose draws have room for so many parts, and the least to spare.
fn shortest(parts: u32, most: u32) -> u32 {
  return 1u + min(countLeadingZeros(max(parts, 2u) - 1u) - countLeadingZeros(most - 1u), LISTS - 2u);
}

fn enlist(list: u32, entry: vec2u) {
  lists[list * sight.room + atomicAdd(&draws[list].instances, 1u)] = entry;
}

// Drawing. An instance is a plant, and its vertices run through its parts. A part
// that is one too many has no size.

@group(2) @binding(0) var<storage, read> list: array<vec2u>;

const LEAF_CORNERS = 16u;   // numbers set aside for each leaf's corners, of which on_blade() has ten
const SHOOT_CORNERS = 64u;  // and for each shoot's: nine rings of six
const SIDES = 6u;
const RINGS = 8u;

/// How many times its length a leaf may be drawn where that shows, and how wide it
/// and a blade of grass may be, as shares of that length.
const LONGEST = 5.0;
const WIDEST = 0.6;
const WIDEST_BLADE = 0.3;

@vertex
fn leaf_vertex(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Surface {
  let entry = list[instance];
  let n = vertex / LEAF_CORNERS;
  if (n >= entry.y) {
    return Surface();
  }
  let plant = plants[entry.x];
  let body = body_of(plant);
  let number = n * bodies[body].step % bodies[body].leaves;
  let petal = number >= bodies[body].look.first_petal;
  var blade = bodies[body].look.leaf;
  if (petal) { blade = bodies[body].look.petal; }
  var leaf = leaves[bodies[body].first_leaf + number];

  // Where there are fewer leaves, each is first wider, as narrow ones would be lost
  // between the pixels, and then longer too. A blade of grass is only wider: it is
  // as long as its tuft is tall.
  let fewer = f32(bodies[body].leaves) / f32(entry.y);
  let is_tuft = bodies[body].shoots == 0u;
  let width = min(blade.width * fewer, max(blade.width, select(WIDEST, WIDEST_BLADE, is_tuft)));
  let size = plant.dimensions / bodies[body].dimensions;
  leaf.base *= size;
  leaf.length *= (size.x + size.y + size.z) / 3.0;
  if (!is_tuft) {
    // Far away a leaf of a few pixels shows no shape, so there it may be as long as that.
    let pixel = sqrt(LEAVES_PER_PIXEL * 0.5 * plant.dimensions.y * (plant.dimensions.x + plant.dimensions.z) / f32(entry.y));
    leaf.length = min(leaf.length * sqrt(fewer * blade.width / width), max(LONGEST * leaf.length, LONGEST_IN_PIXELS * pixel));
  }
  blade.width = width;

  var surface = on_blade(placed_leaf(leaf, plant.position, plant.orientation), vertex % LEAF_CORNERS, blade, petal);
  if (is_tuft) { surface.openness *= mix(0.4, 1.0, surface.blade.y); }
  return in_its_place(surface, entry.x, plant.seed);
}

@vertex
fn shoot_vertex(@builtin(vertex_index) vertex: u32, @builtin(instance_index) instance: u32) -> Surface {
  let entry = list[instance];
  let n = vertex / SHOOT_CORNERS;
  if (n >= entry.y) {
    return Surface();
  }
  let plant = plants[entry.x];
  let body = body_of(plant);
  var shoot = shoots[bodies[body].first_shoot + n];
  let size = plant.dimensions / bodies[body].dimensions;
  shoot.start *= size;
  shoot.bend *= size;
  shoot.end *= size;
  shoot.start_radius *= 0.5 * (size.x + size.z);
  shoot.end_radius *= 0.5 * (size.x + size.z);

  let corner = vertex % SHOOT_CORNERS;
  let surface = on_tube(placed_branch(shoot, plant.position, plant.orientation),
    f32(corner / SIDES) / f32(RINGS), f32(corner % SIDES) / f32(SIDES), 0.0, 0.0, bodies[body].look.bark);
  return in_its_place(surface, entry.x, plant.seed);
}

/// A plant has its own shade of its body's colours, and stands in the gloom of
/// those above it.
fn in_its_place(surface: Surface, place: u32, seed: u32) -> Surface {
  var placed = surface;
  let warmth = 0.12 * spread(seed, 1u);
  placed.colour *= (1.0 + 0.16 * spread(seed, 2u)) * vec3f(1.0 + warmth, 1.0, 1.0 - warmth);
  placed.openness *= mix(0.35, 1.0, sites[place].light);
  return placed;
}
