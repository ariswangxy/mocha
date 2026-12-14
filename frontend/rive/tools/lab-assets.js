/* global __dirname -- Node script */
// Puts what the kitten lab (/lab) loads into public/kitten-lab/, which git ignores: the Rive runtime's
// wasm (served from the page's own origin, not a CDN) and the bare kitten's .riv, if it has been
// published (`rive rive/kitten-bare --publish` writes rive/kitten-bare/build/mocha.riv).
const fs = require('fs');
const path = require('path');
const root = path.join(__dirname, '..', '..');
const out = path.join(root, 'public', 'kitten-lab');
fs.mkdirSync(out, { recursive: true });
fs.copyFileSync(path.join(root, 'node_modules', '@rive-app', 'canvas-lite', 'rive.wasm'), path.join(out, 'rive.wasm'));
const riv = path.join(root, 'rive', 'kitten-bare', 'build', 'mocha.riv');
if (fs.existsSync(riv)) {
  fs.copyFileSync(riv, path.join(out, 'mocha.riv'));
  console.log(`lab: rive.wasm and mocha.riv (${(fs.statSync(riv).size / 1024).toFixed(0)} KB) in public/kitten-lab`);
} else {
  console.log('lab: rive.wasm in public/kitten-lab; no mocha.riv yet (publish rive/kitten-bare to make one), so the Rive kitten stays a still picture');
}
