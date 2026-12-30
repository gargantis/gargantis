// The tree's demo: what plant-demo.mjs has to know about trees.

import { showPlants } from './plant-demo.mjs';
import { SPECIES, TRAITS } from './tree.mjs';

export async function show(host, device) {
  await showPlants(host, device, {
    name: 'tree', names: 'trees', SPECIES, TRAITS, most: 25,
    position: { least: -40, most: 40, step: 0.1 },
    dimensions: { least: 1, most: 20, step: 0.1 },
    say: ({ branches, leaves, petals, flowers }) => [
      [branches, 'branch', 'branches'], [leaves - petals, 'leaf', 'leaves'], ...(flowers ? [[flowers, 'flower', 'flowers']] : []),
    ],
  });
}
