// The tree's demo: a few trees of one species, with controls for what one tree
// has to itself and for what all of them share.

import { Stage } from './stage.mjs';
import { COUNTS, COUNT_VARIATION, FORM, SPECIES, TreeGrower, VARIATION } from './tree.mjs';
import { button, element, group, row, slider } from './controls.mjs';

/** What a tree has to itself, besides its seed: three numbers of each. */
const OWN = [
  { field: 'position', labels: ['Position x', 'Position y', 'Position z'], least: -40, most: 40, step: 0.1, unit: 'm' },
  { field: 'angles', labels: ['Yaw', 'Pitch', 'Roll'], least: -180, most: 180, step: 1, unit: '°' },
  { field: 'dimensions', labels: ['Width', 'Height', 'Depth'], least: 1, most: 20, step: 0.1, unit: 'm' },
];
const MOST_TREES = 25;

/** A line of sight that passes this near to a tree's middle goes through its
 *  leaves, and one that keeps further off mostly does not: see passing(). */
const HEART = 0.65;

export async function show(host, device) {
  const [treeSource, stageSource, drawSource] = await Promise.all(['tree.wgsl', 'stage.wgsl', 'tree-demo.wgsl'].map(readText));
  const stage = await Stage.create(device, stageSource);
  const grove = await Grove.create(device, stage, treeSource, treeSource + stageSource + drawSource);
  stage.props.push(grove);
  grove.species = { ...SPECIES.Oak };
  grove.trees = plant(5, grove.species.dimensions);

  // The picture: the trees, and at the foot of each a button with its seed.
  const status = element('p', { className: 'gpu-demo-note', role: 'status' });
  const seeds = element('div', { className: 'gpu-demo-seeds' });
  stage.view.append(seeds);
  stage.canvas.ariaLabel = 'Trees on a floor ruled in metres. The arrow keys turn the view; plus and minus zoom.';
  stage.focus = () => middle(chosen());
  stage.ondraw = () => {
    // The chosen tree's label always shows. The others are placed after it, from
    // the front, and one steps aside where another tree hides the foot of its
    // own, or where it would cover a label already there.
    const placed = [];
    grove.trees.map((tree, index) => ({ tree, tag: seeds.children[index], first: index === grove.chosen, at: stage.project(tree.position) }))
      .sort((a, b) => b.first - a.first || (b.at?.[1] ?? 0) - (a.at?.[1] ?? 0))
      .forEach(({ tree, tag, first, at }) => {
        tag.hidden = !at;
        if (!at) return;
        const { offsetWidth: width, offsetHeight: height } = tag;
        tag.style.translate = `${at[0] - width / 2}px ${at[1] + 6}px`;
        const ray = stage.ray(...at);
        const foot = Math.hypot(...tree.position.map((p, axis) => p - ray.origin[axis]));
        const aside = !first && (
          grove.trees.some((other) => other !== tree && passing(other, ray, foot).miss < HEART) ||
          placed.some((other) => Math.abs(at[0] - other.at[0]) < (width + other.width) / 2 && Math.abs(at[1] - other.at[1]) < height));
        tag.classList.toggle('aside', aside);
        if (!aside) placed.push({ at, width });
      });
  };
  stage.onpick = (ray) => {
    // Of the trees whose heart the ray goes through, the nearest. If there is
    // none, a crown's edge was clicked: whichever middle the ray passes closest to.
    const passes = grove.trees.map((tree, index) => ({ index, ...passing(tree, ray) })).filter(({ miss }) => miss < 1);
    const hearts = passes.filter(({ miss }) => miss < HEART);
    const [found] = hearts.length ? hearts.sort((a, b) => a.distance - b.distance) : passes.sort((a, b) => a.miss - b.miss);
    if (found) choose(found.index);
  };
  grove.ongrow = ({ branches, leaves }) => {
    const say = (count, one, more) => `${count.toLocaleString('en')} ${count === 1 ? one : more}`;
    const grown = `${say(branches, 'branch', 'branches')} and ${say(leaves, 'leaf', 'leaves')}, grown on your graphics processor.`;
    if (status.textContent !== grown) status.textContent = grown;  // or a screen reader repeats it at every step of a slider
  };

  // The controls. Each entry of `showing` makes one of them show its value.
  const showing = [];
  const control = (limits, read, write) => {
    const made = slider(limits, (value) => {
      write(value);
      changed();
    });
    showing.push(() => { made.value = read(); });
    return made.row;
  };
  const own = OWN.flatMap(({ field, labels, ...limits }) => labels.map((label, axis) =>
    control({ label, ...limits }, () => chosen()[field][axis], (value) => { chosen()[field][axis] = value; })));
  const share = (name, value) => {
    grove.species[name] = value;
    // The list then says that its species was changed, so that one can be picked again.
    if (kind.value !== edited.value) edited.textContent = `${kind.value}, changed`;
    kind.value = edited.value;
  };
  const shared = (field) => control(field, () => grove.species[field.name], (value) => share(field.name, value));
  const colour = (name, label) => {
    const input = element('input', { type: 'color' });
    input.addEventListener('input', () => {
      share(name, input.value);
      changed();
    });
    showing.push(() => { input.value = grove.species[name]; });
    return row(label, input);
  };

  const seed = element('input', { type: 'number', min: 0, max: 0xffffffff, step: 1 });
  seed.addEventListener('input', () => {
    chosen().seed = Math.min(Math.max(Math.trunc(seed.valueAsNumber) || 0, 0), 0xffffffff);
    showSeeds();
    changed();
  });
  const reseed = (trees) => {
    for (const tree of trees) tree.seed = Math.floor(Math.random() * 1000);
    showAll();
    changed();
  };
  const edited = element('option', { disabled: true, hidden: true });
  const kind = element('select', {}, edited, ...Object.keys(SPECIES).map((name) => element('option', { textContent: name })));
  kind.addEventListener('change', () => {
    grove.species = { ...SPECIES[kind.value] };
    // Its trees have a size of their own, so all they take over is the seeds.
    replant(grove.trees.length, grove.trees.map(({ seed }) => ({ seed })));
  });
  const number = slider({ label: 'Trees', least: 1, most: MOST_TREES, step: 1 }, (count) => replant(count, grove.trees));

  function chosen() {
    return grove.trees[grove.chosen];
  }

  function choose(index) {
    grove.chosen = index;
    showAll();
    stage.redraw();
  }

  /** Plant this many trees, and set them to what is given of the old ones. */
  function replant(count, old) {
    grove.trees = plant(count, grove.species.dimensions).map((tree, index) => ({ ...tree, ...old[index] }));
    grove.chosen = Math.min(grove.chosen, count - 1);
    showAll();
    changed();
    stage.fit();
  }

  function changed() {
    grove.stale = true;
    stage.light(grove.trees.flatMap(corners));
  }

  function showAll() {
    seed.value = chosen().seed;
    number.value = grove.trees.length;
    for (const show of showing) show();
    showSeeds();
  }

  function showSeeds() {
    while (seeds.children.length > grove.trees.length) seeds.lastChild.remove();
    grove.trees.forEach((tree, index) => {
      const tag = seeds.children[index] ?? seeds.appendChild(button('', () => choose(index)));
      tag.textContent = tree.seed;
      tag.title = tag.ariaLabel = `Choose the tree with seed ${tree.seed}`;
      tag.ariaPressed = index === grove.chosen;
    });
  }

  const link = (name, text) => element('a', { href: new URL(name, import.meta.url), textContent: text });
  host.replaceChildren(
    stage.view,
    status,
    element('p', { className: 'gpu-demo-note', textContent: 'Drag to turn the view. Click a tree or its seed to choose it, then + to see it up close.' }),
    element('div', { className: 'gpu-demo-controls' },
      group('This tree', row('Seed', seed, button('New', () => reseed([chosen()]), 'New seed')), ...own),
      group('All trees: how far their seeds may stray', ...[COUNT_VARIATION, ...VARIATION].map((field) => shared({ ...field, unit: '%' })),
        number.row, button('New seeds for all trees', () => reseed(grove.trees))),
      group('All trees: the species they share', row('Start from', kind),
        ...[...COUNTS, ...FORM].map(shared), colour('bark', 'Bark'), colour('foliage', 'Leaves'))),
    element('p', { className: 'gpu-demo-note' },
      'The program that grows the trees is ', link('tree.wgsl', 'tree.wgsl'),
      ', and ', link('check.html', 'these checks'), ' test it on your own GPU.'),
  );
  host.classList.add('gpu-demo');
  showAll();
  changed();
  stage.fit();
}

async function readText(name) {
  const response = await fetch(new URL(name, import.meta.url));
  if (!response.ok) throw new Error(`Could not load ${name} (${response.status}).`);
  return response.text();
}

/** The trees, as something that stands on the stage. */
class Grove {
  /** Set after any change to the trees or the species: they grow again for the next frame. */
  stale = true;

  /** Which of the trees is shown in its box. */
  chosen = 0;

  static async create(device, stage, treeSource, drawSource) {
    const grove = new Grove();
    const visibility = GPUShaderStage.VERTEX;
    const stored = { type: 'read-only-storage' };
    grove.device = device;
    grove.grower = await TreeGrower.create(device, treeSource);
    grove.layout = device.createBindGroupLayout({
      label: 'grown trees',
      entries: [{ binding: 0, visibility, buffer: {} }, ...[1, 2, 3].map((binding) => ({ binding, visibility, buffer: stored }))],
    });

    const module = device.createShaderModule({ label: 'tree demo', code: drawSource });
    const pipeline = (label, vertex, fragment, topology = 'triangle-strip') =>
      stage.pipeline(label, module, { vertex, fragment, topology, groups: [grove.layout] });
    [grove.branches, grove.branchShadows, grove.leaves, grove.leafShadows, grove.box] = await Promise.all([
      pipeline('branches', 'branch_vertex', 'branch_fragment'),
      pipeline('branch shadows', 'branch_vertex'),
      pipeline('leaves', 'leaf_vertex', 'leaf_fragment'),
      pipeline('leaf shadows', 'leaf_vertex'),
      pipeline('box', 'box_vertex', 'box_fragment', 'line-list'),
    ]);
    return grove;
  }

  prepare() {
    if (!this.stale) return;
    this.stale = false;
    const { device, grower, layout } = this;
    grower.grow(this.trees.map((tree) => ({ ...tree, orientation: quaternion(tree.angles) })), this.species);
    this.group = device.createBindGroup({
      label: 'grown trees', layout,
      entries: ['species', 'branches', 'leaves', 'trees'].map((name, binding) => ({ binding, resource: { buffer: grower.buffers[name] } })),
    });
    grower.counts().then(this.ongrow);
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
    pass.setBindGroup(1, this.group);
    pass.setPipeline(branches);
    pass.drawIndirect(this.grower.buffers.draws, 0);
    pass.setPipeline(leaves);
    pass.drawIndirect(this.grower.buffers.draws, 16);
  }
}

/** Trees in staggered rows, the first in the middle of the front one and the rest
 *  beside and behind it, so that one more neither moves nor hides the others. */
function plant(count, dimensions) {
  const [across, deep] = [dimensions[0] * 1.1, dimensions[2] * 1.1];
  const places = [];
  for (let line = 0; line < 5; line++) {
    for (let column = -4; column <= 4; column++) places.push([(column + line % 2 / 2) * across, 0, -line * deep]);
  }
  const away = ([x, , z]) => Math.hypot(x, z);
  return places.sort((a, b) => away(a) - away(b)).slice(0, count).map((position, index) => ({
    position, seed: index + 1, angles: [0, 0, 0], dimensions: [...dimensions],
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

/** Where a point of a tree's own frame lies in the world. */
function inWorld({ position, angles }, point) {
  return rotated(point, quaternion(angles)).map((x, axis) => x + position[axis]);
}

/** The corners of a tree's box, in the world. */
function corners(tree) {
  const [width, height, depth] = tree.dimensions;
  return [0, 1, 2, 3, 4, 5, 6, 7].map((n) => inWorld(tree, [((n & 1) - 0.5) * width, ((n >> 1) & 1) * height, ((n >> 2) - 0.5) * depth]));
}

/** The middle of a tree's box, in the world. */
function middle(tree) {
  return inWorld(tree, [0, tree.dimensions[1] / 2, 0]);
}

/** How a ray passes a tree, taken as the ellipsoid that fills its box: how far
 *  along the ray comes closest to its middle, and how far off that is, from 0 at
 *  the middle to 1 at the edge. A ray that ends before it gets there misses. */
function passing(tree, { origin, direction }, end = Infinity) {
  // In the frame where that ellipsoid is a ball of radius 1 round the origin.
  const [x, y, z, w] = quaternion(tree.angles);
  const inward = (v) => rotated(v, [-x, -y, -z, w]).map((n, axis) => 2 * n / tree.dimensions[axis]);
  const centre = middle(tree);
  const from = inward(origin.map((o, axis) => o - centre[axis]));
  const along = inward(direction);
  const distance = -from.reduce((sum, f, axis) => sum + f * along[axis], 0) / Math.hypot(...along) ** 2;
  const miss = Math.hypot(...from.map((f, axis) => f + distance * along[axis]));
  return { distance, miss: distance > 0 && distance < end ? miss : Infinity };
}
