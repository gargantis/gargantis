// The JavaScript side of crowd.wgsl: it grows the bodies that a crowd of plants
// shares, and draws the crowd, from the camera and from the sun.

import { BushGrower, dimensionsOf, look, numbers } from './bush.mjs';
import { readText } from './device.mjs';
import { TuftGrower } from './meadow.mjs';
import { BRANCH_BYTES, LEAF_BYTES, LOOK_BYTES, PLANT_BYTES, Store, packLook } from './plant.mjs';

/** How many bodies each kind has. */
const BODIES = 4;
const BODY_BYTES = 48 + LOOK_BYTES;
const ENTRY_BYTES = 8;
const DRAW_BYTES = 20;
const ROW = 32;  // entries: a list begins at a multiple of 256 bytes, as every GPU allows

// The corners of a leaf, by their numbers in on_blade(), and of a shoot, by ring
// and side, as triangles. Drawn simply, they skip most.
const SIDES = 6;
const RINGS = 8;
const LEAF = { corners: 16, full: [0, 2, 3, 2, 4, 3, 3, 4, 5, 4, 6, 5, 5, 6, 7, 6, 8, 7], simple: [0, 4, 5, 4, 8, 5] };
const SHOOT = { corners: 64, full: tube(1, 1), simple: tube(2, 4) };

function tube(sideStep, ringStep) {
  const corners = [];
  for (let ring = 0; ring < RINGS; ring += ringStep) {
    for (let side = 0; side < SIDES; side += sideStep) {
      const next = (side + sideStep) % SIDES;
      const [a, b] = [ring * SIDES + side, ring * SIDES + next];
      const [c, d] = [a + ringStep * SIDES, b + ringStep * SIDES];
      corners.push(a, b, c, b, d, c);
    }
  }
  return corners;
}

// As in crowd.wgsl.
const LISTS = 12;
const MOST_LEAVES = 16384;
const MOST_SHOOTS = 1024;

/** Draws the plants of a Planter as something that stands on a stage: a Stage, or
 *  another renderer's own. Of that it needs the same source, the text of what
 *  stage.wgsl does for a picture, a pipeline() and a cameraBuffer, and a sunBuffer
 *  if it draws shadows. */
export class Crowd extends Store {
  static async create(device, stage) {
    const crowd = new Crowd(device);
    const { VERTEX, FRAGMENT, COMPUTE } = GPUShaderStage;
    const bound = (visibility, type, more) => (binding) => ({ binding, visibility, buffer: { type, ...more } });
    const layout = (label, ...entries) => device.createBindGroupLayout({ label, entries: entries.map((entry, binding) => entry(binding)) });
    const [everywhere, drawn] = [VERTEX | COMPUTE, VERTEX].map((visibility) => bound(visibility, 'read-only-storage'));
    crowd.viewLayout = layout('view', bound(COMPUTE, 'uniform'));
    crowd.layout = layout('crowd', everywhere, everywhere, everywhere, everywhere, drawn, drawn);
    crowd.siftLayout = layout('sift', bound(COMPUTE, 'uniform'), bound(COMPUTE, 'storage'), bound(COMPUTE, 'storage'));
    crowd.listLayout = layout('list', bound(VERTEX, 'read-only-storage', { hasDynamicOffset: true }));

    const [plant, look, own] = await Promise.all([
      new URL('./plant.wgsl', import.meta.url), new URL('./plant-look.wgsl', import.meta.url), new URL('./crowd.wgsl', import.meta.url),
    ].map(readText));
    const module = device.createShaderModule({ label: 'crowd', code: [plant, stage.source, look, own].join('\n') });
    const pipeline = (label, vertex, fragment) =>
      stage.pipeline(label, module, { vertex, fragment, topology: 'triangle-list', groups: [crowd.layout, crowd.listLayout] });
    [crowd.sifter, crowd.leaves, crowd.leafShadows, crowd.shoots, crowd.shootShadows] = await Promise.all([
      device.createComputePipelineAsync({
        label: 'sift',
        layout: device.createPipelineLayout({ label: 'sift', bindGroupLayouts: [crowd.viewLayout, crowd.layout, crowd.siftLayout] }),
        compute: { module, entryPoint: 'sift' },
      }),
      pipeline('crowd leaves', 'leaf_vertex', 'leaf_fragment'),
      stage.sunBuffer && pipeline('crowd leaf shadows', 'leaf_vertex'),
      pipeline('crowd shoots', 'shoot_vertex', 'branch_fragment'),
      stage.sunBuffer && pipeline('crowd shoot shadows', 'shoot_vertex'),
    ]);

    /** Who looks at the crowd, and what each has to draw. */
    crowd.sights = [[stage.cameraBuffer, 'picture'], [stage.sunBuffer, 'shadows']].filter(([buffer]) => buffer).map(([buffer, height]) =>
      Object.assign(new Store(device), {
        height, view: device.createBindGroup({ label: 'view', layout: crowd.viewLayout, entries: [{ binding: 0, resource: { buffer } }] }),
      }));
    crowd.growers = await Promise.all([BushGrower.create(device), TuftGrower.create(device)]);
    return crowd;
  }

  /** Grow the bodies of these kinds, by name. */
  embody(kinds) {
    const { device } = this;
    const [bushes, tufts] = this.growers;
    const total = { shoots: 0, leaves: 0 };
    const seeds = Array.from({ length: BODIES }, (_, i) => i + 1);
    const names = Object.keys(kinds);
    const bodies = names.flatMap((name) => seeds.map((seed) => {
      const { species, tuft } = kinds[name];
      const { stems, inner, branches, leaves, petals } = numbers(species, seed);
      const body = {
        name, seed, dimensions: dimensionsOf(species, seed), look: look(species, seed, leaves),
        ...(tuft ? { stems: 0, inner: 0, shoots: 0 } : { stems, inner, shoots: branches }),
        leaves: leaves + petals, firstShoot: total.shoots, firstLeaf: total.leaves,
      };
      total.shoots += body.shoots;
      total.leaves += body.leaves;
      return body;
    }));
    this.firstBody = Object.fromEntries(names.map((name, i) => [name, i * BODIES]));
    this.fit('shoots', total.shoots * BRANCH_BYTES);
    this.fit('leaves', total.leaves * LEAF_BYTES);
    this.fit('bodies', bodies.length * BODY_BYTES);
    device.queue.writeBuffer(this.buffers.bodies, 0, packBodies(bodies));

    // Each kind grows in its grower's buffers and moves out before the next.
    for (const name of names) {
      const own = bodies.filter((body) => body.name === name);
      const { species, tuft } = kinds[name];
      const grower = tuft ? tufts : bushes;
      grower.grow(own.map(({ seed, dimensions }) => ({ position: [0, 0, 0], orientation: [0, 0, 0, 1], dimensions, seed })), species);
      const encoder = device.createCommandEncoder({ label: `bodies of ${name}` });
      const move = (from, to, first, count, bytes) =>
        count && encoder.copyBufferToBuffer(grower.buffers[from], 0, this.buffers[to], first * bytes, count * bytes);
      const sum = (part) => own.reduce((all, body) => all + body[part], 0);
      move('branches', 'shoots', own[0].firstShoot, sum('shoots'), BRANCH_BYTES);
      move('leaves', 'leaves', own[0].firstLeaf, sum('leaves'), LEAF_BYTES);
      device.queue.submit([encoder.finish()]);
    }
    this.#ruleLists(Math.max(...bodies.map(({ leaves }) => leaves)), Math.max(...bodies.map(({ shoots }) => shoots)));
  }

  /** Set out what each list draws: which corners, for how many leaves or shoots. */
  #ruleLists(mostLeaves, mostShoots) {
    const halving = (most) => Array.from({ length: LISTS - 1 }, (_, i) => Math.max(most >> i, 1));
    const corners = [];
    const run = ({ corners: apart, ...shapes }, shape, parts) => {
      const first = corners.length;
      for (let part = 0; part < parts; part++) for (const corner of shapes[shape]) corners.push(part * apart + corner);
      return { first, each: shapes[shape].length };
    };
    const rows = [[LEAF, mostLeaves, MOST_LEAVES], [SHOOT, mostShoots, MOST_SHOOTS]].flatMap(([part, inFull, simply]) => {
      const [full, simple] = [run(part, 'full', inFull), run(part, 'simple', simply)];
      return [[full.each * inFull, 0, full.first, 0, 0], ...halving(simply).map((parts) => [simple.each * parts, 0, simple.first, 0, 0])];
    });
    this.draws = new Uint32Array(rows.flat());
    this.fit('corners', 4 * corners.length, GPUBufferUsage.INDEX);
    this.device.queue.writeBuffer(this.buffers.corners, 0, new Uint32Array(corners));
  }

  /** Take over the plants of a planter, once it has planted them. */
  place({ buffers: { plants, sites }, kinds, places }) {
    const { device, buffers } = this;
    this.fit('stock', kinds.length * 8);
    device.queue.writeBuffer(buffers.stock, 0, new Uint32Array(kinds.flatMap(({ name }) => [this.firstBody[name], BODIES])));
    this.group = device.createBindGroup({
      label: 'crowd', layout: this.layout,
      entries: [plants, sites, buffers.stock, buffers.bodies, buffers.shoots, buffers.leaves].map((buffer, binding) => ({ binding, resource: { buffer } })),
    });
    this.places = places;
    this.room = Math.ceil(places / ROW) * ROW;
    const listBytes = this.room * ENTRY_BYTES;
    for (const sight of this.sights) {
      sight.fit('sight', 16, GPUBufferUsage.UNIFORM);
      sight.fit('lists', 2 * LISTS * listBytes);
      sight.fit('draws', this.draws.byteLength, GPUBufferUsage.STORAGE | GPUBufferUsage.INDIRECT);
      sight.sift = device.createBindGroup({
        label: 'sift', layout: this.siftLayout,
        entries: ['sight', 'lists', 'draws'].map((name, binding) => ({ binding, resource: { buffer: sight.buffers[name] } })),
      });
      sight.list = device.createBindGroup({
        label: 'list', layout: this.listLayout, entries: [{ binding: 0, resource: { buffer: sight.buffers.lists, size: listBytes } }],
      });
    }
  }

  /** Work out what each sight has to draw, for a picture of so many pixels in height. */
  sift(encoder, heights) {
    const { device, room, places } = this;
    for (const sight of this.sights) {
      const height = heights[sight.height];
      if (!height) continue;
      const packed = new Float32Array([height / 2, 0, 0, 0]);
      new Uint32Array(packed.buffer).set([places, room], 1);
      device.queue.writeBuffer(sight.buffers.sight, 0, packed);
      device.queue.writeBuffer(sight.buffers.draws, 0, this.draws);
      const pass = encoder.beginComputePass({ label: 'sift' });
      pass.setPipeline(this.sifter);
      [sight.view, this.group, sight.sift].forEach((group, i) => pass.setBindGroup(i, group));
      pass.dispatchWorkgroups(Math.ceil(places / 64));
      pass.end();
    }
  }

  cast(pass) {
    this.#show(pass, this.sights[1], this.leafShadows, this.shootShadows);
  }

  draw(pass) {
    this.#show(pass, this.sights[0], this.leaves, this.shoots);
  }

  #show(pass, sight, leaves, shoots) {
    pass.setBindGroup(1, this.group);
    pass.setIndexBuffer(this.buffers.corners, 'uint32');
    [leaves, shoots].forEach((pipeline, part) => {
      pass.setPipeline(pipeline);
      for (let list = part * LISTS; list < (part + 1) * LISTS; list++) {
        pass.setBindGroup(2, sight.list, [list * this.room * ENTRY_BYTES]);
        pass.drawIndexedIndirect(sight.buffers.draws, list * DRAW_BYTES);
      }
    });
  }

  /** How many plants a sight last had on each list: of leaves, then of shoots. */
  async drawn(sight = this.sights[0]) {
    const counts = new Uint32Array(await sight.read('draws'));
    return Array.from({ length: 2 * LISTS }, (_, list) => counts[list * DRAW_BYTES / 4 + 1]);
  }
}

function packBodies(bodies) {
  const floats = new Float32Array(bodies.length * BODY_BYTES / 4);
  const whole = new Uint32Array(floats.buffer);
  bodies.forEach((body, i) => {
    const at = i * BODY_BYTES / 4;
    floats.set(body.dimensions, at);
    whole.set([body.firstShoot, body.stems, body.inner, body.shoots, body.firstLeaf, body.leaves, stepOver(body.leaves)], at + 3);
    whole.set(new Uint32Array(packLook(body.look).buffer), at + 12);
  });
  return floats;
}

/** A step of about a golden share that visits each of so many once: it has no
 *  divisor in common with their number. */
function stepOver(count) {
  const divisor = (a, b) => (b ? divisor(b, a % b) : a);
  let step = Math.max(Math.floor(count * 0.618), 1);
  while (divisor(count, step) > 1) step++;
  return step;
}
