// The tree's demo: what plant-demo.mjs has to know about trees.

import { showPlants } from './plant-demo.mjs';
import { SPECIES } from './tree.mjs';

export async function show(host, device) {
  await showPlants(host, device, { name: 'tree', names: 'trees', SPECIES, tallest: 20 });
}
