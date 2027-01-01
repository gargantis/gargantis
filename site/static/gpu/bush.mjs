// The JavaScript side of bush.wgsl: what a species is made of, the numbers of
// parts that a seed grows, and the buffers that one dispatch reads and fills.

import { BRANCH_BYTES, BRANCH_VERTICES, Grower, LEAF_BYTES, LEAF_VERTICES, child, pick, scramble } from './plant.mjs';

/** What a species sets, each as the range that its seeds draw from, with the
 *  limits that suit both trees and bushes. These are in the order of the Species
 *  struct in bush.wgsl, and a trait's place here also numbers its draw there. */
export const TRAITS = [
  { name: 'stems', label: 'Stems', least: 1, most: 40, step: 1 },
  { name: 'branches', label: 'Branches per stem', most: 120, step: 1 },
  { name: 'twigs', label: 'Twigs per branch', most: 20, step: 1 },
  { name: 'leaves', label: 'Leaves per twig', most: 30, step: 1 },
  { name: 'petals', label: 'Petals', least: 3, most: 12, step: 1 },
  { name: 'bloom', label: 'Bloom', unit: '%' },
  { name: 'widest', label: 'Crown widest at', most: 0.9, unit: '%' },
  { name: 'trim', label: 'Trim', unit: '%' },
  { name: 'wild', label: 'Wildness', unit: '%' },
  { name: 'arch', label: 'Stem arch', least: -1 },
  { name: 'bare', label: 'Bare foot', most: 0.9, unit: '%' },
  { name: 'branch_angle', label: 'Branch angle', least: 5, most: 120, step: 1, unit: '°' },
  { name: 'branch_length', label: 'Branch length', least: 0.1, most: 0.9, unit: '%' },
  { name: 'droop', label: 'Droop', least: -1 },
  { name: 'thickness', label: 'Stem radius', least: 0.002, most: 0.05, step: 0.0001, unit: '%' },
  { name: 'leaf_length', label: 'Leaf length', least: 0.005, most: 0.15, step: 0.001, unit: '%' },
  { name: 'leaf_angle', label: 'Leaf angle', least: 5, most: 90, step: 1, unit: '°' },
  { name: 'flower_size', label: 'Flower size', least: 0.01, most: 0.12, step: 0.001, unit: '%' },

  // These do not reach bush.wgsl: only the drawing needs them.
  ...[
    { name: 'leaf_width', label: 'Leaf width', least: 0.05, most: 1, unit: '%' },
    { name: 'leaf_widest', label: 'Leaf widest at', least: 0.15, most: 0.85, unit: '%' },
    { name: 'leaf_curl', label: 'Leaf curl', least: -60, most: 115, step: 1, unit: '°' },
    ...['Bark', 'Leaf', 'Flower'].flatMap((part) => [
      // A hue beyond 360° lets a range of flowers run through red.
      { name: `${part.toLowerCase()}_hue`, label: `${part} hue`, most: part === 'Flower' ? 720 : 360, step: 1, unit: '°' },
      { name: `${part.toLowerCase()}_chroma`, label: `${part} chroma`, most: 0.25, step: 0.005 },
      { name: `${part.toLowerCase()}_light`, label: `${part} lightness`, least: 0.1, unit: '%' },
    ]),
  ].map((trait) => ({ ...trait, drawn: true })),

  // These do again. They come last so that every other trait keeps its number.
  { name: 'branch_thickness', label: 'Branch radius', least: 0.1, unit: '%' },
  { name: 'point', label: 'Crown point', unit: '%' },
  { name: 'hang', label: 'Twig hang', unit: '%' },
].map((trait, number) => ({ least: 0, most: 1, step: 0.01, number, ...trait }));

const COUNTS = 6;       // the first so many are whole numbers, bloom as a share of 65,536
const GROWN = TRAITS.filter(({ drawn }) => !drawn);  // go to bush.wgsl, in this order
const SPECIES_BYTES = 8 * GROWN.length;

const USUAL = {
  stems: 14, branches: 9, twigs: 6, leaves: 9, petals: 5, bloom: 0,
  widest: 0.45, trim: 0.4, wild: 0.35, arch: 0.2, bare: 0.25,
  branch_angle: 48, branch_length: 0.42, droop: 0, thickness: 0.01,
  leaf_length: 0.0375, leaf_angle: 52, flower_size: 0.0333,
  leaf_width: 0.5, leaf_widest: 0.45, leaf_curl: 29,
  bark_hue: 60, bark_chroma: 0.04, bark_light: 0.52,
  leaf_hue: 132, leaf_chroma: 0.11, leaf_light: 0.52,
  flower_hue: 355, flower_chroma: 0.17, flower_light: 0.72,
  branch_thickness: 0.55, point: 0, hang: 0,
};

/** Whole species, each out of what sets it apart. What it leaves out is as in
 *  `usual`, or else as in USUAL, and one number is a range too. */
export function complete(table, usual = {}) {
  const range = (value) => ([value].flat().length === 2 ? value : [value, value]);
  return Object.fromEntries(Object.entries(table).map(([name, { dimensions, ...own }]) => [name, {
    dimensions: dimensions.map(range),
    ...Object.fromEntries(Object.entries({ ...USUAL, ...usual, ...own }).map(([trait, value]) => [trait, range(value)])),
  }]));
}

/** Rough likenesses. The dimensions are in metres: width, height and depth. */
export const SPECIES = complete({
  Azalea: {
    dimensions: [[1.3, 2], [0.9, 1.6], [1.3, 2]],
    widest: [0.4, 0.6], trim: [0.6, 0.9], wild: [0.3, 0.5],
    stems: [14, 20], branches: [8, 11], twigs: [5, 7], arch: [-0.4, 0.1], bare: [0.2, 0.35],
    branch_angle: [42, 58], branch_length: [0.42, 0.52], droop: [-0.4, 0], thickness: [0.008, 0.013],
    leaves: [7, 9], leaf_length: [0.036, 0.052], leaf_width: [0.36, 0.48],
    leaf_hue: [128, 142], leaf_chroma: [0.09, 0.12], leaf_light: [0.44, 0.52],
    bloom: [0.2, 0.7], flower_size: [0.044, 0.064],
    flower_hue: [340, 380], flower_chroma: [0.12, 0.21], flower_light: [0.64, 0.82],
  },
  Boxwood: {
    dimensions: [[0.75, 1.15], [0.6, 1.1], [0.75, 1.15]],
    widest: [0.4, 0.5], trim: 1, wild: [0.15, 0.3],
    stems: [20, 26], branches: [11, 14], twigs: [7, 9], arch: [-0.2, 0.1], bare: [0.1, 0.2],
    branch_angle: [45, 60], branch_length: [0.5, 0.6], droop: [-0.2, 0], thickness: [0.0094, 0.0141],
    leaves: [8, 10], leaf_length: [0.028, 0.038], leaf_width: [0.5, 0.65], leaf_angle: [45, 60], leaf_curl: [11, 29],
    leaf_hue: [126, 140], leaf_chroma: [0.1, 0.13], leaf_light: [0.44, 0.54],
  },
  Lavender: {
    dimensions: [[0.6, 1], [0.4, 0.75], [0.6, 1]],
    widest: [0.5, 0.7], trim: [0.2, 0.5], wild: [0.2, 0.4],
    stems: [32, 40], branches: [6, 8], twigs: [3, 4], arch: [0, 0.3], bare: [0.1, 0.2],
    branch_angle: [14, 24], branch_length: [0.4, 0.55], droop: [-0.4, -0.1], thickness: [0.0052, 0.0087],
    bark_hue: 125, bark_light: 0.6,
    leaves: [8, 11], leaf_length: [0.061, 0.087], leaf_width: [0.09, 0.13], leaf_angle: [18, 35],
    leaf_hue: [135, 155], leaf_chroma: [0.045, 0.065], leaf_light: [0.62, 0.72],
    bloom: [0.4, 0.8], flower_size: [0.038, 0.052], petals: [8, 11],
    flower_hue: [288, 304], flower_chroma: [0.13, 0.18], flower_light: [0.5, 0.64],
  },
  Spirea: {
    dimensions: [[1.6, 2.6], [0.9, 1.7], [1.6, 2.6]],
    widest: [0.35, 0.55], trim: [0, 0.3], wild: [0.3, 0.5],
    stems: [24, 34], branches: [14, 18], twigs: [3, 5], arch: [0.6, 0.9], bare: [0.15, 0.25],
    branch_angle: [40, 60], branch_length: [0.22, 0.3], droop: [0, 0.3], thickness: [0.0038, 0.0062],
    bark_hue: 50,
    leaves: [6, 8], leaf_length: [0.023, 0.035], leaf_width: [0.4, 0.55],
    leaf_hue: [122, 135], leaf_chroma: [0.1, 0.13], leaf_light: [0.52, 0.62],
    bloom: [0.5, 1], flower_size: [0.027, 0.038], petals: [5, 8],
    flower_chroma: [0, 0.015], flower_light: [0.94, 0.98],
  },
  Juniper: {
    dimensions: [[1.3, 2.3], [0.4, 0.8], [1.3, 2.3]],
    widest: [0.3, 0.6], trim: [0.2, 0.5], wild: [0.4, 0.6],
    stems: [18, 24], branches: [12, 16], twigs: [8, 11], arch: [-0.8, -0.4], bare: [0, 0.1],
    branch_angle: [30, 45], branch_length: [0.36, 0.46], droop: [-0.5, -0.1], thickness: [0.0117, 0.0183],
    bark_hue: 45,
    leaves: [9, 12], leaf_length: [0.05, 0.07], leaf_width: [0.16, 0.24], leaf_angle: [22, 38], leaf_curl: [-11, 11],
    leaf_hue: [135, 172], leaf_chroma: [0.045, 0.075], leaf_light: [0.5, 0.62],
  },
  Barberry: {
    dimensions: [[1.05, 1.75], [0.75, 1.45], [1.05, 1.75]],
    widest: [0.5, 0.75], trim: [0.1, 0.4], wild: [0.4, 0.6],
    stems: [20, 28], branches: [12, 16], twigs: [5, 7], arch: [0.2, 0.6], bare: [0.1, 0.25],
    branch_angle: [40, 60], branch_length: [0.28, 0.4], droop: [-0.1, 0.2], thickness: [0.0045, 0.0073],
    leaves: [7, 10], leaf_length: [0.023, 0.032], leaf_width: [0.5, 0.7], leaf_widest: [0.6, 0.7],
    leaf_hue: [8, 40], leaf_chroma: [0.09, 0.13], leaf_light: [0.34, 0.46],
  },
  Sagebrush: {
    dimensions: [[0.95, 1.65], [0.6, 1.3], [0.95, 1.65]],
    widest: [0.5, 0.75], trim: [0.1, 0.4], wild: [0.6, 0.9],
    stems: [12, 18], branches: [10, 13], twigs: [6, 9], arch: [-0.6, 0], bare: [0.25, 0.4],
    branch_angle: [35, 55], branch_length: [0.38, 0.5], droop: [-0.5, -0.2], thickness: [0.0095, 0.0158],
    bark_chroma: 0.025, bark_light: 0.6,
    leaves: [8, 11], leaf_length: [0.032, 0.047], leaf_width: [0.2, 0.32], leaf_widest: 0.7,
    leaf_hue: [118, 150], leaf_chroma: [0.025, 0.05], leaf_light: [0.66, 0.76],
  },
  'Dogwood in winter': {
    dimensions: [[1.05, 1.75], [0.95, 1.85], [1.05, 1.75]],
    widest: [0.75, 0.9], trim: [0, 0.3], wild: [0.3, 0.6],
    stems: [18, 30], branches: [5, 8], twigs: [2, 4], arch: [-0.3, 0.1], bare: [0.3, 0.45],
    branch_angle: [22, 34], branch_length: [0.4, 0.5], droop: [-0.6, -0.3], thickness: [0.0043, 0.0064],
    bark_hue: [18, 38], bark_chroma: [0.1, 0.15], bark_light: [0.36, 0.48], leaves: 0,
  },
  Anything: {
    dimensions: [[0.7, 2.1], [0.5, 1.6], [0.7, 2.1]],
    widest: [0.1, 0.85], trim: [0, 1], wild: [0.1, 0.8],
    stems: [9, 26], branches: [7, 14], twigs: [4, 8], arch: [-0.8, 0.9], bare: [0.05, 0.45],
    branch_angle: [25, 65], branch_length: [0.28, 0.52], droop: [-0.6, 0.5], thickness: [0.005, 0.014],
    bark_hue: [30, 90], bark_light: [0.42, 0.64],
    leaves: [6, 10], leaf_length: [0.023, 0.067], leaf_width: [0.15, 0.8], leaf_widest: [0.3, 0.7], leaf_angle: [25, 70], leaf_curl: [-11, 63],
    leaf_hue: [95, 158], leaf_chroma: [0.065, 0.13], leaf_light: [0.46, 0.7],
    bloom: [0, 0.8], flower_size: [0.029, 0.067], petals: [4, 9],
    flower_hue: [270, 460], flower_chroma: [0.02, 0.2], flower_light: [0.62, 0.95],
  },
});

const TRAIT = 2000;       // as in bush.wgsl
const DIMENSION = 3000;   // the width; the height and the depth follow it. They are drawn only here.

/** The dimensions that a seed draws from the ranges of its species. A bush takes
 *  them as an argument, so its box is known before it grows, and whoever plants
 *  it is free to give it another. */
export function dimensionsOf(species, seed) {
  return species.dimensions.map((range, axis) => within(range, seed, DIMENSION + axis));
}

/** A species' range of a whole number, as both sides pick from it. */
function wholeRange(species, { name }) {
  return name === 'bloom' ? species.bloom.map((share) => Math.round(65536 * share)) : species[name];
}

/** How many of each part a seed grows. Whole-number arithmetic gives the same on
 *  every GPU and here, so each bush has its place in the buffers before it grows. */
export function numbers(species, seed) {
  const key = scramble(seed);
  const [stems, branches, twigs, leaves, petals, bloom] = TRAITS.slice(0, COUNTS)
    .map((trait) => pick(wholeRange(species, trait), child(key, TRAIT + trait.number)));
  return totals({ stems, branches, twigs, leaves, petals, bloom });
}

/** The same for the largest bush that the species allows. */
export function largest(species) {
  return totals(Object.fromEntries(TRAITS.slice(0, COUNTS).map((trait) => [trait.name, wholeRange(species, trait)[1]])));
}

function totals({ stems, branches, twigs, leaves, petals, bloom }) {
  const tips = stems * (branches * (twigs || 1) || 1);
  const flowers = Math.floor((tips * bloom + 32768) / 65536);
  return { stems, inner: stems * (1 + branches), branches: stems * (1 + branches * (1 + twigs)), leaves: tips * leaves, flowers, petals: flowers * petals };
}

/** What a seed draws from the range of a trait that is no whole number. */
function drawn(species, seed, name) {
  return within(species[name], seed, TRAIT + TRAITS.find((trait) => trait.name === name).number);
}

/** What a seed draws from a range for one decision, as bush.wgsl does. */
function within([least, most], seed, decision) {
  return least + (most - least) * (child(scramble(seed), decision) >>> 8) / 2 ** 24;
}

/** How a plant looks: see Look in plant-look.wgsl. */
export function look(species, seed, firstPetal) {
  const own = (name) => drawn(species, seed, name);
  const colour = (part) => linearColour(own(`${part}_light`), own(`${part}_chroma`), own(`${part}_hue`));
  const swell = (widest) => Math.log(0.5) / Math.log(widest);
  const petals = pick(species.petals, child(scramble(seed), TRAIT + 4));
  return {
    bark: colour('bark'),
    leaf: { colour: colour('leaf'), width: own('leaf_width'), swell: swell(own('leaf_widest')), curl: Math.tan(own('leaf_curl') * Math.PI / 360), veins: 1 },
    petal: { colour: colour('flower'), width: Math.min(Math.max(3.7 / petals, 0.45), 0.9), swell: swell(0.66), curl: -0.23, veins: 0 },
    firstPetal,
  };
}

/** A colour of the OKLCH space as linear RGB, cut to what a screen can show. */
function linearColour(light, chroma, hue) {
  const a = chroma * Math.cos(hue * Math.PI / 180);
  const b = chroma * Math.sin(hue * Math.PI / 180);
  const [l, m, s] = [
    light + 0.3963378 * a + 0.2158038 * b,
    light - 0.1055613 * a - 0.0638542 * b,
    light - 0.0894842 * a - 1.2914855 * b,
  ].map((x) => x ** 3);
  return [
    4.0767417 * l - 3.3077116 * m + 0.2309699 * s,
    -1.268438 * l + 2.6097574 * m - 0.3413194 * s,
    -0.0041961 * l - 0.7034186 * m + 1.7076147 * s,
  ].map((x) => Math.min(Math.max(x, 0), 1));
}

/** Grows bushes and trees. After grow(), its buffers hold every branch and leaf,
 *  bush by bush, and a bush's petals come after its leaves. */
export class BushGrower extends Grower {
  static shader = new URL('./bush.wgsl', import.meta.url);

  /** How many parts the last grow() made. The petals are among the leaves. */
  total = { branches: 0, leaves: 0, petals: 0, flowers: 0 };

  /** Grow these bushes, all of one species, in one dispatch.
   *  A bush is { position, seed, orientation, dimensions }. */
  grow(bushes, species) {
    const { device, buffers } = this;
    const total = { branches: 0, leaves: 0, petals: 0, flowers: 0 };
    const rooms = [];
    this.runs = bushes.map(({ seed }) => {
      const { branches, leaves, flowers, petals } = numbers(species, seed);
      const room = [total.branches, total.leaves];
      rooms.push(...room);
      total.branches += branches;
      total.leaves += leaves + petals;
      total.petals += petals;
      total.flowers += flowers;
      return {
        look: look(species, seed, room[1] + leaves),
        branches: (pass) => pass.draw(BRANCH_VERTICES, branches, 0, room[0]),
        leaves: (pass) => leaves + petals && pass.draw(LEAF_VERTICES, leaves + petals, 0, room[1]),
      };
    });
    this.total = total;
    const bytes = Math.max(total.branches * BRANCH_BYTES, total.leaves * LEAF_BYTES);
    if (bytes > device.limits.maxStorageBufferBindingSize) throw new RangeError(`These bushes need a buffer of ${bytes} bytes, more than this device allows. Grow fewer in one call.`);

    this.fit('species', SPECIES_BYTES, GPUBufferUsage.UNIFORM);
    this.fit('rooms', 4 * rooms.length);
    this.fit('branches', total.branches * BRANCH_BYTES);
    this.fit('leaves', total.leaves * LEAF_BYTES);
    device.queue.writeBuffer(buffers.species, 0, packSpecies(species));
    device.queue.writeBuffer(buffers.rooms, 0, new Uint32Array(rooms));
    this.dispatch(bushes, ['species', 'plants', 'rooms', 'branches', 'leaves'], bushes.length * largest(species).branches);
  }
}

function packSpecies(species) {
  const floats = new Float32Array(SPECIES_BYTES / 4);
  const counts = new Uint32Array(floats.buffer);
  GROWN.forEach((trait, place) => {
    const whole = trait.number < COUNTS;
    (whole ? counts : floats).set(whole ? wholeRange(species, trait) : species[trait.name], 2 * place);
  });
  return floats;
}
