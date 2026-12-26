// The controls a demo is steered with.

export function element(tag, properties = {}, ...children) {
  const { role, ...rest } = properties;
  const made = Object.assign(document.createElement(tag), rest);
  if (role) made.setAttribute('role', role);
  made.append(...children);
  return made;
}

/** A labelled slider. Setting its value does not call onchange. */
export function slider({ label, least = 0, most = 1, step = 0.01, unit = '' }, onchange) {
  const input = element('input', { type: 'range', min: least, max: most, step });
  const output = element('output');
  const show = () => {
    const value = Number(input.value);
    const digits = Math.max(0, Math.round(-Math.log10(step)) - (unit === '%' ? 2 : 0));
    output.textContent = (unit === '%' ? 100 * value : value).toFixed(digits) + (unit === 'm' ? ' m' : unit);
    input.setAttribute('aria-valuetext', output.textContent);
  };
  input.addEventListener('input', () => {
    show();
    onchange(Number(input.value));
  });
  return {
    row: element('label', { className: 'gpu-demo-row' }, element('span', { textContent: label }), input, output),
    set value(value) {
      input.value = value;
      show();
    },
  };
}

export function button(text, onclick) {
  return element('button', { type: 'button', textContent: text, onclick });
}

/** A titled group of controls. */
export function group(title, ...rows) {
  return element('fieldset', {}, element('legend', { textContent: title }), ...rows);
}
