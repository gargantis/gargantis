// The demo of a primitive that grows plants: a few of one species on the stage,
// with controls for what one plant has to itself and for what all of them share.
// tree-demo.mjs and bush-demo.mjs say what differs from plant to plant.

import { Stage } from './stage.mjs';
import { BushGrower } from './bush.mjs';
import { button, element, group, rangeSlider, row, slider } from './controls.mjs';
import { readText } from './device.mjs';

/** A line of sight that passes this near to a plant's middle goes through its
 *  leaves, and one that keeps further off mostly does not: see passing(). */
const HEART = 0.65;

/** The traits that a species sets, as they are grouped on the page. */
const GROUPS = {
  'their crowns': ['widest', 'point', 'trim', 'wild'],
  'their wood': ['stems', 'branches', 'twigs', 'arch', 'bare', 'branch_angle', 'branch_length', 'droop', 'hang', 'thickness', 'branch_thickness', 'bark_hue', 'bark_chroma', 'bark_light'],
  'their leaves': ['leaves', 'leaf_length', 'leaf_width', 'leaf_widest', 'leaf_angle', 'leaf_curl', 'leaf_hue', 'leaf_chroma', 'leaf_light'],
  'their flowers': ['bloom', 'petals', 'flower_size', 'flower_hue', 'flower_chroma', 'flower_light'],
};

/** Show a kind of plant, which is
 *  - name, names: what one of them is called, and several
 *  - SPECIES: each species they can start from, the first one first
 *  - TRAITS: what a species sets, each with the limits of its slider
 *  - most: how many of them the demo can plant
 *  - position, dimensions: the limits of the sliders for these
 *  - size: optionally, how large the n-th one planted is, as a share of the
 *    dimensions that suit its species
 *  - say: what to say of the numbers of parts that grew */
export async function showPlants(host, device, { name, names, SPECIES, TRAITS, most, position, dimensions, size = () => 1, say }) {
  const stage = await Stage.create(device, await readText('stage.wgsl'));
  const grower = await BushGrower.create(device);
  const bed = await Bed.create(device, stage, grower);
  stage.props.push(bed);
  const [first] = Object.keys(SPECIES);
  bed.species = { ...SPECIES[first] };
  bed.plants = plant(5, bed.species.dimensions, size);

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
  bed.ongrow = (counts) => {
    const parts = say(counts).map(([count, one, more]) => `${count.toLocaleString('en')} ${count === 1 ? one : more}`);
    const grown = `${new Intl.ListFormat('en').format(parts)}, grown on your graphics processor.`;
    if (status.textContent !== grown) status.textContent = grown;  // or a screen reader repeats it at every step of a slider
  };

  // The controls. Each entry of `showing` makes one of them show its value.
  const showing = [];
  const control = (make, limits, read, write) => {
    const made = make(limits, (value) => {
      write(value);
      changed();
    });
    showing.push(() => { made.value = read(); });
    return made.row;
  };
  const own = [
    { field: 'position', labels: ['Position x', 'Position y', 'Position z'], ...position, unit: 'm' },
    { field: 'angles', labels: ['Yaw', 'Pitch', 'Roll'], least: -180, most: 180, step: 1, unit: '°' },
    { field: 'dimensions', labels: ['Width', 'Height', 'Depth'], ...dimensions, unit: 'm' },
  ].flatMap(({ field, labels, ...limits }) => labels.map((label, axis) =>
    control(slider, { label, ...limits }, () => chosen()[field][axis], (value) => { chosen()[field][axis] = value; })));
  const share = (field, value) => {
    bed.species[field] = value;
    // The list then says that its species was changed, so that one can be picked again.
    if (kind.value !== edited.value) edited.textContent = `${kind.value}, changed`;
    kind.value = edited.value;
  };

  const seed = element('input', { type: 'number', min: 0, max: 0xffffffff, step: 1 });
  seed.addEventListener('input', () => {
    chosen().seed = Math.min(Math.max(Math.trunc(seed.valueAsNumber) || 0, 0), 0xffffffff);
    showSeeds();
    changed();
  });
  const reseed = (plants) => {
    for (const plant of plants) plant.seed = Math.floor(Math.random() * 1000);
    showAll();
    changed();
  };
  const edited = element('option', { disabled: true, hidden: true });
  const kind = element('select', {}, edited, ...Object.keys(SPECIES).map((name) => element('option', { textContent: name })));
  kind.addEventListener('change', () => {
    bed.species = { ...SPECIES[kind.value] };
    // Its plants have a size of their own, so all they take over is the seeds.
    replant(bed.plants.length, bed.plants.map(({ seed }) => ({ seed })));
  });
  const number = slider({ label: capital(names), least: 1, most, step: 1 }, (count) => replant(count, bed.plants));

  // The track of a colour's slider is drawn with the species' other colours, so
  // moving it shows the rest again.
  const ranged = (trait) => {
    const track = trackOf(trait);
    return control(rangeSlider, { ...trait, track: track && (() => track(bed.species)) }, () => bed.species[trait.name], (value) => {
      share(trait.name, value);
      if (track) for (const show of showing) show();
    });
  };
  const planting = [row('Start from', kind), number.row, button(`New seeds for all ${names}`, () => reseed(bed.plants))];
  const shared = Object.entries(GROUPS).map(([title, traits], i) => group(`All ${names}: ${title}`, ...(i ? [] : planting),
    ...traits.map((name) => TRAITS.find((trait) => trait.name === name)).filter(({ least, most }) => least < most).map(ranged)));

  function chosen() {
    return bed.plants[bed.chosen];
  }

  function choose(index) {
    bed.chosen = index;
    showAll();
    stage.redraw();
  }

  /** Plant this many, and set them to what is given of the old ones. */
  function replant(count, old) {
    bed.plants = plant(count, bed.species.dimensions, size).map((plant, index) => ({ ...plant, ...old[index] }));
    bed.chosen = Math.min(bed.chosen, count - 1);
    showAll();
    changed();
    stage.fit();
  }

  function changed() {
    bed.stale = true;
    stage.light(bed.plants.flatMap(corners));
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
 *  rest beside and behind it, so that one more neither moves nor hides the others. */
function plant(count, dimensions, size) {
  const [across, deep] = [dimensions[0] * 1.1, dimensions[2] * 1.1];
  const places = [];
  for (let line = 0; line < 5; line++) {
    for (let column = -4; column <= 4; column++) places.push([(column + line % 2 / 2) * across, 0, -line * deep]);
  }
  const away = ([x, , z]) => Math.hypot(x, z);
  return places.sort((a, b) => away(a) - away(b)).slice(0, count).map((position, index) => ({
    position, seed: index + 1, angles: [0, 0, 0], dimensions: dimensions.map((side) => side * size(index)),
  }));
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
