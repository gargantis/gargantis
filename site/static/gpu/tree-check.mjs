// What must hold for the trees that bush.wgsl grows, besides what bush-check.mjs
// asks of every bush. check.html runs these, all at once. A check throws when it
// fails and may return a line about what it measured.

import { BushGrower, largest } from './bush.mjs';
import {
  all, createGarden, expect, expectInside, expectReal, filled, generator, randomDimensions, randomSpecies, upTo, UPRIGHT,
} from './checks.mjs';
import { SPECIES, TRAITS } from './tree.mjs';

const COUNTED = ['branches', 'twigs', 'leaves', 'petals', 'bloom'];

export async function createChecks(device) {
  const growTogether = await createGarden(device, BushGrower);

  /** Grow one tree and read it back. */
  function grow({ species, dimensions = species.dimensions, seed }) {
    return growTogether([{ position: [0, 0, 0], orientation: UPRIGHT, dimensions, seed }], species);
  }

  return [
    ['Every part of a tree is a real one in its box, with only the trunk on the ground, whatever the species, dimensions and seed', async () => {
      const random = generator(3);
      const trees = [
        ...Object.values(SPECIES).flatMap((species) => upTo(8, (seed) => ({ species, seed }))),
        ...upTo(100, () => ({ species: randomSpecies(random, TRAITS), dimensions: randomDimensions(random), seed: Math.floor(random() * 2 ** 32) })),
      ];
      const parts = await all(trees, async (tree) => {
        const grown = await grow(tree);
        expectReal(grown);
        expectInside(grown, tree.dimensions ?? tree.species.dimensions, (_, i) => i === 0);
        return grown.branches.length + grown.leaves.length;
      });
      return `${parts.reduce((a, b) => a + b).toLocaleString('en')} parts of ${trees.length} trees`;
    }],

    ['A tree fills most of its box', async () => (await all(Object.entries(SPECIES), async ([name, species]) => {
      const trees = await all(upTo(10, (seed) => seed), (seed) => grow({ species, seed }));
      const across = filled(trees, species.dimensions);
      const shares = `${name} ${across.map((x) => `${Math.round(100 * x)}%`).join(' × ')}`;
      expect(across.every((x) => x > 0.7), `too little: ${shares}`);
      return shares;
    })).join(', ')],

    ['25 of the largest trees fit in the buffers of every GPU', () => {
      const most = Object.fromEntries(TRAITS.filter(({ name }) => COUNTED.includes(name)).map(({ name, most }) => [name, [most, most]]));
      const { leaves, petals } = largest({ ...SPECIES.Oak, ...most });
      expect(25 * (leaves + petals) * 48 <= 2 ** 27, `25 trees need ${25 * (leaves + petals) * 48} bytes of leaves`);
      return `up to ${(leaves + petals).toLocaleString('en')} leaves and petals a tree`;
    }],
  ];
}
