// Turns every element with data-gpu-primitive="name" into a live demo, which
// name-demo.mjs shows. What the element held before stands in until then, and
// stays when the demo cannot run.

import { element } from './controls.mjs';

let opened;

const styled = new Promise((resolve) => {
  document.head.append(element('link', { rel: 'stylesheet', href: new URL('demo.css', import.meta.url), onload: resolve, onerror: resolve }));
});

// A demo starts when it comes near the screen.
const nearby = new IntersectionObserver((entries) => {
  for (const { isIntersecting, target } of entries) {
    if (!isIntersecting) continue;
    nearby.unobserve(target);
    start(target);
  }
}, { rootMargin: '300px' });

for (const host of document.querySelectorAll('[data-gpu-primitive]')) nearby.observe(host);

async function start(host) {
  const report = (text) => host.prepend(element('p', { className: 'gpu-demo-problem', role: 'alert', textContent: text }));
  try {
    opened ??= openDevice();
    const device = await opened;
    device.lost.then(({ message }) => report(`The graphics processor stopped answering, so the demo has too. Reload the page to start it again. (${message})`));
    device.addEventListener('uncapturederror', ({ error }) => report(`The demo has a bug: ${error.message}`), { once: true });
    const { show } = await import(`./${host.dataset.gpuPrimitive}-demo.mjs`);
    await styled;
    await show(host, device);
  } catch (error) {
    report(error.message);
    console.error(error);
  }
}

async function openDevice() {
  if (!isSecureContext) throw new Error('WebGPU only works on a secure page. Open this one over https or from localhost.');
  if (!navigator.gpu) throw new Error('This browser does not offer WebGPU, which the demo needs.');
  const adapter = await navigator.gpu.requestAdapter();
  if (!adapter) throw new Error('This browser offers WebGPU but found no graphics processor that it can use.');
  return adapter.requestDevice();
}
