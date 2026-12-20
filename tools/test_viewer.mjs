// Run `node tools/test_viewer.mjs` with Node.js 24.
// The unmodified viewer imports the bundled three.js, controls and GLTFLoader.
// Mock the DOM, bitmap decoding and GPU output. Read real building and road GLBs,
// substituting empty scenes for unrelated terrain, vegetation and other layers.
// Geometry and navigation are covered. Check pixels and CSS layout separately.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { registerHooks } from 'node:module';
import { test } from 'node:test';
import { setTimeout as delay } from 'node:timers/promises';
import { Box3, Texture, Vector3 } from '../viewer/lib/three/build/three.module.min.js';

const root = new URL('../', import.meta.url);
const index = JSON.parse(await readFile(new URL('index.json', root)));
const html = await readFile(new URL('viewer/index.html', root), 'utf8');
const baseCount = index.modules.filter(m => !m.lod1 || m.lod1 === m.lod0).length;
const nativeFetch = globalThis.fetch;
let scene, camera, tick, run = 0;

class Renderer {
  extensions = new Set();
  shadowMap = {};
  info = { render: {}, reset() {} };
  setPixelRatio() {}
  setSize() {}
  setAnimationLoop(callback) { tick = callback; }
  render(world, view) {
    scene = world;
    camera = view;
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
  }
}
class Environment {
  fromScene() { return { texture: new Texture() }; }
  dispose() {}
}

// Mirror the viewer import map. Only the GPU renderer and environment map
// generator are replaced. No search/replace on viewer or library source.
globalThis.renderStubs = { WebGLRenderer: Renderer, PMREMGenerator: Environment };
const lib = new URL('viewer/lib/three/', root);
const three = 'data:text/javascript,' + encodeURIComponent(`
  export * from "${new URL('build/three.module.min.js', lib)}";
  export const { WebGLRenderer, PMREMGenerator } = globalThis.renderStubs;
`);
registerHooks({
  resolve(specifier, context, next) {
    if (specifier === 'three') return { url: three, shortCircuit: true };
    if (specifier.startsWith('three/addons/')) {
      const url = new URL(specifier.replace('three/addons/', 'examples/jsm/'), lib);
      return { url: url.href, shortCircuit: true };
    }
    return next(specifier, context);
  }
});

class Classes extends Set {
  remove(name) { this.delete(name); }
  toggle(name, on = !this.has(name)) { if (on) this.add(name); else this.delete(name); return on; }
}
class Element extends EventTarget {
  style = {};
  dataset = {};
  children = [];
  classList = new Classes();
  constructor(text = '', value = '') { super(); this.textContent = text; this.value = value; }
  getRootNode() { return this; }
  setAttribute(key, value) { this[key] = value; }
  set innerHTML(value) { registerElements(value); }
  appendChild(child) {
    if (!this.children.includes(child)) this.children.push(child);
    if (typeof child === 'object') child.parentNode = this;
  }
  append(...children) { children.forEach(child => this.appendChild(child)); }
  add(option) { this.children.push(option); }
}
const elements = new Map();
const byId = id => elements.get(id);
function registerElements(markup) {
  for (const [, id] of markup.matchAll(/\bid="([^"]+)"/g)) elements.set(id, new Element());
}

async function waitFor(check) {
  for (let i = 0; i < 1500; i++) {
    if (check()) return;
    await delay(20);
  }
  assert.fail('Viewer timed out: ' + JSON.stringify(window.__d3));
}

async function start(query, { failOnce, duringPreview } = {}) {
  elements.clear();
  registerElements(html);
  const events = new EventTarget(), requests = new Map();
  Object.assign(globalThis, {
    window: globalThis, self: globalThis, devicePixelRatio: 1, innerWidth: 1200, innerHeight: 830,
    addEventListener: events.addEventListener.bind(events),
    location: new URL('https://viewer.invalid/?env=proc&' + query),
    history: { replaceState(_state, _title, href) { globalThis.location = new URL(href); } },
    document: { getElementById: byId, body: new Element(), createElement: () => new Element() },
    Option: Element, ProgressEvent: class {},
    createImageBitmap: async () => ({ isImageBitmap: true, width: 2, height: 2, close() {} })
  });
  globalThis.fetch = async (input, { signal } = {}) => {
    const url = new URL(input);
    if (url.protocol === 'blob:') return nativeFetch(url);
    assert.equal(url.protocol, 'file:');
    if (url.pathname.endsWith('.glb')) {
      const path = url.pathname.slice(root.pathname.length);
      const name = path.startsWith('modules/') ? path.split('/').at(-1) : path;
      requests.set(name, (requests.get(name) || 0) + 1);
      if (!path.startsWith('modules/') && !path.startsWith('roads/')) {
        return Response.json({ asset: { version: '2.0' }, scenes: [{}] });
      }
      if (duringPreview && name.endsWith('.lod1.glb')) {
        const click = duringPreview;
        duringPreview = null;
        await delay(0);
        click();
      }
      if (name === failOnce && requests.get(name) === 1) return new Response(null, { status: 404 });
    }
    return new Response(await readFile(url, { signal }));
  };

  // A distinct module URL gives each test a fresh viewer, like a page reload.
  await import(new URL('viewer/app.js?test=' + ++run, root));
  const stat = window.__d3;
  await waitFor(() => stat.done);
  tick();
  assert.equal(stat.modules, 37);
  assert.equal(scene.getObjectByName('buildings').children.length, 37);
  assert.equal(byId('building').children.length, 37);
  for (const id of ['E2', 'E3', 'R6']) assert.equal(requests.get(id + '.glb'), 1, id + ' duplicate download');
  return { stat, requests, events };
}

function choose(id) {
  const dropdown = byId('building');
  dropdown.value = id;
  return dropdown.onchange();
}
function boundsOf(id) {
  const holder = scene.getObjectByName('buildings').children.find(o => o.name === id);
  return new Box3().setFromObject(holder, true);
}
function assertFocused(id) {
  tick();
  assert.equal(window.__d3.selected, id);
  assert.equal(byId('info-detail').textContent, '상세 모델');
  const bounds = boundsOf(id);
  assert.ok(!bounds.isEmpty(), id);
  for (let i = 0; i < 8; i++) {
    const p = new Vector3(...['x', 'y', 'z'].map((axis, k) => (i & (1 << k) ? bounds.max : bounds.min)[axis]));
    p.project(camera);
    assert.ok(Math.abs(p.x) < 0.95 && Math.abs(p.y) < 0.95 && Math.abs(p.z) <= 1,
      id + ' outside the viewport at width ' + innerWidth);
  }
  assert.equal(window.__pick(innerWidth / 2, innerHeight / 2), id, id + ' obscured at screen centre');
}

await test('Preset takes priority, then all 37 buildings fit landscape and portrait', async () => {
  const { stat, events } = await start('view=academic&b=H501');
  assert.equal(stat.lod0, 37);
  assert.equal(stat.selected, 'H501');
  const preset = id => index.views.find(v => v.id === id);
  assert.ok(camera.position.distanceTo(new Vector3(...preset('academic').eye)) < 0.01);
  const view = preset('overview');
  window.__setView(view.eye, view.target, view.fov);
  for (const [width, height] of [[1200, 830], [390, 844]]) {
    globalThis.innerWidth = width;
    globalThis.innerHeight = height;
    events.dispatchEvent(new Event('resize'));
    for (const { id } of index.modules) {
      await choose(id);
      assertFocused(id);
    }
  }
  assert.deepEqual(stat.errors, []);
});

await test('Lite deep link, on-demand detail, rapid switches and release on close', async () => {
  const { stat, requests } = await start('lite=1&b=E1');
  assert.equal(stat.lod0, baseCount + 1);
  assert.equal(requests.get('E1.lod1.glb'), 1);
  assert.equal(requests.get('E1.glb'), 1);
  assertFocused('E1');
  assert.equal(requests.has('H501.glb'), false);
  await choose('H501');
  assertFocused('H501');
  assert.equal(stat.lod0, baseCount + 1);
  await Promise.all(['H202', 'H301', 'R4', 'E5', 'R7', 'H202', 'E8'].map(choose));
  assertFocused('E8');
  assert.equal(stat.lod0, baseCount + 1);
  byId('info-x').onclick();
  assert.equal(stat.lod0, baseCount);
  assert.equal(stat.selected, null);
  assert.ok(!location.searchParams.has('b'));
  assert.deepEqual(stat.errors, []);
});

await test('Explicit camera takes priority and E6 still refines on approach', async () => {
  const { stat, requests } = await start('lite=1&b=E1&view=academic&cam=110,345,1010,62,60,185,40');
  assert.ok(camera.position.distanceTo(new Vector3(110, 345, 1010)) < 0.01);
  assert.equal(camera.fov, 40);
  window.__setView([-296, 130, -105], [-296, 88, -178], 45);
  for (let i = 0; i < 8; i++) tick();
  await waitFor(() => stat.lod0 === baseCount + 2);
  assert.equal(requests.get('E6.glb'), 1);
  assert.deepEqual(stat.errors, []);
});

await test('Failed detail preserves the preview and can be retried', async () => {
  const { stat, requests } = await start('lite=1&b=H501', { failOnce: 'H501.glb' });
  assert.equal(stat.errors.length, 1);
  assert.match(stat.errors[0], /404.*H501\.glb/);
  assert.match(byId('info-detail').textContent, /원거리 모델 표시 중/);
  assert.ok(!boundsOf('H501').isEmpty());
  assert.equal(stat.lod0, baseCount);
  await choose('H202');
  await choose('H501');
  assertFocused('H501');
  assert.equal(requests.get('H501.glb'), 2);
  assert.equal(stat.errors.length, 1);
});

await test('A preset selected during preview loading cancels the original building link', async () => {
  const { stat } = await start('lite=1&b=H501', {
    duringPreview() { byId('views').children.find(b => b.dataset.view === 'academic').onclick(); }
  });
  const academic = index.views.find(v => v.id === 'academic');
  assert.equal(location.searchParams.get('view'), 'academic');
  assert.ok(!location.searchParams.has('b'));
  assert.ok(!stat.selected);
  assert.ok(camera.position.distanceTo(new Vector3(...academic.eye)) < 0.01);
  assert.deepEqual(stat.errors, []);
});

await test('Sharing while a building loads omits the previous camera', async () => {
  const { stat } = await start('lite=1&b=E1&view=academic');
  let copied;
  navigator.clipboard = { async writeText(href) { copied = new URL(href); } };
  const loading = choose('H501');
  assert.match(byId('info-detail').textContent, /불러오는 중/);
  await byId('share').onclick();
  await loading;
  for (const url of [copied, location]) {
    assert.equal(url.searchParams.get('b'), 'H501');
    assert.ok(!url.searchParams.has('cam'));
    assert.ok(!url.searchParams.has('view'));
  }
  assertFocused('H501');
  assert.deepEqual(stat.errors, []);
});

await test('Review links and dropdown share the preset camera and clear building focus', async () => {
  const { stat, requests } = await start('lite=1&view=p2street&b=E8');
  const places = byId('places');
  assert.equal(places.value, 'p2street');
  assert.equal(stat.selected, 'E8');
  assert.ok(camera.position.distanceTo(new Vector3(-98.2, 86.05, -105.5)) < 0.01);
  assert.equal(camera.fov, 64);
  assert.equal(new Set(places.children.map(o => o.value)).size, 20);
  for (const option of places.children) {
    places.value = option.value;
    places.onchange();
    tick();
    assert.equal(location.searchParams.get('view'), option.value);
    assert.ok(!location.searchParams.has('b') && !location.searchParams.has('cam'));
    assert.equal(stat.selected, null);
    assert.equal(places.value, option.value);
    assert.ok(camera.position.toArray().every(Number.isFinite));
  }
  byId('views').children.find(b => b.dataset.view === 'overview').onclick();
  assert.equal(places.value, '');
  for (const name of ['r1-east-parking.glb', 'r7-kerbs.glb', 'research-roundabout-stone.glb']) {
    assert.equal(requests.get('landmarks/' + name), 1, name);
  }
  assert.deepEqual(stat.errors, []);
});

await test('Roads use a constant depth offset and lite mode respects hidden landmarks', async () => {
  const { stat, requests } = await start('lite=1&landmarks=0');
  assert.equal(requests.has('landmarks/research-roundabout-stone.glb'), false);
  const road = scene.getObjectByName('roads').getObjectByProperty('isMesh', true);
  assert.ok(road.material.polygonOffset);
  assert.equal(road.material.polygonOffsetFactor, 0);
  assert.equal(road.material.polygonOffsetUnits, -2);
  assert.deepEqual(stat.errors, []);
});
