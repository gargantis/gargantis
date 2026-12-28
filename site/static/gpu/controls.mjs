// The controls a demo is steered with.

export function element(tag, properties = {}, ...children) {
  const made = Object.assign(document.createElement(tag), properties);
  made.append(...children);
  return made;
}

/** A labelled slider. Setting its value does not call onchange. */
export function slider({ label, least = 0, most = 1, step = 0.01, unit = '' }, onchange) {
  const input = element('input', { type: 'range', min: least, max: most, step });
  const shown = element('span');
  const show = () => {
    shown.textContent = input.ariaValueText = written(Number(input.value), step, unit);
  };
  input.addEventListener('input', () => {
    show();
    onchange(Number(input.value));
  });
  return {
    row: row(label, input, shown),
    set value(value) {
      input.value = value;
      show();
    },
  };
}

/** A labelled slider with two ends, which may meet but not cross. Its value is
 *  the pair of them, and setting it does not call onchange. A track is a
 *  function that gives the background of the whole slider. */
export function rangeSlider({ label, least = 0, most = 1, step = 0.01, unit = '', track }, onchange) {
  const ends = ['lowest', 'highest'].map((end) =>
    element('input', { type: 'range', min: least, max: most, step, ariaLabel: `${label}, ${end}` }));
  const bar = element('i');
  const shown = element('span');
  const show = () => {
    const pair = ends.map(({ value }) => Number(value));
    const [low, high] = pair.map((value) => written(value, step, unit));
    ends.forEach((input, i) => { input.ariaValueText = [low, high][i]; });
    shown.textContent = low === high ? low : `${low} to ${high}`;
    const [from, to] = pair.map((value) => (value - least) / (most - least));
    bar.style.setProperty('--from', `${100 * from}%`);
    bar.style.setProperty('--to', `${100 * to}%`);
    if (track) bar.style.background = track();
    // Where both ends meet on the right, the lower one is on top, or neither
    // could be moved: the upper one has no room left.
    ends[0].style.zIndex = from > 0.5 ? 1 : 0;
  };
  ends.forEach((input, i) => input.addEventListener('input', () => {
    const other = Number(ends[1 - i].value);
    input.value = i ? Math.max(input.value, other) : Math.min(input.value, other);
    show();
    onchange(ends.map(({ value }) => Number(value)));
  }));
  return {
    row: row(label, element('div', { className: 'gpu-demo-range' }, bar, ...ends), shown),
    set value(pair) {
      ends.forEach((input, i) => { input.value = pair[i]; });
      show();
    },
  };
}

/** A value with its unit, to as many digits as a step of its slider needs. */
function written(value, step, unit) {
  const digits = Math.max(0, (String(step).split('.')[1]?.length ?? 0) - (unit === '%' ? 2 : 0));
  return (unit === '%' ? 100 * value : value).toFixed(digits) + (unit === 'm' ? ' m' : unit);
}

/** A button. A title says what a terse text cannot. */
export function button(text, onclick, title = '') {
  return element('button', { type: 'button', textContent: text, onclick, title, ariaLabel: title || null });
}

let rows = 0;

/** A control beside its label, and anything that belongs after it. */
export function row(label, control, ...after) {
  const input = control.querySelector('input') ?? control;
  input.id = `gpu-demo-control-${++rows}`;
  return element('div', { className: 'gpu-demo-row' },
    element('label', { htmlFor: input.id, textContent: label }), control, ...after);
}

/** A titled group of controls. */
export function group(title, ...rows) {
  return element('fieldset', {}, element('legend', { textContent: title }), ...rows);
}
