// What must hold for every forest that forest.wgsl plants, and for the crowd that
// crowd.wgsl draws of it, checked on the GPU at hand. check.html runs these, all at
// once. A check throws when it fails and may return a line about what it measured.

import { all, dot, expect, generator, rotated, upTo } from './checks.mjs';
import { Crowd } from './crowd.mjs';
import { readText } from './device.mjs';
import { KINDS, LANDS, LandMap, Planter } from './forest.mjs';
import { Stage } from './stage.mjs';

export async function createChecks(device) {
  const planter = await Planter.create(device);
  const lands = Object.entries(LANDS);
  /** All of them in one plot, in patches. */
  const mosaic = new LandMap([240, -120], [360, 0], 5);
  mosaic.lands.forEach((_, i) => { mosaic.lands[i] = Math.floor((i % mosaic.size[0]) / 4) % lands.length; });

  /** Plant a plot and read back what stands on it. */
  function plant(land, { at = [0, 0], side = 40, seed = 1, map, radii } = {}) {
    planter.plant({ position: [at[0], 0, at[1]], dimensions: [side, 0, side], seed }, land, { map, radii });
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
      const counts = await all([...lands, ['a mosaic', lands.map(([, land]) => land)]], async ([name, land]) => {
        const [left, right] = [{ at: [300, -40], side: 40 }, { at: [313.7, -51.3], side: 47 }];
        const within = ({ at, side }) => ({ position: [x, , z] }) => Math.abs(x - at[0]) < side / 2 && Math.abs(z - at[1]) < side / 2;
        const map = Array.isArray(land) ? mosaic : undefined;
        const [ours, theirs] = [(await plant(land, { ...left, map })).filter(within(right)), (await plant(land, { ...right, map })).filter(within(left))];
        expect(ours.length > 0 && written(ours) === written(theirs), `two plots of ${name} disagree where they overlap`);
        return ours.length;
      });
      return `${counts.reduce((a, b) => a + b).toLocaleString('en')} plants, each the same in two plots`;
    }],

    ['Each land grows where the map puts it, and nothing grows where it puts none', async () => {
      // A wood, a meadow and bare ground side by side, in strips 40 m wide.
      const [spacing, width] = [4, 40];
      const map = new LandMap([-60, -40], [60, 40], spacing);
      const strip = (x) => Math.min(Math.max(Math.floor(x / width + 1.5), 0), 2);
      map.lands.forEach((_, i) => { map.lands[i] = [0, 1, NOWHERE][strip(map.corner[0] + (i % map.size[0]) * spacing + 1e-6)]; });
      const both = [{ ...LANDS['Spruce forest'], cleared: [0, 0.1] }, { ...LANDS['Flower meadow'], cleared: [0.8, 1] }];
      const plants = await plant(both, { side: 120, map });
      // One land gives way to the next within a spacing, and that line wanders by less than another.
      const well = plants.filter(({ position: [x] }) => Math.abs(Math.abs(x) - width / 2) > 2 * spacing);
      const counts = [0, 1, 2].map((n) => well.filter(({ position: [x] }) => strip(x) === n));
      for (const [n, own] of counts.slice(0, 2).entries()) {
        for (const { kind, land } of own) expect(land === n && both[n].shares[kind.name] > 0, `${kind.name} of land ${land} grows in land ${n}`);
      }
      const trees = counts.map((own) => own.filter(({ storey }) => storey < 2).length);
      expect(trees[0] > 50 && trees[1] === 0, `${trees[0]} trees stand in the wood and ${trees[1]} in the meadow`);
      expect(counts[1].length > 1000 && counts[2].length === 0, `${counts[1].length} plants grow in the meadow and ${counts[2].length} on bare ground`);
      return `${trees[0]} trees in the wood, ${counts[1].length.toLocaleString('en')} plants in the meadow, none on bare ground`;
    }],

    ['Plants stand on the ground that the map gives, square to it, and none under its water', async () => {
      // The sheet is rolled up into part of a tube 100 m in radius, with a pond at the bottom.
      const [radius, pond, spacing, side] = [100, 12, 2, 80];
      const rolled = ([x, z]) => [radius * Math.sin(x / radius), radius * (1 - Math.cos(x / radius)), z];
      const grounded = (spot) => {
        const map = new LandMap([-side / 2, -side / 2], [side / 2, side / 2], spacing);
        map.ground = new Float32Array(8 * map.lands.length);
        map.lands.forEach((_, i) => map.ground.set(spot([i % map.size[0], Math.floor(i / map.size[0])].map((n, axis) => map.corner[axis] + n * spacing)), 8 * i));
        return map;
      };
      const tube = grounded(([x, z]) =>
        [...rolled([x, z]), Math.max(1 + (pond - Math.hypot(x, z)) / 10, 0), -Math.sin(x / radius), 0, 0, 0]);
      const plants = await plant(LANDS['River bank'], { side, map: tube });
      let most = 0;
      for (const { kind, position: [x, y, z], orientation } of plants) {
        const up = [-x / radius, 1 - y / radius, 0];  // to the axis
        most = Math.max(most, Math.abs(1 - Math.hypot(...up)) * radius);
        expect(dot(rotated([0, 1, 0], orientation), up) > 0.999, `a ${kind.name} at ${x}, ${y}, ${z} does not stand up`);
        const sheet = Math.hypot(radius * Math.atan2(x, radius - y), z);
        expect(sheet > pond - spacing / 2, `a ${kind.name} stands in the pond, ${sheet} m from its middle`);
      }
      expect(most < 0.01, `a plant stands ${most} m off the ground`);
      const reeds = plants.filter(({ kind }) => kind.name === 'Reeds').map(({ position: [x, , z] }) => Math.hypot(x, z));
      expect(reeds.filter((away) => away < pond + 4).length > 20, 'no reeds stand round the pond');

      // Without water, a map that says where the ground lies moves plants and changes none.
      const [flat, moved] = await all([undefined, grounded(([x, z]) => [x + 5, 7, z, 0, 0, 0, 0, 0])], (map) => plant(LANDS['River bank'], { side, map }));
      expect(flat.length === moved.length && flat.every(({ seed, position: [x, , z] }, i) =>
        moved[i].seed === seed && Math.hypot(moved[i].position[0] - x - 5, moved[i].position[1] - 7, moved[i].position[2] - z) < 1e-3),
      'level ground 7 m up does not grow what level ground at 0 does');
      return `${plants.length.toLocaleString('en')} plants, at most ${(1000 * most).toFixed(1)} mm off the ground`;
    }],

    ['A storey that is wanted less far out ends there, and is the same up to its rim', async () => {
      const radii = [45, 30, 20, 10];
      const whole = await plant(LANDS['Woods and meadows'], { side: 100 });
      const held = await plant(LANDS['Woods and meadows'], { side: 100, radii });
      const away = ({ position: [x, , z] }) => Math.hypot(x, z);
      for (const one of held) expect(away(one) <= radii[one.storey], `a ${one.kind.name} stands ${away(one)} m out, in a storey of ${radii[one.storey]} m`);
      const inner = (plants) => plants.filter((one) => away(one) < 0.75 * radii[one.storey]);
      expect(inner(held).length > 300 && written(inner(held)) === written(inner(whole)), 'within their rims, the storeys are not the same');
      return `${held.length.toLocaleString('en')} plants of ${whole.length.toLocaleString('en')}`;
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
        // Work the light out again from what stands in its own storey and in those
        // above. That leaves out taller sprouts that died themselves, so a plant may
        // have more light than it was given.
        const crown = ({ dimensions }) => (dimensions[0] + dimensions[2]) / 4;
        const casting = plants.filter(({ kind }) => kind.shade > 0);
        const inner = plants.filter(({ position: [x, , z] }) => Math.max(Math.abs(x), Math.abs(z)) < 20).filter((_, i) => i % 5 === 0);
        for (const one of inner) {
          let light = 1;
          for (const other of casting) {
            if (other.storey > one.storey || other.dimensions[1] <= one.dimensions[1]) continue;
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

    ['A crowd draws each plant in sight once, with its leaves and, unless they are too small to show, with its shoots', async () => {
      const stage = await Stage.create(device, await readText(new URL('./stage.wgsl', import.meta.url)));
      const crowd = await Crowd.create(device, stage);
      const own = await Planter.create(device);
      const land = LANDS['River bank'];
      const side = 40;
      crowd.embody(Object.fromEntries(Object.keys(land.shares).map((name) => [name, KINDS[name]])));
      own.plant({ position: [0, 0, 0], dimensions: [side, 0, side], seed: 1 }, land);
      crowd.place(own);
      stage.light(upTo(8, (n) => [((n & 1) - 0.5) * side, ((n >> 1) & 1) * 20, ((n >> 2) - 0.5) * side]));
      const drawn = async (height) => {
        const encoder = device.createCommandEncoder();
        crowd.sift(encoder, { shadows: height });  // the sun sees the whole plot
        device.queue.submit([encoder.finish()]);
        const counts = await crowd.drawn(crowd.sights[1]);
        return [counts.slice(0, counts.length / 2), counts.slice(counts.length / 2)].map((some) => some.reduce((a, b) => a + b));
      };
      const plants = await own.standing();
      const [leaves, shoots] = await drawn(2048);
      const small = await drawn(16);
      const woody = plants.filter(({ kind }) => !kind.tuft).length;
      expect(leaves === plants.length, `${plants.length} plants stand, but ${leaves} are drawn with leaves`);
      expect(shoots === woody, `${woody} plants have shoots, but ${shoots} are drawn with them`);
      expect(small[0] === plants.length && small[1] === 0, `in a picture 16 pixels high, ${small[0]} are drawn with leaves and ${small[1]} with shoots`);
      return `${leaves.toLocaleString('en')} plants, ${shoots} of them with shoots`;
    }],
  ];
}

const NOWHERE = 0xffffffff;  // on a map, where nothing grows

function written(plants) {
  return JSON.stringify(plants.map(({ kind, ...plant }) => [kind.name, plant]));
}
