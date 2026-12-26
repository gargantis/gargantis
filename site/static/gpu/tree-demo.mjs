// The tree's demo: a few trees of one species, each with a seed, and controls
// for what one tree has to itself and what all of them share.

import { Stage } from './stage.mjs';
import { COUNTS, COUNT_VARIATION, FORM, SPECIES, TreeGrower, VARIATION } from './tree.mjs';
import { button, element, group, slider } from './controls.mjs';

const BOX_VERTICES = 24;

export async function show(host, device) {
  const [treeSource, stageSource, drawSource] = await Promise.all(['tree.wgsl', 'stage.wgsl', 'tree-demo.wgsl'].map(readText));
  const canvas = element('canvas', { tabIndex: 0 });
  canvas.setAttribute('aria-label', 'Trees on a floor ruled in metres. Arrow keys turn the view; plus and minus zoom.');
  const labels = element('div', { className: 'gpu-demo-labels' });
  const status = element('p', { className: 'gpu-demo-status' });
  const view = element('div', { className: 'gpu-demo-view' }, canvas, labels);
  host.replaceChildren(view, status);
  host.classList.add('gpu-demo');

  const stage = await Stage.create(device, canvas, stageSource);
  const grower = await TreeGrower.create(device, treeSource);
  const module = device.createShaderModule({ label: 'tree demo', code: treeSource + stageSource + drawSource });
  const pipelines = await createPipelines(device, stage, module);

  let species = { ...SPECIES.Oak };
  let trees = plant(7, species.dimensions);
  let chosen = 0;
  let drawGroup;

  stage.props.push({
    cast(pass) {
      pass.setBindGroup(1, drawGroup);
      pass.setPipeline(pipelines.branchCast);
      pass.drawIndirect(grower.buffers.draws, 0);
      pass.setPipeline(pipelines.leafCast);
      pass.drawIndirect(grower.buffers.draws, 16);
    },
    draw(pass) {
      pass.setBindGroup(1, drawGroup);
      pass.setPipeline(pipelines.branches);
      pass.drawIndirect(grower.buffers.draws, 0);
      pass.setPipeline(pipelines.leaves);
      pass.drawIndirect(grower.buffers.draws, 16);
      pass.setPipeline(pipelines.box);
      pass.draw(BOX_VERTICES, 1, 0, chosen);
    },
  });

  let growing = 0;
  function grow() {
    grower.grow(trees.map((tree) => ({ ...tree, orientation: quaternion(tree.turned) })), species);
    drawGroup = device.createBindGroup({
      label: 'grown trees', layout: pipelines.layout,
      entries: ['species', 'branches', 'leaves', 'trees'].map((name, binding) => ({ binding, resource: { buffer: grower.buffers[name] } })),
    });
    stage.light(trees.flatMap(corners));
    const turn = ++growing;
    grower.counts().then(({ branches, leaves }) => {
      if (turn !== growing) return;
      status.textContent = `${count(trees.length, 'tree')}: ${count(branches, 'branch', 'es')} and ${count(leaves, 'leaf', 'leaves')}, grown by one dispatch.`;
    });
  }

  let due = false;
  function changed() {
    if (due) return;
    due = true;
    requestAnimationFrame(() => {
      due = false;
      grow();
    });
  }

  // One tree's own arguments.
  const seed = element('input', { type: 'number', min: 0, max: 0xffffffff, step: 1 });
  seed.addEventListener('input', () => {
    trees[chosen].seed = Math.min(Math.max(Math.trunc(Number(seed.value)) || 0, 0), 0xffffffff);
    label();
    changed();
  });
  const own = [
    ['position', ['Position x', 'Position y', 'Position z'], { least: -30, most: 30, step: 0.1, unit: 'm' }],
    ['turned', ['Yaw', 'Pitch', 'Roll'], { least: -180, most: 180, step: 1, unit: '°' }],
    ['dimensions', ['Width', 'Height', 'Depth'], { least: 1, most: 20, step: 0.1, unit: 'm' }],
  ].flatMap(([field, names, limits]) => names.map((name, axis) => {
    const control = slider({ label: name, ...limits }, (value) => {
      trees[chosen][field][axis] = value;
      changed();
    });
    return { ...control, refresh: () => { control.value = trees[chosen][field][axis]; } };
  }));

  // What every tree shares.
  const shared = (field) => {
    const control = slider(field, (value) => {
      species[field.name] = value;
      changed();
    });
    return { row: control.row, refresh: () => { control.value = species[field.name]; } };
  };
  const counts = COUNTS.map(shared);
  const form = FORM.map(shared);
  const variation = [COUNT_VARIATION, ...VARIATION].map((field) => shared({ ...field, unit: '%' }));
  const kind = element('select', {}, ...Object.keys(SPECIES).map((name) => element('option', { textContent: name })));
  kind.addEventListener('change', () => {
    species = { ...SPECIES[kind.value] };
    trees = plant(trees.length, species.dimensions, trees.map((tree) => tree.seed));
    refresh();
    grow();
    stage.frame(trees.flatMap(corners));
  });
  const number = slider({ label: 'Trees', least: 1, most: 25, step: 1 }, (value) => {
    trees = plant(value, species.dimensions, trees.map((tree) => tree.seed));
    chosen = Math.min(chosen, value - 1);
    refresh();
    grow();
    stage.frame(trees.flatMap(corners));
  });

  function choose(index) {
    chosen = index;
    refresh();
    stage.redraw();
  }

  function label() {
    labels.replaceChildren(...trees.map((tree, index) => {
      const tag = button(`${tree.seed}`, () => choose(index));
      tag.title = 'Seed. Click to choose this tree.';
      tag.setAttribute('aria-pressed', index === chosen);
      return tag;
    }));
    stage.redraw();
  }

  function refresh() {
    seed.value = trees[chosen].seed;
    number.value = trees.length;
    for (const control of [...own, ...counts, ...form, ...variation]) control.refresh();
    label();
  }

  stage.ondraw = () => trees.forEach((tree, index) => {
    const at = stage.project(tree.position);
    const tag = labels.children[index];
    tag.hidden = !at;
    if (at) tag.style.translate = `calc(${at[0]}px - 50%) ${at[1] + 6}px`;
  });
  stage.onpick = (ray) => {
    const hits = trees.map((tree) => distanceTo(tree, ray));
    const nearest = Math.min(...hits);
    if (nearest < Infinity) choose(hits.indexOf(nearest));
  };

  host.append(element('div', { className: 'gpu-demo-controls' },
    group('One tree',
      element('label', { className: 'gpu-demo-row' }, element('span', { textContent: 'Seed' }), seed,
        button('New', () => {
          trees[chosen].seed = randomSeed();
          refresh();
          changed();
        })),
      ...own.map(({ row }) => row)),
    group('All trees: what the seed varies', number.row, ...variation.map(({ row }) => row),
      button('New seeds for all', () => {
        for (const tree of trees) tree.seed = randomSeed();
        refresh();
        changed();
      })),
    group('All trees: the species',
      element('label', { className: 'gpu-demo-row' }, element('span', { textContent: 'Species' }), kind),
      ...counts.map(({ row }) => row), ...form.map(({ row }) => row)),
  ));

  refresh();
  grow();
  stage.frame(trees.flatMap(corners));
}

async function readText(name) {
  const response = await fetch(new URL(name, import.meta.url));
  if (!response.ok) throw new Error(`Could not load ${name} (${response.status}).`);
  return response.text();
}

async function createPipelines(device, stage, module) {
  const { VERTEX } = GPUShaderStage;
  const layout = device.createBindGroupLayout({
    label: 'grown trees',
    entries: [
      { binding: 0, visibility: VERTEX, buffer: {} },
      { binding: 1, visibility: VERTEX, buffer: { type: 'read-only-storage' } },
      { binding: 2, visibility: VERTEX, buffer: { type: 'read-only-storage' } },
      { binding: 3, visibility: VERTEX, buffer: { type: 'read-only-storage' } },
    ],
  });
  const groups = [layout];
  const strip = 'triangle-strip';
  const [branches, branchCast, leaves, leafCast, box] = await Promise.all([
    stage.pipeline('branches', module, { vertex: 'branch_vertex', fragment: 'branch_fragment', topology: strip, groups }),
    stage.pipeline('branch shadows', module, { vertex: 'branch_vertex', topology: strip, groups }),
    stage.pipeline('leaves', module, { vertex: 'leaf_vertex', fragment: 'leaf_fragment', topology: strip, groups }),
    stage.pipeline('leaf shadows', module, { vertex: 'leaf_vertex', topology: strip, groups }),
    stage.pipeline('box', module, { vertex: 'box_vertex', fragment: 'box_fragment', topology: 'line-list', groups }),
  ]);
  return { layout, branches, branchCast, leaves, leafCast, box };
}

/** Trees in staggered rows, the middle one first. Seeds that are given are kept. */
function plant(number, dimensions, seeds = []) {
  const [across, deep] = [dimensions[0] * 1.15, dimensions[2] * 1.05];
  const places = [];
  for (let row = -4; row <= 4; row++) {
    for (let column = -4; column <= 4; column++) {
      places.push([(column + (row % 2 ? 0.5 : 0)) * across, 0, row * deep]);
    }
  }
  places.sort((a, b) => Math.hypot(a[0] / 1.6, a[2]) - Math.hypot(b[0] / 1.6, b[2]));
  return places.slice(0, number).map((position, index) => ({
    position, seed: seeds[index] ?? index + 1, turned: [0, 0, 0], dimensions: [...dimensions],
  }));
}

function randomSeed() {
  return Math.floor(Math.random() * 10000);
}

function count(number, one, plural = 's') {
  const many = plural.length > 2 ? plural : one + plural;
  return `${number.toLocaleString('en')} ${number === 1 ? one : many}`;
}

/** The quaternion that rolls about z, then pitches about x, then yaws about y. */
function quaternion([yaw, pitch, roll]) {
  const [cy, cp, cr] = [yaw, pitch, roll].map((degrees) => Math.cos(degrees * Math.PI / 360));
  const [sy, sp, sr] = [yaw, pitch, roll].map((degrees) => Math.sin(degrees * Math.PI / 360));
  return [
    cy * sp * cr + sy * cp * sr,
    sy * cp * cr - cy * sp * sr,
    cy * cp * sr - sy * sp * cr,
    cy * cp * cr + sy * sp * sr,
  ];
}

function rotate([x, y, z], [qx, qy, qz, qw]) {
  const [tx, ty, tz] = [2 * (qy * z - qz * y), 2 * (qz * x - qx * z), 2 * (qx * y - qy * x)];
  return [
    x + qw * tx + qy * tz - qz * ty,
    y + qw * ty + qz * tx - qx * tz,
    z + qw * tz + qx * ty - qy * tx,
  ];
}

/** The corners of a tree's box, in the world. */
function corners({ position, turned, dimensions: [width, height, depth] }) {
  const q = quaternion(turned);
  return [0, 1, 2, 3, 4, 5, 6, 7].map((n) => {
    const local = [((n & 1) - 0.5) * width, ((n >> 1) & 1) * height, ((n >> 2) - 0.5) * depth];
    return rotate(local, q).map((x, axis) => x + position[axis]);
  });
}

/** How far along a ray it enters a tree's box, or Infinity if it misses. */
function distanceTo({ position, turned, dimensions: [width, height, depth] }, { origin, direction }) {
  const [x, y, z, w] = quaternion(turned);
  const back = [-x, -y, -z, w];
  const from = rotate(origin.map((o, axis) => o - position[axis]), back);
  const along = rotate(direction, back);
  const low = [-width / 2, 0, -depth / 2];
  const high = [width / 2, height, depth / 2];
  const walls = along.map((d, axis) => [(low[axis] - from[axis]) / d, (high[axis] - from[axis]) / d]);
  const enter = Math.max(...walls.map((pair) => Math.min(...pair)));
  const leave = Math.min(...walls.map((pair) => Math.max(...pair)));
  return enter <= leave && leave > 0 ? enter : Infinity;
}
