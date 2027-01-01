// The demo of a forest: a plot of it on the stage, a brush that puts lands where
// one wants them, and controls for each land and the plants that grow there.

import { button, element, group, rangeSlider, row, slider } from './controls.mjs';
import { Crowd } from './crowd.mjs';
import { readText } from './device.mjs';
import { KINDS, LANDS, LandMap, Planter, STOREYS } from './forest.mjs';
import { Stage } from './stage.mjs';

/** As tall as most trees, in metres: what is lit and fits in the picture. */
const TALL = 14;

const SHOWS = ['as it looks', 'by its light', 'by its water', 'by how often it is cleared', 'by its land'];

const NAMES = Object.keys(LANDS);

/** The widest plot, in metres, and the spacing of the map under it. */
const WIDEST = 150;
const SPACING = 2.5;

/** What the demo opens with, painted in this order: an oak wood with a glade in
 *  it, spruces behind and a river bank down one side. */
const OPENING = [
  ['Oak wood', [0, 0], WIDEST],
  ['Spruce forest', [-38, -34], 36],
  ...[-50, -30, -10, 10, 30, 50].map((z) => ['River bank', [44, z], 13]),
  ['Flower meadow', [2, 12], 21],
  ['Flower meadow', [16, 30], 20],
];

export async function show(host, device) {
  const stage = await Stage.create(device, await readText(new URL('./stage.wgsl', import.meta.url)));
  const forest = await Forest.create(device, stage);
  stage.props.push(forest);
  let focus = [0, 1, 0];
  let picked = Object.keys(KINDS)[0];
  let land = NAMES.indexOf('Flower meadow');  // the one that the controls are about
  let brush = 16;  // its width, in metres

  const status = element('p', { className: 'gpu-demo-note', role: 'status' });
  stage.canvas.ariaLabel = 'A plot of forest and meadow. The arrow keys turn the view; plus and minus zoom.';
  stage.focus = () => focus;
  /** Where a ray meets the ground of the plot, by its x and z, if it does. */
  const spotOn = ({ origin, direction }) => {
    const far = -origin[1] / direction[1];
    const at = [0, 2].map((axis) => origin[axis] + far * direction[axis]);
    return far > 0 && at.every((x) => Math.abs(x) < forest.plot.dimensions[0] / 2) ? at : null;
  };
  stage.onpick = (ray) => {
    const at = spotOn(ray);
    if (at) focus = [at[0], 1, at[1]];
  };
  const paint = (ray) => {
    const at = spotOn(ray);
    if (!at) return;
    forest.map.paint(at, brush / 2, land);
    changed();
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
  const ours = () => forest.lands[land];
  const need = (name, label) => control(rangeSlider, { label, unit: '%' }, () => ({ ...KINDS[picked], ...forest.needs[picked] })[name], (range) => {
    forest.needs[picked] = { ...forest.needs[picked], [name]: range };
  });
  const percent = { unit: '%' };

  const which = choice(NAMES, (_, n) => { land = n; showAll(); });
  showing.push(() => { which.selectedIndex = land; });
  const width = slider({ label: 'Brush', least: 4, most: 60, step: 2, unit: 'm' }, (metres) => { brush = metres; });
  width.value = brush;
  const drags = choice(['turn the view', 'paint this land'], (_, paints) => { stage.onstroke = paints ? paint : null; });
  const side = slider({ label: 'Side', least: 20, most: WIDEST, step: 5, unit: 'm' }, lay);
  showing.push(() => { [side.value] = forest.plot.dimensions; });
  host.replaceChildren(
    stage.view,
    status,
    element('p', { className: 'gpu-demo-note', textContent: 'Drag to turn the view. Click a spot on the ground, then + to walk up to it. To put a land somewhere, pick it below, set Drag to paint it, and draw on the ground.' }),
    element('div', { className: 'gpu-demo-controls' },
      group('This plot',
        row('Seed', seed, button('New', () => { forest.plot.seed = Math.floor(Math.random() * 1000); showAll(); changed(); }, 'New seed')),
        side.row,
        row('Show the ground', choice(SHOWS, (_, shows) => { forest.shows = shows; stage.redraw(); }))),
      group('A land, and where it lies',
        row('Land', which, button('Cover', () => { forest.map.lands.fill(land); changed(); }, 'Cover the whole plot with this land')),
        row('Drag to', drags),
        width.row,
        control(slider, { label: 'Patches', least: 10, most: 120, step: 5, unit: 'm' }, () => ours().grain, (grain) => { ours().grain = grain; }),
        control(rangeSlider, { label: 'Water, from the driest to the wettest place', ...percent }, () => ours().water, (range) => { ours().water = range; }),
        control(rangeSlider, { label: 'Cleared, from never to every year', ...percent }, () => ours().cleared, (range) => { ours().cleared = range; })),
      group('What one kind needs',
        row('Kind', choice(Object.keys(KINDS), (name) => { picked = name; showAll(); })),
        need('light', 'Light that it lives with'), need('water', 'Water that it lives with'), need('cleared', 'Clearing that it lives with')),
      group('This land’s mixture: how common each kind is where all suits it',
        ...Object.keys(KINDS).map((name) => control(slider, { label: name, most: 2, step: 0.05, unit: '%' },
          () => ours().shares[name] ?? 0, (share) => { ours().shares[name] = share; })))),
  );
  host.classList.add('gpu-demo');
  showAll();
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
  lands = structuredClone(Object.values(LANDS));
  needs = {};
  map = new LandMap([-WIDEST / 2, -WIDEST / 2], [WIDEST / 2, WIDEST / 2], SPACING);

  static async create(device, stage) {
    const forest = new Forest();
    forest.device = device;
    for (const [name, at, radius] of OPENING) forest.map.paint(at, radius, NAMES.indexOf(name));
    [forest.planter, forest.crowd] = await Promise.all([Planter.create(device), Crowd.create(device, stage)]);
    forest.crowd.embody(KINDS);

    const { VERTEX, FRAGMENT } = GPUShaderStage;
    forest.layout = device.createBindGroupLayout({
      label: 'ground',
      entries: [{ binding: 0, visibility: VERTEX | FRAGMENT, buffer: {} }, { binding: 1, visibility: FRAGMENT, buffer: { type: 'read-only-storage' } }],
    });
    const code = (await Promise.all([
      new URL('./plant.wgsl', import.meta.url), new URL('./stage.wgsl', import.meta.url), new URL('./forest-demo.wgsl', import.meta.url),
    ].map(readText))).join('\n');
    const module = device.createShaderModule({ label: 'ground', code });
    forest.ground = await stage.pipeline('ground', module, { vertex: 'ground_vertex', fragment: 'ground_fragment', topology: 'triangle-strip', groups: [forest.layout] });
    return forest;
  }

  prepare() {
    const { device, planter, crowd } = this;
    if (this.stale) {
      this.stale = false;
      planter.plant(this.plot, this.lands, this);
      crowd.place(planter);
      planter.fit('floor', GROUND_BYTES, GPUBufferUsage.UNIFORM);
      this.group = device.createBindGroup({
        label: 'ground', layout: this.layout,
        entries: ['floor', 'sites'].map((name, binding) => ({ binding, resource: { buffer: planter.buffers[name] } })),
      });
      this.#count();
    }
    const { plot: { low, high }, storeys } = planter;
    const { corner, size, cell, first } = storeys.at(-1);
    const floats = new Float32Array(GROUND_BYTES / 4);
    const whole = new Int32Array(floats.buffer);
    floats.set([...low, ...high]);
    whole.set([...corner, ...size], 4);
    floats[8] = cell;
    whole.set([first, this.shows], 9);
    device.queue.writeBuffer(planter.buffers.floor, 0, floats);
  }

  /** Tell what stands on the plot, once it is known. Strokes of the brush plant it
   *  faster than it can be counted, so only the last of them is sure to be. */
  async #count() {
    const { planter } = this;
    if (this.counting) return;
    this.counting = true;
    for (let counted; counted !== planter.plot;) {
      counted = planter.plot;
      const plants = await planter.standing();
      if (counted === planter.plot) this.onplant(plants);
    }
    this.counting = false;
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
