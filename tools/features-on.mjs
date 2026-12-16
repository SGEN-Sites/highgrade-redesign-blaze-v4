// features-on.mjs - which of V4's switchable additions the build under test has. A check writes down what a page has with an
// addition and what it has without; which of the two counts comes from here: the switches of src/content/features.json,
// minus what the build was made without, given to the check the way src/build.mjs takes it (--features-off, or
// --feature-off <name,name>).
import fs from 'node:fs';

export const FEATURES = JSON.parse(fs.readFileSync(new URL('../src/content/features.json', import.meta.url), 'utf8'));
export const NAMES = Object.keys(FEATURES).filter((n) => !n.startsWith('_'));

export function featuresOn(argv = process.argv.slice(2)) {
  const i = argv.indexOf('--feature-off');
  const off = argv.includes('--features-off') ? NAMES : i === -1 ? [] : String(argv[i + 1] || '').split(',').filter(Boolean);
  const unknown = off.filter((n) => !NAMES.includes(n));
  if (unknown.length || (i !== -1 && !off.length)) { console.error(`--feature-off ${unknown.join(',')}: no such feature in src/content/features.json`); process.exit(2); }
  return (name) => {
    if (!NAMES.includes(name)) throw new Error('no such feature in src/content/features.json: ' + name);
    return !!FEATURES[name].on && !off.includes(name);
  };
}
