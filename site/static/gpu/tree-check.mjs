// What must hold for every tree that tree.wgsl grows, checked on the GPU at
// hand. check.html runs these, all at once. A check throws when it fails and may
// return a line about what it measured.

import { COUNTS, COUNT_VARIATION, FORM, SPECIES, TreeGrower, VARIATION, largest } from './tree.mjs';

const UPRIGHT = [0, 0, 0, 1];
const SAPLING = { ...SPECIES.Oak, boughs: 12, twigs: 6, leaves: 4 };
const VARIATIONS = [COUNT_VARIATION, ...VARIATION].map(({ name }) => name);

/** Counted once on Chromium's software GPU. Only integers decide them, so every
 *  other GPU must agree. */
const EXPECTED_BRANCHES = '13838 24338 13718 14221 14221';

export async function createChecks(device) {
  // Reading back from a GPU is mostly waiting, so a few trees grow side by side,
  // each in the buffers of a grower of its own.
  const source = await (await fetch(new URL('tree.wgsl', import.meta.url))).text();
  const first = await TreeGrower.create(device, source);
  const idle = [first, ...upTo(7, () => new TreeGrower(device, first.pipeline))];
  const waiting = [];

  /** Grow one tree and read it back. */
  async function grow(species, seed, { position = [0, 0, 0], orientation = UPRIGHT, dimensions = species.dimensions } = {}) {
    const grower = idle.pop() ?? await new Promise((resolve) => { waiting.push(resolve); });
    try {
      grower.grow([{ position, orientation, dimensions, seed }], species);
      const most = largest(species);
      const [counts, branches, leaves] = await Promise.all([
        grower.counts(), ...['branches', 'leaves'].map((name) => grower.read(name, Math.max(most[name], 1) * 48)),
      ]);
      const parts = (data, count, name) => upTo(count, (i) => {
        const f = new Float32Array(data, i * 48, 12);
        const [a, b, c] = [0, 4, 8].map((at) => [f[at], f[at + 1], f[at + 2]]);
        return name(a, f[3], b, f[7], c, f[11]);
      });
      return {
        branches: parts(branches, counts.branches, (start, startRadius, bend, endRadius, end, tint) => ({ start, startRadius, bend, endRadius, end, tint })),
        leaves: parts(leaves, counts.leaves, (base, length, axis, openness, normal, tint) => ({ base, length, axis, openness, normal, tint })),
      };
    } finally {
      if (waiting.length) waiting.shift()(grower);
      else idle.push(grower);
    }
  }

  return [
    ['The same seed grows the same tree', async () => {
      await all(Object.values(SPECIES), async (species) => {
        const [one, two] = await all([7, 7], async (seed) => written(await grow(species, seed)));
        expect(one === two, 'two trees from one seed differ');
      });
    }],

    ['Every seed grows its own tree', async () => {
      const seeds = [0xffffffff, ...upTo(99, (i) => i)];
      const different = new Set(await all(seeds, async (seed) => written(await grow(SAPLING, seed)))).size;
      expect(different === seeds.length, `${seeds.length} seeds grew only ${different} different trees`);
    }],

    ['With no variation, every seed grows the same tree', async () => {
      await all(Object.values(SPECIES), async (species) => {
        const [one, ...others] = await all([1, 2, 0xffffffff], async (seed) => written(await grow(varied(species), seed)));
        expect(others.every((other) => other === one), 'trees from two seeds differ');
      });
    }],

    ['Each variation changes what it names, on boughs, twigs and leaves alike, and leaves the rest', async () => {
      const numbers = ['number of boughs', 'numbers of twigs'];
      const branches = [...numbers, 'places of boughs', 'places of twigs', 'sizes of boughs', 'sizes of twigs'];
      const poses = ['places of leaves', 'angles of leaves', 'twists of leaves'];
      const promised = {
        vary_branch_count: { changes: numbers, leaves: [] },
        vary_branch_place: { changes: ['places of boughs', 'places of twigs'], leaves: numbers },
        vary_branch_size: { changes: ['sizes of boughs', 'sizes of twigs'], leaves: [...numbers, 'places of boughs', 'places of twigs'] },
        vary_leaf_size: { changes: ['sizes of leaves'], leaves: [...branches, ...poses] },
        vary_leaf_pose: { changes: poses, leaves: [...branches, 'sizes of leaves'] },
      };
      const before = traits(await grow(varied(SAPLING), 5));
      await all(Object.entries(promised), async ([name, { changes, leaves }]) => {
        const after = traits(await grow(varied(SAPLING, { [name]: 1 }), 5));
        for (const trait of changes) expect(apart(before[trait], after[trait]) > 0.02, `${name} does not change the ${trait}`);
        for (const trait of leaves) expect(apart(before[trait], after[trait]) < 0.002, `${name} changes the ${trait}`);
      });
    }],

    ['No branch or leaf leaves its box, whatever the species, dimensions and seed', async () => {
      const random = generator(1);
      const trees = upTo(250, () => ({ species: randomSpecies(random), dimensions: randomDimensions(random), seed: Math.floor(random() * 2 ** 32) }));
      const numbers = await all(trees, async ({ species, dimensions, seed }) => {
        const { branches, leaves } = await grow(species, seed, { dimensions });
        const slack = 1e-5 * Math.max(...dimensions);
        const inside = ([x, y, z], away, floor = away) =>
          Math.abs(x) + away <= dimensions[0] / 2 + slack && Math.abs(z) + away <= dimensions[2] / 2 + slack &&
          y - floor >= -slack && y + away <= dimensions[1] + slack;
        for (const branch of branches) {
          const { start, bend, end, startRadius } = branch;
          expect(inside(start, startRadius, isTrunk(branch) ? 0 : startRadius) && inside(bend, startRadius) && inside(end, startRadius),
            `the branch from ${start} by ${bend} to ${end}, ${startRadius} thick, leaves a box of ${dimensions}`);
        }
        for (const { base, length } of leaves) {
          expect(inside(base, length), `the leaf at ${base}, ${length} long, leaves a box of ${dimensions}`);
        }
        return branches.length + leaves.length;
      });
      return `${numbers.reduce((a, b) => a + b).toLocaleString('en')} parts of ${trees.length} random trees`;
    }],

    ['Every part is a real one: finite, of some size, a leaf square to its normal', async () => {
      const random = generator(2);
      const trees = upTo(60, (seed) => ({ species: randomSpecies(random), dimensions: randomDimensions(random), seed }));
      await all(trees, async ({ species, dimensions, seed }) => {
        const { branches, leaves } = await grow(species, seed, { dimensions });
        const isOne = (v) => Math.abs(Math.hypot(...v) - 1) < 1e-3;
        for (const branch of branches) {
          expect(Object.values(branch).flat().every(Number.isFinite) && branch.startRadius > 0, `not a branch: ${JSON.stringify(branch)}`);
        }
        for (const leaf of leaves) {
          const { length, axis, normal, openness, tint } = leaf;
          expect(Object.values(leaf).flat().every(Number.isFinite) && length > 0 && isOne(axis) && isOne(normal) && Math.abs(dot(axis, normal)) < 1e-3 &&
            openness >= 0 && openness <= 1 && tint >= 0 && tint < 1, `not a leaf: ${JSON.stringify(leaf)}`);
        }
      });
    }],

    ['A tree fills most of its box', async () => (await all(Object.entries(SPECIES), async ([name, species]) => {
      const trees = await all(upTo(10, (seed) => seed), (seed) => grow(species, seed));
      const filled = [0, 1, 2].map((axis) => trees.reduce((sum, { leaves }) => {
        const reach = leaves.map(({ base }) => base[axis]);
        return sum + (axis === 1 ? max(reach) : max(reach) - min(reach)) / species.dimensions[axis] / trees.length;
      }, 0));
      const shares = `${name} ${filled.map((x) => `${Math.round(100 * x)}%`).join(' × ')}`;
      expect(filled.every((x) => x > 0.7), `too little: ${shares}`);
      return shares;
    })).join(', ')],

    ['Boughs start on the trunk, twigs on their bough, leaves on a twig', async () => {
      await all(Object.values(SPECIES), async (species) => {
        const tree = await grow({ ...species, boughs: 8, twigs: 5, leaves: 4 }, 3);
        const [, boughs] = inOrder(tree);
        const twigs = boughs.flatMap((bough) => bough.twigs);
        expect(twigs.length && tree.leaves.length === 4 * twigs.length, `${boughs.length} boughs, ${twigs.length} twigs, ${tree.leaves.length} leaves`);
        for (const bough of boughs) {
          for (const { start } of bough.twigs) expect(nearest(start, bough).away < 1e-3, `a twig starts at ${start}, off its bough`);
        }
        for (const { base } of tree.leaves) expect(min(twigs.map((twig) => nearest(base, twig).away)) < 1e-3, `a leaf starts at ${base}, off every twig`);
      });
    }],

    ['Position and orientation move a tree and change nothing else', async () => {
      const position = [12, -3, 40];
      const orientation = unit([0.3, -0.5, 0.2, 0.7]);
      const turnedBack = (v) => rotated(v, [...orientation.slice(0, 3).map((x) => -x), orientation[3]]);
      const here = await grow(SPECIES.Acacia, 11);
      const there = await grow(SPECIES.Acacia, 11, { position, orientation });
      const off = apart(numbers(here), numbers(there, { point: (p) => turnedBack(subtract(p, position)), direction: turnedBack }));
      expect(off < 1e-3, `a part is ${off} m from where it should be`);
      return `at most ${(1000 * off).toFixed(3)} mm off`;
    }],

    ['Twice the dimensions grow the same tree, twice the size', async () => {
      const small = await grow(SPECIES.Willow, 4);
      const large = await grow(SPECIES.Willow, 4, { dimensions: SPECIES.Willow.dimensions.map((x) => 2 * x) });
      const off = apart(numbers(small), numbers(large, { point: (p) => p.map((x) => x / 2), length: (x) => x / 2 }));
      expect(off < 1e-3, `a part is ${off} m from where it should be`);
    }],

    ['The numbers of branches keep to their range and use all of it', async () => {
      const species = { ...SPECIES.Oak, boughs: 20, twigs: 8, leaves: 0, vary_branch_count: 0.5 };
      const trees = await all(upTo(200, (seed) => seed), async (seed) => inOrder(await grow(species, seed))[1]);
      const between = (numbers) => `${min(numbers)} to ${max(numbers)}`;
      const [boughs, twigs] = [between(trees.map(({ length }) => length)), between(trees.flat().map((bough) => bough.twigs.length))];
      expect(boughs === '15 to 25' && twigs === '6 to 10', `${boughs} boughs with ${twigs} twigs, not 15 to 25 with 6 to 10`);
    }],

    ['The buffers hold the largest species, within every GPU\'s limits', async () => {
      const species = { ...SPECIES.Oak, ...Object.fromEntries(COUNTS.map(({ name, most }) => [name, most])), vary_branch_count: 1 };
      const most = largest(species);
      expect(25 * most.leaves * 48 <= 2 ** 27, `25 trees need ${25 * most.leaves * 48} bytes of leaves`);
      const { branches, leaves } = await grow(species, 1);
      expect(branches.length <= most.branches && leaves.length <= most.leaves, 'a tree outgrew its room');
      return `up to ${most.leaves.toLocaleString('en')} leaves a tree`;
    }],

    ['Every GPU picks the same numbers', async () => {
      const seeds = upTo(20, (i) => ((i + 1) * 0x01234567) >>> 0);
      const totals = await all(Object.values(SPECIES), async (species) =>
        (await all(seeds, async (seed) => (await grow(species, seed)).branches.length)).reduce((a, b) => a + b));
      expect(totals.join(' ') === EXPECTED_BRANCHES, `20 trees of each species have ${totals.join(', ')} branches`);
    }],
  ];
}

/** A species with these variations and no others. */
function varied(species, variations = {}) {
  return { ...species, ...Object.fromEntries(VARIATIONS.map((name) => [name, 0])), ...variations };
}

// Trees as they are read back: in whatever order the GPU finished their parts,
// but every bough has its twigs behind it. A part's tint comes from the seed
// alone, so it tells which part of one tree is which part of another.

function isTrunk({ start }) {
  return start.every((x) => x === 0);
}

/** The trunk, and the boughs in the order of their tints, each with its twigs.
 *  A bough is what starts on the trunk, whose height grows evenly along it. */
function inOrder({ branches }) {
  const trunk = branches.find(isTrunk);
  const boughs = [];
  for (const branch of branches) {
    if (branch === trunk) continue;
    const onTrunk = pointOn(trunk, branch.start[1] / trunk.end[1]);
    if (Math.hypot(...subtract(branch.start, onTrunk)) < 1e-3) boughs.push({ ...branch, twigs: [] });
    else {
      expect(boughs.length, `the first bough starts at ${branch.start}, off the trunk`);
      boughs.at(-1).twigs.push(branch);
    }
  }
  return [trunk, boughs.sort((a, b) => a.tint - b.tint)];
}

/** What a seed may vary, as numbers: a twig's against its bough. */
function traits(tree) {
  const [trunk, boughs] = inOrder(tree);
  const leaves = tree.leaves.toSorted((a, b) => a.tint - b.tint);
  const ofBoughs = (measure) => boughs.flatMap(measure);
  const ofTwigs = (measure) => boughs.flatMap((bough) => bough.twigs.flatMap((twig) => measure(twig, bough, nearest(twig.start, bough).share)));
  return {
    'number of boughs': [boughs.length],
    'numbers of twigs': ofBoughs(({ twigs }) => twigs.length),
    'places of boughs': ofBoughs(({ start, end }) => [...start, ...unit(subtract(end, start))]),
    'places of twigs': ofTwigs(({ start, bend }, bough, share) => [share, dot(unit(subtract(bend, start)), directionAt(bough, share))]),
    'sizes of boughs': ofBoughs(({ start, end, startRadius }) => [Math.hypot(...subtract(end, start)), startRadius / trunk.startRadius]),
    'sizes of twigs': ofTwigs(({ startRadius }, bough, share) => startRadius / (bough.startRadius + share * (bough.endRadius - bough.startRadius))),
    'places of leaves': leaves.flatMap(({ base }) => base),
    'angles of leaves': leaves.flatMap(({ axis }) => axis),
    'twists of leaves': leaves.flatMap(({ normal }) => normal),
    'sizes of leaves': leaves.map(({ length }) => 100 * length),  // cm, to weigh as much as the rest
  };
}

/** Everything about a tree as numbers, after undoing what was done to its
 *  points, directions and lengths. */
function numbers({ branches, leaves }, { point = (p) => p, direction = (d) => d, length = (x) => x } = {}) {
  return [
    ...branches.map((b) => [b.tint, ...point(b.start), ...point(b.bend), ...point(b.end), length(b.startRadius), length(b.endRadius)]),
    ...leaves.map((l) => [l.tint, ...point(l.base), ...direction(l.axis), ...direction(l.normal), length(l.length), l.openness]),
  ].sort((a, b) => a.length - b.length || a[0] - b[0] || a[1] - b[1]).flat();
}

/** Everything about a tree as text, but the tints, which every seed has its own of. */
function written({ branches, leaves }) {
  return [...branches, ...leaves].map(({ tint, ...part }) => Object.values(part).join(' ')).sort().join('\n');
}

/** The most by which two lists of numbers differ, or Infinity if one is longer. */
function apart(a, b) {
  return a.length === b.length ? max(a.map((x, i) => Math.abs(x - b[i]))) : Infinity;
}

function expect(holds, otherwise) {
  if (!holds) throw new Error(otherwise);
}

function all(items, act) {
  return Promise.all(items.map((item) => act(item)));
}

function upTo(count, make) {
  return Array.from({ length: count }, (_, i) => make(i));
}

// Geometry.

function subtract(a, b) { return a.map((x, i) => x - b[i]); }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function unit(a) { const size = Math.hypot(...a); return a.map((x) => x / size); }
function min(numbers) { return numbers.reduce((a, b) => Math.min(a, b), Infinity); }
function max(numbers) { return numbers.reduce((a, b) => Math.max(a, b), -Infinity); }

function rotated([x, y, z], [qx, qy, qz, qw]) {
  const [tx, ty, tz] = [2 * (qy * z - qz * y), 2 * (qz * x - qx * z), 2 * (qx * y - qy * x)];
  return [x + qw * tx + qy * tz - qz * ty, y + qw * ty + qz * tx - qx * tz, z + qw * tz + qx * ty - qy * tx];
}

function pointOn({ start, bend, end }, t) {
  return start.map((s, i) => (1 - t) ** 2 * s + 2 * t * (1 - t) * bend[i] + t ** 2 * end[i]);
}

function directionAt({ start, bend, end }, t) {
  return unit(start.map((s, i) => (1 - t) * (bend[i] - s) + t * (end[i] - bend[i])));
}

/** How far a point is from a branch, and what share of the way along it that is. */
function nearest(point, branch) {
  const away = (t) => Math.hypot(...subtract(point, pointOn(branch, t)));
  let share = 0;
  for (let i = 1; i <= 64; i++) if (away(i / 64) < away(share)) share = i / 64;
  for (let step = 1 / 128; step > 1e-7; step /= 2) {
    for (const t of [share - step, share + step]) if (t >= 0 && t <= 1 && away(t) < away(share)) share = t;
  }
  return { share, away: away(share) };
}

// Random numbers for the checks, the same on every run (mulberry32).

function generator(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

function randomDimensions(random) {
  return upTo(3, () => 1 + 19 * random());
}

/** A species from anywhere the sliders reach, a third of its settings at an end. */
function randomSpecies(random) {
  const from = ({ least = 0, most = 1 }) => {
    const at = random() < 1 / 3 ? Math.round(random()) : random();
    return least + at * (most - least);
  };
  const species = { bark: '#808080', foliage: '#808080' };
  for (const field of COUNTS) species[field.name] = Math.round(from({ ...field, most: field.most / 2 }));
  for (const field of [...FORM, COUNT_VARIATION, ...VARIATION]) species[field.name] = from(field);
  return species;
}
