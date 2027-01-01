// The ground of a plot. The page joins this file to plant.wgsl and stage.wgsl.

struct Ground {
  low: vec2f,     // the plot, by its least x and z and its most
  high: vec2f,
  corner: vec2i,  // the cells of the lowest storey, whose sites colour the ground
  size: vec2u,
  cell: f32,
  first: u32,
  shows: u32,     // 0 what the ground looks like, 1 its light, 2 its water, 3 how often it is cleared, 4 its land
}

@group(1) @binding(0) var<uniform> ground: Ground;
@group(1) @binding(1) var<storage, read> sites: array<Site>;

@vertex
fn ground_vertex(@builtin(vertex_index) vertex: u32) -> FloorPoint {
  let at = mix(ground.low, ground.high, vec2f(f32(vertex & 1u), f32(vertex >> 1u)));
  let world = vec3f(at.x, 0.0, at.y);
  return FloorPoint(view.clip_from_world * vec4f(world, 1.0), world);
}

@fragment
fn ground_fragment(point: FloorPoint) -> @location(0) vec4f {
  let at = point.world.xz;
  let site = site_near(at);
  if (ground.shows == 4u) {
    // A hue for each, as far from the others as can be.
    let land = f32(site_in(vec2i(floor(at / ground.cell)) - ground.corner).land);
    return vec4f(0.55 + 0.3 * cos(TAU * (land * 0.618 + vec3f(0.0, 0.33, 0.67))), 1.0);
  }
  if (ground.shows > 0u) {
    var low = array(vec3f(0.02, 0.02, 0.06), vec3f(0.5, 0.33, 0.12), vec3f(0.05, 0.2, 0.05));
    var high = array(vec3f(1.0, 0.85, 0.3), vec3f(0.03, 0.2, 0.6), vec3f(0.95, 0.8, 0.45));
    return vec4f(pow(mix(low[ground.shows - 1u], high[ground.shows - 1u], site[ground.shows - 1u]), vec3f(1.0 / 2.2)), 1.0);
  }

  // Bare litter in the gloom, and turf where there is light, paler on dry ground.
  let speckle = 0.6 * lattice(at * 2.3, 11u) + 0.4 * lattice(at * 9.0, 12u);
  let litter = mix(vec3f(0.06, 0.045, 0.025), vec3f(0.14, 0.105, 0.06), speckle);
  let turf = mix(vec3f(0.2, 0.17, 0.07), vec3f(0.07, 0.105, 0.025), smoothstep(0.1, 0.45, site.y)) * (0.7 + 0.6 * speckle);
  let albedo = mix(litter, turf, smoothstep(0.15, 0.65, site.x));
  let light = SUNLIGHT * sun.toward.y * sunlit(point.world) + ambient(vec3f(0.0, 1.0, 0.0)) * mix(0.3, 0.9, site.x);
  return exposed(albedo * light);
}

/// The light, the water and the clearing at a point, smoothed between the cells.
fn site_near(at: vec2f) -> vec3f {
  let spot = at / ground.cell - 0.5;
  let corner = vec2i(floor(spot)) - ground.corner;
  let t = fract(spot);
  return mix(
    mix(numbers_of(site_in(corner)), numbers_of(site_in(corner + vec2i(1, 0))), t.x),
    mix(numbers_of(site_in(corner + vec2i(0, 1))), numbers_of(site_in(corner + vec2i(1, 1))), t.x), t.y);
}

fn numbers_of(site: Site) -> vec3f {
  return vec3f(site.light, site.water, site.cleared);
}

fn site_in(cell: vec2i) -> Site {
  let within = vec2u(clamp(cell, vec2i(0), vec2i(ground.size) - 1));
  return sites[ground.first + within.y * ground.size.x + within.x];
}
