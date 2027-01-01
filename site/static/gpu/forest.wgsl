// forest(): what grows where, in a wood, a meadow or anything between, worked out
// on the GPU. It is joined to plant.wgsl to make a whole module.
//
// A seed goes in, with the kinds of plants there are, the lands that the plot
// belongs to, and a map of which land lies where. Plants come out, each as the
// arguments that it grows from. What grows at a place follows from the place, the
// seed and the map alone, so a plot is a window on an endless forest: two plots
// side by side meet without a seam, and none has to know what the other holds.
//
// A forest grows storey by storey, the tallest first: trees, young trees, bushes,
// then grass and flowers. The ground of a storey is ruled in cells, and at most
// one plant comes up in each:
//
//   It sprouts at a random point of its cell, as a kind that suits the place. How
//   wet the place is, how often it is cleared and how much light the taller
//   storeys leave it make each kind more or less likely, or rule it out.
//
//   It is then thinned: it dies if the taller sprouts of its own storey leave it
//   less light than its kind can live with.
//
// So kinds that need light keep apart, and those that bear shade crowd together
// and fill in below. Edges, glades and undergrowth follow from that. Nothing
// here places them.
//
// All of this is worked out on a flat sheet, by x and z. At the end the plants
// settle: each is stood where the map says that its place of the sheet lies.

/// What the plants of a plot share.
struct Plot {
  lands: array<Land, MOST_LANDS>,
  low: vec2f,         // its least x and z
  high: vec2f,        // and its most
  map_corner: vec2f,  // the first spot of the map, by its x and z
  map_size: vec2u,    // how many spots there are along x and z, or none where the first land covers all
  spacing: f32,       // from one spot to the next, in metres
  seed: u32,
  places: u32,        // how many plants there is room for. The sprouts come after them.
  has_ground: u32,    // whether each spot says where it lies. If not, the sheet is the ground.
}

/// Where a spot of the map lies.
struct Ground {
  position: vec3f,
  water: f32,  // it is at least this wet. Past 1 it lies under water, where nothing grows.
  up: vec2f,   // the x and the z of the direction that plants grow in
}

/// What the ground of a wood, a meadow or anything between is like.
struct Land {
  water: vec2f,          // of its driest place and its wettest
  cleared: vec2f,        // of the place that is cleared least often and most often
  @size(16) grain: f32,  // about how far it is from one wet or cleared patch to the next, in metres
}

/// A kind of plant: what it lives with, each as the least and the most, and its size.
struct Kind {
  light: vec2f,
  water: vec2f,
  cleared: vec2f,
  width: vec2f,   // in metres, full-grown
  height: vec2f,
  depth: vec2f,
  age: vec2f,     // share of that size that it has reached
  groves: f32,    // 0 mixes it evenly with others, 1 keeps it to groves of its own
  shade: f32,     // share of the light that its crown takes
  key: u32,
  shares: array<f32, MOST_LANDS>,  // how common it is in each land where all suits it
}

/// A storey's cells, and the kinds of plants that belong to it.
struct Storey {
  corner: vec2i,  // the first cell, counted from the origin of the world
  size: vec2u,    // how many cells there are along x and z
  cell: f32,      // the side of a cell, in metres
  reach: f32,     // half the width of its widest crown
  radius: f32,    // how far from the middle of the plot its plants are wanted, in metres
  first: u32,     // where its plants begin
  first_kind: u32,
  kinds: u32,
}

@group(0) @binding(0) var<uniform> plot: Plot;
@group(0) @binding(1) var<storage, read> kinds: array<Kind>;
@group(0) @binding(2) var<storage, read> storeys: array<Storey>;
@group(0) @binding(3) var<storage, read_write> plants: array<Plant>;
@group(0) @binding(4) var<storage, read_write> sites: array<Site>;
@group(0) @binding(5) var<storage, read> map: array<u32>;  // the land of each spot, or NOTHING where nothing grows
@group(0) @binding(6) var<storage, read> ground: array<Ground>;
@group(0) @binding(7) var<uniform> now: vec4u;             // x is the storey that is growing

const MOST_LANDS = 8u;   // of one plot
const MOST_KINDS = 16u;  // of one storey

@compute @workgroup_size(8, 8)
fn sprout(@builtin(global_invocation_id) id: vec3u) {
  let storey = storeys[now.x];
  if (any(id.xy >= storey.size)) {
    return;
  }
  let place = storey.first + id.y * storey.size.x + id.x;
  let cell = storey.corner + vec2i(id.xy);
  let key = child(child(child(plot.seed, now.x), u32(cell.x)), u32(cell.y));
  let foot = (vec2f(cell) + vec2f(draw(key, ACROSS), draw(key, ALONG))) * storey.cell;

  let lands = lands_at(foot);
  var site = site_at(foot, lands);
  for (var older = 0u; older < now.x; older++) {
    site.light *= light_past(older, 0u, foot, 0.4 * storey.reach, 0.0);
  }
  sites[place] = site;

  // Each kind has a chance that goes by how well the place suits it.
  var chances: array<f32, MOST_KINDS>;
  var total = 0.0;
  for (var i = 0u; i < storey.kinds; i++) {
    let kind = kinds[storey.first_kind + i];
    let grove = 2.0 * smoothstep(0.4, 0.75, patches(foot / GROVE, child(plot.seed, kind.key)));
    var share = 0.0;
    for (var land = 0u; land < MOST_LANDS; land++) {
      share += lands[land] * kind.shares[land];
    }
    chances[i] = share * mix(1.0, grove, kind.groves)
      * suits(kind.light, site.light) * suits(kind.water, site.water) * suits(kind.cleared, site.cleared);
    total += chances[i];
  }
  var plant: Plant;
  plant.kind = NOTHING;
  var left = draw(key, KIND) * max(total, 1.0);
  for (var i = 0u; i < storey.kinds && plant.kind == NOTHING && site.water <= 1.0; i++) {
    left -= chances[i];
    if (left < 0.0) {
      plant.kind = storey.first_kind + i;
    }
  }

  if (plant.kind != NOTHING) {
    let kind = kinds[plant.kind];
    plant.position = vec3f(foot.x, 0.0, foot.y);
    plant.seed = child(key, SEED) >> 8u;
    let half_turn = 0.5 * angle_of(draw(key, TURN));
    plant.orientation = vec4f(0.0, sin(half_turn), 0.0, cos(half_turn));
    // Where it is cleared now and then, few live to grow tall.
    let age = mix(kind.age.x, kind.age.y, draw(key, AGE)) * mix(0.55, 1.0, suits(kind.cleared, site.cleared));
    plant.dimensions = age * full_grown(kind, plant.seed);
  }
  plants[plot.places + place] = plant;
}

@compute @workgroup_size(8, 8)
fn thin(@builtin(global_invocation_id) id: vec3u) {
  let storey = storeys[now.x];
  if (any(id.xy >= storey.size)) {
    return;
  }
  let place = storey.first + id.y * storey.size.x + id.x;
  var plant = plants[plot.places + place];
  if (plant.kind != NOTHING) {
    let foot = plant.position.xz;
    var light = light_past(now.x, plot.places, foot, crown(plant), plant.dimensions.y);
    for (var older = 0u; older < now.x; older++) {
      light *= light_past(older, 0u, foot, crown(plant), plant.dimensions.y);
    }
    sites[place].light = light;
    let lives_with = kinds[plant.kind].light;
    if (light < lives_with.x || light > lives_with.y) {
      plant.kind = NOTHING;
    }
  }
  plants[place] = plant;
}

@compute @workgroup_size(8, 8)
fn settle(@builtin(global_invocation_id) id: vec3u) {
  let storey = storeys[now.x];
  if (any(id.xy >= storey.size)) {
    return;
  }
  let place = storey.first + id.y * storey.size.x + id.x;
  var plant = plants[place];
  if (plant.kind == NOTHING) {
    return;
  }

  // Beyond the plot they have done their part. Where a storey ends before it, they
  // grow fewer towards the end, so that no edge shows.
  let foot = plant.position.xz;
  let away = distance(foot, 0.5 * (plot.low + plot.high));
  if (any(foot < plot.low) || any(foot >= plot.high) || away > storey.radius * (1.0 - 0.25 * draw(plant.seed, RIM))) {
    plant.kind = NOTHING;
  } else if (plot.has_ground != 0u) {
    let here = ground_at(foot);
    plant.position = here.position;
    let up = vec3f(here.up.x, sqrt(max(1.0 - dot(here.up, here.up), 0.0)), here.up.y);
    plant.orientation = turned(from_y_to(up), plant.orientation);
  }
  plants[place] = plant;
}

/// The ground at a point of the sheet, in the flat between the four spots round it.
fn ground_at(foot: vec2f) -> Ground {
  let at = clamp((foot - plot.map_corner) / plot.spacing, vec2f(0.0), vec2f(plot.map_size - 1u));
  let corner = min(vec2u(at), plot.map_size - 2u);
  let t = at - vec2f(corner);
  let first = corner.y * plot.map_size.x + corner.x;
  let near = between(ground[first], ground[first + 1u], t.x);
  let far = between(ground[first + plot.map_size.x], ground[first + plot.map_size.x + 1u], t.x);
  return between(near, far, t.y);
}

fn between(a: Ground, b: Ground, t: f32) -> Ground {
  return Ground(mix(a.position, b.position, t), mix(a.water, b.water, t), mix(a.up, b.up, t));
}

/// The quaternion of the shortest turn that swings +y onto a direction.
fn from_y_to(up: vec3f) -> vec4f {
  let half_way = unit(up + vec3f(0.0, 1.0, 0.0));
  return vec4f(half_way.z, 0.0, -half_way.x, half_way.y);
}

/// The quaternion of one turn after another: first b, then a.
fn turned(a: vec4f, b: vec4f) -> vec4f {
  return vec4f(a.w * b.xyz + b.w * a.xyz + cross(a.xyz, b.xyz), a.w * b.w - dot(a.xyz, b.xyz));
}

/// The share of the light that a storey leaves to a crown of this radius, past
/// those of its plants that are taller. `from_place` is 0 for the plants that
/// stand and plot.places for the sprouts.
fn light_past(which: u32, from_place: u32, foot: vec2f, radius: f32, height: f32) -> f32 {
  let storey = storeys[which];
  let reach = storey.reach + radius;
  let low = max(vec2i(floor((foot - reach) / storey.cell)) - storey.corner, vec2i(0));
  let high = min(vec2i(floor((foot + reach) / storey.cell)) - storey.corner, vec2i(storey.size) - 1);
  var light = 1.0;
  for (var z = low.y; z <= high.y; z++) {
    for (var x = low.x; x <= high.x; x++) {
      let other = plants[from_place + storey.first + u32(z) * storey.size.x + u32(x)];
      if (other.kind == NOTHING || other.dimensions.y <= height) {
        continue;
      }
      // How much of the way across this crown the other one reaches.
      let covered = (crown(other) + radius - distance(foot, other.position.xz)) / (2.0 * radius);
      light *= 1.0 - kinds[other.kind].shade * clamp(covered, 0.0, 1.0);
    }
  }
  return light;
}

/// The radius of a plant's crown.
fn crown(plant: Plant) -> f32 {
  return 0.25 * (plant.dimensions.x + plant.dimensions.z);
}

/// The dimensions that a seed draws, as dimensionsOf() of bush.mjs does.
fn full_grown(kind: Kind, seed: u32) -> vec3f {
  let key = scramble(seed);
  return vec3f(
    mix(kind.width.x, kind.width.y, draw(key, DIMENSION)),
    mix(kind.height.x, kind.height.y, draw(key, DIMENSION + 1u)),
    mix(kind.depth.x, kind.depth.y, draw(key, DIMENSION + 2u)));
}

/// How much of a place belongs to each land. Between two spots of the map one land
/// gives way to the next, along a line that wanders. They add up to less than 1
/// beside ground where nothing grows.
fn lands_at(foot: vec2f) -> array<f32, MOST_LANDS> {
  var lands: array<f32, MOST_LANDS>;
  if (plot.map_size.x == 0u) {
    lands[0] = 1.0;
    return lands;
  }
  let wander = vec2f(
    patches(foot / (WANDER * plot.spacing), child(plot.seed, WANDER_X)),
    patches(foot / (WANDER * plot.spacing), child(plot.seed, WANDER_Z))) - 0.5;
  let at = (foot - plot.map_corner) / plot.spacing + 1.5 * wander;
  for (var i = 0u; i < 4u; i++) {
    let step = vec2i(vec2u(i & 1u, i >> 1u));
    let spot = vec2u(clamp(vec2i(floor(at)) + step, vec2i(0), vec2i(plot.map_size) - 1));
    let near = select(1.0 - fract(at), fract(at), step == vec2i(1));
    let land = map[spot.y * plot.map_size.x + spot.x];
    if (land < MOST_LANDS) {
      lands[land] += near.x * near.y;
    }
  }
  return lands;
}

/// What a place is like before anything grows there.
fn site_at(foot: vec2f, lands: array<f32, MOST_LANDS>) -> Site {
  var site = Site(1.0, 0.0, 0.0, NOTHING);
  var most = 0.0;
  var total = 0.0;
  for (var i = 0u; i < MOST_LANDS; i++) {
    let share = lands[i];
    if (share > 0.0) {
      let land = plot.lands[i];
      site.water += share * mix(land.water.x, land.water.y, patches(foot / land.grain, child(plot.seed, WATER)));
      site.cleared += share * mix(land.cleared.x, land.cleared.y, patches(foot / land.grain, child(plot.seed, CLEARED)));
      total += share;
      if (share > most) {
        most = share;
        site.land = i;
      }
    }
  }
  site.water /= max(total, 1e-6);
  site.cleared /= max(total, 1e-6);
  if (plot.has_ground != 0u) {
    site.water = max(site.water, ground_at(foot).water);
  }
  return site;
}

/// How well a kind does somewhere: 0 outside its range, and 1 except near its
/// ends. A range that begins at 0 or ends at 1 has no end there.
fn suits(range: vec2f, here: f32) -> f32 {
  let above = select(clamp((here - range.x) / 0.12, 0.0, 1.0), 1.0, range.x <= 0.0);
  let below = select(clamp((range.y - here) / 0.12, 0.0, 1.0), 1.0, range.y >= 1.0);
  return above * below;
}

/// Smooth patches, about one unit across, of numbers from 0 to 1. Each number is
/// about as common as any other.
fn patches(at: vec2f, key: u32) -> f32 {
  return smoothstep(0.1, 0.9, 0.65 * lattice(at, key) + 0.35 * lattice(2.3 * at + 0.5, child(key, 1u)));
}

/// How far apart the groves of a kind are, in metres.
const GROVE = 24.0;

/// How far it is from one bend to the next of the line between two lands, in
/// spacings of the map.
const WANDER = 4.0;

// What is decided about a cell, besides the numbers of plant.wgsl.
const ACROSS = 1u;
const ALONG = 2u;
const KIND = 3u;
const SEED = 4u;
const AGE = 5u;
const WATER = 6u;
const CLEARED = 7u;
const WANDER_X = 8u;
const WANDER_Z = 9u;
const RIM = 10u;
const DIMENSION = 3000u;  // as in bush.mjs
