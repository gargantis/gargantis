// The demo of a primitive that grows plants: a few of one species on the stage,
// with controls for what one plant has to itself and for what all of them share.
// Trees and bushes have the same ones. tree-demo.mjs and bush-demo.mjs only say
// which species there are.

import { Stage } from './stage.mjs';
import { BushGrower, TRAITS, dimensionsOf, largest } from './bush.mjs';
import { button, element, group, rangeSlider, row, slider } from './controls.mjs';
import { readText } from './device.mjs';
import { BRANCH_VERTICES, LEAF_VERTICES } from './plant.mjs';

/** As many plants as can be asked for, and as many vertices as there is room for
 *  among them. Their leaves then fit in one buffer on every GPU, and a laptop's
 *  draws the fullest stand in about a fifth of a second. */
export const MOST_PLANTS = 20;
const MOST_VERTICES = 2.7e7;

/** A line of sight that passes this near to a plant's middle goes through its
 *  leaves, and one that keeps further off mostly does not: see passing(). */
const HEART = 0.65;

/** The traits that a species sets, as they are grouped on the page. */
const GROUPS = {
  'their size and crowns': ['widest', 'point', 'trim', 'wild'],
  'their wood': ['stems', 'branches', 'twigs', 'arch', 'bare', 'branch_angle', 'branch_length', 'droop', 'hang', 'thickness', 'branch_thickness', 'bark_hue', 'bark_chroma', 'bark_light'],
  'their leaves': ['leaves', 'leaf_length', 'leaf_width', 'leaf_widest', 'leaf_angle', 'leaf_curl', 'leaf_hue', 'leaf_chroma', 'leaf_light'],
  'their flowers': ['bloom', 'petals', 'flower_size', 'flower_hue', 'flower_chroma', 'flower_light'],
};

/** Whether there is room for this many plants of a species, whatever their seeds. */
export function fits(count, species) {
  const { branches, leaves, petals } = largest(species);
  return count * (branches * BRANCH_VERTICES + (leaves + petals) * LEAF_VERTICES) <= MOST_VERTICES;
}

/** The limits of the sliders for dimensions, up to a round number of metres that
 *  holds all of these species. */
export function metres(table) {
  const longest = Math.max(...Object.values(table).flatMap(({ dimensions }) => dimensions.flat()));
  const most = [1, 2, 5, 10, 20, 50, 100].find((round) => round >= longest);
  return { least: most / 25, most, step: 0.05, unit: 'm' };
}

/** Show a kind of plant, which is
 *  - name, names: what one of them is called, and several
 *  - SPECIES: each species they can start from, the first one first */
export async function showPlants(host, device, { name, names, SPECIES }) {
  const stage = await Stage.create(device, await readText('stage.wgsl'));
  const grower = await BushGrower.create(device);
  const bed = await Bed.create(device, stage, grower);
  stage.props.push(bed);
  const [first] = Object.keys(SPECIES);
  bed.species = { ...SPECIES[first] };
  bed.plants = plant(5, bed.species);
  let full = false;  // whether a slider has stopped because there is no room for more

  // The picture: the plants, and at the foot of each a button with its seed.
  const status = element('p', { className: 'gpu-demo-note', role: 'status' });
  const seeds = element('div', { className: 'gpu-demo-seeds' });
  stage.view.append(seeds);
  stage.canvas.ariaLabel = `${capital(names)} on a floor ruled in metres. The arrow keys turn the view; plus and minus zoom.`;
  stage.focus = () => middle(chosen());
  stage.ondraw = () => {
    // The chosen plant's label always shows. The others are placed after it, from
    // the front, and one steps aside where another plant hides the foot of its
    // own, or where it would cover a label already there.
    const placed = [];
    bed.plants.map((plant, index) => ({ plant, tag: seeds.children[index], first: index === bed.chosen, at: stage.project(plant.position) }))
      .sort((a, b) => b.first - a.first || (b.at?.[1] ?? 0) - (a.at?.[1] ?? 0))
      .forEach(({ plant, tag, first, at }) => {
        tag.hidden = !at;
        if (!at) return;
        const { offsetWidth: width, offsetHeight: height } = tag;
        tag.style.translate = `${at[0] - width / 2}px ${at[1] + 6}px`;
        const ray = stage.ray(...at);
        const foot = Math.hypot(...plant.position.map((p, axis) => p - ray.origin[axis]));
        const aside = !first && (
          bed.plants.some((other) => other !== plant && passing(other, ray, foot).miss < HEART) ||
          placed.some((other) => Math.abs(at[0] - other.at[0]) < (width + other.width) / 2 && Math.abs(at[1] - other.at[1]) < height));
        tag.classList.toggle('aside', aside);
        if (!aside) placed.push({ at, width });
      });
  };
  stage.onpick = (ray) => {
    // Of the plants whose heart the ray goes through, the nearest. If there is
    // none, a crown's edge was clicked: whichever middle the ray passes closest to.
    const passes = bed.plants.map((plant, index) => ({ index, ...passing(plant, ray) })).filter(({ miss }) => miss < 1);
    const hearts = passes.filter(({ miss }) => miss < HEART);
    const [found] = hearts.length ? hearts.sort((a, b) => a.distance - b.distance) : passes.sort((a, b) => a.miss - b.miss);
    if (found) choose(found.index);
  };
  bed.ongrow = ({ branches, leaves, petals, flowers }) => {
    const parts = [[branches, 'shoot'], [leaves - petals, 'leaf', 'leaves'], [flowers, 'flower']].filter(([count]) => count)
      .map(([count, one, more = `${one}s`]) => `${count.toLocaleString('en')} ${count === 1 ? one : more}`);
    const grown = `${new Intl.ListFormat('en').format(parts)}, grown on your graphics processor.${full ? ' There is no room for more.' : ''}`;
    if (status.textContent !== grown) status.textContent = grown;  // or a screen reader repeats it at every step of a slider
  };

  // The controls. Each entry of `showing` makes one of them show its value.
  const showing = [];
  const control = (make, limits, read, write) => {
    const made = make(limits, (value) => {
      write(value);
      made.value = read();  // which may be less than was asked for: see share()
      changed();
    });
    showing.push(() => { made.value = read(); });
    return made.row;
  };
  const sides = metres(SPECIES);
  const own = [
    { field: 'position', labels: ['Position x', 'Position y', 'Position z'], ...sides, least: -3 * sides.most, most: 3 * sides.most },
    { field: 'angles', labels: ['Yaw', 'Pitch', 'Roll'], least: -180, most: 180, step: 1, unit: '°' },
    { field: 'dimensions', labels: ['Width', 'Height', 'Depth'], ...sides },
  ].flatMap(({ field, labels, ...limits }) => labels.map((label, axis) =>
    control(slider, { label, ...limits }, () => chosen()[field][axis], (value) => { chosen()[field][axis] = value; })));
  /** Set a trait's range. Its upper end stops where there is no room for more. */
  const share = ({ name, step }, [least, most]) => {
    const upTo = (end) => ({ ...bed.species, [name]: [Math.min(least, end), end] });
    full = !fits(bed.plants.length, upTo(most));
    while (!fits(bed.plants.length, upTo(most))) most -= step;
    bed.species = upTo(most);
    edit();
  };
  /** Set the range of a dimension, and draw that one again for every plant. The
   *  plants stand as far apart as the widest and deepest need: see plant(). */
  const resize = (axis, range) => {
    const spread = axis === 1 ? 1 : range[1] / bed.species.dimensions[axis][1];
    bed.species = { ...bed.species, dimensions: bed.species.dimensions.with(axis, range) };
    for (const plant of bed.plants) {
      plant.dimensions = plant.dimensions.with(axis, dimensionsOf(bed.species, plant.seed)[axis]);
      plant.position = plant.position.with(axis, plant.position[axis] * spread);
    }
    edit();
    showAll();
    changed();
    stage.follow();
  };
  /** Let the list say that its species was changed, so that one can be picked again. */
  const edit = () => {
    if (kind.value !== edited.value) edited.textContent = `${kind.value}, changed`;
    kind.value = edited.value;
  };
  /** Give a plant another seed, which draws its dimensions as well. */
  const sow = (plant, seed) => Object.assign(plant, { seed, dimensions: dimensionsOf(bed.species, seed) });

  const seed = element('input', { type: 'number', min: 0, max: 0xffffffff, step: 1 });
  seed.addEventListener('input', () => {
    sow(chosen(), Math.min(Math.max(Math.trunc(seed.valueAsNumber) || 0, 0), 0xffffffff));
    for (const show of showing) show();  // not showAll(), which would write over what is being typed
    showSeeds();
    changed();
  });
  const reseed = (plants) => {
    for (const plant of plants) sow(plant, Math.floor(Math.random() * 1000));
    showAll();
    changed();
  };
  const edited = element('option', { disabled: true, hidden: true });
  const kind = element('select', {}, edited, ...Object.keys(SPECIES).map((name) => element('option', { textContent: name })));
  kind.addEventListener('change', () => {
    bed.species = { ...SPECIES[kind.value] };
    // Its plants have dimensions of their own, so all they take over is the seeds.
    replant(bed.plants.length, bed.plants.map(({ seed }) => ({ seed })));
  });
  const number = slider({ label: capital(names), least: 1, most: MOST_PLANTS, step: 1 }, (count) => replant(count, bed.plants));

  // The track of a colour's slider is drawn with the species' other colours, so
  // moving it shows the rest again.
  const ranged = (trait) => {
    const track = trackOf(trait);
    return control(rangeSlider, { ...trait, track: track && (() => track(bed.species)) }, () => bed.species[trait.name], (value) => {
      share(trait, value);
      if (track) for (const show of showing) show();
    });
  };
  const sizes = ['Width', 'Height', 'Depth'].map((label, axis) => {
    const made = rangeSlider({ label, ...sides }, (range) => resize(axis, range));
    showing.push(() => { made.value = bed.species.dimensions[axis]; });
    return made.row;
  });
  const planting = [row('Start from', kind), number.row, button(`New seeds for all ${names}`, () => reseed(bed.plants)), ...sizes];
  const shared = Object.entries(GROUPS).map(([title, traits], i) => group(`All ${names}: ${title}`, ...(i ? [] : planting),
    ...traits.map((name) => ranged(TRAITS.find((trait) => trait.name === name)))));

  function chosen() {
    return bed.plants[bed.chosen];
  }

  function choose(index) {
    bed.chosen = index;
    showAll();
    stage.redraw();
  }

  /** Plant this many, or as many as there is room for, and set them to what is
   *  given of the old ones. */
  function replant(count, old) {
    full = !fits(count, bed.species);
    while (!fits(count, bed.species)) count--;
    bed.plants = plant(count, bed.species, old);
    bed.chosen = Math.min(bed.chosen, count - 1);
    showAll();
    changed();
    stage.fit();
  }

  function changed() {
    bed.stale = true;
    // Light boxes as large as the species allows, so that new seeds stay in the picture.
    const most = bed.species.dimensions.map(([, end]) => end);
    stage.light(bed.plants.flatMap((plant) => corners({ ...plant, dimensions: plant.dimensions.map((side, axis) => Math.max(side, most[axis])) })));
  }

  function showAll() {
    seed.value = chosen().seed;
    number.value = bed.plants.length;
    for (const show of showing) show();
    showSeeds();
  }

  function showSeeds() {
    while (seeds.children.length > bed.plants.length) seeds.lastChild.remove();
    bed.plants.forEach((plant, index) => {
      const tag = seeds.children[index] ?? seeds.appendChild(button('', () => choose(index)));
      tag.textContent = plant.seed;
      tag.title = tag.ariaLabel = `Choose the ${name} with seed ${plant.seed}`;
      tag.ariaPressed = index === bed.chosen;
    });
  }

  const link = (file, text) => element('a', { href: new URL(file, import.meta.url), textContent: text });
  const { shader } = grower.constructor;
  host.replaceChildren(
    stage.view,
    status,
    element('p', { className: 'gpu-demo-note', textContent: `Drag to turn the view. Click a ${name} or its seed to choose it, then + to see it up close.` }),
    element('div', { className: 'gpu-demo-controls' },
      group(`This ${name}`, row('Seed', seed, button('New', () => reseed([chosen()]), 'New seed')), ...own),
      ...shared),
    element('p', { className: 'gpu-demo-note' },
      `The program that grows the ${names} is `, link(shader, shader),
      ', and ', link('check.html', 'these checks'), ' test it on your own GPU.'),
  );
  host.classList.add('gpu-demo');
  kind.value = first;
  showAll();
  changed();
  stage.fit();
}

/** The track of a colour's slider shows its colours, with the species' middling
 *  values for the other two. */
function trackOf({ name, least, most }) {
  const [part, what] = name.split('_');
  if (!['hue', 'chroma', 'light'].includes(what)) return undefined;
  return (species) => {
    const middle = (other) => species[`${part}_${other}`].reduce((a, b) => (a + b) / 2);
    const colours = Array.from({ length: 13 }, (_, i) => {
      const { light, chroma, hue } = { light: middle('light'), chroma: middle('chroma'), hue: middle('hue'), [what]: least + (most - least) * i / 12 };
      return `oklch(${light} ${chroma} ${hue})`;
    });
    return `linear-gradient(90deg, ${colours})`;
  };
}

function capital(word) {
  return word[0].toUpperCase() + word.slice(1);
}

const LOOK_BYTES = 80;     // of Look in plant-demo.wgsl
const LOOK_STRIDE = 256;   // from one to the next, as every GPU allows

function packLook({ bark, leaf, petal, firstPetal }) {
  const blade = ({ colour, width, swell, curl, veins }) => [...colour, width, swell, curl, veins, 0];
  const floats = new Float32Array([...bark, 0, ...blade(leaf), ...blade(petal)]);
  new Uint32Array(floats.buffer)[3] = firstPetal;
  return floats;
}

/** The plants, as something that stands on the stage. */
class Bed {
  /** Set after any change to the plants or the species: they grow again for the next frame. */
  stale = true;

  /** Which of the plants is shown in its box. */
  chosen = 0;

  static async create(device, stage, grower) {
    const bed = new Bed();
    const { VERTEX, FRAGMENT } = GPUShaderStage;
    const stored = { type: 'read-only-storage' };
    bed.device = device;
    bed.grower = grower;
    bed.layout = device.createBindGroupLayout({
      label: 'plants',
      entries: [
        { binding: 0, visibility: VERTEX | FRAGMENT, buffer: { hasDynamicOffset: true, minBindingSize: LOOK_BYTES } },
        ...[1, 2, 3].map((binding) => ({ binding, visibility: VERTEX, buffer: stored })),
      ],
    });

    const code = (await Promise.all(['plant.wgsl', 'stage.wgsl', 'plant-demo.wgsl'].map(readText))).join('\n');
    const module = device.createShaderModule({ label: 'plant demo', code });
    const pipeline = (label, vertex, fragment, topology = 'triangle-strip') =>
      stage.pipeline(label, module, { vertex, fragment, topology, groups: [bed.layout] });
    [bed.branches, bed.branchShadows, bed.leaves, bed.leafShadows, bed.box] = await Promise.all([
      pipeline('branches', 'branch_vertex', 'branch_fragment'),
      pipeline('branch shadows', 'branch_vertex'),
      pipeline('leaves', 'leaf_vertex', 'leaf_fragment'),
      pipeline('leaf shadows', 'leaf_vertex'),
      pipeline('box', 'box_vertex', 'box_fragment', 'line-list'),
    ]);
    return bed;
  }

  prepare() {
    if (!this.stale) return;
    this.stale = false;
    const { device, grower, layout } = this;
    grower.grow(this.plants.map((plant) => ({ ...plant, orientation: quaternion(plant.angles) })), this.species);
    grower.fit('looks', grower.runs.length * LOOK_STRIDE, GPUBufferUsage.UNIFORM);
    grower.runs.forEach(({ look }, i) => device.queue.writeBuffer(grower.buffers.looks, i * LOOK_STRIDE, packLook(look)));
    this.group = device.createBindGroup({
      label: 'plants', layout,
      entries: [
        { binding: 0, resource: { buffer: grower.buffers.looks, size: LOOK_BYTES } },
        ...['branches', 'leaves', 'plants'].map((name, i) => ({ binding: i + 1, resource: { buffer: grower.buffers[name] } })),
      ],
    });
    this.ongrow(grower.total);
  }

  cast(pass) {
    this.#show(pass, this.branchShadows, this.leafShadows);
  }

  draw(pass) {
    this.#show(pass, this.branches, this.leaves);
    pass.setPipeline(this.box);
    pass.draw(24, 1, 0, this.chosen);
  }

  #show(pass, branches, leaves) {
    const { runs } = this.grower;
    const each = (act) => runs.forEach((run, i) => {
      pass.setBindGroup(1, this.group, [i * LOOK_STRIDE]);
      act(run);
    });
    pass.setPipeline(branches);
    each((run) => run.branches(pass));
    pass.setPipeline(leaves);
    each((run) => run.leaves(pass));
  }
}

/** Plants in staggered rows, the first in the middle of the front one and the
 *  rest beside and behind it, so that one more neither moves nor hides the
 *  others. They stand so far apart that no seed grows one into another. What is
 *  given of the old ones stays as it was. */
function plant(count, species, old = []) {
  const [across, , deep] = species.dimensions.map(([, most]) => most);
  const places = [];
  for (let line = 0; line < 5; line++) {
    for (let column = -4; column <= 4; column++) places.push([(column + line % 2 / 2) * across, 0, -line * deep]);
  }
  const away = ([x, , z]) => Math.hypot(x, z);
  return places.sort((a, b) => away(a) - away(b)).slice(0, count).map((position, index) => {
    const { seed = index + 1 } = old[index] ?? {};
    return { position, seed, angles: [0, 0, 0], dimensions: dimensionsOf(species, seed), ...old[index] };
  });
}

/** The quaternion that rolls about z, then pitches about x, then yaws about y. */
function quaternion(angles) {
  const [cy, cp, cr] = angles.map((degrees) => Math.cos(degrees * Math.PI / 360));
  const [sy, sp, sr] = angles.map((degrees) => Math.sin(degrees * Math.PI / 360));
  return [
    cy * sp * cr + sy * cp * sr,
    sy * cp * cr - cy * sp * sr,
    cy * cp * sr - sy * sp * cr,
    cy * cp * cr + sy * sp * sr,
  ];
}

function rotated([x, y, z], [qx, qy, qz, qw]) {
  const [tx, ty, tz] = [2 * (qy * z - qz * y), 2 * (qz * x - qx * z), 2 * (qx * y - qy * x)];
  return [x + qw * tx + qy * tz - qz * ty, y + qw * ty + qz * tx - qx * tz, z + qw * tz + qx * ty - qy * tx];
}

/** Where a point of a plant's own frame lies in the world. */
function inWorld({ position, angles }, point) {
  return rotated(point, quaternion(angles)).map((x, axis) => x + position[axis]);
}

/** The corners of a plant's box, in the world. */
function corners(plant) {
  const [width, height, depth] = plant.dimensions;
  return [0, 1, 2, 3, 4, 5, 6, 7].map((n) => inWorld(plant, [((n & 1) - 0.5) * width, ((n >> 1) & 1) * height, ((n >> 2) - 0.5) * depth]));
}

/** The middle of a plant's box, in the world. */
function middle(plant) {
  return inWorld(plant, [0, plant.dimensions[1] / 2, 0]);
}

/** How a ray passes a plant, taken as the ellipsoid that fills its box: how far
 *  along the ray comes closest to its middle, and how far off that is, from 0 at
 *  the middle to 1 at the edge. A ray that ends before it gets there misses. */
function passing(plant, { origin, direction }, end = Infinity) {
  // In the frame where that ellipsoid is a ball of radius 1 round the origin.
  const [x, y, z, w] = quaternion(plant.angles);
  const inward = (v) => rotated(v, [-x, -y, -z, w]).map((n, axis) => 2 * n / plant.dimensions[axis]);
  const centre = middle(plant);
  const from = inward(origin.map((o, axis) => o - centre[axis]));
  const along = inward(direction);
  const distance = -from.reduce((sum, f, axis) => sum + f * along[axis], 0) / Math.hypot(...along) ** 2;
  const miss = Math.hypot(...from.map((f, axis) => f + distance * along[axis]));
  return { distance, miss: distance > 0 && distance < end ? miss : Infinity };
}
