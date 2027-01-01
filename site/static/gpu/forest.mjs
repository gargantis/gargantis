// The JavaScript side of forest.wgsl: the storeys of a forest, the kinds of plants
// that it is made of and what each needs, some lands to start from, the map that
// says which land lies where, and the buffers that the shader reads and fills.

import { SPECIES as BUSHES } from './bush.mjs';
import { readText } from './device.mjs';
import { FLOWERS, TUFTS } from './meadow.mjs';
import { PLANT_BYTES, Store } from './plant.mjs';
import { SPECIES as TREES } from './tree.mjs';

/** The storeys, the tallest first. At most one plant comes up in each cell, so its
 *  side, in metres, says how thickly they can stand. */
export const STOREYS = [
  { names: 'trees', cell: 5.5 },
  { names: 'young trees', cell: 3.5 },
  { names: 'bushes', cell: 1.8 },
  { names: 'tufts and flowers', cell: 0.55 },
];

/** What each kind needs and does. It lives where the light, the water and the
 *  clearing are within these ranges, each from 0 to 1:
 *  - light: the share of full daylight that reaches it
 *  - water: 0 is the driest ground there is and 1 the wettest
 *  - cleared: how often the ground is mown, grazed or burnt, from never to every year
 *  Its crown takes `shade` of the light from what is below it. `groves` is how far
 *  it keeps to groves of its own. These are rough likenesses too. */
export const KINDS = {
  ...storey(0, TREES, {
    Oak: { light: [0.5, 1], water: [0.2, 0.75], cleared: [0, 0.4], shade: 0.7 },
    Spruce: { light: [0.3, 1], water: [0.35, 0.8], cleared: [0, 0.35], shade: 0.85, groves: 0.9 },
    Poplar: { light: [0.62, 1], water: [0.55, 1], cleared: [0, 0.5], shade: 0.5, groves: 0.9 },
    Willow: { light: [0.6, 1], water: [0.72, 1], cleared: [0, 0.55], shade: 0.55 },
    Acacia: { light: [0.7, 1], water: [0, 0.35], cleared: [0, 0.7], shade: 0.45 },
  }),
  ...storey(2, BUSHES, {
    Boxwood: { light: [0.12, 0.7], water: [0.2, 0.7], cleared: [0, 0.4], shade: 0.7, groves: 0.8 },
    Azalea: { light: [0.25, 0.85], water: [0.35, 0.8], cleared: [0, 0.5], shade: 0.6, groves: 0.9 },
    Spirea: { light: [0.5, 1], water: [0.35, 0.95], cleared: [0.1, 0.62], shade: 0.5, groves: 0.8 },
    Barberry: { light: [0.45, 1], water: [0.15, 0.6], cleared: [0.1, 0.62], shade: 0.5, groves: 0.8 },
    Juniper: { light: [0.6, 1], water: [0, 0.45], cleared: [0.05, 0.7], shade: 0.6, groves: 0.8 },
    Sagebrush: { light: [0.7, 1], water: [0, 0.3], cleared: [0, 0.8], shade: 0.4 },
    Lavender: { light: [0.75, 1], water: [0, 0.4], cleared: [0.15, 0.8], shade: 0.3, groves: 1 },
  }),
  ...storey(3, TUFTS, {
    Grass: { light: [0.35, 1], water: [0.2, 1], groves: 0 },
    'Dry grass': { light: [0.5, 1], water: [0, 0.4], groves: 0 },
    Reeds: { light: [0.5, 1], water: [0.82, 1], cleared: [0, 0.7], shade: 0.2, groves: 0.6 },
    Fern: { light: [0.08, 0.6], water: [0.4, 1], cleared: [0, 0.5], groves: 0.8 },
  }, { tuft: true }),
  ...storey(3, FLOWERS, {
    Daisy: { light: [0.7, 1], water: [0.25, 0.8], cleared: [0.45, 1], groves: 1 },
    Buttercup: { light: [0.65, 1], water: [0.5, 1], cleared: [0.35, 1], groves: 1 },
    Poppy: { light: [0.8, 1], water: [0.1, 0.55], cleared: [0.55, 1], groves: 1 },
    Bluebell: { light: [0.15, 0.7], water: [0.35, 0.8], cleared: [0, 0.4], groves: 1 },
  }),
};

function storey(number, table, needs, all = {}) {
  return Object.fromEntries(Object.entries(needs).map(([name, own]) =>
    [name, { storey: number, species: table[name], water: [0, 1], cleared: [0, 1], shade: 0, groves: 0.5, ...all, ...own }]));
}

/** Lands to start from: how wet their ground is and how often it is cleared, from
 *  the least to the most, how far it is from one patch to the next in metres, and
 *  how common each kind is where all suits it. */
export const LANDS = {
  'Woods and meadows': {
    water: [0.15, 0.95], cleared: [0, 0.85], grain: 35,
    shares: {
      Oak: 1, Spruce: 0.6, Poplar: 0.7, Willow: 0.8, Boxwood: 0.3, Azalea: 0.3, Spirea: 0.45, Barberry: 0.4, Juniper: 0.3, Lavender: 0.3,
      Grass: 1, 'Dry grass': 0.8, Reeds: 1.5, Fern: 0.6, Daisy: 0.4, Buttercup: 0.4, Poppy: 0.4, Bluebell: 0.5,
    },
  },
  'Oak wood': {
    water: [0.3, 0.6], cleared: [0, 0.35], grain: 40,
    shares: { Oak: 1.2, Poplar: 0.1, Boxwood: 0.35, Azalea: 0.25, Barberry: 0.3, Grass: 0.8, Fern: 0.6, Bluebell: 0.6 },
  },
  'Spruce forest': {
    water: [0.4, 0.75], cleared: [0, 0.4], grain: 40,
    shares: { Spruce: 2, Poplar: 0.3, Azalea: 0.15, Spirea: 0.2, Grass: 0.7, Fern: 0.6 },
  },
  'Flower meadow': {
    water: [0.2, 0.8], cleared: [0.35, 1], grain: 35,
    shares: { Oak: 0.5, Spirea: 0.3, Barberry: 0.2, Lavender: 0.4, Grass: 1, 'Dry grass': 0.4, Daisy: 1, Buttercup: 1, Poppy: 1 },
  },
  'Dry savanna': {
    water: [0, 0.35], cleared: [0.1, 0.9], grain: 50,
    shares: { Acacia: 0.5, Juniper: 0.25, Sagebrush: 0.35, Lavender: 0.1, 'Dry grass': 1, Grass: 0.2 },
  },
  'River bank': {
    water: [0.55, 1], cleared: [0, 0.8], grain: 35,
    shares: { Willow: 1, Poplar: 0.8, Oak: 0.4, Spirea: 0.5, Azalea: 0.2, Grass: 1, Reeds: 2, Fern: 0.5, Buttercup: 0.4 },
  },
};

// As in forest.wgsl.
const LAND_BYTES = 32;
const PLOT_BYTES = 304;
const KIND_BYTES = 104;
const STOREY_BYTES = 40;
const SITE_BYTES = 16;
const NOW_STRIDE = 256;  // from one storey's number to the next, as every GPU allows
const MOST_LANDS = 8;    // of one plot
const MOST_KINDS = 16;   // of one storey
const NOTHING = 0xffffffff;

/** A map of which land lies where: spots in rows, `spacing` metres apart, each with
 *  the number of its land or NOTHING. Beyond its edges it goes on as at the edge.
 *  Plots that are to meet without a seam need maps that agree where they overlap,
 *  spot for spot.
 *
 *  The ground is level unless the map also has `ground`, which holds eight numbers
 *  for each spot: the x, y and z of where it lies; its water, as a least (past 1 it
 *  lies under water, and nothing grows there); the x and z of the direction that is
 *  up; and two that are spare. */
export class LandMap {
  ground = null;

  /** One land from corner to corner, each an x and a z. */
  constructor(low, high, spacing, land = 0) {
    this.corner = low;
    this.spacing = spacing;
    this.size = low.map((least, axis) => Math.ceil((high[axis] - least) / spacing) + 1);
    this.lands = new Uint32Array(this.size[0] * this.size[1]).fill(land);
  }

  /** Put a land on all spots within so many metres of a point. */
  paint([x, z], radius, land) {
    const { corner, spacing, size: [across, along], lands } = this;
    for (let row = 0; row < along; row++) {
      for (let spot = 0; spot < across; spot++) {
        if (Math.hypot(corner[0] + spot * spacing - x, corner[1] + row * spacing - z) <= radius) lands[row * across + spot] = land;
      }
    }
  }
}

/** Works out what grows on a plot. Afterwards its buffers, which stay on the GPU,
 *  hold every plant, storey by storey, and the site of each. */
export class Planter extends Store {
  /** The kinds that a plant's `kind` counts, and how many places for one there are. */
  kinds = [];
  places = 0;

  static async create(device) {
    const planter = new Planter(device);
    const code = (await Promise.all([new URL('./plant.wgsl', import.meta.url), new URL('./forest.wgsl', import.meta.url)].map(readText))).join('\n');
    const module = device.createShaderModule({ label: 'forest.wgsl', code });
    const bound = (binding, type, more) => ({ binding, visibility: GPUShaderStage.COMPUTE, buffer: { type, ...more } });
    planter.layout = device.createBindGroupLayout({
      label: 'forest',
      entries: [
        bound(0, 'uniform'), bound(1, 'read-only-storage'), bound(2, 'read-only-storage'), bound(3, 'storage'), bound(4, 'storage'),
        bound(5, 'read-only-storage'), bound(6, 'read-only-storage'), bound(7, 'uniform', { hasDynamicOffset: true }),
      ],
    });
    const layout = device.createPipelineLayout({ label: 'forest', bindGroupLayouts: [planter.layout] });
    [planter.sprout, planter.thin, planter.settle] = await Promise.all(['sprout', 'thin', 'settle'].map((entryPoint) =>
      device.createComputePipelineAsync({ label: entryPoint, layout, compute: { module, entryPoint } })));
    return planter;
  }

  /** Plant a plot: { position, dimensions, seed }, of which the position is the
   *  middle of its ground. Its height is left to the plants. It belongs to one
   *  land, or to several, each where a LandMap says. `needs` changes what some
   *  kinds need: { Oak: { light: [0.4, 1] } }. `radii` holds a storey's plants to
   *  so many metres from the middle, one number for each of STOREYS: grass need
   *  not reach as far as trees do. */
  plant({ position: [x, , z], dimensions: [width, , depth], seed }, land, { map, needs = {}, radii = [] } = {}) {
    const { device, buffers } = this;
    const lands = [land].flat();
    if (lands.length > MOST_LANDS) throw new RangeError(`A plot can have ${MOST_LANDS} lands, not ${lands.length}.`);
    this.plot = { low: [x - width / 2, z - depth / 2], high: [x + width / 2, z + depth / 2] };
    this.kinds = kindsOf(lands, needs);
    this.storeys = laidOut(this.kinds, this.plot, radii);
    this.places = this.storeys.reduce((sum, { size }) => sum + size[0] * size[1], 0);

    const packed = new Float32Array(PLOT_BYTES / 4);
    lands.forEach(({ water, cleared, grain }, i) => packed.set([...water, ...cleared, grain], i * LAND_BYTES / 4));
    const after = MOST_LANDS * LAND_BYTES / 4;
    packed.set([...this.plot.low, ...this.plot.high], after);
    if (map) packed.set([...map.corner, 0, 0, map.spacing], after + 4);
    new Uint32Array(packed.buffer).set(map?.size ?? [0, 0], after + 6);
    new Uint32Array(packed.buffer).set([seed, this.places, map?.ground ? 1 : 0], after + 9);
    this.fit('plot', packed.byteLength, GPUBufferUsage.UNIFORM);
    for (const [name, data] of [['map', map?.lands], ['ground', map?.ground]]) {
      this.fit(name, data?.byteLength ?? 4);
      if (data) device.queue.writeBuffer(buffers[name], 0, data);
    }
    this.fit('kinds', this.kinds.length * KIND_BYTES);
    this.fit('storeys', STOREYS.length * STOREY_BYTES);
    this.fit('plants', 2 * this.places * PLANT_BYTES);  // and the sprouts
    this.fit('sites', this.places * SITE_BYTES);
    this.fit('now', STOREYS.length * NOW_STRIDE, GPUBufferUsage.UNIFORM);
    device.queue.writeBuffer(buffers.plot, 0, packed);
    device.queue.writeBuffer(buffers.kinds, 0, packKinds(this.kinds));
    device.queue.writeBuffer(buffers.storeys, 0, packStoreys(this.storeys));
    STOREYS.forEach((_, i) => device.queue.writeBuffer(buffers.now, i * NOW_STRIDE, new Uint32Array([i, 0, 0, 0])));

    const group = device.createBindGroup({
      label: 'forest', layout: this.layout,
      entries: ['plot', 'kinds', 'storeys', 'plants', 'sites', 'map', 'ground', 'now'].map((name, binding) =>
        ({ binding, resource: { buffer: buffers[name], ...(name === 'now' && { size: 16 }) } })),
    });
    const encoder = device.createCommandEncoder({ label: 'forest' });
    const pass = encoder.beginComputePass({ label: 'forest' });
    const run = (...steps) => this.storeys.forEach(({ size }, i) => {
      pass.setBindGroup(0, group, [i * NOW_STRIDE]);
      for (const step of steps) {
        pass.setPipeline(step);
        pass.dispatchWorkgroups(...size.map((cells) => Math.ceil(cells / 8)));
      }
    });
    run(this.sprout, this.thin);
    run(this.settle);  // once no storey needs to know any more where another grew on the sheet
    pass.end();
    device.queue.submit([encoder.finish()]);
  }

  /** Copy back what stands on the plot. */
  async standing() {
    const { kinds, storeys, places } = this;
    const [plants, sites] = await Promise.all([this.read('plants', places * PLANT_BYTES), this.read('sites', places * SITE_BYTES)]);
    const [whole, floats, site, siteWhole] = [new Uint32Array(plants), new Float32Array(plants), new Float32Array(sites), new Uint32Array(sites)];
    const found = [];
    storeys.forEach(({ first, size }, storey) => {
      for (let place = first; place < first + size[0] * size[1]; place++) {
        const at = place * PLANT_BYTES / 4;
        const [x, y, z] = floats.subarray(at, at + 3);
        if (whole[at + 11] === NOTHING) continue;
        const [light, water, cleared] = site.subarray(place * 4, place * 4 + 3);
        found.push({
          storey, kind: kinds[whole[at + 11]], position: [x, y, z], seed: whole[at + 3],
          orientation: [...floats.subarray(at + 4, at + 8)], dimensions: [...floats.subarray(at + 8, at + 11)], light, water, cleared,
          land: siteWhole[place * 4 + 3],
        });
      }
    });
    return found;
  }
}

/** The kinds that any of these lands has, storey by storey. Trees come twice:
 *  full-grown, and young in the storey below, wherever the old ones leave them
 *  enough light. */
function kindsOf(lands, needs) {
  const names = Object.keys(KINDS).filter((name) => lands.some(({ shares }) => shares[name] > 0));
  const own = names.map((name) => ({ name, shares: lands.map(({ shares }) => shares[name] ?? 0), age: [0.75, 1], ...KINDS[name], ...needs[name] }));
  const young = own.filter(({ storey }) => storey === 0)
    .map((tree) => ({ ...tree, storey: 1, shares: tree.shares.map((share) => 0.5 * share), age: [0.2, 0.6] }));
  return [...own, ...young].sort((a, b) => a.storey - b.storey);
}

/** The cells of each storey. A storey reaches beyond the plot as far as anything
 *  there can matter to what stands on it, through any of the storeys below. */
function laidOut(kinds, { low, high }, radii) {
  const storeys = [];
  // Ground is a pair of corners. This is where the storeys below ask for light.
  let asked = [[Infinity, Infinity], [-Infinity, -Infinity]];
  const wider = ([least, most], by) => [least.map((x) => x - by), most.map((x) => x + by)];
  const both = (a, b) => [a[0].map((x, axis) => Math.min(x, b[0][axis])), a[1].map((x, axis) => Math.max(x, b[1][axis]))];
  for (let i = STOREYS.length - 1; i >= 0; i--) {
    const { cell } = STOREYS[i];
    const own = kinds.filter(({ storey }) => storey === i);
    if (own.length > MOST_KINDS) throw new RangeError(`A land can have ${MOST_KINDS} kinds of ${STOREYS[i].names}, not ${own.length}.`);
    const reach = Math.max(0, ...own.map(({ species: { dimensions: [width, , depth] }, age }) => (width[1] + depth[1]) / 4 * age[1]));
    const radius = radii[i] ?? 1e9;
    const middle = low.map((least, axis) => (least + high[axis]) / 2);
    const wanted = [low.map((least, axis) => Math.max(least, middle[axis] - radius)), high.map((most, axis) => Math.min(most, middle[axis] + radius))];
    const right = both(wanted, wider(asked, reach));  // where its plants have to be the right ones
    const sprouts = wider(right, 2 * reach);          // and so its sprouts, which thin each other
    asked = both(asked, wider(sprouts, reach));
    const corner = sprouts[0].map((least) => Math.floor(least / cell));
    const size = sprouts[1].map((most, axis) => Math.floor(most / cell) - corner[axis] + 1);
    storeys.unshift({ corner, size, cell, reach, radius, firstKind: kinds.findIndex(({ storey }) => storey === i), kinds: own.length });
  }
  let first = 0;
  for (const storey of storeys) {
    storey.first = first;
    first += storey.size[0] * storey.size[1];
  }
  return storeys;
}

function packKinds(kinds) {
  const floats = new Float32Array(kinds.length * KIND_BYTES / 4);
  const keys = new Uint32Array(floats.buffer);
  kinds.forEach(({ name, light, water, cleared, species, age, shares, groves, shade }, i) => {
    const at = i * KIND_BYTES / 4;
    floats.set([light, water, cleared, ...species.dimensions, age, groves, shade, 0, shares].flat(), at);
    // Made from its name, so that another kind in the mixture does not move its groves.
    keys[at + 16] = [...name].reduce((key, letter) => Math.imul(key ^ letter.charCodeAt(0), 0x01000193), 0x811c9dc5);
  });
  return floats;
}

function packStoreys(storeys) {
  const whole = new Int32Array(storeys.length * STOREY_BYTES / 4);
  const floats = new Float32Array(whole.buffer);
  storeys.forEach(({ corner, size, cell, reach, radius, first, firstKind, kinds }, i) => {
    const at = i * STOREY_BYTES / 4;
    whole.set([...corner, ...size], at);
    floats.set([cell, reach, radius], at + 4);
    whole.set([first, firstKind, kinds], at + 7);
  });
  return whole;
}
