// The demo of a forest: a plot of it on the stage, with controls for its land and
// for the mixture of plants that grows there.

import { button, element, group, rangeSlider, row, slider } from './controls.mjs';
import { Crowd } from './crowd.mjs';
import { readText } from './device.mjs';
import { KINDS, LANDS, Planter, STOREYS } from './forest.mjs';
import { Stage } from './stage.mjs';

/** As tall as most trees, in metres: what is lit and fits in the picture. */
const TALL = 14;

const SHOWS = ['as it looks', 'by its light', 'by its water', 'by how often it is cleared'];

export async function show(host, device) {
  const stage = await Stage.create(device, await readText('stage.wgsl'));
  const forest = await Forest.create(device, stage);
  stage.props.push(forest);
  const [first] = Object.keys(LANDS);
  let focus = [0, 1, 0];
  let picked = Object.keys(KINDS)[0];

  const status = element('p', { className: 'gpu-demo-note', role: 'status' });
  stage.canvas.ariaLabel = 'A plot of forest and meadow. The arrow keys turn the view; plus and minus zoom.';
  stage.focus = () => focus;
  stage.onpick = ({ origin, direction }) => {
    const far = -origin[1] / direction[1];
    const at = [0, 2].map((axis) => origin[axis] + far * direction[axis]);
    if (far > 0 && at.every((x) => Math.abs(x) < forest.plot.dimensions[0] / 2)) focus = [at[0], 1, at[1]];
  };
  forest.onplant = (plants) => {
    const counts = STOREYS.map(({ names }, storey) => [plants.filter((plant) => plant.storey === storey).length, names]).filter(([count]) => count);
    status.textContent = `${new Intl.ListFormat('en').format(counts.map(([count, names]) => `${count.toLocaleString('en')} ${names}`))}, planted by your graphics processor.`;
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
  const choice = (options, onchange) => {
    const made = element('select', {}, ...options.map((name) => element('option', { textContent: name })));
    made.addEventListener('change', () => onchange(made.value, made.selectedIndex));
    return made;
  };
  const showAll = () => { for (const show of showing) show(); };
  const changed = () => {
    forest.stale = true;
    // Lighting the plot again also has its shadows drawn again.
    const [side] = forest.plot.dimensions;
    stage.light([0, 1, 2, 3, 4, 5, 6, 7].map((n) => [((n & 1) - 0.5) * side, ((n >> 1) & 1) * TALL, ((n >> 2) - 0.5) * side]));
  };
  const lay = (side) => {
    forest.plot.dimensions = [side, 0, side];
    changed();
    stage.follow();
  };

  const seed = element('input', { type: 'number', min: 0, max: 0xffffffff, step: 1 });
  seed.addEventListener('input', () => {
    forest.plot.seed = Math.min(Math.max(Math.trunc(seed.valueAsNumber) || 0, 0), 0xffffffff);
    changed();
  });
  showing.push(() => { seed.value = forest.plot.seed; });
  const start = (name) => {
    forest.land = structuredClone({ needs: {}, ...LANDS[name] });
    showAll();
    changed();
  };
  const needs = () => ({ ...KINDS[picked], ...forest.land.needs[picked] });
  const need = (name, label) => control(rangeSlider, { label, unit: '%' }, () => needs()[name], (range) => {
    forest.land.needs[picked] = { ...forest.land.needs[picked], [name]: range };
  });

  const percent = { unit: '%' };
  const side = slider({ label: 'Side', least: 20, most: 150, step: 5, unit: 'm' }, lay);
  showing.push(() => { [side.value] = forest.plot.dimensions; });
  host.replaceChildren(
    stage.view,
    status,
    element('p', { className: 'gpu-demo-note', textContent: 'Drag to turn the view. Click a spot on the ground, then + to walk up to it.' }),
    element('div', { className: 'gpu-demo-controls' },
      group('This plot',
        row('Seed', seed, button('New', () => { forest.plot.seed = Math.floor(Math.random() * 1000); showAll(); changed(); }, 'New seed')),
        side.row,
        row('Show the ground', choice(SHOWS, (_, shows) => { forest.shows = shows; stage.redraw(); }))),
      group('The land',
        row('Start from', choice(Object.keys(LANDS), start)),
        control(slider, { label: 'Patches', least: 10, most: 120, step: 5, unit: 'm' }, () => forest.land.grain, (grain) => { forest.land.grain = grain; }),
        control(rangeSlider, { label: 'Water, from the driest to the wettest place', ...percent }, () => forest.land.water, (range) => { forest.land.water = range; }),
        control(rangeSlider, { label: 'Cleared, from never to every year', ...percent }, () => forest.land.cleared, (range) => { forest.land.cleared = range; })),
      group('What one kind needs',
        row('Kind', choice(Object.keys(KINDS), (name) => { picked = name; showAll(); })),
        need('light', 'Light that it lives with'), need('water', 'Water that it lives with'), need('cleared', 'Clearing that it lives with')),
      group('The mixture: how common each kind is where all suits it',
        ...Object.keys(KINDS).map((name) => control(slider, { label: name, most: 2, step: 0.05, unit: '%' },
          () => forest.land.shares[name] ?? 0, (share) => { forest.land.shares[name] = share; })))),
  );
  host.classList.add('gpu-demo');
  start(first);
  lay(forest.plot.dimensions[0]);
  stage.turn(0.5, 0.2);
  stage.fit();
}

const GROUND_BYTES = 48;

/** A plot of forest, as something that stands on the stage. */
class Forest {
  /** Set after any change to the plot or the land: it is planted again for the next frame. */
  stale = true;
  shows = 0;
  plot = { position: [0, 0, 0], dimensions: [100, 0, 100], seed: 12 };

  static async create(device, stage) {
    const forest = new Forest();
    forest.device = device;
    [forest.planter, forest.crowd] = await Promise.all([Planter.create(device), Crowd.create(device, stage)]);
    forest.crowd.embody(KINDS);

    const { VERTEX, FRAGMENT } = GPUShaderStage;
    forest.layout = device.createBindGroupLayout({
      label: 'ground',
      entries: [{ binding: 0, visibility: VERTEX | FRAGMENT, buffer: {} }, { binding: 1, visibility: FRAGMENT, buffer: { type: 'read-only-storage' } }],
    });
    const code = (await Promise.all(['plant.wgsl', 'stage.wgsl', 'forest-demo.wgsl'].map(readText))).join('\n');
    const module = device.createShaderModule({ label: 'ground', code });
    forest.ground = await stage.pipeline('ground', module, { vertex: 'ground_vertex', fragment: 'ground_fragment', topology: 'triangle-strip', groups: [forest.layout] });
    return forest;
  }

  prepare() {
    const { device, planter, crowd } = this;
    if (this.stale) {
      this.stale = false;
      planter.plant(this.plot, this.land);
      crowd.place(planter);
      planter.fit('ground', GROUND_BYTES, GPUBufferUsage.UNIFORM);
      this.group = device.createBindGroup({
        label: 'ground', layout: this.layout,
        entries: ['ground', 'sites'].map((name, binding) => ({ binding, resource: { buffer: planter.buffers[name] } })),
      });
      const { plot } = planter;
      planter.standing().then((plants) => { if (plot === planter.plot) this.onplant(plants); });
    }
    const { plot: { low, high }, storeys } = planter;
    const { corner, size, cell, first } = storeys.at(-1);
    const floats = new Float32Array(GROUND_BYTES / 4);
    const whole = new Int32Array(floats.buffer);
    floats.set([...low, ...high]);
    whole.set([...corner, ...size], 4);
    floats[8] = cell;
    whole.set([first, this.shows], 9);
    device.queue.writeBuffer(planter.buffers.ground, 0, floats);
  }

  sift(encoder, heights) {
    this.crowd.sift(encoder, heights);
  }

  cast(pass) {
    this.crowd.cast(pass);
  }

  draw(pass) {
    pass.setPipeline(this.ground);
    pass.setBindGroup(1, this.group);
    pass.draw(4);
    this.crowd.draw(pass);
  }
}
