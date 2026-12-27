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

export async function show(host, device) {
  const [treeSource, stageSource, drawSource] = await Promise.all(['tree.wgsl', 'stage.wgsl', 'tree-demo.wgsl'].map(readText));
  const stage = await Stage.create(device, stageSource);
  const grove = await Grove.create(device, stage, treeSource, treeSource + stageSource + drawSource);
  stage.props.push(grove);
  grove.species = { ...SPECIES.Oak };
  grove.trees = plant(5, grove.species.dimensions);

  // The picture: the trees, and at the foot of each a button with its seed.
  const status = element('p', { className: 'gpu-demo-note' });
  const seeds = element('div', { className: 'gpu-demo-seeds' });
  stage.view.append(seeds);
  stage.canvas.ariaLabel = 'Trees on a floor ruled in metres. The arrow keys turn the view; plus and minus zoom.';
  stage.ondraw = () => {
    // The chosen tree's label is placed first, then the others from the front.
    // One that would cover a label already there steps aside.
    const placed = [];
    grove.trees.map(({ position }, index) => ({ tag: seeds.children[index], first: index === grove.chosen, at: stage.project(position) }))
      .sort((a, b) => b.first - a.first || (b.at?.[1] ?? 0) - (a.at?.[1] ?? 0))
      .forEach(({ tag, at }) => {
        tag.hidden = !at;
        if (!at) return;
        const [x, y, width, height] = [at[0] - tag.offsetWidth / 2, at[1] + 6, tag.offsetWidth, tag.offsetHeight];
        tag.style.translate = `${x}px ${y}px`;
        const crowded = placed.some((other) => Math.abs(x - other.x) < Math.max(width, other.width) && Math.abs(y - other.y) < height);
        tag.classList.toggle('crowded', crowded);
        if (!crowded) placed.push({ x, y, width });
      });
  };
  stage.onpick = (ray) => {
    // Of the trees whose heart the ray goes through, the nearest. If there is
    // none, a crown's edge was clicked: whichever middle the ray passes closest to.
    const passes = grove.trees.map((tree, index) => ({ index, ...passing(tree, ray) })).filter(({ miss }) => miss < 1);
    const hearts = passes.filter(({ miss }) => miss < 0.65);
    const [found] = hearts.length ? hearts.sort((a, b) => a.distance - b.distance) : passes.sort((a, b) => a.miss - b.miss);
    if (found) choose(found.index);
  };
  grove.ongrow = ({ branches, leaves }) => {
    const say = (count, one, more) => `${count.toLocaleString('en')} ${count === 1 ? one : more}`;
    status.textContent = `${say(branches, 'branch', 'branches')} and ${say(leaves, 'leaf', 'leaves')}, grown on your graphics processor.`;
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
  const shared = (field) => control(field, () => grove.species[field.name], (value) => { grove.species[field.name] = value; });
  const colour = (name, label) => {
    const input = element('input', { type: 'color' });
    input.addEventListener('input', () => {
      grove.species[name] = input.value;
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
  const kind = element('select', {}, ...Object.keys(SPECIES).map((name) => element('option', { textContent: name })));
  kind.addEventListener('change', () => {
    grove.species = { ...SPECIES[kind.value] };
    replant(grove.trees.length);
  });
  const number = slider({ label: 'Trees', least: 1, most: MOST_TREES, step: 1 }, replant);

  function chosen() {
    return grove.trees[grove.chosen];
  }

  function choose(index) {
    grove.chosen = index;
    showAll();
    stage.redraw();
  }

  function replant(count) {
    grove.trees = plant(count, grove.species.dimensions, grove.trees.map((tree) => tree.seed));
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
    element('div', { className: 'gpu-demo-controls' },
      group('This tree', row('Seed', seed, button('New', () => reseed([chosen()]), 'New seed')), ...own),
      group('What the seed varies', ...[COUNT_VARIATION, ...VARIATION].map((field) => shared({ ...field, unit: '%' })),
        number.row, button('New seeds for all trees', () => reseed(grove.trees))),
      group('The species all trees share', row('Start from', kind),
        ...[...COUNTS, ...FORM].map(shared), colour('bark', 'Bark'), colour('foliage', 'Leaves'))),
    element('p', { className: 'gpu-demo-note' },
      'Drag to turn the view. Click a tree or its seed to choose it. The program that grows the trees is ', link('tree.wgsl', 'tree.wgsl'),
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

/** Trees in staggered rows, counted from the front left. Seeds that are given are kept. */
function plant(count, dimensions, seeds = []) {
  const [across, deep] = [dimensions[0] * 1.1, dimensions[2] * 1.1];
  const places = [];
  for (let line = -4; line <= 4; line++) {
    for (let column = -4; column <= 4; column++) {
      places.push([(column + (line % 2 ? 0.5 : 0)) * across, 0, line * deep]);
    }
  }
  const outward = ([x, , z]) => Math.hypot(x / 1.7, z);
  const nearest = places.sort((a, b) => outward(a) - outward(b)).slice(0, count);
  return nearest.sort((a, b) => b[2] - a[2] || a[0] - b[0]).map((position, index) => ({
    position, seed: seeds[index] ?? index + 1, angles: [0, 0, 0], dimensions: [...dimensions],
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

/** The corners of a tree's box, in the world. */
function corners({ position, angles, dimensions: [width, height, depth] }) {
  const orientation = quaternion(angles);
  return [0, 1, 2, 3, 4, 5, 6, 7].map((n) => {
    const corner = [((n & 1) - 0.5) * width, ((n >> 1) & 1) * height, ((n >> 2) - 0.5) * depth];
    return rotated(corner, orientation).map((x, axis) => x + position[axis]);
  });
}

/** How a ray passes a tree, taken as the ellipsoid that fills its box: how far
 *  along the ray comes closest to its middle, and how far off that is, from 0 at
 *  the middle to 1 at the edge. */
function passing({ position, angles, dimensions: [width, height, depth] }, { origin, direction }) {
  // In the frame where that ellipsoid is a ball of radius 1 round the origin.
  const [x, y, z, w] = quaternion(angles);
  const inward = (v) => rotated(v, [-x, -y, -z, w]).map((n, axis) => 2 * n / [width, height, depth][axis]);
  const from = inward(origin.map((o, axis) => o - position[axis])).map((n, axis) => n - [0, 1, 0][axis]);
  const along = inward(direction);
  const distance = -from.reduce((sum, f, axis) => sum + f * along[axis], 0) / Math.hypot(...along) ** 2;
  const miss = Math.hypot(...from.map((f, axis) => f + distance * along[axis]));
  return { distance, miss: distance > 0 ? miss : Infinity };
}
