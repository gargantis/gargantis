// What the checks of every plant share: growing one and reading it back, saying
// what must hold, geometry and random numbers.

import { TRAITS } from './bush.mjs';
import { MOST_PLANTS, fits, metres } from './plant-demo.mjs';

/** Grows plants for the checks. Reading back from a GPU is mostly waiting, so a
 *  few grow side by side, each in the buffers of a grower of its own. */
export async function createGarden(device, Grower) {
  const first = await Grower.create(device);
  const idle = [first, ...upTo(7, () => new Grower(device, first.pipeline))];
  const waiting = [];

  /** Grow plants together and read their parts back, in the order of the buffers. */
  return async function grow(plants, species) {
    const grower = idle.pop() ?? await new Promise((resolve) => { waiting.push(resolve); });
    try {
      grower.grow(plants, species);
      const counts = grower.total;
      const [branches, leaves] = await Promise.all(['branches', 'leaves'].map((name) => grower.read(name, Math.max(counts[name], 1) * 48)));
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
  };
}

export const UPRIGHT = [0, 0, 0, 1];

/** Fail unless a leaf or a branch is a real one: finite, of some size, a leaf
 *  square to its normal. */
export function expectReal({ branches, leaves }) {
  const isOne = (v) => Math.abs(Math.hypot(...v) - 1) < 1e-3;
  for (const branch of branches) {
    expect(Object.values(branch).flat().every(Number.isFinite) && branch.startRadius > 0, `not a branch: ${JSON.stringify(branch)}`);
  }
  for (const leaf of leaves) {
    const { length, axis, normal, openness, tint } = leaf;
    expect(Object.values(leaf).flat().every(Number.isFinite) && length > 0 && isOne(axis) && isOne(normal) && Math.abs(dot(axis, normal)) < 1e-3 &&
      openness >= 0 && openness <= 1 && tint >= 0 && tint < 1, `not a leaf: ${JSON.stringify(leaf)}`);
  }
}

/** Fail unless every branch and leaf stays in a box of these dimensions. Only
 *  what stands on the ground may reach down to it. */
export function expectInside({ branches, leaves }, dimensions, stands) {
  const slack = 1e-5 * Math.max(...dimensions);
  const inside = ([x, y, z], away, floor = away) =>
    Math.abs(x) + away <= dimensions[0] / 2 + slack && Math.abs(z) + away <= dimensions[2] / 2 + slack &&
    y - floor >= -slack && y + away <= dimensions[1] + slack;
  branches.forEach((branch, i) => {
    const { start, bend, end, startRadius } = branch;
    expect(inside(start, startRadius, stands(branch, i) ? 0 : startRadius) && inside(bend, startRadius) && inside(end, startRadius),
      `the branch from ${start} by ${bend} to ${end}, ${startRadius} thick, leaves a box of ${dimensions}`);
  });
  for (const { base, length } of leaves) {
    expect(inside(base, length), `the leaf at ${base}, ${length} long, leaves a box of ${dimensions}`);
  }
}

/** Fail unless the demo's sliders reach all that these species set, and it has
 *  room for as many plants of each as can be asked for. */
export function expectShown(table) {
  const sides = metres(table);
  for (const [name, species] of Object.entries(table)) {
    const reaches = (what, [low, high], { least, most }) =>
      expect(least <= low && low <= high && high <= most, `${name} has ${what} from ${low} to ${high}, but its slider goes from ${least} to ${most}`);
    for (const trait of TRAITS) reaches(trait.name, species[trait.name], trait);
    for (const range of species.dimensions) reaches('a dimension', range, sides);
    expect(fits(MOST_PLANTS, species), `there is no room for ${MOST_PLANTS} plants of ${name}`);
  }
}

/** What share of its box the leaves of some plants reach across, on average,
 *  along each axis. */
export function filled(plants, dimensions) {
  return [0, 1, 2].map((axis) => plants.reduce((sum, { leaves }) => {
    const reach = leaves.map(({ base }) => base[axis]);
    return sum + (axis === 1 ? max(reach) : max(reach) - min(reach)) / dimensions[axis] / plants.length;
  }, 0));
}

/** By how much two lists of numbers differ, one by one, or Infinity if one list is longer. */
export function differences(a, b) {
  return a.length === b.length ? a.map((x, i) => Math.abs(x - b[i])) : [Infinity];
}

export function expect(holds, otherwise) {
  if (!holds) throw new Error(otherwise);
}

export function all(items, act) {
  return Promise.all(items.map((item) => act(item)));
}

export function upTo(count, make) {
  return Array.from({ length: count }, (_, i) => make(i));
}

// Geometry.

export function subtract(a, b) { return a.map((x, i) => x - b[i]); }
export function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
export function unit(a) { const size = Math.hypot(...a); return a.map((x) => x / size); }
export function min(numbers) { return numbers.reduce((a, b) => Math.min(a, b), Infinity); }
export function max(numbers) { return numbers.reduce((a, b) => Math.max(a, b), -Infinity); }

export function rotated([x, y, z], [qx, qy, qz, qw]) {
  const [tx, ty, tz] = [2 * (qy * z - qz * y), 2 * (qz * x - qx * z), 2 * (qx * y - qy * x)];
  return [x + qw * tx + qy * tz - qz * ty, y + qw * ty + qz * tx - qx * tz, z + qw * tz + qx * ty - qy * tx];
}

export function pointOn({ start, bend, end }, t) {
  return start.map((s, i) => (1 - t) ** 2 * s + 2 * t * (1 - t) * bend[i] + t ** 2 * end[i]);
}

/** How far a point is from a branch, and what share of the way along it that is. */
export function nearest(point, branch) {
  const away = (t) => Math.hypot(...subtract(point, pointOn(branch, t)));
  let share = 0;
  for (let i = 1; i <= 64; i++) if (away(i / 64) < away(share)) share = i / 64;
  for (let step = 1 / 128; step > 1e-7; step /= 2) {
    for (const t of [share - step, share + step]) if (t >= 0 && t <= 1 && away(t) < away(share)) share = t;
  }
  return { share, away: away(share) };
}

// Random numbers for the checks, the same on every run (mulberry32).

export function generator(seed) {
  let state = seed;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 2 ** 32;
  };
}

/** The dimensions in the middle of what a species allows. */
export function middling({ dimensions }) {
  return dimensions.map(([least, most]) => (least + most) / 2);
}

export function randomDimensions(random) {
  return upTo(3, () => 1 + 19 * random());
}

/** A species from anywhere that the sliders reach, but with these numbers at
 *  most, to stay quick. A third of its ends are at a slider's end. */
export function randomSpecies(random, numbers) {
  return Object.fromEntries(TRAITS.map(({ name, least, most, step }) => {
    const reach = numbers[name] ?? most;
    const ends = upTo(2, () => least + (random() < 1 / 3 ? Math.round(random()) : random()) * (reach - least));
    return [name, (step === 1 ? ends.map(Math.round) : ends).sort((a, b) => a - b)];
  }));
}
