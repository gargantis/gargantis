// What must hold for every bush that bush.wgsl grows, checked on the GPU at
// hand. check.html runs these, all at once. A check throws when it fails and may
// return a line about what it measured.

import { BushGrower, SPECIES, dimensionsOf, numbers } from './bush.mjs';
import {
  all, createGarden, differences, expect, expectInside, expectReal, expectShown, filled, generator,
  max, middling, min, nearest, randomDimensions, randomSpecies, rotated, subtract, unit, upTo, UPRIGHT,
} from './checks.mjs';

const BUDDING = { ...SPECIES.Azalea, stems: [4, 8], branches: [2, 5], twigs: [2, 4], leaves: [2, 4], bloom: [0.3, 0.6] };
const FEW = { stems: 20, branches: 9, twigs: 6, leaves: 12 };
const MANY = { stems: [40, 40], branches: [18, 18], twigs: [11, 11], leaves: [12, 12], petals: [12, 12], bloom: [1, 1] };

export async function createChecks(device) {
  const growTogether = await createGarden(device, BushGrower);

  /** Grow one bush and read it back. */
  function grow(species, seed, { position = [0, 0, 0], orientation = UPRIGHT, dimensions = middling(species) } = {}) {
    return growTogether([{ position, orientation, dimensions, seed }], species);
  }

  return [
    ['The same seed grows the same bush', async () => {
      await all(Object.values(SPECIES), async (species) => {
        const [one, two] = await all([7, 7], async (seed) => written(await grow(species, seed)));
        expect(one === two, 'two bushes from one seed differ');
      });
    }],

    ['Every seed grows its own bush', async () => {
      const seeds = [0xffffffff, ...upTo(99, (i) => i)];
      const different = new Set(await all(seeds, async (seed) => written(await grow(BUDDING, seed)))).size;
      expect(different === seeds.length, `${seeds.length} seeds grew only ${different} different bushes`);
    }],

    ['With every range closed and no wildness, every seed grows the same bush', async () => {
      await all(Object.values(SPECIES), async (species) => {
        const [one, ...others] = await all([1, 2, 0xffffffff], async (seed) => written(await grow({ ...closed(species), wild: [0, 0] }, seed)));
        expect(others.every((other) => other === one), 'bushes from two seeds differ');
      });
    }],

    ['Bushes that grow together are the ones that grow alone', async () => {
      const species = SPECIES.Anything;
      const seeds = [3, 1, 4, 159];
      const place = (seed, i) => ({ position: [3 * i, 0, -i], orientation: UPRIGHT, dimensions: middling(species), seed });
      const together = await growTogether(seeds.map(place), species);
      const alone = await all(seeds.map(place), (bush) => growTogether([bush], species));
      const joined = { branches: alone.flatMap(({ branches }) => branches), leaves: alone.flatMap(({ leaves }) => leaves) };
      expect(written(together) === written(joined), 'a bush differs, or stands elsewhere in the buffers');
    }],

    ['Another range for one trait leaves what the seed draws for the others', async () => {
      const before = await grow(BUDDING, 5);
      const { stems, leaves } = numbers(BUDDING, 5);
      // Flowers and leaves come last, so these must leave the wood as it was.
      const later = { bloom: [0, 1], petals: [3, 12], leaves: [0, 9], leaf_angle: [10, 80] };
      await all(Object.entries(later), async ([name, range]) => {
        const after = await grow({ ...BUDDING, [name]: range }, 5);
        expect(written({ ...before, leaves: [] }) === written({ ...after, leaves: [] }), `another range of ${name} changes the wood`);
      });
      const blooming = await grow({ ...BUDDING, bloom: [0, 1] }, 5);
      expect(written({ branches: [], leaves: before.leaves.slice(0, leaves) }) === written({ branches: [], leaves: blooming.leaves.slice(0, leaves) }),
        'another range of bloom changes the leaves');
      const bushier = numbers({ ...BUDDING, branches: [9, 9] }, 5);
      expect(bushier.stems === stems, 'another range of branches changes the number of stems');
    }],

    ['No shoot, leaf or petal leaves its box, whatever the species, dimensions and seed', async () => {
      const random = generator(1);
      const bushes = upTo(200, () => ({ species: randomSpecies(random, FEW), dimensions: randomDimensions(random), seed: Math.floor(random() * 2 ** 32) }));
      const parts = await all(bushes, async ({ species, dimensions, seed }) => {
        const bush = await grow(species, seed, { dimensions });
        const { stems } = numbers(species, seed);
        expectInside(bush, dimensions, (_, i) => i < stems);
        return bush.branches.length + bush.leaves.length;
      });
      return `${parts.reduce((a, b) => a + b).toLocaleString('en')} parts of ${bushes.length} random bushes`;
    }],

    ['Every part is a real one: finite, of some size, a leaf square to its normal', async () => {
      const random = generator(2);
      const bushes = upTo(60, (seed) => ({ species: randomSpecies(random, FEW), dimensions: randomDimensions(random), seed }));
      await all([...bushes, ...Object.values(SPECIES).map((species) => ({ species, seed: 6 }))],
        async ({ species, dimensions, seed }) => expectReal(await grow(species, seed, { dimensions })));
    }],

    ['A bush fills most of its box', async () => (await all(Object.entries(SPECIES), async ([name, species]) => {
      // One in winter is measured by its twigs.
      const bushes = await all(upTo(10, (seed) => seed), async (seed) => {
        const { branches, leaves } = await grow(species, seed);
        return { leaves: leaves.length ? leaves : branches.map(({ end }) => ({ base: end })) };
      });
      const across = filled(bushes, middling(species));
      const shares = `${name} ${across.map((x) => `${Math.round(100 * x)}%`).join(' × ')}`;
      expect(across.every((x) => x > 0.6), `too little: ${shares}`);
      return shares;
    })).join(', ')],

    ['Every shoot starts on its parent, every leaf on its tip and every flower at one', async () => {
      const few = { stems: [5, 5], branches: [4, 4], twigs: [3, 3], leaves: [4, 4], petals: [5, 5], bloom: [0.5, 0.5] };
      const lesser = [few, { ...few, twigs: [0, 0] }, { ...few, branches: [0, 0] }];  // without twigs, and without branches
      await all(Object.values(SPECIES), (species) => all(lesser, async (numbered) => {
        const { branches, leaves } = await grow({ ...species, ...numbered }, 3);
        const [stems, onStem, onBranch] = ['stems', 'branches', 'twigs'].map((name) => numbered[name][0]);
        const inner = stems * onStem;
        const parentOf = (i) => (i < stems + inner ? Math.floor((i - stems) / onStem) : stems + Math.floor((i - stems - inner) / onBranch));
        const off = (point, on) => nearest(point, on).away;
        const firstTip = !onStem ? 0 : onBranch ? stems + inner : stems;
        const tips = branches.slice(firstTip);
        const flowers = Math.round(tips.length / 2);
        expect(leaves.length === tips.length * 4 + flowers * 5, `${leaves.length} leaves on ${tips.length} tips`);
        branches.forEach(({ start }, i) => {
          if (i < stems) expect(start[1] === 0, `stem ${i} starts ${start[1]} m up`);
          else expect(off(start, branches[parentOf(i)]) < 1e-3, `shoot ${i} starts at ${start}, off its parent`);
        });
        leaves.slice(0, tips.length * 4).forEach(({ base }, i) =>
          expect(off(base, tips[Math.floor(i / 4)]) < 1e-3, `leaf ${i} starts at ${base}, off its tip`));
        const bloomed = upTo(flowers, (i) => {
          const petals = leaves.slice(tips.length * 4 + i * 5, tips.length * 4 + i * 5 + 5).map(({ base }) => base);
          expect(petals.every((base) => max(differences(base, petals[0])) < 1e-6), `the petals of flower ${i} are apart`);
          const away = tips.map(({ end }) => Math.hypot(...subtract(end, petals[0])));
          expect(min(away) < 0.02 * middling(species)[1], `flower ${i} is ${min(away)} m from any tip`);
          return away.indexOf(min(away));
        });
        expect(new Set(bloomed).size === flowers, 'two flowers share a tip');
      }));
    }],

    ['Position and orientation move a bush and change nothing else', async () => {
      const position = [12, -3, 40];
      const orientation = unit([0.3, -0.5, 0.2, 0.7]);
      const turnedBack = (v) => rotated(v, [...orientation.slice(0, 3).map((x) => -x), orientation[3]]);
      const here = await grow(SPECIES.Azalea, 11);
      const there = await grow(SPECIES.Azalea, 11, { position, orientation });
      const off = max(differences(measured(here), measured(there, { point: (p) => turnedBack(subtract(p, position)), direction: turnedBack })));
      expect(off < 1e-3, `a part is ${off} m from where it should be`);
      return `at most ${(1000 * off).toFixed(3)} mm off`;
    }],

    ['Twice the dimensions grow the same bush, twice the size', async () => {
      await all(Object.values(SPECIES), async (species) => {
        const small = await grow(species, 4);
        const large = await grow(species, 4, { dimensions: middling(species).map((x) => 2 * x) });
        const off = max(differences(measured(small), measured(large, { point: (p) => p.map((x) => x / 2), length: (x) => x / 2 })));
        expect(off < 1e-3, `a part is ${off} m from where it should be`);
      });
    }],

    ['The numbers of parts keep to their ranges and use all of them', async () => {
      const species = { ...SPECIES.Azalea, stems: [3, 6], branches: [2, 4], twigs: [1, 3], leaves: [0, 2] };
      const grown = await all(upTo(200, (seed) => seed), async (seed) => {
        const { branches, leaves } = await grow({ ...species, bloom: [0, 0] }, seed);
        const stems = branches.filter(({ start }) => start[1] === 0).length;
        return { stems, shoots: branches.length / stems, leaves: leaves.length / stems };
      });
      const span = (name) => `${min(grown.map((bush) => bush[name]))} to ${max(grown.map((bush) => bush[name]))}`;
      const said = ['stems', 'shoots', 'leaves'].map(span).join(', ');
      expect(said === '3 to 6, 5 to 17, 0 to 24', `stems, shoots and leaves to a stem: ${said}`);
    }],

    ['A seed draws each dimension from its range, by itself, and seeds use all of it', () => {
      const dimensions = [[1, 2], [30, 50], [0.6, 0.9]];
      const drawn = upTo(300, (seed) => dimensionsOf({ dimensions }, seed).map((side, axis) => (side - dimensions[axis][0]) / (dimensions[axis][1] - dimensions[axis][0])));
      for (const axis of [0, 1, 2]) {
        const shares = drawn.map((sides) => sides[axis]);
        expect(min(shares) >= 0 && min(shares) < 0.05 && max(shares) > 0.95 && max(shares) <= 1, `side ${axis} runs from ${min(shares)} to ${max(shares)} of its range`);
        expect(max(drawn.map((sides) => Math.abs(sides[axis] - sides[(axis + 1) % 3]))) > 0.8, `side ${axis} follows another`);
      }
    }],

    ['The buffers hold a bush of very many parts, and one of too many is refused', async () => {
      const { branches, leaves } = await grow({ ...SPECIES.Azalea, ...MANY }, 1);
      expectReal({ branches, leaves: leaves.slice(-1000) });
      const refusal = await grow({ ...SPECIES.Azalea, ...MANY, branches: [400, 400] }, 1).then(() => 'none', ({ message }) => message);
      expect(refusal.includes('more than this device allows'), `22 times as many leaves: ${refusal}`);
      return `${leaves.length.toLocaleString('en')} leaves and petals`;
    }],

    ['The demo\'s sliders reach every species, and it has room for many plants of each', () => expectShown(SPECIES)],
  ];
}

/** A species whose ranges are closed to their middles. */
function closed(species) {
  const whole = new Set(['stems', 'branches', 'twigs', 'leaves', 'petals']);
  return Object.fromEntries(Object.entries(species).map(([name, range]) => {
    if (name === 'dimensions') return [name, range];
    const middle = (range[0] + range[1]) / 2;
    return [name, Array(2).fill(whole.has(name) ? Math.round(middle) : middle)];
  }));
}

/** Everything about a bush as text. Its parts come in one order on every run. */
function written({ branches, leaves }) {
  return [...branches, ...leaves].map((part) => Object.values(part).join(' ')).join('\n');
}

/** Everything about a bush as numbers, after undoing what was done to its
 *  points, directions and lengths. */
function measured({ branches, leaves }, { point = (p) => p, direction = (d) => d, length = (x) => x } = {}) {
  return [
    ...branches.map((b) => [...point(b.start), ...point(b.bend), ...point(b.end), length(b.startRadius), length(b.endRadius)]),
    ...leaves.map((l) => [...point(l.base), ...direction(l.axis), ...direction(l.normal), length(l.length), l.openness]),
  ].flat();
}
