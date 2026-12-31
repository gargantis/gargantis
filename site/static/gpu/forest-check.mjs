// What must hold for every forest that forest.wgsl plants, and for the crowd that
// crowd.wgsl draws of it, checked on the GPU at hand. check.html runs these, all at
// once. A check throws when it fails and may return a line about what it measured.

import { all, expect, generator, upTo } from './checks.mjs';
import { Crowd } from './crowd.mjs';
import { readText } from './device.mjs';
import { KINDS, LANDS, Planter } from './forest.mjs';
import { Stage } from './stage.mjs';

export async function createChecks(device) {
  const planter = await Planter.create(device);
  const lands = Object.entries(LANDS);

  /** Plant a plot and read back what stands on it. */
  function plant(land, { at = [0, 0], side = 40, seed = 1 } = {}) {
    planter.plant({ position: [at[0], 0, at[1]], dimensions: [side, 0, side], seed }, land);
    return planter.standing();
  }

  return [
    ['The same seed plants the same forest, and another seed another', async () => {
      await all(lands, async ([name, land]) => {
        const [one, two, other] = await all([7, 7, 8], async (seed) => written(await plant(land, { seed })));
        expect(one === two, `two plots of ${name} from one seed differ`);
        expect(one !== other, `two seeds plant the same ${name}`);
      });
    }],

    ['What grows at a place does not depend on the plot, so plots meet without a seam', async () => {
      const counts = await all(lands, async ([name, land]) => {
        const [left, right] = [{ at: [300, -40], side: 40 }, { at: [313.7, -51.3], side: 47 }];
        const within = ({ at, side }) => ({ position: [x, , z] }) => Math.abs(x - at[0]) < side / 2 && Math.abs(z - at[1]) < side / 2;
        const [ours, theirs] = [(await plant(land, left)).filter(within(right)), (await plant(land, right)).filter(within(left))];
        expect(ours.length > 0 && written(ours) === written(theirs), `two plots of ${name} disagree where they overlap`);
        return ours.length;
      });
      return `${counts.reduce((a, b) => a + b).toLocaleString('en')} plants, each the same in two plots`;
    }],

    ['Every plant has the light, the water and the clearing that its kind needs', async () => {
      const counts = await all(lands, async ([name, land]) => {
        const plants = await plant(land, { side: 60 });
        for (const { kind, light, water, cleared } of plants) {
          const has = { light, water, cleared };
          for (const need of Object.keys(has)) {
            const [least, most] = kind[need];
            expect(has[need] >= least - 1e-6 && has[need] <= most + 1e-6, `${kind.name} in ${name} has a ${need} of ${has[need]}, but needs ${least} to ${most}`);
          }
        }
        // Work the light out again from what stands. That leaves out taller sprouts
        // that died themselves, so a plant may have more light than it was given.
        const crown = ({ dimensions }) => (dimensions[0] + dimensions[2]) / 4;
        const casting = plants.filter(({ kind }) => kind.shade > 0);
        const inner = plants.filter(({ position: [x, , z] }) => Math.max(Math.abs(x), Math.abs(z)) < 20).filter((_, i) => i % 5 === 0);
        for (const one of inner) {
          let light = 1;
          for (const other of casting) {
            if (other.dimensions[1] <= one.dimensions[1]) continue;
            const apart = Math.hypot(other.position[0] - one.position[0], other.position[2] - one.position[2]);
            light *= 1 - other.kind.shade * Math.min(Math.max((crown(other) + crown(one) - apart) / (2 * crown(one)), 0), 1);
          }
          expect(light >= one.light - 1e-3, `${one.kind.name} in ${name} was given a light of ${one.light}, but has ${light}`);
        }
        return plants.length;
      });
      return `${counts.reduce((a, b) => a + b).toLocaleString('en')} plants`;
    }],

    ['Ferns grow under trees and nowhere else', async () => {
      const wood = { water: [0.6, 0.6], cleared: [0, 0], grain: 40, shares: { Oak: 1.2, Fern: 1 } };
      const count = async (land) => (await plant(land)).filter(({ kind }) => kind.name === 'Fern').length;
      const [under, open] = [await count(wood), await count({ ...wood, shares: { Fern: 1 } })];
      expect(under > 100 && open === 0, `${under} ferns with oaks and ${open} without`);
      return `${under} with oaks, ${open} without`;
    }],

    ['Trees close over land that is never cleared, and keep off land that is cleared every year', async () => {
      const [wood, meadow] = await all([0, 1], (often) => plant({ ...LANDS['Oak wood'], cleared: [often, often] }, { side: 80 }));
      expect(meadow.every(({ storey }) => storey > 1), 'a tree stands where it is cleared every year');
      const random = generator(3);
      const trees = wood.filter(({ storey }) => storey < 2);
      const points = upTo(2000, () => upTo(2, () => 60 * random() - 30));
      const covered = points.filter(([x, z]) => trees.some(({ position, dimensions }) =>
        Math.hypot(position[0] - x, position[2] - z) < (dimensions[0] + dimensions[2]) / 4)).length / points.length;
      expect(covered > 0.6, `crowns cover only ${Math.round(100 * covered)}% of a wood`);
      return `crowns cover ${Math.round(100 * covered)}% of a wood`;
    }],

    ['Every kind of a land grows somewhere in it', async () => {
      await all(lands, async ([name, land]) => {
        for (const kind of Object.keys(land.shares)) expect(KINDS[kind], `${name} has a kind that there is not: ${kind}`);
        const seen = new Set((await plant(land, { side: 140 })).map(({ kind }) => kind.name));
        const missing = Object.keys(land.shares).filter((kind) => !seen.has(kind));
        expect(!missing.length, `${name} has no ${missing.join(' and no ')}`);
      });
    }],

    ['A crowd draws each plant in sight once, with its leaves and with its shoots', async () => {
      const stage = await Stage.create(device, await readText('stage.wgsl'));
      const crowd = await Crowd.create(device, stage);
      const own = await Planter.create(device);
      const land = LANDS['River bank'];
      const side = 40;
      crowd.embody(Object.fromEntries(Object.keys(land.shares).map((name) => [name, KINDS[name]])));
      own.plant({ position: [0, 0, 0], dimensions: [side, 0, side], seed: 1 }, land);
      crowd.place(own);
      stage.light(upTo(8, (n) => [((n & 1) - 0.5) * side, ((n >> 1) & 1) * 20, ((n >> 2) - 0.5) * side]));
      const encoder = device.createCommandEncoder();
      crowd.sift(encoder, { shadows: 2048 });  // the sun sees the whole plot
      device.queue.submit([encoder.finish()]);
      const [counts, plants] = await Promise.all([crowd.drawn(crowd.sights[1]), own.standing()]);
      const sum = (some) => some.reduce((a, b) => a + b);
      const [leaves, shoots] = [sum(counts.slice(0, counts.length / 2)), sum(counts.slice(counts.length / 2))];
      const woody = plants.filter(({ kind }) => !kind.tuft).length;
      expect(leaves === plants.length, `${plants.length} plants stand, but ${leaves} are drawn with leaves`);
      expect(shoots === woody, `${woody} plants have shoots, but ${shoots} are drawn with them`);
      return `${leaves.toLocaleString('en')} plants, ${shoots} of them with shoots`;
    }],
  ];
}

function written(plants) {
  return JSON.stringify(plants.map(({ kind, ...plant }) => [kind.name, plant]));
}
