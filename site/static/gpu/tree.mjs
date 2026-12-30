// The trees that bush.wgsl grows: a tree is a bush with one stem, its trunk.

import { TRAITS as BUSH_TRAITS, complete } from './bush.mjs';

const OWN = {
  stems: { most: 1 },
  branches: { label: 'Branches', most: 120 },
  twigs: { most: 20 },
  leaves: { most: 30 },
  arch: { label: 'Trunk arch' },
  branch_angle: { most: 120 },
  thickness: { label: 'Trunk radius', most: 0.05 },
  leaf_length: { least: 0.005 },
};

/** The traits of a bush as a tree has them: many reach further. */
export const TRAITS = BUSH_TRAITS.map((trait) => ({ ...trait, ...OWN[trait.name] }));

/** Rough likenesses, each with the dimensions in metres that suit it. */
export const SPECIES = complete({
  Oak: {
    dimensions: [9, 9, 9], widest: 0.5, trim: 0.85, wild: [0.35, 0.5],
    branches: [33, 55], twigs: [11, 18], arch: [-0.15, 0.15], bare: [0.22, 0.3],
    branch_angle: [52, 62], branch_length: [0.4, 0.45], droop: [-0.3, -0.1], thickness: [0.026, 0.034],
    bark_hue: 70, bark_chroma: 0.037, bark_light: 0.59,
    leaves: 16, leaf_length: 0.026, leaf_width: 0.6, leaf_angle: 55,
    leaf_hue: [123, 131], leaf_chroma: 0.105, leaf_light: [0.6, 0.65],
  },
  Spruce: {
    dimensions: [6, 13, 6], widest: 0.05, point: 1, trim: 0.9, wild: [0.2, 0.3],
    branches: [68, 113], twigs: [9, 15], arch: 0, bare: [0.05, 0.09],
    branch_angle: [92, 100], branch_length: [0.25, 0.28], branch_thickness: 0.26, droop: [0, 0.15], thickness: [0.013, 0.017],
    bark_hue: 61, bark_chroma: 0.039, bark_light: 0.52,
    leaves: 18, leaf_length: 0.016, leaf_width: 0.2, leaf_angle: 42,
    leaf_hue: [148, 158], leaf_chroma: 0.06, leaf_light: [0.5, 0.54],
  },
  Poplar: {
    dimensions: [3.6, 14, 3.6], widest: 0.4, point: 0.25, trim: 0.8, wild: [0.3, 0.4],
    branches: [45, 75], twigs: [8, 13], arch: 0, bare: [0.06, 0.12],
    branch_angle: [24, 30], branch_length: [0.25, 0.29], droop: [-0.6, -0.3], thickness: [0.012, 0.015],
    bark_hue: 88, bark_chroma: 0.026, bark_light: 0.65,
    leaves: 14, leaf_length: 0.014, leaf_width: 0.85, leaf_angle: 60,
    leaf_hue: [121, 128], leaf_chroma: 0.11, leaf_light: [0.66, 0.71],
  },
  Willow: {
    dimensions: [10, 9, 10], widest: 0.55, trim: 0.85, wild: [0.25, 0.4],
    branches: [30, 50], twigs: [12, 20], arch: [0.5, 1], bare: [0.4, 0.5],
    branch_angle: [45, 55], branch_length: [0.68, 0.76], droop: [0.1, 0.3], hang: [0.8, 0.9], thickness: [0.028, 0.036],
    bark_hue: 77, bark_chroma: 0.034, bark_light: 0.59,
    leaves: 28, leaf_length: 0.024, leaf_width: 0.2, leaf_angle: 32,
    leaf_hue: [115, 122], leaf_chroma: 0.1, leaf_light: [0.71, 0.76],
  },
  Acacia: {
    dimensions: [12, 7, 12], widest: 0.82, trim: 0.9, wild: [0.2, 0.35],
    branches: [30, 50], twigs: [12, 20], arch: [-0.3, 0.3], bare: [0.8, 0.88],
    branch_angle: [52, 60], branch_length: [0.8, 0.88], droop: [-0.2, 0], thickness: [0.023, 0.03],
    bark_hue: 71, bark_chroma: 0.044, bark_light: 0.59,
    leaves: 20, leaf_length: 0.024, leaf_width: 0.45, leaf_angle: 60,
    leaf_hue: [114, 121], leaf_chroma: 0.095, leaf_light: [0.65, 0.71],
  },
}, { stems: 1, branch_thickness: 0.36, leaf_widest: 0.42, leaf_curl: 53 });
