// DGIST campus 3D interim viewer — static files only (no server API, no external CDN).
// Uses the embedded index.json, places each building module at its translation (glTF frame: X east, Y height, Z south).
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { KTX2Loader } from 'three/addons/loaders/KTX2Loader.js';   // o55_texmem: KHR_texture_basisu (non-module layers), transcoder bundled in viewer/lib
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { CSS2DRenderer, CSS2DObject } from 'three/addons/renderers/CSS2DRenderer.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/addons/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const q = new URLSearchParams(location.hash.slice(1) || location.search);
const lite = q.get('lite') !== '0';
const getAsset = (path, signal) => globalThis.unpackAsset(path,signal);
const compact = s => String(s).normalize('NFC').toUpperCase().replace(/[\s·_.-]/g,'');
const $ = id => document.getElementById(id);
const canvas = $('c');
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: q.has('capture'), powerPreference: 'high-performance' });
renderer.setPixelRatio(lite ? Math.min(devicePixelRatio, 1.5) : Math.min(Math.max(devicePixelRatio, 1.25), 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = q.get('tm') === 'neutral' ? THREE.NeutralToneMapping : THREE.ACESFilmicToneMapping; renderer.info.autoReset = false;
renderer.shadowMap.enabled = !lite; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(45, 1, 1, 20000);
const labels = new CSS2DRenderer(); labels.domElement.style.cssText = 'position:fixed;inset:0;pointer-events:none';
document.body.appendChild(labels.domElement);

const idx = globalThis.campusIndex;
// ---- sky, sun, image-based light ----
const az = THREE.MathUtils.degToRad(+(q.get('az') ?? idx.sun?.azimuth_deg ?? 222)), el = THREE.MathUtils.degToRad(+(q.get('el') ?? idx.sun?.elevation_deg ?? 40));
const sunDir = new THREE.Vector3(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el)); // azimuth from north, clockwise
const HORIZON = new THREE.Color(0xd3e3f0), ZENITH = new THREE.Color(0x3f7fcf), HAZE = new THREE.Color(0xc4d6e6);
function skyMaterial() {
  return new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { top: { value: ZENITH }, hor: { value: HORIZON }, low: { value: HAZE }, sun: { value: sunDir } },
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform vec3 top, hor, low, sun; varying vec3 d;
      void main(){ vec3 n = normalize(d); float h = n.y;
        vec3 c = h > 0.0 ? mix(hor, top, pow(h, 0.55)) : mix(hor, low, clamp(-h * 6.0, 0.0, 1.0));
        float s = max(dot(n, sun), 0.0); c += vec3(1.0, 0.93, 0.8) * (pow(s, 900.0) * 6.0 + pow(s, 24.0) * 0.16 + pow(s, 4.0) * 0.05);
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` });
}
const sky = new THREE.Mesh(new THREE.SphereGeometry(15000, 32, 16), skyMaterial()); sky.frustumCulled = false; sky.renderOrder = -1; scene.add(sky);
// o36_light: image-based light from a CC0 sky HDRI (viewer/env/sky-1k.hdr, sun disk removed — the DirectionalLight is the sun),
// lower hemisphere = sunlit ground (bounce light onto shaded walls), rebuilt after a WebGL context loss (headless Chromium and some GPUs drop the
// first context once; the PMREM render target was lost and shaded walls went black). Values matched to photos (review o36_light): sunlit white stone ~226, shaded ~155 sRGB.
// Tuning for tests only: ?exp= ?envI= ?sun= ?rho= ?tm=neutral ?env=proc ?sc= ?et= ?gE=
// o64_light: neutral white balance — the CC0 sky map is cyan-blue, so every grey wall read blue (photos b* +2.5, render -4.1). The sky light is tinted
// (et, luminance kept) and the sun is a little warmer (sc, intensity raised to keep its luminance); the visible sky stays blue. Glass gets its own
// environment strength (gE; three r163+ only honours envMapIntensity when the material carries its own envMap). Values: review o64_light.
const LIGHT = { exp: +(q.get('exp') ?? 0.75), envI: +(q.get('envI') ?? 0.8), sun: +(q.get('sun') ?? 3.3), rho: +(q.get('rho') ?? 0.3), hemi: +(q.get('hemi') ?? 0),
  sc: q.get('sc') ?? '#ffdcb8', et: (q.get('et') || '1.125,0.987,0.764').split(',').map(Number), gE: +(q.get('gE') ?? 1.1), fogc: q.get('fogc') ?? '',
  ground: (q.get('gt') || '1.06,1.0,0.86').split(',').map(Number), sky: q.get('env') !== 'proc' };
renderer.toneMappingExposure = LIGHT.exp;
const ENV_URL = 'viewer/env/sky-1k.hdr';
let skyTex = null; const GLASS = new Set();
function procEnv(pm) { const es = new THREE.Scene(); es.add(new THREE.Mesh(new THREE.SphereGeometry(50, 32, 16), skyMaterial()));
  const g = new THREE.Mesh(new THREE.CircleGeometry(50, 24), new THREE.MeshBasicMaterial({ color: 0x8f957e })); g.rotation.x = -Math.PI / 2; g.position.y = -4; es.add(g);
  return pm.fromScene(es, 0.02).texture; }
function buildEnv() {
  const pm = new THREE.PMREMGenerator(renderer), old = scene.environment;
  scene.environment = skyTex ? pm.fromEquirectangular(skyTex).texture : procEnv(pm); pm.dispose(); if (old) old.dispose();
  // the HDRI sun sits at u = 0.5 (+X); turn it to the viewer's sun azimuth
  scene.environmentRotation.set(0, skyTex ? -Math.atan2(sunDir.z, sunDir.x) : 0, 0); renderer.shadowMap.needsUpdate = true;
  for (const mt of GLASS) { mt.envMap = scene.environment; mt.envMapRotation.copy(scene.environmentRotation); }
}
function tintSky(t) { const d = t.image.data, n = t.image.width * t.image.height / 2; for (let i = 0; i < n; i++) for (let k = 0; k < 3; k++) d[i * 4 + k] *= LIGHT.et[k]; }
function fillGround(t) {   // radiance of sunlit ground in sky-map units (horizontal sky irradiance = pi there, scaled by envI at render time)
  const d = t.image.data, w = t.image.width, h = t.image.height, Lg = LIGHT.rho * (LIGHT.sun * Math.max(sunDir.y, 0) / LIGHT.envI + Math.PI) / Math.PI;
  const hor = [0, 0, 0]; for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) hor[k] += d[((h / 2 - 1) * w + x) * 4 + k] / w;
  for (let r = h / 2; r < h; r++) { const f = Math.min(1, (r - h / 2 + 0.5) / (h * 3 / 180));
    for (let x = 0; x < w; x++) for (let k = 0; k < 3; k++) d[(r * w + x) * 4 + k] = hor[k] * (1 - f) + Lg * LIGHT.ground[k] * f; }
  t.needsUpdate = true;
}
buildEnv();
canvas.addEventListener('webglcontextrestored', () => buildEnv());
const envReady = !LIGHT.sky ? Promise.resolve() : (async () => {
  const [m,skyData] = await Promise.all([import('three/addons/loaders/HDRLoader.js'), getAsset(ENV_URL)]);
  const u=URL.createObjectURL(new Blob([skyData],{type:'application/octet-stream'}));
  try { return await new m.HDRLoader().setDataType(THREE.FloatType).loadAsync(u); } finally { URL.revokeObjectURL(u); }
})()
  .then(t => { stat.req++; t.mapping = THREE.EquirectangularReflectionMapping; tintSky(t); fillGround(t); skyTex = t; buildEnv(); })
  .catch(e => { stat.errors.push('env ' + e); });
scene.environmentIntensity = LIGHT.envI;
scene.fog = new THREE.FogExp2(LIGHT.fogc ? new THREE.Color(LIGHT.fogc).getHex() : HORIZON.getHex(), 0.00019);
if (LIGHT.hemi) scene.add(new THREE.HemisphereLight(0xcfe0f5, 0x7b7462, LIGHT.hemi));
const sun = new THREE.DirectionalLight(new THREE.Color(LIGHT.sc), LIGHT.sun); sun.castShadow = !lite;
const SC = new THREE.Vector3(70, 60, 190); sun.position.copy(SC).addScaledVector(sunDir, 1500); sun.target.position.copy(SC);
Object.assign(sun.shadow.camera, { left: -820, right: 820, top: 820, bottom: -820, near: 100, far: 3200 });
sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -0.0003; sun.shadow.normalBias = 0.35; sun.shadow.radius = 3;
scene.add(sun, sun.target);
const shadowDirty = () => { renderer.shadowMap.needsUpdate = true; };

// ---- optional ambient occlusion (GTAO) + MSAA: "입체 음영" checkbox or ?ao=1; off by default because it costs about a quarter of the frame rate ----
let ao = !lite && q.get('ao') === '1', composer = null;
function buildComposer() {
  composer = new EffectComposer(renderer, new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }));
  composer.addPass(new RenderPass(scene, camera));
  const g = new GTAOPass(scene, camera, 4, 4);
  g.updateGtaoMaterial({ radius: 3.5, distanceExponent: 1.4, thickness: 1.6, scale: 1.1, samples: 12, distanceFallOff: 1, screenSpaceRadius: false });
  // ground overlays (roads, paving, water) sit a few cm above the terrain; leave them out of the AO depth/normal pass so they do not self-occlude
  const ro = g._renderOverride.bind(g);
  g._renderOverride = (...a) => { const hid = ['roads', 'grounds', 'water'].map(k => groups[k]).filter(x => x && x.visible); hid.forEach(x => { x.visible = false; }); sky.visible = false;
    try { ro(...a); } finally { hid.forEach(x => { x.visible = true; }); sky.visible = true; } };
  g.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 4, radiusExponent: 1, rings: 2, samples: 12 });
  g.blendIntensity = 0.7; composer.addPass(g); composer.addPass(new OutputPass());
  composer.setPixelRatio(renderer.getPixelRatio()); composer.setSize(innerWidth, innerHeight);
}


let walk = false, yaw = 0, pitch = 0, previousOrbit = null; const keys = {};
const orbit = new OrbitControls(camera, canvas); orbit.enableDamping = true; orbit.maxPolarAngle = Math.PI * 0.495; orbit.minDistance = 8; orbit.maxDistance = 5000;
const loader = new GLTFLoader();
const transBase='viewer/lib/three/examples/jsm/libs/basis/';
const ktx2 = new KTX2Loader().setTranscoderPath('').setWorkerLimit(2).detectSupport(renderer);
const transcoder = new Map();
const basisManager=new THREE.LoadingManager();
basisManager.setURLModifier(url => transcoder.get(url)||url);
ktx2.manager = basisManager;
{ const init = ktx2.init.bind(ktx2); let p0 = null; ktx2.init = () => p0 || (p0 = (async () => { const gl = renderer.getContext();   // o55_texmem: pick the GPU format at first use, never while the context is lost
  if (gl.isContextLost()) await new Promise(r => renderer.domElement.addEventListener('webglcontextrestored', () => setTimeout(r, 0), { once: true }));
  ktx2.detectSupport(renderer);
  for (const n of ['basis_transcoder.js','basis_transcoder.wasm']) {
    const bytes=await getAsset(transBase+n);
    transcoder.set(n,URL.createObjectURL(new Blob([bytes],{type:n.endsWith('.wasm')?'application/wasm':'text/javascript'})));
  }
  try {return await init();} finally {for (const link of transcoder.values()) URL.revokeObjectURL(link);transcoder.clear();} })()); }   // (extensions read as absent during a context loss -> KTX2Loader would decode to RGBA32)
loader.setKTX2Loader(ktx2); window.__ktx2 = ktx2;
// Do not retain disposable selections in the permanent decoded image cache.
const detailLoader = new GLTFLoader().setKTX2Loader(ktx2);
const stat = { req: 1, bytes: 0, loaded: 0, failed: 0, modules: 0, lod0: 0, t0: performance.now(), errors: [], lite };
window.__d3 = stat;
// o55_texmem: GLBs stay self-contained, but byte-identical embedded images (same clean-material tile in many modules) decode and upload once:
// every parser's loadImageSource is keyed by a content hash, so all copies share one THREE.Source (three keeps one GL texture per source+params).
const texShare = new Map(), stat_o55 = { shared: 0, unique: 0 }; stat.textures = stat_o55;
function h64(buf) { const u = new Uint8Array(buf), n = u.length >> 2, w = new Uint32Array(buf, 0, n); let a = 0x811c9dc5 ^ u.length, b = 0x9747b28c;
  for (let i = 0; i < n; i++) { const x = w[i]; a = Math.imul(a ^ x, 0x01000193); b = Math.imul(b ^ ((x >>> 13) | (x << 19)), 0x5bd1e995) ^ (b >>> 15); }
  for (let i = n << 2; i < u.length; i++) { a = Math.imul(a ^ u[i], 0x01000193); b = Math.imul(b ^ u[i], 0x5bd1e995); }
  return (a >>> 0).toString(16) + '.' + (b >>> 0).toString(16) + '.' + u.length; }
loader.register(parser => { const orig = parser.loadImageSource;
  parser.loadImageSource = function (si, ld) {
    if (this.sourceCache[si] !== undefined) return this.sourceCache[si].then(t => t && t.clone());
    const def = this.json.images[si]; if (def.bufferView === undefined) return orig.call(this, si, ld);
    const pr = this.getDependency('bufferView', def.bufferView).then(buf => { const key = h64(buf) + (def.mimeType || ''); let base = texShare.get(key);
      if (base) { stat_o55.shared++; return base.then(t => { if (!t) return null; const c = t.clone(); c.userData = { ...t.userData }; return c; }); }
      stat_o55.unique++; delete this.sourceCache[si]; base = orig.call(this, si, ld); texShare.set(key, base); return base; });
    this.sourceCache[si] = pr; return pr; };
  return { name: 'D3_o55_shared_images' }; });

// ---- loading progress ----
const L = idx.layers, sum = a => a.reduce((s, x) => s + (x.bytes || 0), 0);
const veg = (L.vegetation || []).filter(v => !lite || v.lite !== false);
const useLandmarks = q.get('landmarks') !== '0' && !lite;
const forecourtLite = new Set(['r1-east-parking','r7-kerbs','research-roundabout-stone','r1-stone-sphere', 'o398-r1-forecourt-paving', 'o350-v6-central', 'o350-v6-connector', 'o350-v6-sphere', 'o350-v6-lettering']);
const loadLandmark = l => useLandmarks || l.id === 'o350-r1-logo-v2' || (lite && q.get('landmarks') !== '0' && forecourtLite.has(l.id));
// Some modules use the same file for both LODs. Count and fetch it only once.
const hasPreview = m => m.lod1 && m.lod1 !== m.lod0;
let total = (L.terrain.bytes || 0) + (L.terrain.backdrop_bytes || 0) + sum(L.roads) + sum(L.grounds) + sum(L.water || []) + sum(veg) + sum(L.landmarks.filter(loadLandmark))
  + idx.modules.reduce((s, m) => s + (hasPreview(m) ? m.lod1_bytes : 0) + (!lite || !hasPreview(m) ? m.bytes : 0), 0);
const bar = $('bar'), barText = $('bartext');
function progress() {
  const f = Math.min(1, stat.bytes / Math.max(total, 1)); bar.style.width = (f * 100).toFixed(1) + '%';
  barText.textContent = stat.done ? '' : `불러오는 중 ${Math.round(f * 100)}% · ${(stat.bytes / 1e6).toFixed(0)} / ${(total / 1e6).toFixed(0)} MB`;
  if (stat.done) {
    $('load').classList.add('done'); $('splash').hidden=true; window.desktopReady=true;
    if(stat.errors.length) note('일부 데이터를 불러오지 못했습니다. 표시 설정에서 오류 개수를 확인하세요.');
  }
}
async function load(rel, v, signal) {
  stat.req++;
  const url = '';
  const buf = await getAsset(rel, signal);
  signal?.throwIfAborted?.();
stat.bytes += buf.byteLength; progress();
  const g = await (signal ? detailLoader : loader).parseAsync(buf, url); stat.loaded++; return g.scene;
}
// o83_perf2: identical materials shared across GLBs (one uniform refresh per material), one copy per shader variant, static matrices
const o83 = { mats: new Map(), key: new WeakMap() }; stat.o83 = { meshes: 0, shared: 0, split: 0, skipped: 0 };
function o83tex(t) { return 'T' + [t.source && t.source.uuid, t.mapping, t.wrapS, t.wrapT, t.magFilter, t.minFilter, t.anisotropy, t.format, t.type, t.internalFormat,
  t.colorSpace, t.flipY, t.premultiplyAlpha, t.generateMipmaps, t.unpackAlignment, t.channel, t.offset.x, t.offset.y, t.repeat.x, t.repeat.y, t.rotation,
  t.center.x, t.center.y, t.matrixAutoUpdate, t.isCompressedTexture ? 1 : 0, t.mipmaps ? t.mipmaps.length : -1].join(','); }
function o83val(v) { if (v === null || v === undefined || typeof v !== 'object') return typeof v === 'function' ? null : String(v);
  if (v.isTexture) return o83tex(v); if (v.isColor) return 'C' + v.r + ',' + v.g + ',' + v.b;
  if (v.isVector2 || v.isVector3 || v.isVector4 || v.isMatrix3 || v.isMatrix4 || v.isEuler) return 'V' + v.toArray().join(',');
  if (Array.isArray(v)) { const a = v.map(o83val); return a.includes(null) ? null : '[' + a.join(';') + ']'; }
  try { return 'J' + JSON.stringify(v); } catch (e) { return null; } }
const O83_SKIP = new Set(['uuid', 'id', 'name', 'userData', '_listeners', 'version']);
function o83key(mt, c) {
  if (mt.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile || mt.customProgramCacheKey !== THREE.Material.prototype.customProgramCacheKey) return null;
  const g = c.geometry, at = g.attributes, glass = GLASS.has(mt), k = [mt.type, glass ? 'GLASS' : '',
    c.isInstancedMesh ? 'I' + (c.instanceColor ? 'c' : '') + (c.morphTexture ? 'm' : '') : 'M', c.isSkinnedMesh ? 'S' : '', c.isBatchedMesh ? 'B' : '', c.receiveShadow ? 'r' : '',
    Object.keys(at).sort().map(n => n + at[n].itemSize).join(','), Object.keys(g.morphAttributes).join(','), g.morphTargetsRelative ? 'R' : ''];
  for (const n of Object.keys(mt).sort()) { if (O83_SKIP.has(n) || (glass && (n === 'envMap' || n === 'envMapRotation'))) continue;
    const v = o83val(mt[n]); if (v === null) return null; k.push(n + '=' + v); }
  return k.join('|'); }
function o83share(o, share) { o.traverse(c => { c.updateMatrix(); c.matrixAutoUpdate = false;   // loaded layers are static (never moved after load)
  if (!share || !c.isMesh || Array.isArray(c.material)) return; const mt = c.material, k = o83key(mt, c); stat.o83.meshes++;
  if (k === null) { stat.o83.skipped++; return; }
  const hit = o83.mats.get(k); if (hit) { if (hit !== mt) { c.material = hit; stat.o83.shared++; } return; }
  const own = o83.key.get(mt); if (own === undefined) { o83.key.set(mt, k); o83.mats.set(k, mt); return; }
  const cl = mt.clone(); if (GLASS.has(mt)) GLASS.add(cl); o83.key.set(cl, k); o83.mats.set(k, cl); c.material = cl; stat.o83.split++; }); }
function prep(o, { cast = true, recv = true, offset = 0, env = 1, glass = false, share = true } = {}) {
  o.traverse(m => { if (!m.isMesh) return; m.castShadow = cast; m.receiveShadow = recv;
    for (const mt of [].concat(m.material)) { if (offset) { mt.polygonOffset = true; mt.polygonOffsetFactor = 0; mt.polygonOffsetUnits = offset; }
      mt.envMapIntensity = env; if (mt.map) mt.map.anisotropy = 8;
      if (glass && LIGHT.gE > 0 && mt.metalness === 1 && mt.metalnessMap) { GLASS.add(mt); mt.envMap = scene.environment; mt.envMapRotation.copy(scene.environmentRotation); mt.envMapIntensity = LIGHT.gE; } } });   // note: three r163+ ignores envMapIntensity for materials lit by scene.environment (all layers here) — scene.environmentIntensity rules
  o83share(o, share); shadowDirty(); return o;   // o83_perf2
}
const fail = e => { stat.errors.push(String(e)); };

// terrain height (bilinear) for walk mode
let grid = null;
function heightAt(e, n) {
  if (!grid) return 70; const g = grid, fi = (e - g.east0_m) / g.step_m, fj = (n - g.north0_m) / g.step_m;
  const i = Math.max(0, Math.min(g.cols - 2, Math.floor(fi))), j = Math.max(0, Math.min(g.rows - 2, Math.floor(fj)));
  const u = Math.min(1, Math.max(0, fi - i)), v = Math.min(1, Math.max(0, fj - j)), H = (jj, ii) => g.data[jj * g.cols + ii];
  return H(j, i) * (1 - u) * (1 - v) + H(j, i + 1) * u * (1 - v) + H(j + 1, i) * (1 - u) * v + H(j + 1, i + 1) * u * v;
}

// ---- views ----
const vbox = $('views');
const viewNames = {overview:'전경', E1:'대학본부', E8:'학술정보관', gate:'정문', dorm:'생활관', bisul_gate:'비슬빌리지', research:'연구동', academic:'학사동', west:'서쪽 상공'};
const reviewViews = idx.reviewViews || [];
const views = Object.fromEntries([...idx.views,...reviewViews].map(v => [v.id, v]));
const places = $('places');
for (const v of reviewViews) {
  const opt = document.createElement('option'); opt.value = v.id; opt.textContent = v.name; places.appendChild(opt);
}
places.onchange=()=>{if(places.value){go(places.value);places.blur();}};
function setView(eye, target, fov) { setWalk(false); camera.fov = fov || 45; camera.updateProjectionMatrix(); camera.position.set(...eye); orbit.target.set(...target); orbit.update(); }
function go(id, share = true) {
  const v = views[id]; if (!v) return;
  setView(v.eye, v.target, v.fov); markView(id);
  if (share) {
    if (sel) select(null, false);
    markView(id);
    closeMenu();
    shareURL({ view: id, b: null });
  }
}
function markView(id) { places.value = reviewViews.some(v=>v.id===id) ? id : ""; for (const b of vbox.children) b.classList.toggle('on', b.dataset.view === id); }
for (const v of idx.views) { const b = document.createElement('button'); b.textContent = viewNames[v.id]||v.name; b.dataset.view = v.id; b.onclick = () => go(v.id); vbox.appendChild(b); }
window.__setView = setView;

// ---- layers ----
const groups = {}; for (const k of ['buildings', 'trees', 'forest', 'water', 'grounds', 'roads', 'landmarks', 'backdrop']) { groups[k] = new THREE.Group(); groups[k].name = k; scene.add(groups[k]); }
const tg = L.terrain.height_grid;
const groundData = getAsset(tg.file).then(b => {stat.req++; grid={...tg,data:new Float32Array(b)};});
const jobs=[envReady,groundData];
jobs.push(load(L.terrain.glb, L.terrain.v).then(o => {o.userData.campusTerrain=true; o.visible=!solo; scene.add(prep(o,{cast:false,env:0.6}));}));
if (L.terrain.backdrop) jobs.push(load(L.terrain.backdrop, L.terrain.backdrop_v).then(o => groups.backdrop.add(prep(o, { cast: false, recv: false, env: 0.6 }))).catch(fail));
for (const r of L.roads) jobs.push(load(r.glb, r.v).then(o => groups.roads.add(prep(o, { cast: false, offset: -2 }))).catch(fail));
for (const g of L.grounds) jobs.push(load(g.glb, g.v).then(o => groups.grounds.add(prep(o, { cast: false, offset: -3 }))).catch(fail));
for (const w of L.water || []) jobs.push(load(w.glb, w.v).then(o => { prep(o, { cast: false, offset: -1, env: 1.4 }); groups.water.add(o); }).catch(fail));
for (const v of veg) jobs.push(load(v.glb, v.v).then(o => groups[v.kind === 'forest' ? 'forest' : 'trees'].add(prep(o, { recv: v.kind !== 'forest', env: 0.7 }))).catch(fail));

// buildings: LOD1 first (light), then LOD0 nearest-first
const cam0 = (q.get('cam') || '').split(',').map(Number);
const hasCam = cam0.length >= 6 && cam0.every(Number.isFinite);
const preset = Object.hasOwn(views, q.get('view')) ? views[q.get('view')] : null;
if (hasCam) setView(cam0.slice(0, 3), cam0.slice(3, 6), cam0[6] || 45); else go(preset?.id || 'overview', false);
const mods = idx.modules.map(m => ({ ...m, holder: new THREE.Group(), bounds: new THREE.Box3() }));
const initialBuilding = mods.find(m => m.id === q.get('b')?.toUpperCase());
let sel = null, focusPending = false, solo=false;
for (const m of mods) {
  m.holder.position.set(...m.translation); m.holder.name = m.id; groups.buildings.add(m.holder);
  const div = document.createElement('div'); div.className = 'lbl';
  div.innerHTML = `<b>${m.id}</b> ${m.name}`; m.div = div;
  m.label = new CSS2DObject(div); m.label.center.set(0.5, 1); m.label.visible = false; m.holder.add(m.label);
  m.lw = 14 + 7.5 * (m.id.length + 1) + 12.5 * m.name.length;
}
// Only dispose non-shared stand-ins and temporary lite details, never the scene's sky map.
function dropModel(o) {
  o.traverse(c => {
    c.geometry?.dispose();
    for (const mt of c.material ? [].concat(c.material) : []) {
      GLASS.delete(mt);
      for (const k in mt) if (k !== 'envMap' && mt[k]?.isTexture) mt[k].dispose();
      mt.dispose();
    }
  });
}
function mount(m, model, full) {
  if (!m.model) stat.modules++;
  if (m.model) {
    m.holder.remove(m.model);
    if (m.model !== m.preview) dropModel(m.model);
  }
  m.holder.add(model);
  m.model = model;
  stat.lod0 += Number(full) - Number(!!m.full);
  m.full = full;
  // Absolute-coordinate modules (E1) have a zero translation. Use actual world bounds for labels and navigation.
  m.bounds.setFromObject(m.holder, true);
  m.bounds.getCenter(m.label.position).sub(m.holder.position);
  m.label.position.y = m.bounds.max.y + 5 - m.holder.position.y;
  if (sel === m) refreshSelection();
}
await Promise.all(mods.filter(hasPreview).map(async m => {
  try {
    const o = prep(await load(m.lod1, m.lod1_v), { env: 1.35, glass: true, share: false });
    mount(m, o, false);
    if (lite) m.preview = o;
  } catch (e) { fail(e); }
}));
const order = [...mods].sort((a, b) => Number(b === initialBuilding) - Number(a === initialBuilding)
  || camera.position.distanceTo(a.holder.position) - camera.position.distanceTo(b.holder.position));
let next = 0;
async function worker() {
  while (next < order.length) {
    // A selection made during startup gets the next free worker.
    const selectedIndex = sel ? order.indexOf(sel, next) : -1;
    if (selectedIndex > next) [order[next], order[selectedIndex]] = [sel, order[next]];
    const m = order[next++];
    if (lite && m.preview) continue;
    try {
      const o = await load(m.lod0, m.v);
      mount(m, prep(o, { env: 1.35, glass: true }), true);
    } catch (e) {
      fail(e);
      m.detailError = true;
      if (m === sel) refreshSelection();
    }
  }
}
jobs.push(worker(), worker(), worker(), worker());
for (const l of L.landmarks) if (loadLandmark(l)) jobs.push(load(l.glb, l.v).then(o => groups.landmarks.add(prep(o))).catch(fail));

// ---- UI ----
let showLabels = q.get('labels') === '1';
if (q.get('ui') === '0') document.body.classList.add('noui');
if (ao) buildComposer();
const toggles = [['roads','도로',null],['labels', '건물 이름', () => showLabels, v => { showLabels = v; }], ['ao', '입체 음영', () => ao, v => { ao = v; if (v && !composer) buildComposer(); }], ['trees', '나무', null], ['forest', '숲', null], ['water', '수면', null],
  ['grounds', '지상부', null], ['landmarks', '조형물', null], ['backdrop', '배경 지형', null]];
for (const [id, name, get, set] of toggles) {
  const lab = document.createElement('label'), cb = document.createElement('input'); cb.type = 'checkbox'; cb.id = 't-' + id;
  cb.checked = get ? get() : q.get(id) !== '0'; if (!get) groups[id].visible = cb.checked;
  cb.onchange = () => { if (set) set(cb.checked); else { groups[id].visible = cb.checked; shadowDirty(); } };
  const onChange=cb.onchange;cb.onchange=()=>{if(solo&&!get)isolate(false); onChange(); shareURL({[id]:cb.checked?'1':'0'});};
  lab.append(cb, name); $('toggles').appendChild(lab);
}
$('quality').textContent = lite?'가벼운 모드 · 선택한 건물만 상세 표시':'전체 품질 · 모든 건물 상세 표시';
$('lite').textContent = lite?'전체 품질로 전환':'가벼운 모드로 전환';
function switchQuality() {
  shareCam();shareURL({lite:lite?'0':'1',ao:ao?'1':'0',walk:walk?'1':null});
  location.reload();
}
$('lite').onclick = switchQuality;
$('low').onclick = switchQuality;
$('dismiss').onclick = () => $('hint').classList.remove('show');
// walk mode
function setWalk(on) {
  const was = walk;
  if(on&&solo)isolate(false); if(on&&!was) previousOrbit={eye:camera.position.clone(),target:orbit.target.clone(),fov:camera.fov};
  walk = on;
  $('walkhelp').hidden=!on;
  $('mode').classList.toggle('on',on);
  if(!on&&was&&previousOrbit){
    camera.position.copy(previousOrbit.eye); orbit.target.copy(previousOrbit.target); camera.fov=previousOrbit.fov;camera.updateProjectionMatrix();orbit.update();
  }
  for(const a of ['plus','minus','north']) $(a).disabled=on;
   if (was !== on) shareURL({ walk: on ? '1' : null }); orbit.enabled = !on; $('mode').textContent = on ? '궤도 모드로' : '걷기 모드';
  if (on) { camera.fov = 60; camera.updateProjectionMatrix(); const d = new THREE.Vector3(); camera.getWorldDirection(d); yaw = Math.atan2(-d.x, -d.z); pitch = 0;
    const p = camera.position; if (p.y - heightAt(p.x, -p.z) > 3) {
      const t=orbit.target;
      if(sel && !sel.bounds.isEmpty()){
        const size=sel.bounds.getSize(new THREE.Vector3()), c=sel.bounds.getCenter(new THREE.Vector3());
        const h = new THREE.Vector3(p.x-c.x,0,p.z-c.z);
        if (h.lengthSq()<1e-6) h.z=1;
        h.normalize(); const dist=Math.min((size.x/2)/Math.abs(h.x),(size.z/2)/Math.abs(h.z))+12;
        p.copy(c).addScaledVector(h,dist); yaw=Math.atan2(h.x,h.z);
      }else p.set(t.x, 0, t.z);
    } }
}
$('mode').onclick = () => {setWalk(!walk);shareCam();};
addEventListener('blur',()=>{for(const k in keys) keys[k]=false;drag=null;});

addEventListener('keydown', e => {
  if (e.target?.tagName==='INPUT'||e.target?.tagName==='SELECT'||$('about').open||e.ctrlKey||e.altKey||e.metaKey||e.defaultPrevented) return;
  keys[e.code]=true;
  if(e.repeat) return;
  if(e.code==='Escape'){
    if(!$('results').hidden) closeResults();
    else if($('controls').classList.contains('open')) closeMenu();
    else if(walk) $('mode').onclick();
    else select(null);
  }
  if(e.code==='KeyG') $('mode').onclick();
  if(e.code==='Home') go('overview');
  if(e.code==='Slash'){ e.preventDefault();$('query').focus(); }
  if(e.code==='Equal'||e.code==='NumpadAdd') zoomBy(0.76);
  if(e.code==='Minus'||e.code==='NumpadSubtract') zoomBy(1/0.76);
});
addEventListener('keyup', e => { keys[e.code] = false; if (walk && /^Key[WASD]$/.test(e.code)) shareCam(); });
let drag = null;
canvas.addEventListener('pointerdown', e => { if (walk) drag = [e.clientX, e.clientY]; });
addEventListener('pointerup', () => { if (walk && drag) shareCam(); drag = null; });
addEventListener('pointermove', e => { if (!walk || !drag) return; yaw -= (e.clientX - drag[0]) * 0.004; pitch = Math.max(-1.2, Math.min(1.2, pitch - (e.clientY - drag[1]) * 0.004)); drag = [e.clientX, e.clientY]; });

function resize() { const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); if (composer) composer.setSize(w, h); labels.setSize(w, h); camera.aspect = w / h; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();

// labels: nearest first, hide any that would overlap one already placed
const pv = new THREE.Vector3();
function layoutLabels() {
  if (!showLabels) { for (const m of mods) m.label.visible = m === sel && !!m.model; return; }
  const w = innerWidth, h = innerHeight, placed = [], c = [];
  for (const m of mods) { if (!m.model || !m.holder.visible) {m.label.visible=false;continue;} pv.copy(m.label.position).add(m.holder.position); const dist = camera.position.distanceTo(pv); pv.project(camera);
    if (pv.z > 1 || Math.abs(pv.x) > 1.05 || Math.abs(pv.y) > 1.05) { m.label.visible = false; continue; } c.push([dist, m, (pv.x + 1) * w / 2, (1 - pv.y) * h / 2]); }
  c.sort((a, b) => a[0] - b[0]);
  for (const [, m, x, y] of c) { const r = [x - m.lw / 2 - 4, y - 24, x + m.lw / 2 + 4, y + 2];
    const hit = m !== sel && placed.some(p => r[0] < p[2] && r[2] > p[0] && r[1] < p[3] && r[3] > p[1]); m.label.visible = !hit; if (!hit) placed.push(r); }
}

// ---- shareable address: ?view=<id> for a preset, ?cam=x,y,z,tx,ty,tz[,fov] for any camera, &walk=1, &b=<building> ----
function shareURL(patch) {
  for (const [k, v] of Object.entries(patch)) { if (v == null) q.delete(k); else q.set(k, v); }
  if(patch.view) q.delete('cam');
  if(patch.cam) q.delete('view');
  const fragment='#'+q.toString().replace(/%2C/g,',');
  try {history.replaceState(null,'',location.href.split('#')[0]+fragment);} catch {location.hash=fragment;}
}
const r1 = x => Math.round(x * 10) / 10, dv = new THREE.Vector3();
function camString() {
  let t = orbit.target; if (walk) { camera.getWorldDirection(dv); t = dv.multiplyScalar(10).add(camera.position); }
  return [...camera.position.toArray(), ...t.toArray()].map(r1).join(',') + (camera.fov !== 45 ? ',' + r1(camera.fov) : '');
}
function shareCam() {
  // A pending focus still has the old camera. A bare building link frames the new model after loading.
  if (focusPending) { shareURL({ view: null, cam: null, walk: null }); return; }
  markView(null);
  shareURL({ view: null, cam: camString() });
}
let camAtStart = '', shareT = 0;   // share only real camera moves (a plain click also fires start/end); wait for damping to settle
orbit.addEventListener('start', () => { focusPending = false; camAtStart = camString(); });
orbit.addEventListener('end', () => { clearTimeout(shareT); shareT = setTimeout(() => { if (camString() !== camAtStart) shareCam(); }, 700); });



// ---- building info (click a building): name, code, audit stages, last geometry change ----
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), hitP = new THREE.Vector3();
let o83lbl = 8; const selBox = new THREE.Box3Helper(new THREE.Box3(), 0xffc23d); selBox.visible = false; scene.add(selBox);
const fmtT = t => { const d = new Date(t); return !t || isNaN(d) ? '—' : d.toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit', hour: '2-digit', minute: '2-digit', hour12: false }); };
const esc = x => String(x ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
function pick(x, y) {
  ndc.set(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2); ray.setFromCamera(ndc, camera);
  const cand = [];
  for (const m of mods) if (m.holder.visible && m.model && ray.ray.intersectBox(m.bounds, hitP)) cand.push([hitP.distanceTo(ray.ray.origin), m]);
  cand.sort((a, b) => a[0] - b[0]); let best = null, bd = Infinity;
  for (const [d, m] of cand) { if (d > bd) break; const h = ray.intersectObject(m.holder, true).find(i => i.object.isMesh); if (h && h.distance < bd) { bd = h.distance; best = m; } }
  return best;
}
function closeMenu() {
  $('controls').classList.remove('open');
  $('menu').setAttribute('aria-expanded', 'false');
}
const building = $('building');
const collator = new Intl.Collator('ko', { numeric: true });
for (const m of [...mods].sort((a, b) => collator.compare(a.id, b.id))) {
  building.add(new Option(m.id + ' · ' + m.name, m.id));
}
building.disabled = false;
building.onchange = () => select(mods.find(m => m.id === building.value), true, true);
$('menu').onclick = () => $('menu').setAttribute('aria-expanded', $('controls').classList.toggle('open'));

// Fit the bounding box in both landscape and portrait, retaining the orbit's bearing.
function focusBuilding(m) {
  const center = m.bounds.getCenter(new THREE.Vector3()), size = m.bounds.getSize(new THREE.Vector3());
  camera.getWorldDirection(dv);
  // A shallow angle hides lower buildings behind their neighbours.
  dv.y = Math.min(dv.y, -Math.hypot(dv.x, dv.z) * Math.tan(THREE.MathUtils.degToRad(38)));
  dv.normalize();
  const right = new THREE.Vector3().crossVectors(dv, camera.up).normalize();
  const up = new THREE.Vector3().crossVectors(right, dv);
  const tan = Math.tan(THREE.MathUtils.degToRad(45 / 2));
  let distance = 24;
  for (let i = 0; i < 8; i++) {
    const p = new THREE.Vector3(i & 1 ? 0.5 : -0.5, i & 2 ? 0.5 : -0.5, i & 4 ? 0.5 : -0.5).multiply(size);
    const span = Math.max(Math.abs(p.dot(right)) / camera.aspect, Math.abs(p.dot(up)));
    distance = Math.max(distance, 1.24 * span / tan - p.dot(dv));
  }
  setView(center.clone().addScaledVector(dv, -distance).toArray(), center.toArray(), 45);
  markView(null);
}
function refreshSelection() {
  const m = sel;
  selBox.box.copy(m.bounds);
  selBox.visible = !solo && !m.bounds.isEmpty();
  $('info-go').disabled = $('isolate').disabled = m.bounds.isEmpty();
  $('info-detail').textContent = m.full ? '상세 모델' : m.detailError
    ? (m.model ? '상세 모델 로드 실패 · 원거리 모델 표시 중' : '모델 로드 실패') : '상세 모델 불러오는 중…';
  if (focusPending && !m.bounds.isEmpty() && (m.full || m.detailError)) {
    focusPending = false;
    focusBuilding(m);
  }
}
function select(m, share = true, focus = false) {
  const previous = sel, box = $('info');
  closeResults(); $('query').value='';
  if(solo && m!==sel) isolate(false);
  sel = m;
  stat.selected = m?.id ?? null;
  building.value = m?.id ?? '';
  focusPending = !!m && focus;
  if (focusPending) clearTimeout(shareT);
  if (share) shareURL({ b: stat.selected, ...(focusPending ? { view: null, cam: null } : {}) });
  if(previous===m && solo && !focus){refreshSelection();return;}
  if(previous===m && solo) isolate(false);
  if (previous !== m && previous?.preview && previous !== liteE6) {
    previous.pending?.abort();
    previous.pending = null;
    if (previous.full) mount(previous, previous.preview, false);
  }
  if (!m) { box.classList.remove('show'); selBox.visible = false; return; }
  closeMenu();
  box.innerHTML = '<button id="info-x" class="icon" title="선택 해제 (Esc)" aria-label="선택 해제">×</button>'
    + '<div class="t"><b>'+esc(m.id)+'</b> '+esc(m.name)+'</div>'
    + '<div class="s">모델 높이 '+ (m.height_m==null?'—':r1(m.height_m)+' m')+'　·　'+(m.triangles/1000).toFixed(1)+'k 삼각형</div>'
    + '<div id="info-detail" class="s" role="status"></div><button id="info-go">가까이 보기</button><button id="isolate">이 건물만</button>';
  box.classList.add('show');
  $('info-x').onclick = () => select(null);
  $('isolate').onclick=()=>{isolate(!solo); if(solo) {focusBuilding(m);shareCam();} };
  $('info-go').onclick = () => { focusPending = false; focusBuilding(m); shareCam(); };
  const detail = m.preview ? loadDetail(m) : null;
  refreshSelection();
  return detail;
}
let down = null;
canvas.addEventListener('pointerdown', e => { down = [e.clientX, e.clientY, performance.now()]; });
canvas.addEventListener('pointerup', e => { if (!down || e.button !== 0) return; const [x, y, t] = down; down = null;
  if (Math.hypot(e.clientX - x, e.clientY - y) < 5 && performance.now() - t < 500) select(pick(e.clientX, e.clientY)); });
window.__pick = (x, y) => { const m = pick(x, y); select(m); return m ? m.id : null; };
window.__d3mem = () => ({ ...renderer.info.memory, programs: (renderer.info.programs || []).length });

$('upd').textContent = `v${idx.version} · ${idx.build}`;

// Keep E6's cheap silhouette at entry. Once approached, retain its detail for this visit.
const liteE6 = mods.find(m => m.id === 'E6' && m.preview);
// Omit sub-facade hardware at approach distance, restore it once near.
const approachHidden = [];
const fineMaterials = new Set(['seal', 'reveal', 'o208-core-shadow-decal',
  'array-cell', 'aluminum-light', 'steel', 'silver']);
function revealNearE6() {
  if (approachHidden.length && (sel === liteE6 || camera.position.distanceToSquared(liteE6.holder.position) <= 90 * 90)) {
    for (const mesh of approachHidden) mesh.visible = true;
    approachHidden.length = 0;
    shadowDirty();
  }
}
// In lite mode, retain a reusable preview per building. E6 also keeps its proximity upgrade.
async function loadDetail(m) {
  if (m.full || m.pending) return;
  const controller = new AbortController();
  m.pending = controller;
  m.detailError = false;
  if (!stat.done) total += m.bytes;
  try {
    const model = await load(m.lod0, m.v, controller.signal);
    // A switch during GLTF parsing cannot cancel the decoder.
    if (controller.signal.aborted) { dropModel(model); return; }
    if (m === liteE6 && m !== sel) model.traverse(mesh => {
      if (mesh.isMesh && mesh.visible && fineMaterials.has(mesh.material.name)) {
        mesh.visible = false;
        approachHidden.push(mesh);
      }
    });
    mount(m, prep(model, { env: 1.35, glass: true, share: false }), true);
    revealNearE6();
  } catch (err) {
    if (controller.signal.aborted) return;
    m.retryAt = performance.now() + 60000;
    m.detailError = true;
    if (m === sel) refreshSelection();
    fail(err);
  } finally {
    if (m.pending === controller) m.pending = null;
  }
}
// A preset click during the preview batch clears b and supersedes the startup link.
if (initialBuilding && q.has('b')) {
  jobs.push(select(initialBuilding, false, !hasCam && !preset && !walk));
}
if (q.get('walk') === '1') setWalk(true);
Promise.all(jobs).then(() => { stat.done = true; stat.loadSeconds = (performance.now() - stat.t0) / 1000; shadowDirty(); progress(); });

const statEl = $('stat'); let last = performance.now(), frames = 0, fpsT = last, slow = 0, tick = 0;
renderer.setAnimationLoop(() => {
  const now = performance.now(), dt = Math.min(0.1, (now - last) / 1000); last = now; frames++;
  if (walk) {
    const sp = (keys.ShiftLeft || keys.ShiftRight ? 12 : 4) * dt, f = new THREE.Vector3(-Math.sin(yaw), 0, -Math.cos(yaw)), r = new THREE.Vector3(-f.z, 0, f.x);
    if (keys.KeyW) camera.position.addScaledVector(f, sp); if (keys.KeyS) camera.position.addScaledVector(f, -sp);
    if (keys.KeyD) camera.position.addScaledVector(r, sp); if (keys.KeyA) camera.position.addScaledVector(r, -sp);
    camera.position.y = heightAt(camera.position.x, -camera.position.z) + 1.6;
    camera.rotation.set(pitch, yaw, 0, 'YXZ');
  } else orbit.update();
  const agl = Math.max(1.5, camera.position.y - heightAt(camera.position.x, -camera.position.z));
  const near = Math.min(30, Math.max(0.4, agl * 0.04)); if (Math.abs(near - camera.near) > camera.near * 0.2) { camera.near = near; camera.updateProjectionMatrix(); }
  camera.getWorldDirection(dv);
  $('needle').style.transform='rotate('+Math.atan2(-dv.x,-dv.z)+'rad)';
  sky.position.copy(camera.position);
  renderer.info.reset();
  if (ao && composer) composer.render(); else renderer.render(scene, camera);
  if (tick++ % 6 === 0) {
    layoutLabels();
    if (liteE6 && !liteE6.full && now >= (liteE6.retryAt || 0) && camera.position.distanceToSquared(liteE6.holder.position) <= 120 * 120) loadDetail(liteE6);
    else if (approachHidden.length) revealNearE6();
  }
  o83lbl = (showLabels || sel) ? 8 : Math.max(0, o83lbl - 1); if (o83lbl > 0) labels.render(scene, camera);   // o83_perf2: only while a label can show
  if (now - fpsT > 1000) { stat.fps = frames * 1000 / (now - fpsT); frames = 0; fpsT = now; stat.triangles = renderer.info.render.triangles; stat.calls = renderer.info.render.calls;
    statEl.textContent = `건물 ${mods.length}동${lite ? ' (가벼운 모델)' : ` (상세 ${stat.lod0}/${mods.length})`} · ${stat.fps.toFixed(0)} fps · 삼각형 ${(stat.triangles / 1e6).toFixed(2)}M${stat.errors.length ? ' · 오류 ' + stat.errors.length : ''}`;
    stat.ao = ao;
    if (stat.done && !lite) { slow = stat.fps < 24 ? slow + 1 : 0;
      if (slow === 3 && ao && !q.has('ao')) { ao = false; $('t-ao').checked = false; slow = 0; }   // drop AO first
      else if (slow === 5) $('hint').classList.add('show'); } }
});

window.__r1Integration = () => {
 const m=mods.find(m=>m.id==='R1'); const meshes=[];
 m.holder.traverse(o=>{if(o.isMesh) meshes.push({uuid:o.uuid,triangles:o.geometry.index?o.geometry.index.count/3:o.geometry.attributes.position.count/3});});
 const roots=[];groups.landmarks.traverse(o=>{if(o.name==='R1_LOGO_V2_LOCAL_FRAME')roots.push({uuid:o.uuid,position:o.position.toArray(),world:o.getWorldPosition(new THREE.Vector3()).toArray()});});
 return {full:m.full,lod1:m.lod1,meshes,roots,distance:camera.position.distanceTo(m.holder.position),camera:camera.position.toArray()};
};

let timerNote;
function note(s) {
 const el=$('notice'); el.textContent=s;el.hidden=false;
 clearTimeout(timerNote); timerNote=setTimeout(()=>{el.hidden=true},3500);
}
function closeResults() {
 $('results').hidden=true;
 $('query').setAttribute('aria-expanded','false');$('list').setAttribute('aria-expanded','false');
}
function isolate(on) {
 solo=!!on&&!!sel;
 for (const m of mods) m.holder.visible=!solo||m===sel;
 for (const [id,g] of Object.entries(groups)) if (id!=='buildings') g.visible=!solo && $('t-'+id).checked;
 for (const obj of scene.children) if(obj.userData?.campusTerrain) obj.visible=!solo;
 if(sel) {
  $('isolate').textContent=solo?'주변 함께 보기':'이 건물만';
  $('isolate').classList.toggle('on',solo);
  selBox.visible=!solo&&!sel.bounds.isEmpty();
 }
 if(solo&&walk) setWalk(false);
 shadowDirty();layoutLabels();
}
function zoomBy(f) {
 if(walk)return;
 const v=camera.position.clone().sub(orbit.target);
 camera.position.copy(orbit.target).add(v.setLength(Math.max(orbit.minDistance,Math.min(orbit.maxDistance,v.length()*f))));
 orbit.update();shareCam();
}
$('plus').onclick=()=>zoomBy(.77);$('minus').onclick=()=>zoomBy(1/.77);
$('home').onclick=()=>go('overview');
$('north').onclick=()=>{
 if(walk)return;
 const d=camera.position.clone().sub(orbit.target);
 d.set(0,d.y,Math.hypot(d.x,d.z));camera.position.copy(orbit.target).add(d);orbit.update();shareCam();
};
const find=$('query'), results=$('results');
let activeResult=0, choices=[];
function chooseResult(i) {
 const m=choices[i];if(!m)return;
 find.blur(); closeResults(); select(m,true,true);
}
function highlightResult(){
 for(let i=0;i<results.children.length;i++)results.children[i].classList.toggle('active',i===activeResult);
 results.children[activeResult]?.scrollIntoView?.({block:'nearest'});
}
function searchNow(){
 const key=compact(find.value);
 const keywords=m=>compact(m.id+m.name+(m.id.startsWith('H')?'비슬빌리지생활관기숙사':'')+({E8:'도서관',E3:'EECS전컴',E1:'본부',H501:'국제관',S1:'체육관'}[m.id]||''));
 choices=mods.filter(m=>keywords(m).includes(key)).sort((a,b)=>Number(b.id===key)-Number(a.id===key)||Number(b.id.startsWith(key))-Number(a.id.startsWith(key))||collator.compare(a.id,b.id));
 activeResult=choices.length?0:-1;
 results.replaceChildren();
 for(const [i,m] of choices.entries()){
  const r=document.createElement('button');r.type='button';r.innerHTML='<b>'+esc(m.id)+'</b><span>'+esc(m.name)+'</span>';
  r.onclick=()=>chooseResult(i);results.appendChild(r);
 }
 if(!choices.length)results.textContent='일치하는 건물이 없습니다.';
 results.hidden=false;find.setAttribute('aria-expanded','true');$('list').setAttribute('aria-expanded','true');
 results.scrollTop=0;highlightResult();
}
find.disabled=false;$('list').disabled=false;
find.addEventListener('focus',searchNow);
find.addEventListener('click',searchNow);
find.addEventListener('input',searchNow);
find.addEventListener('keydown',e=>{
 if(e.isComposing)return;
 if(e.code==='Escape'){ e.preventDefault();find.value='';closeResults();find.blur();return; }
 if(e.code==='Enter'||e.code==='NumpadEnter'){e.preventDefault();chooseResult(activeResult);return;}
 if(e.key==='ArrowDown'||e.key==='ArrowUp'){
  e.preventDefault();if(results.hidden)searchNow();
  if(choices.length){activeResult=(activeResult+(e.key==='ArrowUp'?-1:1)+choices.length)%choices.length;highlightResult();}
 }
});
$('list').onclick=()=>{if(!results.hidden){closeResults();find.blur();}else{find.focus();searchNow();}};
addEventListener('pointerdown',e=>{
 if(!$('find').contains(e.target))closeResults();
 if(!$('right').contains(e.target))closeMenu();
});
addEventListener('focusin',e=>{if(!$('find').contains(e.target))closeResults();});
$('credit').onclick=$('help').onclick=()=>{closeMenu();closeResults();$('about').showModal();};
$('dismissHelp').onclick=()=>$('about').close();
$('full').hidden=!document.fullscreenEnabled;
$('full').onclick=async()=>{
 try{if(document.fullscreenElement)await document.exitFullscreen();else await document.documentElement.requestFullscreen();}
 catch {note('전체 화면을 사용할 수 없습니다. 브라우저의 전체 화면 기능을 이용하세요.');}
};
$('save').onclick=()=>{
 try{
  const was=selBox.visible;selBox.visible=false;
  try{if(ao&&composer)composer.render();else renderer.render(scene,camera);}finally{selBox.visible=was;}
  canvas.toBlob(b=>{
   if(!b){note('PNG를 만들지 못했습니다.');return;}
   const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download='DGIST-'+(sel?.id||'Campus')+'-'+new Date().toISOString().replace(/[:.]/g,'-')+'.png';
   document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),30000);
  },'image/png');
 }catch(e){note('이미지 저장 실패 · '+e.message);}
};
canvas.addEventListener('webglcontextlost',e=>{e.preventDefault();note('그래픽 연결을 복구하는 중입니다.');});
