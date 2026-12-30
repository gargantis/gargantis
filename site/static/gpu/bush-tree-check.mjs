// What must hold for the trees that bush.wgsl grows, besides what bush-check.mjs
// asks of every species. check.html runs these. A check throws when it fails and
// may return a line about what it measured.

import { BushGrower } from './bush.mjs';
import { SPECIES } from './bush-tree.mjs';
import { all, createGarden, expect, expectInside, expectReal, filled, upTo, UPRIGHT } from './checks.mjs';

export async function createChecks(device) {
  const growTogether = await createGarden(device, BushGrower);
  const grow = (species, seed) => growTogether([{ position: [0, 0, 0], orientation: UPRIGHT, dimensions: species.dimensions, seed }], species);

  return [
    ['Every part of a tree is a real one, in its box, and only the trunk stands on the ground', async () => {
      await all(Object.values(SPECIES), (species) => all(upTo(10, (seed) => seed), async (seed) => {
        const tree = await grow(species, seed);
        expectReal(tree);
        expectInside(tree, species.dimensions, (_, i) => i === 0);
        const standing = tree.branches.filter(({ start }) => start[1] === 0).length;
        expect(standing === 1, `${standing} trunks`);
      }));
    }],

    ['A tree fills most of its box', async () => (await all(Object.entries(SPECIES), async ([name, species]) => {
      const trees = await all(upTo(10, (seed) => seed), (seed) => grow(species, seed));
      const across = filled(trees, species.dimensions);
      const shares = `${name} ${across.map((x) => `${Math.round(100 * x)}%`).join(' × ')}`;
      expect(across.every((x) => x > 0.7), `too little: ${shares}`);
      return shares;
    })).join(', ')],
  ];
}
