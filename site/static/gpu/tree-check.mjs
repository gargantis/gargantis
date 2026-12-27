// What must hold for every tree that tree.wgsl grows, checked on the GPU at
// hand. check.html runs these. A check throws when it fails and may return a
// line about what it measured.

import { COUNTS, COUNT_VARIATION, FORM, SPECIES, TreeGrower, VARIATION, largest } from './tree.mjs';

const UPRIGHT = [0, 0, 0, 1];
const VARIATIONS = [COUNT_VARIATION, ...VARIATION].map(({ name }) => name);

export async function createChecks(device) {
  const source = await (await fetch(new URL('tree.wgsl', import.meta.url))).text();
  const grower = await TreeGrower.create(device, source);

  /** Grow one tree and read it back, its parts in an order that does not depend
   *  on which of them the GPU finished first. */
  async function grow(species, seed, { position = [0, 0, 0], orientation = UPRIGHT, dimensions = species.dimensions } = {}) {
    grower.grow([{ position, orientation, dimensions, seed }], species);
    const counts = await grower.counts();
    const read = async (name, fields) => {
      const floats = new Float32Array(await grower.read(name, Math.max(counts[name], 1) * 48));
      return Array.from({ length: counts[name] }, (_, i) => {
        const f = floats.subarray(i * 12, i * 12 + 12);
        const [a, b, c] = [0, 4, 8].map((at) => [f[at], f[at + 1], f[at + 2]]);
        return fields(a, f[3], b, f[7], c, f[11]);
      });
    };
    return {
      branches: await read('branches', (start, startRadius, bend, endRadius, end, tint) => ({ start, startRadius, bend, endRadius, end, tint })),
      leaves: await read('leaves', (base, length, axis, openness, normal, tint) => ({ base, length, axis, openness, normal, tint })),
    };
  }

  const still = (species, varied = {}) => ({ ...species, ...Object.fromEntries(VARIATIONS.map((name) => [name, 0])), ...varied });

  return [
    ['The same seed grows the same tree', async () => {
      for (const species of Object.values(SPECIES)) {
        const [one, two] = [await grow(species, 7), await grow(species, 7)];
        same(shape(one), shape(two), 'the two trees');
      }
    }],

    ['Every seed grows its own tree', async () => {
      const seen = new Set();
      for (let seed = 0; seed < 100; seed++) seen.add(shape(await grow(SPECIES.Oak, seed)));
      expect(seen.size === 100, `100 seeds grew only ${seen.size} different trees`);
    }],

    ['With no variation, every seed grows the same tree', async () => {
      for (const species of Object.values(SPECIES)) {
        const calm = still(species);
        const first = shape(await grow(calm, 1));
        for (const seed of [2, 3, 0xffffffff]) same(first, shape(await grow(calm, seed)), `seeds 1 and ${seed}`);
      }
    }],

    ['Each variation changes what it names and nothing else', async () => {
      const calm = still(SPECIES.Oak);
      const before = await grow(calm, 5);
      const numbers = ({ branches, leaves }) => `${branches.length} ${leaves.length}`;
      const only = async (name) => grow(still(SPECIES.Oak, { [name]: 1 }), 5);
      const lengths = ({ leaves }) => list(leaves, (leaf) => [leaf.length]);
      const poses = ({ leaves }) => list(leaves, (leaf) => [...leaf.base, ...leaf.axis, ...leaf.normal]);
      const branches = (tree) => list(tree.branches, branchShape);
      const boughs = (tree) => tree.branches.filter((b) => onTrunk(tree, b) < 1e-3);
      const headings = (tree) => list(boughs(tree), ({ start, end }) => [...start, ...unit(subtract(end, start))].map((x) => Math.round(x * 1e3)));

      const count = await only('vary_branch_count');
      differ(numbers(before), numbers(count), 'branch count: the numbers');
      const place = await only('vary_branch_place');
      same(numbers(before), numbers(place), 'branch places: the numbers');
      differ(headings(before), headings(place), 'branch places: where boughs start and head');
      const size = await only('vary_branch_size');
      same(numbers(before), numbers(size), 'branch sizes: the numbers');
      same(headings(before), headings(size), 'branch sizes: where boughs start and head');
      differ(branches(before), branches(size), 'branch sizes: the branches');
      const leafSize = await only('vary_leaf_size');
      same(branches(before), branches(leafSize), 'leaf sizes: the branches');
      same(poses(before), poses(leafSize), 'leaf sizes: the poses');
      differ(lengths(before), lengths(leafSize), 'leaf sizes: the lengths');
      const pose = await only('vary_leaf_pose');
      same(branches(before), branches(pose), 'leaf poses: the branches');
      same(lengths(before), lengths(pose), 'leaf poses: the lengths');
      differ(poses(before), poses(pose), 'leaf poses: the poses');
    }],

    ['No branch or leaf leaves its box, whatever the species, dimensions and seed', async () => {
      const random = generator(1);
      let parts = 0;
      for (let i = 0; i < 250; i++) {
        const species = randomSpecies(random);
        const dimensions = [0, 0, 0].map(() => 1 + 19 * random());
        const { branches, leaves } = await grow(species, Math.floor(random() * 2 ** 32), { dimensions });
        const slack = 1e-5 * Math.max(...dimensions);
        const inside = ([x, y, z], away, floor = away) =>
          Math.abs(x) + away <= dimensions[0] / 2 + slack && Math.abs(z) + away <= dimensions[2] / 2 + slack &&
          y - floor >= -slack && y + away <= dimensions[1] + slack;
        for (const { start, bend, end, startRadius } of branches) {
          const trunk = start.every((x) => x === 0);
          expect(inside(start, startRadius, trunk ? 0 : startRadius) && inside(bend, startRadius) && inside(end, startRadius),
            `tree ${i}: the branch from ${start} by ${bend} to ${end}, ${startRadius} thick, leaves a box of ${dimensions}`);
        }
        for (const { base, length } of leaves) {
          expect(inside(base, length), `tree ${i}: the leaf at ${base}, ${length} long, leaves a box of ${dimensions}`);
        }
        parts += branches.length + leaves.length;
      }
      return `${parts.toLocaleString('en')} parts of 250 random trees`;
    }],

    ['Every part is a real one: finite, of some size, a leaf square to its normal', async () => {
      const random = generator(2);
      for (let i = 0; i < 60; i++) {
        const { branches, leaves } = await grow(randomSpecies(random), i, { dimensions: [0, 0, 0].map(() => 1 + 19 * random()) });
        for (const branch of branches) {
          expect(branchShape(branch).every(Number.isFinite) && branch.startRadius > 0, `tree ${i}: branch ${JSON.stringify(branch)}`);
        }
        for (const leaf of leaves) {
          const { length, axis, normal, openness, tint } = leaf;
          expect(leafShape(leaf).every(Number.isFinite) && length > 0 && openness >= 0 && openness <= 1 && tint >= 0 && tint < 1 &&
            Math.abs(Math.hypot(...axis) - 1) < 1e-3 && Math.abs(Math.hypot(...normal) - 1) < 1e-3 && Math.abs(dot(axis, normal)) < 1e-3,
          `tree ${i}: leaf ${JSON.stringify(leaf)}`);
        }
      }
    }],

    ['A tree fills most of its box', async () => {
      const lines = [];
      for (const [name, species] of Object.entries(SPECIES)) {
        const filled = [0, 0, 0];
        for (let seed = 1; seed <= 10; seed++) {
          const { leaves } = await grow(species, seed);
          for (const axis of [0, 1, 2]) {
            const reach = leaves.map(({ base }) => base[axis]);
            filled[axis] += (axis === 1 ? max(reach) : max(reach) - min(reach)) / species.dimensions[axis] / 10;
          }
        }
        lines.push(`${name} ${filled.map((x) => `${Math.round(100 * x)}%`).join(' × ')}`);
        expect(filled.every((x) => x > 0.7), `the ${name} fills only ${filled.map((x) => x.toFixed(2))} of its width, height and depth`);
      }
      return lines.join(', ');
    }],

    ['Boughs start on the trunk, twigs on their bough, leaves on a twig', async () => {
      for (const species of Object.values(SPECIES)) {
        const tree = await grow({ ...species, boughs: 8, twigs: 5, leaves: 4 }, 3);
        const trunk = tree.branches.find(({ start }) => start.every((x) => x === 0));
        const twigs = [];
        let bough;
        for (const branch of tree.branches) {
          if (branch === trunk) continue;
          if (onTrunk(tree, branch) < 1e-3) bough = branch;
          else {
            expect(bough && distanceToCurve(branch.start, bough) < 1e-3, `a twig starts at ${branch.start}, off its bough`);
            twigs.push(branch);
          }
        }
        expect(twigs.length > 0 && tree.leaves.length === twigs.length * 4, `${twigs.length} twigs have ${tree.leaves.length} leaves`);
        for (const { base } of tree.leaves) {
          expect(min(twigs.map((twig) => distanceToCurve(base, twig))) < 1e-3, `a leaf starts at ${base}, off every twig`);
        }
      }
    }],

    ['Position and orientation move a tree and change nothing else', async () => {
      const orientation = unit([0.3, -0.5, 0.2, 0.7]);
      const position = [12, -3, 40];
      const [x, y, z, w] = orientation;
      const back = (p) => rotated(subtract(p, position), [-x, -y, -z, w]);
      const here = await grow(SPECIES.Acacia, 11);
      const there = await grow(SPECIES.Acacia, 11, { position, orientation });
      expect(here.leaves.length === there.leaves.length && here.branches.length === there.branches.length, 'the numbers differ');
      const tips = (branches, home) => branches.map(({ end, tint }) => [tint, ...home(end)]).sort((a, b) => a[0] - b[0]);
      const [a, b] = [tips(here.branches, (p) => p), tips(there.branches, back)];
      const furthest = max(a.map((tip, i) => Math.hypot(...subtract(tip, b[i]))));
      expect(furthest < 1e-3, `a branch ends ${furthest} m from where it should`);
      return `at most ${(1000 * furthest).toFixed(3)} mm off`;
    }],

    ['Twice the dimensions grow the same tree, twice the size', async () => {
      const small = await grow(SPECIES.Willow, 4);
      const large = await grow(SPECIES.Willow, 4, { dimensions: SPECIES.Willow.dimensions.map((x) => 2 * x) });
      const measure = ({ branches, leaves }, by) => [
        ...branches.map((b) => [b.tint, ...branchShape(b).map((x) => x / by)]),
        ...leaves.map((l) => [l.tint, l.length / by, ...l.base.map((x) => x / by)]),
      ].sort((a, b) => a[0] - b[0] || a[1] - b[1]);
      const [a, b] = [measure(small, 1), measure(large, 2)];
      expect(a.length === b.length, 'the numbers differ');
      const off = max(a.map((part, i) => max(part.map((x, j) => Math.abs(x - b[i][j])))));
      expect(off < 1e-3, `a part is ${off} m from where it should be`);
    }],

    ['The numbers of branches keep to their range and use all of it', async () => {
      const species = { ...SPECIES.Oak, boughs: 20, twigs: 0, leaves: 0, vary_branch_count: 0.5 };
      const boughs = [];
      for (let seed = 0; seed < 200; seed++) boughs.push((await grow(species, seed)).branches.length - 1);
      expect(min(boughs) === 15 && max(boughs) === 25, `from ${min(boughs)} to ${max(boughs)} boughs, not from 15 to 25`);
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
      const numbers = [];
      for (const species of Object.values(SPECIES)) {
        let total = 0;
        for (let seed = 1; seed <= 20; seed++) total += (await grow(species, seed * 0x01234567 >>> 0)).branches.length;
        numbers.push(total);
      }
      expect(numbers.join(' ') === EXPECTED_BRANCHES, `20 trees of each species have ${numbers.join(', ')} branches`);
    }],
  ];
}

/** Counted once on Chromium's software GPU. Only integers decide them, so every
 *  other GPU must agree. */
const EXPECTED_BRANCHES = '13838 24338 13718 14221 14221';

// Shapes as text, without the tints, which are the seed's whatever the variation.

function branchShape({ start, startRadius, bend, endRadius, end }) {
  return [...start, startRadius, ...bend, endRadius, ...end];
}

function leafShape({ base, length, axis, openness, normal }) {
  return [...base, length, ...axis, openness, ...normal];
}

function list(parts, describe) {
  return parts.map((part) => describe(part).join(' ')).sort().join('\n');
}

function shape({ branches, leaves }) {
  return `${list(branches, branchShape)}\n${list(leaves, leafShape)}`;
}

function same(a, b, what) {
  expect(a === b, `${what} differ`);
}

function differ(a, b, what) {
  expect(a !== b, `${what} stay the same`);
}

function expect(holds, otherwise) {
  if (!holds) throw new Error(otherwise);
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

/** How far a branch starts from the trunk, whose height grows evenly along it. */
function onTrunk({ branches }, { start }) {
  const trunk = branches.find((branch) => branch.start.every((x) => x === 0));
  const t = Math.min(Math.max(start[1] / trunk.end[1], 0), 1);
  return Math.hypot(...subtract(start, pointOn(trunk, t)));
}

function distanceToCurve(point, curve) {
  const away = (t) => Math.hypot(...subtract(point, pointOn(curve, t)));
  let best = 0;
  for (let i = 1; i <= 64; i++) if (away(i / 64) < away(best)) best = i / 64;
  for (let step = 1 / 128; step > 1e-7; step /= 2) {
    for (const t of [best - step, best + step]) if (t >= 0 && t <= 1 && away(t) < away(best)) best = t;
  }
  return away(best);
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
