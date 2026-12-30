// The demo of trees that bush.wgsl grows: the tree's demo, with the bush's traits.

import { BushGrower } from './bush.mjs';
import { groupsOf } from './bush-demo.mjs';
import { SPECIES } from './bush-tree.mjs';
import { showPlants } from './plant-demo.mjs';

/** Where a tree's traits reach further than a bush's. */
const LIMITS = {
  branches: { most: 96 }, twigs: { most: 20 }, leaves: { most: 30 },
  branch_angle: { most: 120 }, droop: { most: 3 }, thickness: { most: 0.05 }, leaf_length: { least: 0.005 },
};

export async function show(host, device) {
  return showPlants(host, device, {
    name: 'tree', names: 'trees', SPECIES, most: 25,
    grower: await BushGrower.create(device),
    position: { least: -40, most: 40, step: 0.1 },
    dimensions: { least: 1, most: 20, step: 0.1 },
    say: ({ branches, leaves }) => [[branches, 'branch', 'branches'], [leaves, 'leaf', 'leaves']],
    groups: groupsOf('trees', LIMITS),
  });
}
