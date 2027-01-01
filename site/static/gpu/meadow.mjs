// What a meadow, a bank or a forest floor is made of. Flowers are small bushes,
// which bush.wgsl grows. Grass, reeds and ferns are tufts: blades from one foot,
// which tuft.wgsl grows.

import { complete, numbers } from './bush.mjs';
import { Grower, LEAF_BYTES } from './plant.mjs';

/** Rough likenesses. The dimensions are in metres: width, height and depth. */
export const TUFTS = complete({
  Grass: {
    dimensions: [[0.6, 1], [0.25, 0.55], [0.6, 1]],
    leaves: [48, 64], leaf_angle: [42, 62], leaf_width: [0.022, 0.034], leaf_curl: [40, 80],
    leaf_hue: [116, 127], leaf_chroma: [0.09, 0.125], leaf_light: [0.52, 0.62],
  },
  'Dry grass': {
    dimensions: [[0.5, 0.9], [0.3, 0.7], [0.5, 0.9]],
    leaves: [40, 56], leaf_angle: [34, 52], leaf_width: [0.018, 0.028], leaf_curl: [30, 70],
    leaf_hue: [88, 104], leaf_chroma: [0.06, 0.09], leaf_light: [0.66, 0.76],
  },
  Reeds: {
    dimensions: [[0.6, 1], [1.2, 2.2], [0.6, 1]],
    leaves: [30, 42], leaf_angle: [12, 22], leaf_width: [0.014, 0.022], leaf_curl: [10, 40],
    leaf_hue: [112, 126], leaf_chroma: [0.07, 0.1], leaf_light: [0.56, 0.66],
  },
  Fern: {
    dimensions: [[0.8, 1.4], [0.4, 0.8], [0.8, 1.4]],
    leaves: [14, 22], leaf_angle: [50, 66], leaf_width: [0.2, 0.28], leaf_curl: [60, 95],
    leaf_hue: [126, 136], leaf_chroma: [0.1, 0.13], leaf_light: [0.5, 0.58],
  },
}, { stems: 1, branches: 0, twigs: 0, wild: [0.35, 0.55], leaf_widest: 0.35 });  // numbers() then counts one tip

export const FLOWERS = complete({
  Daisy: {
    dimensions: [[0.3, 0.5], [0.35, 0.6], [0.3, 0.5]],
    flower_size: [0.1, 0.12], petals: [10, 12], flower_hue: 90, flower_chroma: [0, 0.015], flower_light: [0.94, 0.99],
  },
  Buttercup: {
    dimensions: [[0.3, 0.5], [0.35, 0.65], [0.3, 0.5]],
    flower_size: [0.08, 0.1], flower_hue: [92, 104], flower_chroma: [0.17, 0.2], flower_light: [0.84, 0.9],
  },
  Poppy: {
    dimensions: [[0.3, 0.55], [0.4, 0.75], [0.3, 0.55]],
    flower_size: [0.1, 0.12], petals: [4, 5], flower_hue: [26, 34], flower_chroma: [0.2, 0.24], flower_light: [0.58, 0.66],
  },
  Bluebell: {
    dimensions: [[0.25, 0.45], [0.25, 0.45], [0.25, 0.45]],
    flower_size: [0.09, 0.12], petals: 6, flower_hue: [276, 292], flower_chroma: [0.13, 0.17], flower_light: [0.5, 0.62],
  },
}, {
  stems: [10, 18], branches: 0, twigs: 0, arch: [0, 0.4], thickness: 0.006, bark_hue: 125, bark_chroma: 0.08,
  leaves: [4, 6], leaf_length: 0.15, leaf_width: [0.12, 0.2], leaf_angle: [30, 50], bloom: [0.8, 1],
  leaf_hue: [120, 132], leaf_chroma: [0.09, 0.12], leaf_light: [0.5, 0.6],
});

/** Grows tufts, all of one species in one call. After grow(), its buffer of leaves
 *  holds their blades, tuft by tuft. */
export class TuftGrower extends Grower {
  static shader = new URL('./tuft.wgsl', import.meta.url);

  grow(tufts, species) {
    const { device, buffers } = this;
    let total = 0;
    const rooms = tufts.map(({ seed }) => {
      const first = total;
      total += numbers(species, seed).leaves;
      return first;
    });
    const packed = new Float32Array(6);
    new Uint32Array(packed.buffer).set(species.leaves);
    packed.set([...species.leaf_angle, ...species.wild], 2);
    this.fit('species', packed.byteLength, GPUBufferUsage.UNIFORM);
    this.fit('rooms', 4 * rooms.length);
    this.fit('leaves', total * LEAF_BYTES);
    device.queue.writeBuffer(buffers.species, 0, packed);
    device.queue.writeBuffer(buffers.rooms, 0, new Uint32Array(rooms));
    this.dispatch(tufts, ['species', 'plants', 'rooms', 'leaves'], tufts.length * species.leaves[1]);
  }
}
