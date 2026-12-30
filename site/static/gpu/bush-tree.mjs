// The species of tree.mjs, grown by bush.wgsl instead: a tree is a bush with one
// stem. What both ways of growing say alike is taken over from tree.mjs, so only
// the form of the crown is set here, in the bush's terms.

import { species } from './bush.mjs';
import { SPECIES as TREES, range } from './tree.mjs';

const FORMS = {
  Oak: {
    widest: 0.5, trim: 0.85, wild: [0.35, 0.5], arch: [-0.15, 0.15], bare: [0.22, 0.3],
    branch_angle: [52, 62], branch_length: [0.4, 0.45], branch_thickness: 0.36, droop: [-0.3, -0.1],
  },
  Spruce: {
    widest: 0.05, point: 1, trim: 0.9, wild: [0.2, 0.3], arch: 0, bare: [0.05, 0.09],
    branch_angle: [92, 100], branch_length: [0.25, 0.28], branch_thickness: 0.26, droop: [0, 0.15],
  },
  Poplar: {
    widest: 0.4, point: 0.25, trim: 0.8, wild: [0.3, 0.4], arch: 0, bare: [0.06, 0.12],
    branch_angle: [24, 30], branch_length: [0.25, 0.29], branch_thickness: 0.36, droop: [-0.6, -0.3],
  },
  Willow: {
    widest: 0.6, trim: 0.1, wild: [0.25, 0.4], arch: [-0.2, 0.2], bare: [0.45, 0.55],
    branch_angle: [56, 66], branch_length: [0.86, 0.92], branch_thickness: 0.36, droop: [0, 0.2], hang: [0.8, 0.9],
  },
  Acacia: {
    widest: 0.82, trim: 0.9, wild: [0.2, 0.35], arch: [-0.3, 0.3], bare: [0.8, 0.88],
    branch_angle: [52, 60], branch_length: [0.8, 0.88], branch_thickness: 0.36, droop: [-0.2, 0],
  },
};

/** The same trees as in tree.mjs, as ranges that a seed draws from. */
export const SPECIES = Object.fromEntries(Object.entries(TREES).map(([name, tree]) => [name, {
  dimensions: tree.dimensions,
  ...species({
    stems: 1, branches: range(tree, 'boughs'), twigs: range(tree, 'twigs'), leaves: tree.leaves,
    thickness: tree.trunk_radius,
    leaf_length: tree.leaf_length, leaf_width: tree.leaf_width, leaf_angle: tree.leaf_angle, leaf_widest: 0.42, leaf_curl: 53,
    ...colour('bark', tree.bark), ...colour('leaf', tree.foliage),
    ...FORMS[name],
  }),
}]));

/** A colour written as #rrggbb, as the three traits of OKLCH. */
function colour(part, hex) {
  const [r, g, b] = [1, 3, 5].map((at) => {
    const c = parseInt(hex.slice(at, at + 2), 16) / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  const [l, m, s] = [
    0.4122215 * r + 0.5363325 * g + 0.051446 * b,
    0.2119035 * r + 0.6806995 * g + 0.107397 * b,
    0.0883025 * r + 0.2817188 * g + 0.6299787 * b,
  ].map(Math.cbrt);
  const [green, yellow] = [1.9779985 * l - 2.4285922 * m + 0.4505937 * s, 0.025904 * l + 0.7827718 * m - 0.8086758 * s];
  return {
    [`${part}_light`]: 0.2104543 * l + 0.7936178 * m - 0.004072 * s,
    [`${part}_chroma`]: Math.hypot(green, yellow),
    [`${part}_hue`]: (Math.atan2(yellow, green) * 180 / Math.PI + 360) % 360,
  };
}
