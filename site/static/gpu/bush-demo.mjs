// The bush's demo: what plant-demo.mjs has to know about bushes.

import { SPECIES } from './bush.mjs';
import { showPlants } from './plant-demo.mjs';

export async function show(host, device) {
  await showPlants(host, device, { name: 'bush', names: 'bushes', SPECIES, tallest: 5 });
}
