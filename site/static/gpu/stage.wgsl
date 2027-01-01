// The stage a primitive is shown on: an eye, a sun that casts shadows, light
// from the sky, and a floor ruled in metres.
//
// What stands on it asks no more of it than view, sun.toward, on_screen(),
// sunlight(), ambient() and seen(). Another renderer that has those can be its
// stage too.

struct View {
  clip_from_world: mat4x4f,
  eye: vec3f,
}

struct Sun {
  clip_from_world: mat4x4f,  // of the shadow map
  toward: vec3f,             // the direction to the sun
  floor_radius: f32,         // how far out the floor is drawn
  floor_centre: vec2f,       // its x and z
}

// The view is the camera's, or the sun's while the shadow map is drawn.
@group(0) @binding(0) var<uniform> view: View;
@group(0) @binding(1) var<uniform> sun: Sun;
@group(0) @binding(2) var shadow_map: texture_depth_2d;
@group(0) @binding(3) var shadow_sampler: sampler_comparison;

const SUNLIGHT = vec3f(1.8, 1.68, 1.44);
const SKYLIGHT = vec3f(0.78, 0.86, 0.98);
const FLOORLIGHT = vec3f(0.46, 0.46, 0.4);

/// The colour behind everything, which the floor fades into, as shown on screen.
const BACKDROP = vec3f(0.74, 0.82, 0.88);

/// Where a point of the world is in the picture.
fn on_screen(world: vec3f) -> vec4f {
  return view.clip_from_world * vec4f(world, 1.0);
}

/// The light that the sun sheds on a surface at this point that faces it.
fn sunlight(world: vec3f) -> vec3f {
  return SUNLIGHT * sunlit(world);
}

/// The light from the sky above and the floor below on a surface facing this way.
fn ambient(normal: vec3f) -> vec3f {
  return mix(FLOORLIGHT, SKYLIGHT, 0.5 + 0.5 * normal.y);
}

/// The colour in the picture of the light that leaves this point for the eye.
fn seen(light: vec3f, world: vec3f) -> vec4f {
  return exposed(light);
}

/// How much of the sun a point sees, from 0 to 1, softened over a few texels.
fn sunlit(world: vec3f) -> f32 {
  let clip = sun.clip_from_world * vec4f(world, 1.0);
  let at = clip.xy * vec2f(0.5, -0.5) + 0.5;
  let texel = 1.0 / vec2f(textureDimensions(shadow_map));
  var light = 0.0;
  for (var y = -1.0; y <= 1.0; y += 1.0) {
    for (var x = -1.0; x <= 1.0; x += 1.0) {
      light += textureSampleCompareLevel(shadow_map, shadow_sampler, at + 1.2 * vec2f(x, y) * texel, min(clip.z, 1.0));
    }
  }
  return light / 9.0;
}

/// The colour on screen for an amount of light: bright light fades to white
/// where it would otherwise be cut off. It is encoded for the screen here and not
/// by an sRGB texture, which Chromium's software GPU gets wrong when it
/// resolves samples.
fn exposed(light: vec3f) -> vec4f {
  let shown = 1.0 - exp(-light);
  return vec4f(select(1.055 * pow(shown, vec3f(1.0 / 2.4)) - 0.055, 12.92 * shown, shown < vec3f(0.0031308)), 1.0);
}

struct FloorPoint {
  @builtin(position) clip: vec4f,
  @location(0) world: vec3f,
}

@vertex
fn floor_vertex(@builtin(vertex_index) vertex: u32) -> FloorPoint {
  let corner = vec2f(f32(vertex & 1u), f32(vertex >> 1u)) * 2.0 - 1.0;
  let at = sun.floor_centre + sun.floor_radius * corner;
  let world = vec3f(at.x, 0.0, at.y);
  return FloorPoint(on_screen(world), world);
}

@fragment
fn floor_fragment(point: FloorPoint) -> @location(0) vec4f {
  let rules = max(0.25 * rule(point.world.xz), 0.6 * rule(point.world.xz / 5.0));
  let albedo = mix(vec3f(0.2, 0.21, 0.18), vec3f(0.13, 0.14, 0.12), rules);
  let light = sunlight(point.world) * sun.toward.y + ambient(vec3f(0.0, 1.0, 0.0));
  let distance_out = distance(point.world.xz, sun.floor_centre) / sun.floor_radius;
  return mix(exposed(albedo * light), vec4f(BACKDROP, 1.0), smoothstep(0.35, 1.0, distance_out));
}

/// Lines a pixel wide wherever either coordinate is whole, gone where they
/// would crowd together.
fn rule(at: vec2f) -> f32 {
  let pixel = fwidth(at);
  let line = 1.0 - min(abs(fract(at - 0.5) - 0.5) / pixel, vec2f(1.0));
  let fade = 1.0 - smoothstep(vec2f(0.1), vec2f(0.5), pixel);
  return max(line.x * fade.x, line.y * fade.y);
}
