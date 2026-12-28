// The JavaScript side of tree.wgsl: what a species is made of, and the buffers
// that one dispatch reads and fills.

import { BRANCH_BYTES, BRANCH_VERTICES, Grower, LEAF_BYTES, LEAF_VERTICES } from './plant.mjs';

/** How many there are. The seed picks its numbers of boughs and twigs from a
 *  range round these. */
export const COUNTS = [
  { name: 'boughs', label: 'Boughs', most: 96, step: 1 },
  { name: 'twigs', label: 'Twigs per bough', most: 16, step: 1 },
  { name: 'leaves', label: 'Leaves per twig', most: 30, step: 1 },
];

/** The form of a typical tree, in the order of the Species struct in tree.wgsl. */
export const FORM = [
  { name: 'trunk_height', label: 'Trunk height', least: 0.3, most: 1, unit: '%' },
  { name: 'trunk_radius', label: 'Trunk radius', least: 0.005, most: 0.05, step: 0.001, unit: '%' },
  { name: 'trunk_lean', label: 'Trunk lean', least: 0, most: 0.3, unit: '%' },
  { name: 'crown_base', label: 'Crown base', least: 0, most: 0.7, unit: '%' },
  { name: 'crown_peak', label: 'Crown widest at', least: 0, most: 1, unit: '%' },
  { name: 'bough_rise', label: 'Bough rise', least: -45, most: 80, step: 1, unit: '°' },
  { name: 'bough_arch', label: 'Bough arch', least: -1, most: 1 },
  { name: 'twig_length', label: 'Twig length', least: 0.05, most: 1, unit: '%' },
  { name: 'twig_angle', label: 'Twig angle', least: 0, most: 90, step: 1, unit: '°' },
  { name: 'twig_droop', label: 'Twig droop', least: -2, most: 4, step: 0.05 },
  { name: 'leaf_length', label: 'Leaf length', least: 0.005, most: 0.08, step: 0.001, unit: '%' },
  { name: 'leaf_angle', label: 'Leaf angle', least: 0, most: 90, step: 1, unit: '°' },
];

/** What only the drawing needs, besides the colours. */
export const LEAF_WIDTH = { name: 'leaf_width', label: 'Leaf width', least: 0.05, most: 1, unit: '%' };

/** How far a seed may stray from that form. The count's share is spent here, in
 *  the ranges; the rest follow FORM in the Species struct. */
export const COUNT_VARIATION = { name: 'vary_branch_count', label: 'Branch count' };
export const VARIATION = [
  { name: 'vary_branch_place', label: 'Branch places' },
  { name: 'vary_branch_size', label: 'Branch sizes' },
  { name: 'vary_leaf_size', label: 'Leaf sizes' },
  { name: 'vary_leaf_pose', label: 'Leaf poses' },
];

const VARIED = {
  vary_branch_count: 0.5, vary_branch_place: 0.6, vary_branch_size: 0.6, vary_leaf_size: 0.6, vary_leaf_pose: 0.6,
};

/** Rough likenesses, each with the dimensions in metres that suit it. */
export const SPECIES = {
  Oak: {
    dimensions: [9, 9, 9], bark: '#8c7a66', foliage: '#76934a',
    boughs: 44, twigs: 14, leaves: 16,
    trunk_height: 0.6, trunk_radius: 0.032, trunk_lean: 0.04, crown_base: 0.22, crown_peak: 0.5,
    bough_rise: 38, bough_arch: 0.15, twig_length: 0.45, twig_angle: 60, twig_droop: -0.2,
    leaf_length: 0.026, leaf_width: 0.6, leaf_angle: 55, ...VARIED,
  },
  Spruce: {
    dimensions: [6, 13, 6], bark: '#7a6452', foliage: '#4c7358',
    boughs: 90, twigs: 12, leaves: 18,
    trunk_height: 1, trunk_radius: 0.016, trunk_lean: 0.01, crown_base: 0.08, crown_peak: 0.04,
    bough_rise: -12, bough_arch: -0.25, twig_length: 0.34, twig_angle: 58, twig_droop: 0.25,
    leaf_length: 0.016, leaf_width: 0.2, leaf_angle: 42, ...VARIED,
  },
  Poplar: {
    dimensions: [3.6, 14, 3.6], bark: '#97907f', foliage: '#8ba556',
    boughs: 60, twigs: 10, leaves: 14,
    trunk_height: 0.96, trunk_radius: 0.014, trunk_lean: 0.02, crown_base: 0.1, crown_peak: 0.4,
    bough_rise: 66, bough_arch: -0.1, twig_length: 0.4, twig_angle: 40, twig_droop: -0.8,
    leaf_length: 0.014, leaf_width: 0.85, leaf_angle: 60, ...VARIED,
  },
  Willow: {
    dimensions: [10, 9, 10], bark: '#8a7c68', foliage: '#a3b368',
    boughs: 40, twigs: 16, leaves: 28,
    trunk_height: 0.55, trunk_radius: 0.034, trunk_lean: 0.06, crown_base: 0.42, crown_peak: 0.45,
    bough_rise: 48, bough_arch: 0.55, twig_length: 0.95, twig_angle: 50, twig_droop: 3,
    leaf_length: 0.024, leaf_width: 0.2, leaf_angle: 32, ...VARIED,
  },
  Acacia: {
    dimensions: [12, 7, 12], bark: '#8f7a62', foliage: '#93a05a',
    boughs: 40, twigs: 16, leaves: 20,
    trunk_height: 0.5, trunk_radius: 0.028, trunk_lean: 0.1, crown_base: 0.66, crown_peak: 0.7,
    bough_rise: 32, bough_arch: 0.2, twig_length: 0.4, twig_angle: 65, twig_droop: -0.15,
    leaf_length: 0.024, leaf_width: 0.45, leaf_angle: 60, ...VARIED,
  },
};

const SPECIES_BYTES = 88;

/** The least and the most branches of a kind that a seed may pick. */
export function range(species, kind) {
  const stray = species[kind] * species.vary_branch_count / 2;
  return [Math.round(species[kind] - stray), Math.round(species[kind] + stray)];
}

/** Room for the largest tree the species allows. */
export function largest(species) {
  const [, boughs] = range(species, 'boughs');
  const [, twigs] = range(species, 'twigs');
  return { parts: 1 + boughs, branches: 1 + boughs * (1 + twigs), leaves: boughs * twigs * species.leaves };
}

function packSpecies(species) {
  const floats = new Float32Array(SPECIES_BYTES / 4);
  const counts = new Uint32Array(floats.buffer);
  counts.set([...range(species, 'boughs'), ...range(species, 'twigs'), species.leaves]);
  floats.set([...FORM, ...VARIATION].map(({ name }) => species[name]), 5);
  return floats;
}

/** How the trees of a species look: see Look in plant-demo.wgsl. */
function look(species) {
  return {
    bark: linearColour(species.bark),
    leaf: { colour: linearColour(species.foliage), width: species.leaf_width, swell: 0.8, curl: 0.5, veins: 0 },
  };
}

function linearColour(hex) {
  return [1, 3, 5].map((at) => {
    const c = parseInt(hex.slice(at, at + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
}

/** Grows trees. After grow(), its buffers hold every branch and leaf, and the
 *  arguments of the two indirect draws that show them. */
export class TreeGrower extends Grower {
  static shader = 'tree.wgsl';

  /** Grow these trees, all of one species, in one dispatch.
   *  A tree is { position, seed, orientation, dimensions }. */
  grow(trees, species) {
    const { device, buffers } = this;
    const most = largest(species);
    const room = Math.floor(device.limits.maxStorageBufferBindingSize / Math.max(most.branches * BRANCH_BYTES, most.leaves * LEAF_BYTES));
    if (trees.length > room) throw new RangeError(`This device has room for ${room} trees of this species in one call, not ${trees.length}.`);
    this.fit('species', SPECIES_BYTES, GPUBufferUsage.UNIFORM);
    this.fit('branches', trees.length * most.branches * BRANCH_BYTES);
    this.fit('leaves', trees.length * most.leaves * LEAF_BYTES);
    this.fit('draws', 32, GPUBufferUsage.STORAGE | GPUBufferUsage.INDIRECT);
    device.queue.writeBuffer(buffers.species, 0, packSpecies(species));
    device.queue.writeBuffer(buffers.draws, 0, new Uint32Array([BRANCH_VERTICES, 0, 0, 0, LEAF_VERTICES, 0, 0, 0]));
    this.dispatch(trees, ['species', 'plants', 'branches', 'leaves', 'draws'], trees.length * most.parts);
    this.runs = [{
      look: look(species),
      branches: (pass) => pass.drawIndirect(buffers.draws, 0),
      leaves: (pass) => pass.drawIndirect(buffers.draws, 16),
    }];
  }

  /** How many branches and leaves the last grow() made. */
  async counts() {
    const words = new Uint32Array(await this.read('draws'));
    return { branches: words[1], leaves: words[5] };
  }
}
