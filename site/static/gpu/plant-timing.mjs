// Times how long tree.wgsl and bush.wgsl take to grow the same numbers of parts,
// and how long the GPU then takes to draw them. It runs the demos' own code and
// reads the GPU's clock at both ends of every pass. Times vary by up to a third
// from run to run, as a GPU changes its speed, but the two ways take turns, so
// how they compare is steadier. compare.html shows the result.

import { SPECIES as BUSH_TREES } from './bush-tree.mjs';
import { BRANCH_VERTICES, LEAF_VERTICES } from './plant.mjs';
import { SPECIES as TREES } from './tree.mjs';

const WAYS = ['tree', 'bush'];
const WARMING = 5;  // rounds that do not count

/** A device whose passes are timed, if the browser allows it. */
export async function openTimedDevice() {
  const adapter = await navigator.gpu?.requestAdapter();
  if (!adapter) throw new Error('This browser offers no graphics processor through WebGPU.');
  const { maxStorageBufferBindingSize, maxBufferSize } = adapter.limits;
  const timed = adapter.features.has('timestamp-query');
  const device = await adapter.requestDevice({
    requiredFeatures: timed ? ['timestamp-query'] : [],
    requiredLimits: { maxStorageBufferBindingSize, maxBufferSize },
  });
  return { device, times: timed ? timePasses(device) : undefined };
}

/** Have a device write down how long each pass takes, under its label and under
 *  whatever `of` says at the time. */
function timePasses(device) {
  const times = { of: '', taken: [], reading: [] };
  const create = device.createCommandEncoder.bind(device);
  device.createCommandEncoder = (descriptor) => {
    const encoder = create(descriptor);
    const labels = [];
    let querySet;
    for (const kind of ['beginComputePass', 'beginRenderPass']) {
      const begin = encoder[kind].bind(encoder);
      encoder[kind] = (pass) => {
        querySet ??= device.createQuerySet({ type: 'timestamp', count: 8 });
        const at = 2 * labels.push(pass.label) - 2;
        return begin({ ...pass, timestampWrites: { querySet, beginningOfPassWriteIndex: at, endOfPassWriteIndex: at + 1 } });
      };
    }
    const finish = encoder.finish.bind(encoder);
    encoder.finish = () => {
      if (!labels.length) return finish();
      const size = 16 * labels.length;
      const resolved = device.createBuffer({ size, usage: GPUBufferUsage.QUERY_RESOLVE | GPUBufferUsage.COPY_SRC });
      const copy = device.createBuffer({ size, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
      encoder.resolveQuerySet(querySet, 0, 2 * labels.length, resolved, 0);
      encoder.copyBufferToBuffer(resolved, 0, copy, 0, size);
      const { of } = times;
      const read = async () => {
        await null;  // whoever finished the encoder submits it first
        await copy.mapAsync(GPUMapMode.READ);
        const clock = new BigUint64Array(copy.getMappedRange());
        labels.forEach((label, i) => times.taken.push({ of, label, ms: Number(clock[2 * i + 1] - clock[2 * i]) / 1e6 }));
        for (const used of [copy, resolved, querySet]) used.destroy();
      };
      times.reading.push(read());
      return finish();
    };
    return encoder;
  };
  return times;
}

/** Time both ways for every species. `shown` holds the stage and the bed of each
 *  demo, and `say` is told how far it is. */
export async function measure(device, times, shown, say, { counts = [1, 10, 100], rounds = 40, drawn = 25, frames = 20 } = {}) {
  const { vendor, architecture, description } = device.adapterInfo ?? {};
  const report = { gpu: [vendor, architecture, description].filter(Boolean).join(' ') || 'an unnamed GPU', grown: [], drawn: [] };
  const frame = () => new Promise(requestAnimationFrame);
  const before = Object.fromEntries(WAYS.map((way) => [way, { species: shown[way].bed.species, plants: shown[way].bed.plants }]));

  /** Give both beds these many trees of one species, with the same numbers of parts. */
  const plant = (name, count) => {
    const { boughs, twigs, dimensions } = TREES[name];
    shown.tree.bed.species = { ...TREES[name], vary_branch_count: 0 };
    shown.bush.bed.species = { ...BUSH_TREES[name], branches: [boughs, boughs], twigs: [twigs, twigs] };
    for (const way of WAYS) shown[way].bed.plants = grid(count, dimensions);
  };

  /** What the rounds since the last call took, in ms: the middle one of each pass. */
  const taken = async () => {
    await Promise.all(times.reading);
    const all = times.taken;
    [times.taken, times.reading] = [[], []];
    return (way, label) => {
      const ms = all.filter((time) => time.of === way && time.label === label).map((time) => time.ms).slice(WARMING);
      return ms.sort((a, b) => a - b)[ms.length >> 1];
    };
  };

  for (const name of Object.keys(TREES)) {
    for (const count of counts) {
      say(`Growing ${count} × ${name} both ways…`);
      plant(name, count);
      const script = { tree: [], bush: [] };
      for (let round = 0; round < rounds + WARMING; round++) {
        for (const way of WAYS) {
          const { bed } = shown[way];
          times.of = way;
          bed.stale = true;
          const began = performance.now();
          bed.prepare();
          script[way].push(performance.now() - began);
          await device.queue.onSubmittedWorkDone();
        }
      }
      const ms = await taken();
      const { branches, leaves } = shown.bush.bed.grower.total;
      report.grown.push({ name, count, branches, leaves, ...Object.fromEntries(WAYS.map((way) => [way, { gpu: ms(way, 'grow'), script: mean(script[way].slice(WARMING)) }])) });
    }
    if (!frames) continue;
    say(`Drawing ${drawn} × ${name} both ways…`);
    plant(name, drawn);
    for (const way of WAYS) {
      shown[way].bed.stale = true;
      shown[way].stage.light(corners(shown[way].bed.plants));
      shown[way].stage.fit();
    }
    await frame();
    await taken();
    // The bush's trees are also drawn all at once, as the tree's are, to tell what
    // a draw for each tree costs from what another shape costs. They look alike,
    // as this species has one colour.
    const { grower } = shown.bush.bed;
    const { look } = grower.runs[0];
    const { branches, leaves } = grower.total;
    const apart = grower.runs;
    const together = [{ look, branches: (pass) => pass.draw(BRANCH_VERTICES, branches), leaves: (pass) => pass.draw(LEAF_VERTICES, leaves) }];
    for (let round = 0; round < frames + WARMING; round++) {
      for (const [of, way] of [['tree', 'tree'], ['bush', 'bush'], ['together', 'bush']]) {
        times.of = of;
        grower.runs = of === 'together' ? together : apart;
        shown[way].stage.light(shown[way].stage.points);  // so that the shadows are drawn again too
        await frame();
        await device.queue.onSubmittedWorkDone();
      }
    }
    const ms = await taken();
    report.drawn.push({ name, count: drawn, ...Object.fromEntries([...WAYS, 'together'].map((of) => [of, { shadows: ms(of, 'shadows'), stage: ms(of, 'stage') }])) });
  }

  for (const way of WAYS) {
    const { bed, stage } = shown[way];
    Object.assign(bed, before[way], { stale: true });
    stage.light(corners(bed.plants));
    stage.fit();
  }
  return report;
}

/** A report as the rows of a table. */
export function tabulate({ grown, drawn }) {
  const row = (tag, cells) => {
    const made = document.createElement('tr');
    made.append(...cells.map((text) => Object.assign(document.createElement(tag), { textContent: text })));
    return made;
  };
  const shown = (ms) => (ms === undefined ? '–' : `${ms.toFixed(ms < 1 ? 3 : 2)} ms`);
  const against = (tree, bush) => [shown(tree), shown(bush), `${(bush / tree).toFixed(2)}×`];
  return [
    row('th', ['Growing', 'Branches and leaves', 'GPU: tree', 'GPU: bush', '', 'Script: tree', 'Script: bush', '']),
    ...grown.map(({ name, count, branches, leaves, tree, bush }) =>
      row('td', [`${count} × ${name}`, (branches + leaves).toLocaleString('en'), ...against(tree.gpu, bush.gpu), ...against(tree.script, bush.script)])),
    row('th', ['Drawing', '', 'Shadows: tree', 'Shadows: bush', '', 'Picture: tree', 'Picture: bush', '']),
    ...drawn.flatMap(({ name, count, tree, bush, together }) => [['', bush], [', in one draw', together]].map(([how, way]) =>
      row('td', [`${count} × ${name}${how}`, '', ...against(tree.shadows, way.shadows), ...against(tree.stage, way.stage)]))),
  ];
}

function mean(numbers) {
  return numbers.reduce((a, b) => a + b, 0) / numbers.length;
}

function grid(count, dimensions) {
  const across = Math.ceil(Math.sqrt(count));
  return Array.from({ length: count }, (_, i) => ({
    position: [1.1 * dimensions[0] * (i % across), 0, -1.1 * dimensions[2] * Math.floor(i / across)],
    seed: i + 1, angles: [0, 0, 0], dimensions,
  }));
}

/** The corners of the boxes of plants that stand upright. */
function corners(plants) {
  return plants.flatMap(({ position: [x, y, z], dimensions: [width, height, depth] }) =>
    [-0.5, 0.5].flatMap((i) => [0, 1].flatMap((j) => [-0.5, 0.5].map((k) => [x + i * width, y + j * height, z + k * depth]))));
}
