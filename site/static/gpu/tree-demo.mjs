// The tree's demo: what plant-demo.mjs has to know about trees.

import { group } from './controls.mjs';
import { showPlants } from './plant-demo.mjs';
import { COUNTS, COUNT_VARIATION, FORM, LEAF_WIDTH, SPECIES, TreeGrower, VARIATION } from './tree.mjs';

export async function show(host, device) {
  return showPlants(host, device, {
    name: 'tree', names: 'trees', SPECIES, most: 25,
    grower: await TreeGrower.create(device),
    position: { least: -40, most: 40, step: 0.1 },
    dimensions: { least: 1, most: 20, step: 0.1 },
    say: ({ branches, leaves }) => [[branches, 'branch', 'branches'], [leaves, 'leaf', 'leaves']],
    groups: ({ shared, colour, start, count, reseed }) => [
      group('All trees: how far their seeds may stray', ...[COUNT_VARIATION, ...VARIATION].map((field) => shared({ ...field, unit: '%' })), count, reseed),
      group('All trees: the species they share', start, ...[...COUNTS, ...FORM, LEAF_WIDTH].map(shared), colour('bark', 'Bark'), colour('foliage', 'Leaves')),
    ],
  });
}
