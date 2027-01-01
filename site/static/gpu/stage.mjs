// The stage a primitive is shown on: a camera that turns round it, a sun with a
// shadow map, and a floor ruled in metres. It draws only when asked to.

import { button, element } from './controls.mjs';

const SAMPLES = 4;
const DEPTH_FORMAT = 'depth24plus';
const SHADOW_FORMAT = 'depth32float';
const SHADOW_SIZE = 2048;
const FIELD_OF_VIEW = 0.6;  // radians, from top to bottom
const TO_SUN = unit([0.55, 0.75, 0.42]);

export class Stage {
  /** What stands on the stage. Before a frame, each prop's prepare() is called;
   *  then cast(pass) draws it into the shadow map and draw(pass) onto the stage.
   *  A prop with a sift(encoder, heights) gets to work out in between what there is
   *  to draw. The camera is set by then, and heights says how many pixels tall
   *  the picture is, and the shadow map, or 0 if that is not drawn this time. */
  props = [];

  /** Called after each frame, and with the ray under the pointer after a click. */
  ondraw = () => {};
  onpick = () => {};

  #onstroke = null;

  /** Gives the point that zooming in leads to. */
  focus = () => this.centre;

  #camera = { yaw: 0.12, pitch: 0.24, distance: 10, target: [0, 0, 0] };
  #zoomed = false;  // by hand, since the last fit()
  #pending = false;
  #shadowsStale = true;
  #matrix = new Array(16).fill(0);

  static async create(device, source) {
    const stage = new Stage(device);
    stage.source = source;
    const module = device.createShaderModule({ label: 'stage', code: source });
    stage.floor = await stage.pipeline('floor', module, {
      vertex: 'floor_vertex', fragment: 'floor_fragment', topology: 'triangle-strip', groups: [], behind: true,
    });
    return stage;
  }

  constructor(device) {
    this.device = device;
    this.canvas = element('canvas', { tabIndex: 0 });
    this.view = element('div', { className: 'gpu-demo-view' }, this.canvas,
      element('div', { className: 'gpu-demo-zoom' },
        button('−', () => this.zoom(1.2), 'Zoom out'),
        button('+', () => this.zoom(1 / 1.2), 'Zoom in'),
        button('Fit', () => this.fit(), 'Fit everything in the picture')));
    this.context = this.canvas.getContext('webgpu');
    this.format = navigator.gpu.getPreferredCanvasFormat();
    this.context.configure({ device, format: this.format });

    const uniform = (label, size) => device.createBuffer({ label, size, usage: GPUBufferUsage.UNIFORM | GPUBufferUsage.COPY_DST });
    this.cameraBuffer = uniform('camera', 80);
    this.sunBuffer = uniform('sun', 96);
    this.shadowMap = device.createTexture({
      label: 'shadow map', size: [SHADOW_SIZE, SHADOW_SIZE], format: SHADOW_FORMAT,
      usage: GPUTextureUsage.RENDER_ATTACHMENT | GPUTextureUsage.TEXTURE_BINDING,
    });

    // The shadow map is drawn from the sun and can only be read once it is done,
    // so what casts a shadow gets a view and nothing else.
    const { VERTEX, FRAGMENT } = GPUShaderStage;
    const view = { binding: 0, visibility: VERTEX | FRAGMENT, buffer: {} };
    this.castLayout = device.createBindGroupLayout({ label: 'cast', entries: [view] });
    this.drawLayout = device.createBindGroupLayout({
      label: 'draw',
      entries: [
        view,
        { binding: 1, visibility: VERTEX | FRAGMENT, buffer: {} },
        { binding: 2, visibility: FRAGMENT, texture: { sampleType: 'depth' } },
        { binding: 3, visibility: FRAGMENT, sampler: { type: 'comparison' } },
      ],
    });
    this.castGroup = device.createBindGroup({
      label: 'cast', layout: this.castLayout,
      entries: [{ binding: 0, resource: { buffer: this.sunBuffer } }],
    });
    this.drawGroup = device.createBindGroup({
      label: 'draw', layout: this.drawLayout,
      entries: [
        { binding: 0, resource: { buffer: this.cameraBuffer } },
        { binding: 1, resource: { buffer: this.sunBuffer } },
        { binding: 2, resource: this.shadowMap.createView() },
        { binding: 3, resource: device.createSampler({ compare: 'less-equal', magFilter: 'linear', minFilter: 'linear' }) },
      ],
    });

    this.#listen();
    new ResizeObserver(() => this.follow()).observe(this.canvas);
    addEventListener('resize', () => this.redraw());  // the browser's own zoom changes the pixels, not the size
  }

  /** A pipeline that draws on the stage or, without a fragment shader, into the
   *  shadow map. Its own bind groups come after the stage's. What is drawn
   *  `behind` gives way to anything else at the same depth. */
  pipeline(label, module, { vertex, fragment, topology, groups, behind = false }) {
    const { device } = this;
    const casts = !fragment;
    return device.createRenderPipelineAsync({
      label,
      layout: device.createPipelineLayout({ label, bindGroupLayouts: [casts ? this.castLayout : this.drawLayout, ...groups] }),
      vertex: { module, entryPoint: vertex },
      fragment: casts ? undefined : { module, entryPoint: fragment, targets: [{ format: this.format }] },
      primitive: { topology },
      depthStencil: {
        format: casts ? SHADOW_FORMAT : DEPTH_FORMAT, depthWriteEnabled: true, depthCompare: 'less',
        ...((casts || behind) && { depthBias: 2, depthBiasSlopeScale: 2 }),
      },
      multisample: { count: casts ? 1 : SAMPLES },
    });
  }

  /** Move the camera, without turning it, to where it shows all that is lit. */
  fit() {
    const { points, canvas } = this;
    this.#zoomed = false;
    if (!points || !canvas.clientWidth) return;
    const { right, up, back } = this.#axes();
    const tall = Math.tan(FIELD_OF_VIEW / 2);
    const wide = tall * canvas.clientWidth / canvas.clientHeight;
    // The most that any point asks of each side of the picture. Moving the eye
    // sideways trades one side for the other; moving it back gives to both.
    const asked = (side, slope) => Math.max(...points.map((point) => dot(point, side) + slope * dot(point, back)));
    const [left, rightmost] = [asked(scale(right, -1), wide), asked(right, wide)];
    const [low, high] = [asked(scale(up, -1), tall), asked(up, tall)];
    const depth = dot(this.centre, back);
    const eyeDepth = Math.max((left + rightmost) / (2 * wide), (low + high) / (2 * tall));
    this.#camera.target = add(add(scale(right, (rightmost - left) / 2), scale(up, (high - low) / 2)), scale(back, depth));
    this.#camera.distance = 1.05 * (eyeDepth - depth);
    this.redraw();
  }

  /** Fit again, unless someone has zoomed by hand since the last time. */
  follow() {
    if (this.#zoomed) this.redraw();
    else this.fit();
  }

  /** Light a set of points, such as the corners of whatever stands on the stage. */
  light(points) {
    this.points = points;
    const middle = (axis) => (Math.min(...points.map((p) => p[axis])) + Math.max(...points.map((p) => p[axis]))) / 2;
    this.centre = [middle(0), middle(1), middle(2)];
    this.radius = Math.max(...points.map((p) => Math.hypot(...subtract(p, this.centre)))) * 1.02;
    const eye = add(this.centre, scale(TO_SUN, 2 * this.radius));
    const matrix = multiply(orthographic(this.radius, this.radius, 3 * this.radius), lookAt(eye, this.centre));
    const [x, , z] = this.centre;
    this.device.queue.writeBuffer(this.sunBuffer, 0, new Float32Array([...matrix, ...TO_SUN, 6 * this.radius, x, z]));
    this.#shadowsStale = true;
    this.redraw();
  }

  /** While this is set, dragging draws instead of turning the view: it is called
   *  with the ray under the pointer, wherever that is held down. The arrow keys
   *  still turn the view, and two fingers zoom it. */
  set onstroke(act) {
    this.#onstroke = act;
    Object.assign(this.canvas.style, act ? { cursor: 'crosshair', touchAction: 'none' } : { cursor: '', touchAction: '' });
  }

  /** Draw a frame soon. */
  redraw() {
    if (this.#pending) return;
    this.#pending = true;
    requestAnimationFrame(() => {
      this.#pending = false;
      if (!this.points || !this.canvas.clientWidth) return;  // nothing to draw yet, or nowhere
      for (const prop of this.props) prop.prepare();
      this.#draw();
      this.ondraw();
    });
  }

  /** Where a point falls on the canvas, in CSS pixels, or null if it falls outside. */
  project([x, y, z]) {
    const m = this.#matrix;
    const w = m[3] * x + m[7] * y + m[11] * z + m[15];
    const across = (m[0] * x + m[4] * y + m[8] * z + m[12]) / w;
    const upward = (m[1] * x + m[5] * y + m[9] * z + m[13]) / w;
    if (w <= 0 || Math.max(Math.abs(across), Math.abs(upward)) > 1) return null;
    return [(1 + across) / 2 * this.canvas.clientWidth, (1 - upward) / 2 * this.canvas.clientHeight];
  }

  turn(yaw, pitch) {
    const camera = this.#camera;
    camera.yaw += yaw;
    camera.pitch = Math.min(Math.max(camera.pitch + pitch, 0.02), 1.5);
    this.redraw();
  }

  zoom(factor) {
    const camera = this.#camera;
    const nearest = Math.min(1, 0.1 * this.radius);
    const furthest = Math.max(20 * this.radius, camera.distance);  // it may be further already, if the plants shrank
    const distance = Math.min(Math.max(camera.distance * factor, nearest), furthest);
    // Coming closer also brings the focus towards the middle of the picture.
    const [focus, closer] = [this.focus(), Math.min(distance / camera.distance, 1)];
    camera.target = add(focus, scale(subtract(camera.target, focus), closer ** 2));
    camera.distance = distance;
    this.#zoomed = true;
    this.redraw();
  }

  #axes() {
    const { yaw, pitch } = this.#camera;
    const back = [Math.sin(yaw) * Math.cos(pitch), Math.sin(pitch), Math.cos(yaw) * Math.cos(pitch)];
    const right = [Math.cos(yaw), 0, -Math.sin(yaw)];
    return { back, right, up: cross(back, right) };
  }

  #draw() {
    const { device, canvas } = this;
    const pixels = Math.min(devicePixelRatio, 2);
    const width = Math.round(canvas.clientWidth * pixels);
    const height = Math.round(canvas.clientHeight * pixels);
    if (this.colour?.width !== width || this.colour?.height !== height) {
      canvas.width = width;
      canvas.height = height;
      this.colour?.destroy();
      this.depth?.destroy();
      const target = (label, format) => device.createTexture({
        label, size: [width, height], format, sampleCount: SAMPLES, usage: GPUTextureUsage.RENDER_ATTACHMENT,
      });
      this.colour = target('colour', this.format);
      this.depth = target('depth', DEPTH_FORMAT);
    }

    const { target, distance } = this.#camera;
    const eye = add(target, scale(this.#axes().back, distance));
    this.#matrix = multiply(perspective(width / height, distance * 0.02, distance + 20 * this.radius), lookAt(eye, target));
    device.queue.writeBuffer(this.cameraBuffer, 0, new Float32Array([...this.#matrix, ...eye, 0]));

    const encoder = device.createCommandEncoder({ label: 'frame' });
    for (const prop of this.props) prop.sift?.(encoder, { picture: height, shadows: this.#shadowsStale ? SHADOW_SIZE : 0 });
    if (this.#shadowsStale) {
      this.#shadowsStale = false;
      const pass = encoder.beginRenderPass({
        label: 'shadows', colorAttachments: [],
        depthStencilAttachment: { view: this.shadowMap.createView(), depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'store' },
      });
      pass.setBindGroup(0, this.castGroup);
      for (const prop of this.props) prop.cast(pass);
      pass.end();
    }
    const pass = encoder.beginRenderPass({
      label: 'stage',
      colorAttachments: [{
        view: this.colour.createView(),
        resolveTarget: this.context.getCurrentTexture().createView(),
        clearValue: [0.74, 0.82, 0.88, 1], loadOp: 'clear', storeOp: 'discard',
      }],
      depthStencilAttachment: { view: this.depth.createView(), depthClearValue: 1, depthLoadOp: 'clear', depthStoreOp: 'discard' },
    });
    pass.setBindGroup(0, this.drawGroup);
    pass.setPipeline(this.floor);
    pass.draw(4);
    for (const prop of this.props) prop.draw(pass);
    pass.end();
    device.queue.submit([encoder.finish()]);
  }

  #listen() {
    const { canvas } = this;
    const down = new Map();  // where each finger, or the mouse, last was
    let moved = 0;
    canvas.addEventListener('pointerdown', (event) => {
      if (event.button !== 0) return;
      canvas.setPointerCapture(event.pointerId);
      if (!down.size) moved = 0;
      down.set(event.pointerId, [event.clientX, event.clientY]);
      if (down.size === 1) this.#onstroke?.(this.ray(event.offsetX, event.offsetY));
    });
    canvas.addEventListener('pointermove', (event) => {
      const from = down.get(event.pointerId);
      if (!from) return;
      const to = [event.clientX, event.clientY];
      const [x, y] = [to[0] - from[0], to[1] - from[1]];
      moved += Math.abs(x) + Math.abs(y);
      down.set(event.pointerId, to);
      // One finger turns the view or draws; two zoom it by how far apart they are.
      const other = [...down].find(([id]) => id !== event.pointerId)?.[1];
      if (!other && this.#onstroke) this.#onstroke(this.ray(event.offsetX, event.offsetY));
      else if (!other) this.turn(-x * 0.008, y * 0.006);
      else this.zoom(Math.hypot(from[0] - other[0], from[1] - other[1]) / Math.max(Math.hypot(to[0] - other[0], to[1] - other[1]), 1));
    });
    canvas.addEventListener('pointerup', (event) => {
      if (down.delete(event.pointerId) && !down.size && moved < 5 && !this.#onstroke) this.onpick(this.ray(event.offsetX, event.offsetY));
    });
    canvas.addEventListener('pointercancel', (event) => down.delete(event.pointerId));
    canvas.addEventListener('touchstart', (event) => {
      if (event.touches.length > 1) event.preventDefault();  // or the browser scrolls instead
    }, { passive: false });
    // A plain wheel scrolls the page. Ctrl or a trackpad pinch zooms.
    canvas.addEventListener('wheel', (event) => {
      if (!event.ctrlKey && !event.metaKey) return;
      event.preventDefault();
      this.zoom(Math.exp(event.deltaY * 0.003));
    }, { passive: false });
    const keys = {
      ArrowLeft: () => this.turn(-0.1, 0), ArrowRight: () => this.turn(0.1, 0),
      ArrowUp: () => this.turn(0, 0.06), ArrowDown: () => this.turn(0, -0.06),
      '+': () => this.zoom(0.9), '=': () => this.zoom(0.9), '-': () => this.zoom(1.1),
    };
    canvas.addEventListener('keydown', (event) => {
      if (event.ctrlKey || event.metaKey || event.altKey || !keys[event.key]) return;
      event.preventDefault();
      keys[event.key]();
    });
  }

  /** The ray from the eye through a point of the canvas. */
  ray(x, y) {
    const { target, distance } = this.#camera;
    const { back, right, up } = this.#axes();
    const tall = Math.tan(FIELD_OF_VIEW / 2);
    const { clientWidth, clientHeight } = this.canvas;
    const across = (2 * x / clientWidth - 1) * tall * clientWidth / clientHeight;
    const upward = (1 - 2 * y / clientHeight) * tall;
    return {
      origin: add(target, scale(back, distance)),
      direction: unit(add(add(scale(right, across), scale(up, upward)), scale(back, -1))),
    };
  }
}

// Vectors are arrays of three numbers; matrices are sixteen, column by column.

function add(a, b) { return a.map((x, i) => x + b[i]); }
function subtract(a, b) { return a.map((x, i) => x - b[i]); }
function scale(a, by) { return a.map((x) => x * by); }
function dot(a, b) { return a[0] * b[0] + a[1] * b[1] + a[2] * b[2]; }
function unit(a) { return scale(a, 1 / Math.hypot(...a)); }
function cross(a, b) {
  return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
}

function multiply(a, b) {
  return a.map((_, i) => {
    const row = i % 4;
    const column = i - row;
    return a[row] * b[column] + a[row + 4] * b[column + 1] + a[row + 8] * b[column + 2] + a[row + 12] * b[column + 3];
  });
}

function lookAt(eye, target) {
  const back = unit(subtract(eye, target));
  const right = unit(cross([0, 1, 0], back));
  const up = cross(back, right);
  return [
    right[0], up[0], back[0], 0,
    right[1], up[1], back[1], 0,
    right[2], up[2], back[2], 0,
    -dot(right, eye), -dot(up, eye), -dot(back, eye), 1,
  ];
}

function perspective(aspect, near, far) {
  const f = 1 / Math.tan(FIELD_OF_VIEW / 2);
  return [f / aspect, 0, 0, 0, 0, f, 0, 0, 0, 0, far / (near - far), -1, 0, 0, near * far / (near - far), 0];
}

function orthographic(half, near, far) {
  return [1 / half, 0, 0, 0, 0, 1 / half, 0, 0, 0, 0, 1 / (near - far), 0, 0, 0, near / (near - far), 1];
}
