// bush(): a bush or a tree, grown on the GPU.
//
// A placement and a seed go in; branches and leaves come out, with petals among
// the leaves. The species gives a range for every trait, and every bush of a
// dispatch shares it. The seed draws the bush's own value from each range, and
// then says where each shoot goes: equal seeds grow equal bushes.
//
// A bush is stems from the ground, branches on the stems, twigs on the branches
// and leaves on the twigs, some of which end in a flower. A tree is a bush with
// one stem, its trunk. All but the leaves and flowers are shoots, and the
// outermost shoots are the tips. It grows in a frame of its own, foot at the
// origin and y up, in a box of the given dimensions that no part leaves. The
// orientation and the position then carry the finished parts into the world. The
// branches and leaves are those of plant.wgsl.
//
// The form is a cut-down Weber-Penn tree: each shoot follows from its parent and
// its own key alone, so every shoot of every bush grows at the same time.

/// What every bush of a species shares: the least and the most that a seed may
/// draw for each trait. A length is a share of the bush's height and an angle is
/// in degrees, unless the field says otherwise.
struct Species {
  stems: vec2u,     // from the ground
  branches: vec2u,  // on each stem
  twigs: vec2u,     // on each branch
  leaves: vec2u,    // on each tip
  petals: vec2u,    // of each flower
  bloom: vec2u,     // how many tips of 65,536 end in a flower

  widest: vec2f,         // where the crown is widest: 0 at the ground, 1 at its top
  trim: vec2f,           // 0 lets shoots poke out of the crown's outline, 1 cuts them there
  wild: vec2f,           // how much chance there is in every length, angle and curve
  arch: vec2f,           // below 0 stems spread and then turn up, above 0 they rise and then arch over
  bare: vec2f,           // share of each stem below its first branch
  branch_angle: vec2f,   // away from the parent
  branch_length: vec2f,  // share of its parent's length
  droop: vec2f,          // above 0 shoots hang, below 0 they turn up
  thickness: vec2f,      // radius of a stem at the ground; at most 0.1 of the narrowest side of the box
  leaf_length: vec2f,    // at most 0.15 of the narrowest side of the box
  leaf_angle: vec2f,     // away from its twig
  flower_size: vec2f,    // across; at most 0.25 of the narrowest side of the box

  // What trees need besides.
  branch_thickness: vec2f,  // radius at its foot, as a share of its parent's there
  point: vec2f,             // 0 rounds the top of the crown, 1 makes it a cone
  hang: vec2f,              // 0 twigs grow as branches do, 1 they hang straight down
}

/// One bush: what its seed drew from those ranges, with lengths in metres.
struct Form {
  key: u32,
  stems: u32,
  branches: u32,
  twigs: u32,
  leaves: u32,
  petals: u32,
  bloom: u32,
  widest: f32,
  trim: f32,
  wild: f32,
  arch: f32,
  bare: f32,
  branch_angle: f32,
  branch_length: f32,
  droop: f32,
  thickness: f32,
  leaf_length: f32,
  leaf_angle: f32,
  flower_size: f32,
  branch_thickness: f32,
  point: f32,
  hang: f32,

  // The walls that its shoots keep within, so that their leaves and petals stay
  // in the box.
  low: vec3f,
  high: vec3f,
}

@group(0) @binding(0) var<uniform> species: Species;
@group(0) @binding(1) var<storage, read> bushes: array<Plant>;
@group(0) @binding(2) var<storage, read> rooms: array<vec2u>;  // where each bush's branches and leaves begin
@group(0) @binding(3) var<storage, read_write> grown_branches: array<Branch>;
@group(0) @binding(4) var<storage, read_write> grown_leaves: array<Leaf>;

const UP = vec3f(0.0, 1.0, 0.0);

/// Leaves run from 0.75 to this share of the bush's leaf length, and petals from
/// 0.85 to this share of half the flower's size.
const LONGEST = 1.1;

/// Each invocation grows one shoot of one bush, with the leaves and the flower
/// on it. A bush with fewer shoots than its species allows leaves some idle.
@compute @workgroup_size(64)
fn grow(@builtin(global_invocation_id) id: vec3u) {
  let parts = species.stems.y * (1u + species.branches.y * (1u + species.twigs.y));
  let which = id.x / parts;
  if (which < arrayLength(&bushes)) {
    let b = bushes[which];
    bush(b.position, b.orientation, b.dimensions, b.seed, id.x % parts, rooms[which]);
  }
}

/// Grow one shoot of a bush: its stems come first, then all branches, then all
/// twigs. The room is where the bush's branches and leaves begin in the buffers.
fn bush(position: vec3f, orientation: vec4f, dimensions: vec3f, seed: u32, part: u32, room: vec2u) {
  let form = form_of(scramble(seed), dimensions);
  let all_branches = form.stems * form.branches;
  let all_twigs = all_branches * form.twigs;
  if (part >= form.stems + all_branches + all_twigs) {
    return;
  }

  // The shoot, worked out from the ground up. None waits for another.
  var shoot: Shoot;
  if (part < form.stems) {
    shoot = stem(form, part);
  } else if (part < form.stems + all_branches) {
    shoot = branch(form, part - form.stems);
  } else {
    let twig = part - form.stems - all_branches;
    shoot = side_shoot(form, branch(form, twig / form.twigs), 0.06, form.hang, twig % form.twigs, form.twigs);
  }
  shoot.branch.tint = draw(part, TINT);
  grown_branches[room.x + part] = placed_branch(shoot.branch, position, orientation);

  // Only the outermost shoots carry leaves and flowers.
  var tips = form.stems;
  if (all_branches > 0u) { tips = all_branches; }
  if (all_twigs > 0u) { tips = all_twigs; }
  let inner = form.stems + select(0u, all_branches, all_twigs > 0u);
  let first_tip = select(0u, inner, all_branches > 0u);
  if (part < first_tip) {
    return;
  }
  let tip = part - first_tip;

  for (var i = 0u; i < form.leaves; i++) {
    var leaf = leaf_on(form, shoot, i);
    leaf.tint = draw(child(part, i), TINT);
    grown_leaves[room.y + tip * form.leaves + i] = placed_leaf(leaf, position, orientation);
  }

  let flowers = (tips * form.bloom + 32768u) >> 16u;
  let flower = scattered(tip, tips);
  if (flower < flowers) {
    for (var i = 0u; i < form.petals; i++) {
      var petal = petal_on(form, shoot, i);
      petal.tint = draw(part, TINT);
      grown_leaves[room.y + tips * form.leaves + flower * form.petals + i] = placed_leaf(petal, position, orientation);
    }
  }
}

/// What a seed draws. Each trait has a number of its own, its place in Species,
/// so another range for one trait moves no other.
fn form_of(key: u32, dimensions: vec3f) -> Form {
  let narrowest = min(dimensions.y, min(dimensions.x, dimensions.z));
  var form: Form;
  form.key = key;
  form.stems = pick(species.stems, child(key, TRAIT));
  form.branches = pick(species.branches, child(key, TRAIT + 1u));
  form.twigs = pick(species.twigs, child(key, TRAIT + 2u));
  form.leaves = pick(species.leaves, child(key, TRAIT + 3u));
  form.petals = pick(species.petals, child(key, TRAIT + 4u));
  form.bloom = pick(species.bloom, child(key, TRAIT + 5u));
  form.widest = within(species.widest, key, 6u);
  form.trim = within(species.trim, key, 7u);
  form.wild = within(species.wild, key, 8u);
  form.arch = within(species.arch, key, 9u);
  form.bare = within(species.bare, key, 10u);
  form.branch_angle = within(species.branch_angle, key, 11u);
  form.branch_length = within(species.branch_length, key, 12u);
  form.droop = within(species.droop, key, 13u);
  form.thickness = min(within(species.thickness, key, 14u) * dimensions.y, 0.1 * narrowest);
  form.leaf_length = min(within(species.leaf_length, key, 15u) * dimensions.y, 0.15 * narrowest);
  form.leaf_angle = within(species.leaf_angle, key, 16u);
  form.flower_size = min(within(species.flower_size, key, 17u) * dimensions.y, 0.25 * narrowest);
  // Traits 18 to 29 reach only the drawing: see TRAITS in bush.mjs.
  form.branch_thickness = within(species.branch_thickness, key, 30u);
  form.point = within(species.point, key, 31u);
  form.hang = within(species.hang, key, 32u);

  // A petal starts a little beyond its twig: see petal_on().
  let margin = max(form.thickness, max(LONGEST * form.leaf_length, 0.25 * form.leaf_length + 0.5 * LONGEST * form.flower_size));
  form.high = vec3f(0.5 * dimensions.x, dimensions.y, 0.5 * dimensions.z) - margin;
  form.low = vec3f(-form.high.x, margin, -form.high.z);
  return form;
}

fn within(range: vec2f, key: u32, trait_number: u32) -> f32 {
  return mix(range.x, range.y, draw(key, TRAIT + trait_number));
}

/// How far out of the crown a point is: 0 at its heart, 1 on its outline. That is
/// two half-ellipsoids that meet where the crown is widest. The lower one reaches
/// below the ground, so that a bush does not stand on a point. The upper one may
/// be anything between that and a cone.
fn outline(form: Form, at: vec3f) -> f32 {
  let belt = form.widest * form.high.y;
  let above = at.y > belt;
  let tall = select(1.4 * belt + 0.01 * form.high.y, form.high.y - belt, above);
  let share = vec3f(at.x / form.high.x, (at.y - belt) / tall, at.z / form.high.z);
  let cone = length(share.xz) + share.y;
  return mix(length(share), cone, select(0.0, form.point, above));
}

// Shoots.

struct Shoot {
  branch: Branch,
  key: u32,
}

/// The i-th stem. The stems' tips spread over the top of the crown, the first
/// straight up and the last out where it is widest.
fn stem(form: Form, i: u32) -> Shoot {
  let key = child(form.key, i);
  // The top gets a little more than its share of them, as lower down the side
  // shoots of every stem help out.
  let rise = 1.0 - pow(f32(i) / f32(form.stems), 1.15);
  let lean = sqrt(1.0 - rise * rise);
  let out = heading(f32(i) * GOLDEN_TURN + loose(form) * draw(form.key, FIRST_TURN) + 0.13 * form.wild * spread(key, TURN));

  // It stops short of the outline by what its branches and twigs add, which is
  // less where the crown comes to a point.
  let next = select(0.0, 0.65 * form.branch_length, form.branches > 0u) * (1.0 - 0.7 * form.point);
  let beyond = next * (1.0 + select(0.0, next, form.twigs > 0u));
  let reach = (1.0 - 0.4 * form.wild * lean * draw(key, SIZE)) / (1.0 + beyond);
  let belt = form.widest * form.high.y;
  let start = 0.1 * lean * out * form.high;
  let end = max(reach * (lean * out * form.high + mix(belt, form.high.y, rise) * UP), form.low);

  let chord = end - start;
  let straight = unit(chord);
  let bend = abs(form.arch) * mix(0.35, 1.0, lean);
  let over = form.arch > 0.0;
  let leaves = unit(mix(straight, select(unit(out + 0.12 * UP), UP, over), bend));
  let arrives = unit(mix(straight, select(UP, unit(out - 0.8 * UP), over), bend));
  let sway = 0.15 * form.wild * wiggle(key, SWAY);

  var shoot: Shoot;
  shoot.key = key;
  shoot.branch.start = start;
  shoot.branch.bend = clamp(start + 0.5 * chord + length(chord) * (0.27 * (leaves - arrives) + sway), form.low, form.high);
  shoot.branch.end = end;
  shoot.branch.start_radius = form.thickness * (1.0 - 0.3 * loose(form) * draw(key, THICKNESS));
  shoot.branch.end_radius = 0.4 * shoot.branch.start_radius;
  return shoot;
}

/// The n-th branch of all: every stem has as many.
fn branch(form: Form, n: u32) -> Shoot {
  return side_shoot(form, stem(form, n / form.branches), form.bare, 0.0, n % form.branches, form.branches);
}

/// The i-th shoot of `count` on a parent, whose foot stays bare up to a share of
/// its length. The last one carries on from the parent's tip. The more a shoot
/// hangs, the sooner and the further it turns down.
fn side_shoot(form: Form, parent: Shoot, bare: f32, hang: f32, i: u32, count: u32) -> Shoot {
  let key = child(parent.key, i);
  let last = i + 1u == count;
  let place = select((f32(i) + 0.6 + 0.4 * form.wild * spread(key, PLACE)) / f32(count), 1.0, last);
  let along = mix(bare, 1.0, pow(place, 0.75));  // denser towards the tip
  let start = point_on(parent.branch, along);

  // It leans out of the crown, to the light.
  let turn = f32(i) * GOLDEN_TURN + loose(form) * draw(parent.key, FIRST_TURN);
  let angle = select(form.branch_angle * (1.0 + 0.4 * form.wild * spread(key, ANGLE)), 0.0, last);
  let outward = unit(start - 0.35 * form.high.y * UP);
  let sets_out = unit(leaning(direction_at(parent.branch, along), turn, angle) + 0.3 * outward);
  let ends_up = mix(unit(sets_out - 1.1 * form.droop * UP + 0.5 * form.wild * wiggle(key, SWAY)), -UP, hang);

  // Trimming cuts it at the outline, on the way it heads. It also stretches one
  // that falls short, as a clipped bush fills in at its surface.
  var size = distance(parent.branch.start, parent.branch.end) * form.branch_length
    * (1.0 - 0.35 * place) * (1.0 - 0.5 * form.wild * draw(key, SIZE));
  let inner = outline(form, start);
  let outer = outline(form, start + size * mix(sets_out, -UP, hang));
  if (outer > inner) {
    size *= mix(1.0, clamp((1.0 - inner) / (outer - inner), 0.12, 1.5), form.trim);
  }

  // It stops short of the walls, but lies down on the ground. Where it starts
  // lower than that, it is no thicker than it is high up.
  let turns = mix(0.5, 0.1, hang);
  let to_bend = turns * size * sets_out;
  let to_end = to_bend + (1.0 - turns) * size * ends_up;
  let walls = vec3f(form.low.x, -1e9, form.low.z);
  let fits = min(room(start, to_bend, walls, form.high), room(start, to_end, walls, form.high));

  var shoot: Shoot;
  shoot.key = key;
  shoot.branch.start = start;
  shoot.branch.bend = max(start + fits * to_bend, form.low);
  shoot.branch.end = max(start + fits * to_end, form.low);
  shoot.branch.start_radius = min(radius_at(parent.branch, along) * select(form.branch_thickness, 1.0, last), start.y);
  shoot.branch.end_radius = 0.4 * shoot.branch.start_radius;
  return shoot;
}

// Leaves and flowers.

/// The i-th leaf on a tip, counted outwards. The last ones close up round its end.
fn leaf_on(form: Form, tip: Shoot, i: u32) -> Leaf {
  let key = child(tip.key, i);
  let place = f32(i + 1u) / f32(form.leaves);
  let along = mix(0.1, 1.0, place);
  let ahead = direction_at(tip.branch, along);
  let side = beside(ahead, f32(i) * GOLDEN_TURN + loose(form) * draw(tip.key, FIRST_TURN));
  let angle = radians(form.leaf_angle) * (1.0 + 0.5 * form.wild * spread(key, ANGLE)) * (1.0 - 0.6 * pow(place, 6.0));

  var leaf: Leaf;
  leaf.base = point_on(tip.branch, along);
  let size = mix(0.925, mix(0.75, LONGEST, draw(key, SIZE)), loose(form)) * mix(1.0, 0.8, place);
  leaf.length = min(form.leaf_length * size, leaf.base.y);  // so that it does not reach into the ground
  leaf.axis = unit(cos(angle) * ahead + sin(angle) * side);
  // It faces up and out, towards the light, as far as its axis lets it.
  let outward = unit(leaf.base - 0.3 * form.high.y * UP);
  leaf.normal = facing(sin(angle) * ahead - cos(angle) * side + 0.55 * (outward + UP) + 0.35 * loose(form) * wiggle(key, SWAY), leaf.axis);
  leaf.openness = openness(form, leaf.base);
  return leaf;
}

/// The i-th petal of the flower on a tip. A flower of many petals is a double
/// one: every second petal stands up inside the others.
fn petal_on(form: Form, tip: Shoot, i: u32) -> Leaf {
  let key = child(tip.key, FLOWER);
  let ahead = direction_at(tip.branch, 1.0);
  let outward = unit(tip.branch.end - 0.3 * form.high.y * UP);
  let axis = unit(ahead + outward + 0.4 * UP);
  let side = beside(axis, (f32(i) + loose(form) * draw(key, FIRST_TURN)) / f32(form.petals));
  let within_others = form.petals > 6u && i % 2u == 1u;
  let open = select(1.2, 0.7, within_others) + 0.12 * loose(form) * spread(child(key, i), ANGLE);

  var petal: Leaf;
  petal.base = tip.branch.end + 0.25 * form.leaf_length * axis;
  petal.length = 0.5 * form.flower_size * mix(0.975, mix(0.85, LONGEST, draw(key, SIZE)), loose(form));
  petal.axis = unit(cos(open) * axis + sin(open) * side);
  petal.normal = facing(sin(open) * axis - cos(open) * side, petal.axis);
  petal.openness = openness(form, tip.branch.end);
  return petal;
}

/// The direction square to an axis that is nearest to the wanted one.
fn facing(wanted: vec3f, axis: vec3f) -> vec3f {
  let square = wanted - dot(wanted, axis) * axis;
  return select(beside(axis, 0.0), unit(square), dot(square, square) > 1e-8);
}

/// How much of the sky a leaf sees: none at the crown's heart, and less low down.
fn openness(form: Form, at: vec3f) -> f32 {
  return clamp(outline(form, at), 0.0, 1.0) * mix(0.7, 1.0, clamp(2.0 * at.y / form.high.y, 0.0, 1.0));
}

/// A number for each tip, so that the first few numbers are spread all over the
/// bush. Steps of about a golden share visit every tip once if the step and the
/// count have no common divisor.
fn scattered(tip: u32, tips: u32) -> u32 {
  var step = max(tips * 618u / 1000u, 1u);
  while (common_divisor(tips, step) > 1u) {
    step++;
  }
  return tip * step % tips;
}

fn common_divisor(a: u32, b: u32) -> u32 {
  var x = a;
  var y = b;
  while (y > 0u) {
    let rest = x % y;
    x = y;
    y = rest;
  }
  return x;
}

// Randomness, besides that of plant.wgsl.

const THICKNESS = 1008u;
const FLOWER = 1009u;
const TRAIT = 2000u;  // the first trait; the others follow in the order of Species

/// How much there is of the small differences that no trait names, such as
/// between the sizes of two leaves. A bush without wildness has none, and one
/// that is a third wild has all of them.
fn loose(form: Form) -> f32 {
  return min(3.0 * form.wild, 1.0);
}

/// Three numbers from -1 up to 1.
fn wiggle(key: u32, decision: u32) -> vec3f {
  let own = child(key, decision);
  return vec3f(spread(own, 1u), spread(own, 2u), spread(own, 3u));
}
