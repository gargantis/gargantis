// Turns every element with data-gpu-primitive="name" into a live demo, which
// name-demo.mjs shows. What the element held before stands in until then, and
// stays when the demo cannot run.

import { element } from './controls.mjs';
import { openDevice } from './device.mjs';

let opened;

const styled = new Promise((resolve, reject) => {
  const onerror = () => reject(new Error('Could not load demo.css.'));
  document.head.append(element('link', { rel: 'stylesheet', href: new URL('demo.css', import.meta.url), onload: resolve, onerror }));
});

// Whether the reader has moved about the page yet.
let settledIn = false;
for (const type of ['wheel', 'touchmove', 'pointerdown', 'keydown']) {
  addEventListener(type, () => { settledIn = true; }, { once: true, passive: true });
}

// A demo starts when it comes near the screen.
const nearby = new IntersectionObserver((entries) => {
  for (const { isIntersecting, target } of entries) {
    if (!isIntersecting) continue;
    nearby.unobserve(target);
    start(target);
  }
}, { rootMargin: '300px' });

for (const host of document.querySelectorAll('[data-gpu-primitive]')) watch(host);

export function watch(host) {
  nearby.observe(host);
}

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
    // The demo is taller than what stood in for it, so take a reader who came by
    // a link to a later section there again. The page may still be gliding to it
    // and take one more step, so do it once more in the next frame.
    const target = document.querySelector(':target');
    if (target && !settledIn && host.compareDocumentPosition(target) & Node.DOCUMENT_POSITION_FOLLOWING) {
      const goThere = () => target.scrollIntoView({ behavior: 'instant' });
      goThere();
      requestAnimationFrame(goThere);
    }
  } catch (error) {
    report(error.message);
    console.error(error);
  }
}
