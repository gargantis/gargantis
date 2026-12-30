// The bush's demo: what plant-demo.mjs has to know about bushes.

import { SPECIES, TRAITS } from './bush.mjs';
import { showPlants } from './plant-demo.mjs';

export async function show(host, device) {
  await showPlants(host, device, {
    name: 'bush', names: 'bushes', SPECIES, TRAITS, most: 12,
    position: { least: -10, most: 10, step: 0.05 },
    dimensions: { least: 0.2, most: 5, step: 0.05 },
    size: (index) => [1, 0.8, 1.15, 0.9, 1.25][index % 5],
    say: ({ branches, leaves, petals, flowers }) => [
      [branches, 'shoot', 'shoots'], [leaves - petals, 'leaf', 'leaves'], [flowers, 'flower', 'flowers'],
    ],
  });
}
