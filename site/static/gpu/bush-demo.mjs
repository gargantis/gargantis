// The bush's demo: what plant-demo.mjs has to know about bushes.

import { BushGrower, SPECIES, TRAITS } from './bush.mjs';
import { group } from './controls.mjs';
import { showPlants } from './plant-demo.mjs';

const GROUPS = {
  'their crowns': ['widest', 'point', 'trim', 'wild'],
  'their wood': ['stems', 'branches', 'twigs', 'arch', 'bare', 'branch_angle', 'branch_length', 'droop', 'hang', 'thickness', 'branch_thickness', 'bark_hue', 'bark_chroma', 'bark_light'],
  'their leaves': ['leaves', 'leaf_length', 'leaf_width', 'leaf_widest', 'leaf_angle', 'leaf_curl', 'leaf_hue', 'leaf_chroma', 'leaf_light'],
  'their flowers': ['bloom', 'petals', 'flower_size', 'flower_hue', 'flower_chroma', 'flower_light'],
};

export async function show(host, device) {
  return showPlants(host, device, {
    name: 'bush', names: 'bushes', SPECIES, most: 12,
    grower: await BushGrower.create(device),
    position: { least: -10, most: 10, step: 0.05 },
    dimensions: { least: 0.2, most: 5, step: 0.05 },
    size: (index) => [1, 0.8, 1.15, 0.9, 1.25][index % 5],
    say: ({ branches, leaves, petals, flowers }) => [
      [branches, 'shoot', 'shoots'], [leaves - petals, 'leaf', 'leaves'], [flowers, 'flower', 'flowers'],
    ],
    groups: groupsOf('bushes'),
  });
}

/** The controls of the traits, for plants of this name. Some traits may have other
 *  limits than those of a bush. */
export function groupsOf(plants, limits = {}) {
  return ({ ranged, start, count, reseed }) => Object.entries(GROUPS).map(([title, names], i) => {
    const traits = names.map((name) => ({ ...TRAITS.find((trait) => trait.name === name), ...limits[name] }));
    const first = i ? [] : [start, count, reseed];
    return group(`All ${plants}: ${title}`, ...first, ...traits.map((trait) => ranged({ ...trait, track: trackOf(trait) })));
  });
}

/** The track of a colour's slider shows its colours, with the species' middling
 *  values for the other two. */
function trackOf({ name, least, most }) {
  const [part, what] = name.split('_');
  if (!['hue', 'chroma', 'light'].includes(what)) return undefined;
  return (species) => {
    const middle = (other) => species[`${part}_${other}`].reduce((a, b) => (a + b) / 2);
    const colours = Array.from({ length: 13 }, (_, i) => {
      const { light, chroma, hue } = { light: middle('light'), chroma: middle('chroma'), hue: middle('hue'), [what]: least + (most - least) * i / 12 };
      return `oklch(${light} ${chroma} ${hue})`;
    });
    return `linear-gradient(90deg, ${colours})`;
  };
}
