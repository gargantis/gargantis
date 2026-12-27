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
  const digits = Math.max(0, (String(step).split('.')[1]?.length ?? 0) - (unit === '%' ? 2 : 0));  // as many as a step needs
  const show = () => {
    const value = Number(input.value);
    shown.textContent = (unit === '%' ? 100 * value : value).toFixed(digits) + (unit === 'm' ? ' m' : unit);
    input.ariaValueText = shown.textContent;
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

/** A button. A title says what a terse text cannot. */
export function button(text, onclick, title = '') {
  return element('button', { type: 'button', textContent: text, onclick, title, ariaLabel: title || null });
}

let rows = 0;

/** A control beside its label, and anything that belongs after it. */
export function row(label, control, ...after) {
  control.id = `gpu-demo-control-${++rows}`;
  return element('div', { className: 'gpu-demo-row' },
    element('label', { htmlFor: control.id, textContent: label }), control, ...after);
}

/** A titled group of controls. */
export function group(title, ...rows) {
  return element('fieldset', {}, element('legend', { textContent: title }), ...rows);
}
