// What the branches and leaves of plants look like: the tube of a branch, the blade
// of a leaf or a petal, and the light on them. No vertex is stored: each is worked
// out from the branch or leaf it belongs to. The page joins this file to
// plant.wgsl, whose structs and curves it uses, to stage.wgsl, and to the file that
// says which plants to draw: plant-demo.wgsl a few, each in full, or crowd.wgsl a
// great many.

/// The form and colour of a leaf, or of a petal.
struct Blade {
  colour: vec3f,  // linear RGB
  width: f32,     // share of its length
  swell: f32,     // below 1 it is widest nearer its base, above 1 nearer its tip
  curl: f32,      // how far it bends away from its face towards the tip
  veins: f32,     // how much paler its veins are: 0 not at all
}

/// What all of a plant has in common.
struct Look {
  bark: vec3f,       // linear RGB
  first_petal: u32,  // the leaves from this one on are petals
  leaf: Blade,
  petal: Blade,
}

struct Surface {
  @builtin(position) clip: vec4f,
  @location(0) world: vec3f,
  @location(1) normal: vec3f,
  @location(2) colour: vec3f,
  @location(3) openness: f32,
  @location(4) blade: vec2f,  // of a leaf: -1 to 1 across it, 0 to 1 along it
  @location(5) @interpolate(flat) petal: u32,
  @location(6) @interpolate(flat) veins: f32,
}

/// A point of the tube round a branch: so far along it, from 0 to 1, at a turn
/// round it. The tube is as thick as the branch all the way, because others grow
/// out of it. Its flat foot has its middle where `foot` is 1, and the tip that
/// closes it, as long as it is thick there, has its point where `tip` is 1.
fn on_tube(branch: Branch, along: f32, turns: f32, foot: f32, tip: f32, bark: vec3f) -> Surface {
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
  out.colour = bark * (0.8 + 0.4 * branch.tint);
  out.openness = 0.6;
  return out;
}

const LEAF_ROWS = 4.0;

/// A corner of a leaf's blade: two to each row, from its base to its tip. It is
/// pointed at both ends and curls away from its face towards the tip. No point of
/// it is further from its base than its length.
fn on_blade(leaf: Leaf, corner: u32, blade: Blade, petal: bool) -> Surface {
  let along = f32(corner / 2u) / LEAF_ROWS;
  let side = f32(corner % 2u) * 2.0 - 1.0;
  let across = cross(leaf.axis, leaf.normal);
  let half_width = 0.5 * blade.width * sin(3.14159 * pow(along, blade.swell));
  let curl = blade.curl * along;

  var out: Surface;
  out.world = leaf.base + leaf.length *
    (along * unit(leaf.axis - curl * leaf.normal) + side * half_width * across);
  out.clip = view.clip_from_world * vec4f(out.world, 1.0);
  out.normal = unit(leaf.normal + 2.0 * curl * leaf.axis + 0.35 * side * across);
  out.colour = blade.colour * select(
    mix(vec3f(0.75, 0.8, 0.75), vec3f(1.25, 1.15, 1.0), leaf.tint), vec3f(0.9 + 0.2 * leaf.tint), petal);
  out.openness = mix(0.45, 1.0, leaf.openness * leaf.openness);
  out.blade = vec2f(side, along);
  out.petal = u32(petal);
  out.veins = blade.veins;
  return out;
}

@fragment
fn branch_fragment(surface: Surface) -> @location(0) vec4f {
  let normal = normalize(surface.normal);
  let direct = max(dot(normal, sun.toward), 0.0) * sunlit(surface.world);
  return exposed(surface.colour * (SUNLIGHT * direct + ambient(normal) * surface.openness));
}

/// A leaf is thin: the face away from the sun glows with what comes through,
/// yellower than what it reflects. A petal lets all colours through.
@fragment
fn leaf_fragment(surface: Surface) -> @location(0) vec4f {
  let towards_eye = view.eye - surface.world;
  let normal = normalize(surface.normal) * sign(dot(surface.normal, towards_eye) + 1e-9);
  let facing = dot(normal, sun.toward);
  let tinge = select(vec3f(1.1, 1.15, 0.45), vec3f(1.0), surface.petal == 1u);
  let through = tinge * max(-facing, 0.0) * 0.7;
  let direct = (max(facing, 0.0) + through) * sunlit(surface.world);
  let marked = select(veined(surface.colour, surface.blade, surface.veins), hearted(surface.colour, surface.blade.y), surface.petal == 1u);
  return exposed(marked * (SUNLIGHT * direct + ambient(normal) * surface.openness));
}

/// A pale rib down the middle of a leaf and fainter veins off it, gone where
/// they would be too fine to draw.
fn veined(colour: vec3f, blade: vec2f, veins: f32) -> vec3f {
  let fine = fwidth(blade);
  let rib = (1.0 - smoothstep(0.04, 0.12, abs(blade.x))) * (1.0 - smoothstep(0.1, 0.5, fine.x));
  let wave = 0.5 + 0.5 * cos(TAU * 7.0 * (blade.y - 0.3 * abs(blade.x)));
  let vein = pow(wave, 8.0) * (1.0 - smoothstep(0.02, 0.06, fine.y));
  return colour * (1.0 + veins * (0.5 * rib + 0.18 * vein));
}

/// A petal is yellow at the heart of its flower.
fn hearted(colour: vec3f, along: f32) -> vec3f {
  return mix(vec3f(0.75, 0.5, 0.06), colour, smoothstep(0.1, 0.24, along)) * mix(0.8, 1.0, along);
}
