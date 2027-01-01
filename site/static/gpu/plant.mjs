// The buffers that plants grow into, and the whole numbers that JavaScript works
// out exactly as plant.wgsl does. bush.mjs builds on both.

import { readText } from './device.mjs';

export const PLANT_BYTES = 48;
export const BRANCH_BYTES = 48;
export const LEAF_BYTES = 48;

/** What the vertex shaders draw for each branch and leaf. */
export const BRANCH_VERTICES = 158;
export const LEAF_VERTICES = 10;

const PARTS_PER_GROUP = 64;

/** Buffers on the GPU, by name. */
export class Store {
  buffers = {};

  constructor(device) {
    this.device = device;
  }

  /** Make sure a buffer holds this many bytes. A buffer only ever grows. */
  fit(name, bytes, usage = GPUBufferUsage.STORAGE) {
    if (this.buffers[name]?.size >= bytes) return;
    this.buffers[name]?.destroy();
    this.buffers[name] = this.device.createBuffer({
      label: name, size: Math.max(bytes, 48), usage: usage | GPUBufferUsage.COPY_DST | GPUBufferUsage.COPY_SRC,
    });
  }

  /** Copy a buffer back from the GPU. */
  async read(name, bytes = this.buffers[name].size) {
    const { device } = this;
    const copy = device.createBuffer({ label: `copy of ${name}`, size: bytes, usage: GPUBufferUsage.COPY_DST | GPUBufferUsage.MAP_READ });
    const encoder = device.createCommandEncoder({ label: `read ${name}` });
    encoder.copyBufferToBuffer(this.buffers[name], 0, copy, 0, bytes);
    device.queue.submit([encoder.finish()]);
    await copy.mapAsync(GPUMapMode.READ);
    const data = copy.getMappedRange().slice(0);
    copy.destroy();
    return data;
  }
}

/** Grows plants of one kind. Afterwards its buffers, which stay on the GPU, hold
 *  every branch and leaf, and `runs` says how to draw them: each run is the
 *  branches and leaves that share one look. */
export class Grower extends Store {
  runs = [];

  static async create(device) {
    const code = (await Promise.all([new URL('./plant.wgsl', import.meta.url), this.shader].map(readText))).join('\n');
    const module = device.createShaderModule({ label: this.name, code });
    const pipeline = await device.createComputePipelineAsync({
      label: this.name, layout: 'auto', compute: { module, entryPoint: 'grow' },
    });
    return new this(device, pipeline);
  }

  constructor(device, pipeline) {
    super(device);
    this.pipeline = pipeline;
  }

  /** Run the shader once for each part, with the plants and with the buffers of
   *  these names, in the order of their bindings. */
  dispatch(plants, names, parts) {
    const { device, buffers } = this;
    this.fit('plants', plants.length * PLANT_BYTES);
    device.queue.writeBuffer(buffers.plants, 0, packPlants(plants));
    const entries = names.map((name, binding) => ({ binding, resource: { buffer: buffers[name] } }));
    // The shader reads how many plants there are from the binding's size.
    entries[names.indexOf('plants')].resource.size = plants.length * PLANT_BYTES;

    const encoder = device.createCommandEncoder({ label: 'grow' });
    const pass = encoder.beginComputePass({ label: 'grow' });
    pass.setPipeline(this.pipeline);
    pass.setBindGroup(0, device.createBindGroup({ layout: this.pipeline.getBindGroupLayout(0), entries }));
    pass.dispatchWorkgroups(Math.ceil(parts / PARTS_PER_GROUP));
    pass.end();
    device.queue.submit([encoder.finish()]);
  }
}

function packPlants(plants) {
  const floats = new Float32Array(plants.length * PLANT_BYTES / 4);
  const seeds = new Uint32Array(floats.buffer);
  plants.forEach((plant, i) => {
    const at = i * PLANT_BYTES / 4;
    floats.set(plant.position, at);
    seeds[at + 3] = plant.seed;
    floats.set(plant.orientation, at + 4);
    floats.set(plant.dimensions, at + 8);
  });
  return floats;
}

/** Look in plant-look.wgsl. */
export const LOOK_BYTES = 80;

export function packLook({ bark, leaf, petal, firstPetal }) {
  const blade = ({ colour, width, swell, curl, veins }) => [...colour, width, swell, curl, veins, 0];
  const floats = new Float32Array([...bark, 0, ...blade(leaf), ...blade(petal)]);
  new Uint32Array(floats.buffer)[3] = firstPetal;
  return floats;
}

// Seeded whole numbers: scramble(), child() and pick() of plant.wgsl once more.

export function scramble(n) {
  let x = n;
  x = Math.imul(x ^ (x >>> 16), 0x7feb352d);
  x = Math.imul(x ^ (x >>> 15), 0x846ca68b);
  return (x ^ (x >>> 16)) >>> 0;
}

export function child(key, n) {
  return scramble(key ^ Math.imul(n, 0x9e3779b9));
}

export function pick([least, most], key) {
  return least + (((child(key, 1000) >>> 16) * (most - least + 1)) >>> 16);
}
