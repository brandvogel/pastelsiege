import * as THREE from 'https://cdn.jsdelivr.net/npm/three@0.180.0/build/three.module.js';
import { makeBuilder } from './mapgen_v0.99.15.js';
import { Nav } from './nav_v0.99.15.js';
import { SND, ac, sfx } from './audio_v0.99.15.js';
import { makeEnv } from './gunkit_v0.99.15.js';
import { surfaces, ground, normalFrom, RELIEF } from './textures_v0.99.15.js';
export { THREE, SND, ac, sfx };

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
export const rand = (a, b) => a + Math.random() * (b - a);
export const angDiff = (a, b) => { let d = b - a; while (d > Math.PI) d -= 2 * Math.PI; while (d < -Math.PI) d += 2 * Math.PI; return d; };
// the font picked in Settings, for text drawn on a canvas (which can't use the CSS variable directly)
export const uiFont = () => document.documentElement.style.getPropertyValue('--display') || 'Futura, "Trebuchet MS", sans-serif';

// Sun shadows only cover a box around the player. Without this, shadows stopped dead along a straight line ~70 m away.
// Near the edge of that box, each spot is nudged toward the sun so its shadow fades out gradually instead.
{
  const k = "bool frustumTest = inFrustum && shadowCoord.z <= 1.0;", ch = THREE.ShaderChunk.shadowmap_pars_fragment;
  if (ch && ch.includes(k)) THREE.ShaderChunk.shadowmap_pars_fragment = ch.replace(k, "float psEdge = min( min( shadowCoord.x, 1.0 - shadowCoord.x ), min( shadowCoord.y, 1.0 - shadowCoord.y ) );\n\t\tshadowCoord.z -= ( 1.0 - smoothstep( 0.0, 0.18, psEdge ) ) * 0.08;\n\t\t" + k);
}

// ---------- renderer / scene ----------
// Macs: Retina screens have 4x the pixels, so the game draws fewer of them and lets the post effects do the smoothing.
export const IS_MAC = /Mac/.test(navigator.platform || navigator.userAgent) && !(navigator.maxTouchPoints > 1), RETINA = devicePixelRatio >= 1.8;
const savedQ = (() => { try { return JSON.parse(localStorage.getItem('pastelSiegeSettings12'))?.quality; } catch (e) { return null; } })();
// the screen's own anti-aliasing is wasted when post effects are on (they have their own), and costs a lot at Retina size
export const renderer = new THREE.WebGLRenderer({ antialias: !(IS_MAC && RETINA) || savedQ === 'potato' || savedQ === 'low', powerPreference: 'high-performance', stencil: false });
// Shader error checks make the browser wait for every shader to finish compiling the moment it's created (a long freeze
// each time a new effect or gun appears). They're only useful while developing, so only localhost keeps them.
export const DEV = /^(localhost|127\.|192\.168\.)/.test(location.hostname) && !/[?&]prod\b/.test(location.search);
renderer.debug.checkShaderErrors = DEV;
// Which graphics chip is this? Apple M1-M4 chips are fast but share memory with the rest of the Mac, so the big costs
// are screen-sized passes (pixels moved around), not the 3D itself. Intel Macs get lower defaults.
export const GPU = (() => { try { const gl = renderer.getContext(), x = gl.getExtension("WEBGL_debug_renderer_info"); return String(x ? gl.getParameter(x.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER)); } catch (e) { return ""; } })();
export const APPLE_SI = IS_MAC && /Apple/i.test(GPU) && !/Intel|AMD|Radeon/i.test(GPU);
export const CHIP = (GPU.match(/Apple M\d+(?: (?:Pro|Max|Ultra))?/) || [APPLE_SI ? "Apple silicon" : IS_MAC ? "Intel Mac" : ""])[0];
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
renderer.setSize(innerWidth, innerHeight);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = IS_MAC ? THREE.PCFShadowMap : THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.needsUpdate = true;
// Neutral tone mapping keeps the pastel colours true while letting flashes and glows go brighter than white
renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.1;
document.getElementById('stage').appendChild(renderer.domElement);

export const scene = new THREE.Scene();
// near plane .1 m: you can never get closer than .42 m to a wall, and a bigger near plane gives the depth buffer far more
// precision, so distant walls and roofs stop flickering through each other (the gun is drawn by its own camera)
export const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, .1, 700);
camera.rotation.order = 'YXZ'; scene.add(camera);
scene.environment = makeEnv(THREE, renderer); scene.environmentIntensity = .5; // soft reflections and bounce light
// daylight: the sun does more of the work and the sky fill a little less, so shapes and surface relief read clearly
// v0.99.15: a cooler sky light from above and a warm bounce off the ground (tinted by each map's own floor), with a
// warmer, slightly lower sun: lit faces glow, shade turns a soft blue, and everything gets longer, clearer shadows
const DAY = { hemi: .95, sun: 3.15, fill: .42, sky: 0xdce8ff, ground: 0xc9b79c };
const hemi = new THREE.HemisphereLight(DAY.sky, DAY.ground, DAY.hemi); scene.add(hemi);
const sun = new THREE.DirectionalLight(0xffe6c2, DAY.sun);
sun.position.set(42, 40, 22); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0004; sun.shadow.normalBias = .03;
scene.add(sun, sun.target);
// a cool fill from the opposite side so shadowed faces read as blue-ish rather than flat grey
const fill = new THREE.DirectionalLight(0xb8d4ff, DAY.fill); fill.position.set(-30, 20, -25); scene.add(fill);
// graphics presets. pr = pixel ratio cap (a Retina Mac is 2, so 1.5 there is 75% of the screen's real pixels);
// lod = metres before a bot turns into a cheap capsule; botShadow = metres before bots stop casting shadows
export const quality = { level: 'high', shadow: 2048 };
export const QUALITY = {
  // think = far bots think every Nth frame; hudHz = HUD updates per second (0 = every frame); mm = minimap every Nth frame
  potato: { pr: .6, shadow: 0, post: false, bloom: false, samples: 0, lite: .35, lod: 32, botShadow: 0, think: 4, hudHz: 20, mm: 5, edges: 40 },
  low: { pr: .9, shadow: 1024, post: false, bloom: false, samples: 0, lite: .7, lod: 50, botShadow: 18, think: 3, hudHz: 30, mm: 3, edges: 70 },
  medium: { pr: 1.25, shadow: 2048, post: true, bloom: true, samples: 2, lod: 70, botShadow: 28 },
  high: { pr: 1.5, shadow: 2048, post: true, bloom: true, samples: 2, lod: 90, botShadow: 40 },
  ultra: { pr: 2, shadow: 4096, post: true, bloom: true, samples: 4, lod: 120, botShadow: 60 },
  // Super Ultra: drawn at 1.3x your screen's pixels, 8K shadows redrawn every frame, the heavy lighting pass (see post), cloud
  // shadows, and every bot in full detail. Made for screenshots: expect a very low frame rate on most computers.
  superultra: { pr: 3, ss: 1.3, shadow: 8192, post: true, bloom: true, samples: 8, lod: 400, botShadow: 200, edges: 260, hq: true, noAuto: true },
};
// Dynamic resolution: the game lowers its render resolution a little when frames get slow, and raises it back when there's headroom.
// resPct (Settings > Resolution) overrides the preset: a share of the screen's real pixels, so 100 is always pin-sharp.
let resScale = 1, resPct = 0;
// on Retina Macs Medium/High/Ultra draw a bit fewer pixels (Sharpen keeps it crisp); Settings > Resolution still overrides this
const MAC_PR = APPLE_SI ? { medium: 1.1, high: 1.3, ultra: 1.7 } : { low: .8, medium: .95, high: 1.1, ultra: 1.35 };
// the pixel ratio a preset draws at on this screen (before Settings > Resolution or auto resolution)
export const presetPR = level => Math.min(devicePixelRatio, (IS_MAC && RETINA && MAC_PR[level]) || (QUALITY[level] || QUALITY.high).pr);
const basePR = () => resPct ? devicePixelRatio * resPct / 100 : quality.level === 'superultra' ? superPR() : Math.min(devicePixelRatio, (IS_MAC && RETINA && MAC_PR[quality.level]) || (QUALITY[quality.level] || QUALITY.high).pr);
// supersampling, kept under about 24 million pixels so the GPU doesn't run out of memory
const superPR = () => Math.min(devicePixelRatio * QUALITY.superultra.ss, Math.sqrt(24e6 / Math.max(1, innerWidth * innerHeight)));
function applyPR() { renderer.setPixelRatio(basePR() * resScale); renderer.setSize(innerWidth, innerHeight); }
export function setResScale(k) { if (Math.abs(k - resScale) < .01) return; resScale = k; applyPR(); }
export function setResPct(p) { p = +p || 0; if (p === resPct) return; resPct = p; applyPR(); }
export const getResScale = () => resScale;
export const renderPct = () => Math.round(basePR() * resScale / devicePixelRatio * 100);
export function setQuality(level) {
  const q = QUALITY[level] || QUALITY.high; quality.level = level; quality.shadow = q.shadow; fxSettings.lite = q.lite ?? 1;
  const soft = (q.soft ?? (level === 'superultra' || !IS_MAC)) ? THREE.PCFSoftShadowMap : THREE.PCFShadowMap;
  if (renderer.shadowMap.type !== soft) { renderer.shadowMap.type = soft; sun.shadow.map?.dispose(); sun.shadow.map = null; }
  sun.castShadow = q.shadow > 0 && !world.night; renderer.shadowMap.enabled = q.shadow > 0; scene.traverse(o => { if (o.material && !Array.isArray(o.material)) o.material.needsUpdate = true; });
  scene.environmentIntensity = world.night ? 0 : q.hq ? .65 : .5;
  setClouds(cloudCount(level), !!q.hq);
  for (const m of reliefMats) applyRelief(m); applyScatter();
  buildPrecip(); // more raindrops or snowflakes on higher presets
  applyPR();
  applyShadowSize();
  const r = q.shadowR || 70; if (r !== SHADOW_R) { SHADOW_R = r; shadowBox(); }
  return q;
}
// The sun's shadow covers a 140m square around the player, moved in whole shadow-map texels so edges don't shimmer.
let SHADOW_R = 70; // half the width of the sun's shadow box (Custom graphics can change it)
function shadowBox() { Object.assign(sun.shadow.camera, { left: -SHADOW_R, right: SHADOW_R, top: SHADOW_R, bottom: -SHADOW_R, near: 1, far: 220 }); sun.shadow.camera.updateProjectionMatrix(); lastSX = 1e9; }
function applyShadowSize() {
  if (!quality.shadow) return; const cap = quality.level === 'superultra' || quality.level === 'custom' ? Math.min(8192, renderer.capabilities.maxTextureSize) : IS_MAC ? 2048 : 4096, n = Math.min(cap, quality.shadow);
  if (sun.shadow.mapSize.x !== n) { sun.shadow.mapSize.set(n, n); sun.shadow.map?.dispose(); sun.shadow.map = null; }
}
export const SUN_DIR = new THREE.Vector3(42, 33, 22).normalize(); // about 34° up: long shadows that give everything shape
let shadowTick = false, lastSX = 1e9, lastSZ = 1e9;
export function followShadow(p) {
  // the box jumps in ~4m steps (a whole number of texels), so the map only has to be redrawn every frame when it moves
  const tex = SHADOW_R * 2 / sun.shadow.mapSize.x * 64, x = Math.round(p.x / tex) * tex, z = Math.round(p.z / tex) * tex, moved = x !== lastSX || z !== lastSZ; lastSX = x; lastSZ = z;
  sun.target.position.set(x, 0, z); sun.position.set(x + SUN_DIR.x * 110, SUN_DIR.y * 110, z + SUN_DIR.z * 110);
  sun.target.updateMatrixWorld();
  // High and Ultra redraw shadows every frame: alternating heavy and light frames feels choppy even at a high FPS
  // (on Mac the shadow map is redrawn every other frame on every preset: halves the most expensive pass for a barely visible difference)
  const every = (QUALITY[quality.level] || {}).shadowEvery ?? (quality.level === 'superultra' || (!IS_MAC && (quality.level === 'high' || quality.level === 'ultra')) ? 1 : 2);
  renderer.shadowMap.needsUpdate = every === 1 || (shadowTick = !shadowTick) || moved;
}
// Point lights stay in the scene all the time (intensity 0 when idle): adding and removing lights makes every material recompile, which stutters.
const lightPool = [0, 1].map(() => { const l = new THREE.PointLight(0xffa040, 0, 20, 2); scene.add(l); return { l, t: 0, max: 1, peak: 0 }; });
export function flashLight(p, color, intensity, dist, life) {
  const s = lightPool.reduce((a, b) => (a.t <= b.t ? a : b));
  s.l.position.copy(p); s.l.color.set(color); s.l.distance = dist; s.peak = intensity; s.t = s.max = life; s.l.intensity = intensity;
}
addEventListener('resize', () => { camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); applyPR(); }); // also catches moving the window to a screen with a different pixel density

// ---------- world / map ----------
// Colliders are axis-aligned boxes from y0 (usually the ground) up to h. Floating ones are roofs, bridges and lintels.
export const world = { def: null, size: 55, colliders: [], solids: [], nav: null, floor: null, pads: [] };
let mapGroup = null;
const edgeMat = new THREE.LineBasicMaterial({ color: 0x2b2d42, transparent: true, opacity: .3 });
// outlines fade out between 45 m and 110 m from the camera
edgeMat.onBeforeCompile = s => {
  s.vertexShader = s.vertexShader.replace("#include <common>", "#include <common>\nvarying float vEdgeD;").replace("#include <project_vertex>", "#include <project_vertex>\nvEdgeD = -mvPosition.z;");
  s.fragmentShader = s.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vEdgeD;").replace(/#include <(opaque|output)_fragment>/, m => "diffuseColor.a *= 1.0 - smoothstep( 45.0, 110.0, vEdgeD );\n" + m);
};

function specs(def) {
  let seed = 7; for (const ch of def.id) seed = (seed * 31 + ch.charCodeAt(0)) % 2147483646; // hash the whole id so every map lays out differently
  const B = makeBuilder(seed + 1), S = def.size, h = def.wallH, c = def.theme.wall;
  B.box(0, -S - 1, S * 2 + 4, 2, h, c); B.box(0, S + 1, S * 2 + 4, 2, h, c);
  B.box(-S - 1, 0, 2, S * 2, h, c); B.box(S + 1, 0, 2, S * 2, h, c);
  def.build(B);
  return B;
}
// Texture coordinates from the world position (1 tile = 2m), not from each box's own corner: walls built from several
// boxes line up seamlessly (bricks, planks and grain carry straight across the joins) and brick rows start at the ground.
function worldUVs(geo) {
  const P = geo.attributes.position, N = geo.attributes.normal, uv = geo.attributes.uv;
  for (let i = 0; i < P.count; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i), nx = N.getX(i), nz = N.getZ(i);
    if (Math.abs(nx) > .5) uv.setXY(i, (nx > 0 ? -z : z) / 2, y / 2);
    else if (Math.abs(nz) > .5) uv.setXY(i, (nz > 0 ? x : -x) / 2, y / 2);
    else uv.setXY(i, x / 2, z / 2);
  }
  uv.needsUpdate = true;
}
// Pick a surface from the box's shape: tall walls get bricks, low wide slabs concrete, crate-sized boxes planks.
// Buildings are made of several boxes (wall pieces, the wall under a window, the band above it). They all take the
// building's surface, picked once per colour from its walls, so one wall never turns from brick to planks to plaster.
let wallKind = new Map();
function planSurfaces(boxes, theme) {
  wallKind = new Map();
  for (const b of boxes) { if (b.hide) continue; const hh = b.h - (b.y0 || 0); if (hh > 2.4 && Math.min(b.w, b.d) < 1.2) wallKind.set(b.color, theme === 'garden' || theme === 'frost' ? 'plaster' : 'brick'); }
}
function surfaceFor(b, hh, theme) {
  if (b.tex) return b.tex; // the map asked for a surface (cave rock, roof tiles, planks)
  const vol = b.w * b.d * hh;
  if (wallKind.has(b.color) && !(theme === 'yard' && hh > 2 && hh < 3.2 && Math.max(b.w, b.d) > 5)) return hh < .5 && (b.y0 || 0) > 2 ? 'concrete' : wallKind.get(b.color);
  if (theme === 'yard' && hh > 2 && hh < 3.2 && Math.max(b.w, b.d) > 5) return 'metal';  // shipping containers
  if (hh > 2.4 && Math.min(b.w, b.d) < 1.2) return theme === 'garden' || theme === 'frost' ? 'plaster' : 'brick';
  if (hh < 1.4 && vol < 4) return 'planks';
  if (hh < .8 || (b.y0 || 0) > 2) return 'concrete';
  return 'plaster';
}
// Soft dark rings on the ground around every grounded box, all merged into one mesh: cheap ambient occlusion.
function contactShadows(boxes) {
  const pos = [], col = [], idx = []; let v = 0;
  for (const b of boxes) {
    if ((b.y0 || 0) > .05 || b.h < .3 || b.hide) continue;
    const m = Math.min(1.1, .35 + b.h * .18), dark = Math.min(.42, .16 + b.h * .05);
    const xs = [b.x - b.w / 2 - m, b.x - b.w / 2 + .05, b.x + b.w / 2 - .05, b.x + b.w / 2 + m];
    const zs = [b.z - b.d / 2 - m, b.z - b.d / 2 + .05, b.z + b.d / 2 - .05, b.z + b.d / 2 + m];
    for (let j = 0; j < 4; j++) for (let i = 0; i < 4; i++) { pos.push(xs[i], .015, zs[j]); col.push(0, 0, 0, (i === 0 || i === 3 || j === 0 || j === 3) ? 0 : dark); }
    for (let j = 0; j < 3; j++) for (let i = 0; i < 3; i++) { if (i === 1 && j === 1) continue; const a = v + j * 4 + i; idx.push(a, a + 4, a + 1, a + 1, a + 4, a + 5); }
    v += 16;
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx);
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -1 }));
  m.renderOrder = 1; m.raycast = () => {};
  return m;
}
// ---------- geometry merging ----------
// Big maps have thousands of boxes; drawing each as its own mesh would crawl. Boxes are merged per material
// into chunks (so off-screen chunks are skipped), and all outlines go into one line mesh per chunk.
const CHUNK = 80, BIG_CHUNK = 120, NIGHT_BG = 0x010103, NIGHT_R = 46, blockChunks = [];
function mergeGeos(list) {
  let nv = 0, ni = 0;
  for (const g of list) { nv += g.attributes.position.count; ni += g.index ? g.index.count : g.attributes.position.count; }
  const hasC = list.every(g => g.attributes.color), col = hasC ? new Float32Array(nv * 3) : null;
  const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Float32Array(nv * 2), idx = new Uint32Array(ni);
  let vo = 0, io = 0;
  for (const g of list) {
    const c = g.attributes.position.count; g.userData.vo = vo; g.userData.vn = c; // where this piece sits (breakables hide theirs later)
    pos.set(g.attributes.position.array, vo * 3); nor.set(g.attributes.normal.array, vo * 3);
    if (g.attributes.uv) uv.set(g.attributes.uv.array, vo * 2);
    if (hasC) col.set(g.attributes.color.array, vo * 3);
    if (g.index) { const a = g.index.array; for (let k = 0; k < a.length; k++) idx[io++] = a[k] + vo; }
    else for (let k = 0; k < c; k++) idx[io++] = k + vo;
    vo += c; g.dispose();
  }
  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.BufferAttribute(pos, 3)); out.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); out.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
  if (hasC) out.setAttribute('color', new THREE.BufferAttribute(col, 3));
  out.setIndex(new THREE.BufferAttribute(idx, 1)); out.computeBoundingSphere();
  return out;
}
// the 12 edges of an axis-aligned box as line segment pairs
function boxEdges(arr, x0, y0, z0, x1, y1, z1) {
  const c = [[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1], [x0, y1, z0], [x1, y1, z0], [x1, y1, z1], [x0, y1, z1]];
  for (const [a, b] of [[0, 1], [1, 2], [2, 3], [3, 0], [4, 5], [5, 6], [6, 7], [7, 4], [0, 4], [1, 5], [2, 6], [3, 7]]) arr.push(...c[a], ...c[b]);
}

// ---------- spatial grid for colliders ----------
// Collision, line of sight and bullets only look at colliders in nearby 8m cells instead of all of them.
const GC = 8; let grid = new Map(), stampN = 1;
const gkey = (i, j) => (i + 4096) * 8192 + (j + 4096);
function gridAdd(c) {
  for (let i = Math.floor(c.minX / GC); i <= Math.floor(c.maxX / GC); i++) for (let j = Math.floor(c.minZ / GC); j <= Math.floor(c.maxZ / GC); j++) {
    const k = gkey(i, j); let b = grid.get(k); if (!b) grid.set(k, b = []); b.push(c);
  }
}
// all colliders overlapping a rectangle, each once
function near(minX, minZ, maxX, maxZ, out) {
  out.length = 0; const s = ++stampN;
  for (let i = Math.floor(minX / GC); i <= Math.floor(maxX / GC); i++) for (let j = Math.floor(minZ / GC); j <= Math.floor(maxZ / GC); j++) {
    const b = grid.get(gkey(i, j)); if (!b) continue;
    for (const c of b) if (c._s !== s) { c._s = s; out.push(c); }
  }
  return out;
}
export function collidersNear(x, z, r) { return near(x - r, z - r, x + r, z + r, []); }

// ---------- jump pads: a raised launch pad with glowing rings that rise ----------
// v0.99.15: every pad on the map shares one mesh per material (and the rising rings are one instanced mesh per ring),
// so 16 pads cost 6 draw calls instead of 160. The rings rise in step on every pad, so their fade is one shared value.
const padMetal = new THREE.MeshPhysicalMaterial({ color: 0x3d405b, roughness: .35, metalness: .6, clearcoat: .6 });
const padRim = new THREE.MeshPhysicalMaterial({ color: 0xf2cc8f, roughness: .4, metalness: .2, clearcoat: .8 });
const padGlow = new THREE.MeshBasicMaterial({ color: new THREE.Color(0x4fd1c5).multiplyScalar(2.4) });
const ringMats = [0, 1, 2].map(() => new THREE.MeshBasicMaterial({ color: new THREE.Color(0x4fd1c5).multiplyScalar(2), transparent: true, depthWrite: false }));
let padFx = null; const _po = new THREE.Object3D();
function buildPads(pads, group) {
  padFx = null; if (!pads.length) return;
  const metal = [], rim = [], glow = [], at = (g, x, y, z, flat) => { if (flat) g.rotateX(-Math.PI / 2); g.translate(x, y, z); return g; };
  for (const p of pads) {
    metal.push(at(new THREE.CylinderGeometry(p.r * 1.25, p.r * 1.4, .14, 6), p.x, .07, p.z), at(new THREE.RingGeometry(p.r * .3, p.r * .6, 6), p.x, .15, p.z, true));
    rim.push(at(new THREE.CylinderGeometry(p.r * 1.12, p.r * 1.12, .16, 6, 1, true), p.x, .08, p.z));
    glow.push(at(new THREE.CircleGeometry(p.r * .85, 6), p.x, .145, p.z, true));
    for (let i = 0; i < 6; i += 2) { const a = i / 6 * Math.PI * 2 + Math.PI / 6; glow.push(at(new THREE.SphereGeometry(.07, 8, 6), p.x + Math.cos(a) * p.r * 1.2, .17, p.z + Math.sin(a) * p.r * 1.2)); }
  }
  const base = meshOf(metal, padMetal); base.castShadow = true;
  const ring = meshOf(rim, padRim, false), disc = meshOf(glow, padGlow, false);
  const r = pads[0].r, rings = ringMats.map(m => { const im = new THREE.InstancedMesh(new THREE.TorusGeometry(r * .75, .03, 6, 6), m, pads.length); im.frustumCulled = false; im.raycast = () => {}; return im; });
  group.add(base, ring, disc, ...rings);
  padFx = { rings, pads };
}
// jump pad rings drift upward and fade, the core pulses
export function updatePads(t) {
  if (!padFx) return;
  padGlow.color.setRGB(.31, .82, .77).multiplyScalar(1.8 + Math.sin(t * 5) * .6);
  padFx.rings.forEach((im, i) => {
    const k = (t * .7 + i / 3) % 1; ringMats[i].opacity = (1 - k) * .8 * Math.min(1, k * 6);
    padFx.pads.forEach((p, j) => { _po.position.set(p.x, .2 + k * 2.2, p.z); _po.rotation.set(Math.PI / 2, 0, Math.PI / 6); _po.scale.setScalar(1 - k * .35); _po.updateMatrix(); im.setMatrixAt(j, _po.matrix); });
    im.instanceMatrix.needsUpdate = true;
  });
}

// ---------- doors, glass, breakable crates and rain spouts ----------
// Built per map from the generator's lists. Glass panes and wooden crates have their own colliders (so bullets, bots and
// you bump into them) and break when shot or blasted: the collider comes out of the grid and the path grid is rebuilt
// for crates. Doors don't block anything: they swing open as soon as someone walks up and close behind them.
let extras = null; export const breaks = [], doors = [], drains = [];
const glassMat = new THREE.MeshPhysicalMaterial({ color: 0xbfe6f5, roughness: .04, metalness: .1, transparent: true, opacity: .28, envMapIntensity: 2, depthWrite: false });
const streamTex = (() => { const c = document.createElement('canvas'); c.width = 16; c.height = 128; const x = c.getContext('2d');
  for (let i = 0; i < 40; i++) { x.fillStyle = `rgba(255,255,255,${.25 + Math.random() * .5})`; x.fillRect(Math.random() * 14, Math.random() * 128, 1 + Math.random() * 2, 6 + Math.random() * 20); }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t; })();
const streamMat = new THREE.MeshBasicMaterial({ map: streamTex, color: 0xdce8f5, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
// small helper: a box geometry placed at (x, y, z), optionally turned about y, for merging
const gbox = (w, h, d, x, y, z, ry = 0, rz = 0) => { const g = new THREE.BoxGeometry(w, h, d); if (rz) g.rotateZ(rz); if (ry) g.rotateY(ry); g.translate(x, y, z); return g; };
const metalMat = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, roughness: .35, metalness: .85 });
// v0.99.15: every piece's colour is painted into its vertices, so all walls of one surface (brick, planks...) share one
// material and a whole chunk of the map draws in a handful of calls instead of one per colour. Breakable windows and
// crates are merged in too: breaking one squashes its own corners to a point (nothing left to draw) instead of removing a mesh.
const _tc = new THREE.Color();
function tint(geo, c) { _tc.set(c ?? 0xffffff); const n = geo.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = _tc.r; a[i * 3 + 1] = _tc.g; a[i * 3 + 2] = _tc.b; } geo.setAttribute('color', new THREE.BufferAttribute(a, 3)); return geo; }
function hidePart(h) {
  const m = h.b.mesh; if (!m) return; const P = m.geometry.attributes.position, s = h.geo.userData.vo, n = h.geo.userData.vn, x = P.getX(s), y = P.getY(s), z = P.getZ(s);
  for (let i = s; i < s + n; i++) P.setXYZ(i, x, y, z);
  P.addUpdateRange(s * 3, n * 3); P.needsUpdate = true;
}
function meshOf(list, m, shadow = true) { const o = new THREE.Mesh(mergeGeos(list), m); o.castShadow = shadow; o.receiveShadow = true; o.raycast = () => {}; return o; }
function buildExtras(B, mat, themeId, put) {
  extras = new THREE.Group(); mapGroup.add(extras); breaks.length = 0; doors.length = 0; drains.length = 0;
  const woodL = c => mat(c, 'planks'), woodD = mat(0x5e3f2a, 'planks'), trim = mat(0x3a3d47, 'metal'), steel = { m: metalMat, c: 0x4a4e5a };
  for (const b of B.brks || []) {
    const glass = b.kind === 'glass', hh = b.h - b.y0, parts = [], cx = b.x, cy = b.y0 + hh / 2, cz = b.z;
    const add = (m, list, shadow = true) => { for (const geo of list) parts.push(put(m, geo, cx, cz, shadow)); };
    if (glass) { // a framed window: the pane breaks, the frame and sill stay
      const along = b.w > b.d, L = along ? b.w : b.d, T = along ? b.d : b.w, fr = [], f = .07;
      const fp = (l, h2, dep, o, y) => fr.push(along ? gbox(l, h2, dep, cx + o, y, cz) : gbox(dep, h2, l, cx, y, cz + o));
      fp(L, f, T * .5, 0, b.y0 + f / 2); fp(L, f, T * .5, 0, b.h - f / 2); fp(f, hh, T * .5, -L / 2 + f / 2, cy); fp(f, hh, T * .5, L / 2 - f / 2, cy); // frame
      fp(.04, hh - f * 2, .05, 0, cy); fp(L - f * 2, .04, .05, 0, cy);                                                                  // cross bars
      fp(L + .12, .06, T + .16, 0, b.y0 - .03);                                                                                        // sill
      for (const geo of fr) put(trim, geo, cx, cz); // the frame stays when the pane breaks
      const pane = along ? new THREE.BoxGeometry(L - f * 2, hh - f * 2, .025) : new THREE.BoxGeometry(.025, hh - f * 2, L - f * 2);
      pane.translate(cx, cy, cz); add(glassMat, [pane], false);
    } else if (b.kind === 'sand') { // a sandbag wall: rows of fat bags, each row offset like brickwork
      const along = b.w >= b.d, L = along ? b.w : b.d, T = along ? b.d : b.w, rows = Math.max(2, Math.round(hh / .24)), rh = hh / rows, bags = [];
      for (let r0 = 0; r0 < rows; r0++) { const n = Math.max(1, Math.round(L / .62)), bl = L / n, off = r0 % 2 ? bl / 2 : 0;
        for (let i = 0; i < n + (off ? 1 : 0); i++) { let a = -L / 2 + off + bl * i - (off ? bl : 0), e2 = a + bl; a = Math.max(a, -L / 2); e2 = Math.min(e2, L / 2); if (e2 - a < .12) continue;
          const g = new THREE.SphereGeometry(.5, 8, 5); g.scale((e2 - a) * .98, rh * 1.15, T * .95); const m2 = (a + e2) / 2; g.translate(along ? cx + m2 : cx, b.y0 + rh * (r0 + .5), along ? cz : cz + m2); bags.push(g); } }
      add(mat(b.color, 'plaster'), bags);
    } else if (b.kind === 'barrel') { // an oil drum: ribbed steel, a lid with a bung; red ones carry a warning band
      const r0 = Math.min(b.w, b.d) / 2, body = new THREE.CylinderGeometry(r0, r0, hh, 16); body.translate(cx, cy, cz);
      const ribs = [.25, .75].map(f => { const g = new THREE.TorusGeometry(r0 + .005, .025, 5, 16); g.rotateX(Math.PI / 2); g.translate(cx, b.y0 + hh * f, cz); return g; });
      const lid = new THREE.CylinderGeometry(r0 * .96, r0 * .96, .03, 16); lid.translate(cx, b.h + .01, cz);
      add({ m: metalMat, c: b.color }, [body]); add(trim, [...ribs, lid]);
      if (b.color === 0xd6453d) { const band = new THREE.CylinderGeometry(r0 + .008, r0 + .008, .12, 16); band.translate(cx, cy, cz); add(mat(0xf2cc8f, 'plaster'), [band]); }
    } else if (b.kind === 'stone') { // a low concrete block with chamfered edges and a few cracks
      const g = gbox(b.w, hh, b.d, cx, cy, cz); add(mat(b.color, 'concrete'), [g]);
      add(mat(0x2b2d42, 'concrete'), [gbox(b.w * .5, .02, .02, cx, cy + hh * .2, cz + b.d / 2 + .005, 0, .4), gbox(.02, hh * .4, .02, cx + b.w * .2, cy, cz - b.d / 2 - .005)], false);
    } else { // a proper crate: dark corner posts and edges, plank faces with gaps, a cross brace, metal corner brackets
      const w = b.w, d = b.d, f = .075, lite = [], dark = [], met = [], y0 = b.y0;
      for (const sx of [-1, 1]) for (const sz of [-1, 1]) { dark.push(gbox(f, hh, f, cx + sx * (w - f) / 2, cy, cz + sz * (d - f) / 2));
        for (const yy of [y0 + .05, b.h - .05]) met.push(gbox(f + .02, .1, f + .02, cx + sx * (w - f) / 2, yy, cz + sz * (d - f) / 2)); }
      for (const yy of [y0 + f / 2, b.h - f / 2]) for (const s of [-1, 1]) { dark.push(gbox(w, f, f, cx, yy, cz + s * (d - f) / 2)); dark.push(gbox(f, f, d, cx + s * (w - f) / 2, yy, cz)); }
      const n = Math.max(2, Math.round((hh - f * 2) / .28)), ph = (hh - f * 2) / n;
      for (let i = 0; i < n; i++) { const yy = y0 + f + ph * (i + .5);
        for (const s of [-1, 1]) { lite.push(gbox(w - f * 2, ph - .022, .03, cx, yy, cz + s * (d / 2 - .03))); lite.push(gbox(.03, ph - .022, d - f * 2, cx + s * (w / 2 - .03), yy, cz)); } }
      const m2 = Math.max(2, Math.round((d - f * 2) / .28)), pw = (d - f * 2) / m2;
      for (let i = 0; i < m2; i++) lite.push(gbox(w - f * 2, .03, pw - .02, cx, b.h - .03, cz - d / 2 + f + pw * (i + .5)));
      const diag = Math.atan2(hh - f * 2, w - f * 2), dl = Math.hypot(w - f * 2, hh - f * 2);
      for (const s of [-1, 1]) dark.push(gbox(dl, .07, .035, cx, cy, cz + s * (d / 2 - .005), 0, s * diag));
      add(woodL(b.color), lite); add(woodD, dark); add(steel, met, false);
    }
    const ct = glass ? Math.max(.2, Math.min(b.w, b.d)) : 0, gw = glass && b.w < b.d ? ct : b.w, gd = glass && b.d <= b.w ? ct : b.d; // glass collides across the wall's full depth
    const c = { minX: b.x - gw / 2, maxX: b.x + gw / 2, minZ: b.z - gd / 2, maxZ: b.z + gd / 2, h: b.h, y0: b.y0, _s: 0, glass,
      box: new THREE.Box3(new THREE.Vector3(b.x - gw / 2, b.y0, b.z - gd / 2), new THREE.Vector3(b.x + gw / 2, b.h, b.z + gd / 2)) };
    const hp = glass ? 1 : b.kind === 'sand' ? 220 : b.kind === 'barrel' ? (b.color === 0xd6453d ? 45 : 140) : b.kind === 'stone' ? 160 + b.w * b.d * 30 : 60 + b.w * b.d * hh * 25;
    const e = { i: breaks.length, c, parts, glass, kind: b.kind, hp, color: b.color, boom: b.kind === 'barrel' && b.color === 0xd6453d, alive: true, mid: new THREE.Vector3(cx, cy, cz), size: Math.max(b.w, b.d, hh) };
    c.brk = e; breaks.push(e); world.colliders.push(c); gridAdd(c);
  }
  for (const d of B.doors || []) {
    const along = d.axis === 'x', T = d.t || .45, w = d.w - .02, h = d.h, cas = [], pan = [], met = [];
    // the frame (casing): two jambs and a header, a little proud of the wall on both sides
    const at = (u, y, wd, ht, dp) => along ? gbox(wd, ht, dp, d.x + u, y, d.z) : gbox(dp, ht, wd, d.x, y, d.z + u);
    cas.push(at(-w / 2 - .04, h / 2, .1, h, T + .06), at(w / 2 + .04, h / 2, .1, h, T + .06), at(0, h + .05, w + .18, .12, T + .06));
    cas.forEach(worldUVs); for (const geo of cas) put(woodD, geo, d.x, d.z); // wood grain at the same scale on every piece
    // the door: hinged on one jamb, panelled on both faces, a lever handle each side, three hinges
    const pivot = new THREE.Group(), dw = w - .04, dh = h - .04, th = .055;
    pivot.position.set(along ? d.x - w / 2 + .02 : d.x, 0, along ? d.z : d.z - w / 2 + .02);
    const P = (u, y, wd, ht, dp) => along ? gbox(wd, ht, dp, u, y, 0) : gbox(dp, ht, wd, 0, y, u);
    pan.push(P(dw / 2, dh / 2 + .02, dw, dh, th));
    for (const s of [-1, 1]) for (const [px, py] of [[.27, .55], [.73, .55], [.27, 1.55], [.73, 1.55]]) pan.push(along ? gbox(dw * .36, py > 1 ? .8 : .62, .02, dw * px, py + (py > 1 ? .1 : 0), s * (th / 2 + .008)) : gbox(.02, py > 1 ? .8 : .62, dw * .36, s * (th / 2 + .008), py + (py > 1 ? .1 : 0), dw * px));
    for (const s of [-1, 1]) { met.push(P(dw - .1, 1.02, .05, .05, .07 * 2.2).translate(0, 0, 0)); met.push(along ? gbox(.14, .03, .03, dw - .15, 1.02, s * .065) : gbox(.03, .03, .14, s * .065, 1.02, dw - .15)); }
    for (const y of [.3, dh / 2, dh - .3]) met.push(P(.015, .12, .03, .03, th + .02));
    pan.forEach(worldUVs); // (door-local: the grain stays put on the door as it swings, same scale on the slab and its panels)
    // one mesh per door: the handles and hinges are painted steel-grey on the same material as the wood
    pan.forEach(g => tint(g, 0x8a5a3c)); met.forEach(g => tint(g, 0x4a4e5a)); pivot.add(meshOf([...pan, ...met], woodL(0).m));
    extras.add(pivot);
    // while it's shut it blocks you, bots' bullets and yours; it opens before anyone reaches it
    const c = { minX: d.x - (along ? w / 2 : .06), maxX: d.x + (along ? w / 2 : .06), minZ: d.z - (along ? .06 : w / 2), maxZ: d.z + (along ? .06 : w / 2), h: h, y0: 0, _s: 0, door: true };
    c.box = new THREE.Box3(new THREE.Vector3(c.minX, 0, c.minZ), new THREE.Vector3(c.maxX, h, c.maxZ));
    world.colliders.push(c); gridAdd(c);
    doors.push({ pivot, c, x: d.x, z: d.z, along, open: 0, side: 1, solid: true });
  }
  for (const d of B.drains || []) {
    const st = new THREE.Mesh(new THREE.PlaneGeometry(.09, d.h), streamMat); st.position.set(d.x, d.h / 2, d.z); st.raycast = () => {};
    put(mat(0x2b2d42, 'metal'), gbox(.14, .1, .14, d.x, d.h - .05, d.z), d.x, d.z);
    st.visible = false; extras.add(st); drains.push({ st, x: d.x, z: d.z, h: d.h, t: Math.random() });
  }
}
// a bullet, blast or melee hit on a breakable: glass goes in one hit, crates splinter apart once their health is gone
export function hitBreakable(e, dmg, p, dir) {
  if (!e?.alive) return false;
  if (e.kind === 'sand') { puff(p, .25, .6, 0xd9c49a, .6); for (let i = 0; i < 6; i++) emit(P_DROP, { p: p.clone(), v: new V(rand(-1, 1), rand(0, 1.5), rand(-1, 1)).addScaledVector(dir || UP, -1.5), col: 0xd9c49a, s: rand(.4, .9), life: .9, g: 16, kind: 'spark', r: .02 }); }   // sand pours out of the hole
  else if (e.kind === 'barrel') { sparks(p, 0xffd27a, 5, 3); if (e.boom && Math.random() < .5) puff(p, .25, .7, 0x5b5560, .6); }
  else if (e.kind === 'stone') { sparks(p, 0xcfc9bf, 4, 3); puff(p, .22, .6, 0xcfc9bf, .55); }
  else if (!e.glass) { sparks(p, 0xc9a27a, 3, 2.5); if (Math.random() < .5) puff(p, .2, .5, 0xb5926a, .5); }
  e.hp -= dmg; if (e.hp > 0) return false;
  breakIt(e, dir); return true;
}
export const onBreak = { fn: null }; // the game sends breaks to co-op friends
export function breakIt(e, dir, remote) {
  if (!e?.alive) return; e.alive = false;
  for (const h of e.parts) hidePart(h);
  const c = e.c;
  if (e.glass) c.broken = true; // a broken window still blocks people (no jumping through), but shots and sight pass
  else { const ci = world.colliders.indexOf(c); if (ci >= 0) world.colliders.splice(ci, 1); for (const b of grid.values()) { const k = b.indexOf(c); if (k >= 0) b.splice(k, 1); } }
  const d = (dir || new THREE.Vector3(0, 0, 1)).clone().setY(0).normalize();
  if (e.glass) { // a shower of glittering shards
    for (let i = 0; i < 26; i++) emit(P_DROP, { p: e.mid.clone().add(new V(rand(-.6, .6) * e.size * .5, rand(-.4, .4), rand(-.6, .6) * e.size * .5)), v: d.clone().multiplyScalar(rand(1, 4)).add(new V(rand(-1.5, 1.5), rand(-.5, 2), rand(-1.5, 1.5))), col: 0xd8f1fb, s: rand(.5, 1.2), life: 1.4, g: 16, kind: 'drop' });
    sparks(e.mid, 0xe8f7ff, 14, 3); SND.glass?.() ?? SND.shatter();
  } else {
    if (e.kind === 'sand') { gibs(e.mid, d, 12, 0xc9b48a, 3, 0xc9b48a, true); for (let i = 0; i < 3; i++) puff(e.mid.clone().add(new V(rand(-.5, .5), rand(-.2, .3), rand(-.5, .5))), 1, 1.6, 0xd9c49a, .75); SND.shatter(); }
    else if (e.kind === 'barrel') { gibs(e.mid, d, 8, e.color, 5, Math.random() < .5 ? e.color : 0x4a4e5a, true); sparks(e.mid, 0xffd27a, 18, 6); if (e.boom) onBreak.boom?.(e.mid.clone()); else { puff(e.mid, .7, 1, 0x5b5560, .6); SND.shatter(); } }
    else if (e.kind === 'stone') { gibs(e.mid, d, 14, e.color, 4, e.color, true); for (let i = 0; i < 3; i++) puff(e.mid.clone().add(new V(rand(-.5, .5), rand(-.2, .3), rand(-.5, .5))), 1.1, 1.8, 0xcfc9bf, .8); SND.shatter(); }
    else { gibs(e.mid, d, 10, 0xb5734a, 4, 0x8a5a3c, true); puff(e.mid, .9, 1.2, 0xc9a27a, .7); puff(e.mid, .6, .9, 0xc9a27a, .6); SND.shatter(); }   // splinters, planks and dust
    renav();   // bots can walk through the gap now
  }
  if (!remote) onBreak.fn?.(e.i);
}
// rebuilding the bots' walking map takes a moment, so several things breaking at once (a blast) only rebuild it once
let renavT = 0;
function renav() { clearTimeout(renavT); renavT = setTimeout(() => { world.nav = new Nav(world.size, world.colliders.filter(c => c.y0 < 2.3 && !c.glass && !c.door), world.size > 200 ? 1.5 : 1); world.nav.keepReachable(world.def.spawn[0], world.def.spawn[1]); }, 150); }
export function breakByIndex(i) { breakIt(breaks[i], null, true); }
// everything breakable within r of p takes blast damage
export function blastBreakables(p, r, dmg) { for (const e of breaks) if (e.alive && e.mid.distanceTo(p) < r + e.size * .5) hitBreakable(e, dmg * (e.glass ? 1 : 1.5), e.mid, e.mid.clone().sub(p)); }
// doors open toward away from whoever walks up (points: everyone who can open doors this frame); rain spouts pour in the rain
export function updateExtras(dt, points) {
  for (const D of doors) {
    // opens fast when anyone comes within 2.6 m (swinging away from them), stays open until nobody is within 3.4 m
    let near = 9, who = null;
    for (const p of points) { const dx = p.x - D.x, dz = p.z - D.z, d2 = dx * dx + dz * dz; if (d2 < near && Math.abs(p.y - .5) < 3) { near = d2; who = p; } }
    const want = near < 6.8 ? 1 : near < 11.6 && D.open > .5 ? 1 : 0;
    if (want && D.open < .05 && who) { D.side = (D.along ? who.z - D.z : who.x - D.x) > 0 ? -1 : 1; if (near < 12) SND.tap?.(); }
    const k = 1 - Math.exp(-dt * (want ? 11 : 3.2)); D.open += (want - D.open) * k;
    D.pivot.rotation.y = D.open * 1.5 * D.side * (D.along ? -1 : 1); // always swings away from whoever opened it
    // the collider comes out as soon as it starts opening and goes back when it's shut
    const solid = D.open < .2; if (solid !== D.solid) { D.solid = solid; if (solid) { world.colliders.push(D.c); gridAdd(D.c); } else { const i = world.colliders.indexOf(D.c); if (i >= 0) world.colliders.splice(i, 1); for (const b of grid.values()) { const j = b.indexOf(D.c); if (j >= 0) b.splice(j, 1); } } }
  }
  const rainK = WXU.wxRain.value;
  streamMat.opacity = Math.min(.7, rainK * .6); for (const D of drains) D.st.visible = rainK > .02; // nothing to draw when it's dry streamTex.offset.y = (streamTex.offset.y - dt * 3.5) % 1;
  if (rainK > .1) for (const D of drains) if ((D.t -= dt) <= 0) { D.t = rand(.08, .2); splashAt(D.x, groundAt(D.x, D.z, .05, D.h, 60), D.z, 1.3); }
}
// Graffiti: on every map, one big wall near where you start gets "benis cool" sprayed across it. The wall is picked
// from the map's own blocks (tall, long, nothing right in front of it), so it's the same wall every time on that map.
let graffitiTex = null;
function graffitiTexture() {
  if (graffitiTex) return graffitiTex;
  const c = document.createElement('canvas'); c.width = 1024; c.height = 320; const x = c.getContext('2d');
  let seed = 11; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  x.font = 'bold 190px "Arial Black", Impact, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.lineJoin = 'round';
  x.save(); x.translate(512, 160); x.rotate(-.05);
  x.shadowColor = 'rgba(255,90,170,.6)'; x.shadowBlur = 28; x.lineWidth = 34; x.strokeStyle = '#1b1b2a'; x.strokeText('benis cool', 0, 0);   // dark outline with a soft overspray
  x.shadowBlur = 0; x.lineWidth = 12; x.strokeStyle = '#fffaf0'; x.strokeText('benis cool', 0, 0);
  const gr = x.createLinearGradient(-420, 0, 420, 0); gr.addColorStop(0, '#ff5fa2'); gr.addColorStop(.5, '#ffd23f'); gr.addColorStop(1, '#3ec5ff');
  x.fillStyle = gr; x.fillText('benis cool', 0, 0);
  x.restore();
  // paint drips running down from the letters, and a few stray speckles
  for (let i = 0; i < 16; i++) { const dx = 120 + r() * 780, len = 30 + r() * 90, w = 4 + r() * 6; x.fillStyle = ['#ff5fa2', '#ffd23f', '#3ec5ff'][i % 3];
    x.fillRect(dx, 205 + r() * 20, w, len); x.beginPath(); x.arc(dx + w / 2, 205 + r() * 20 + len, w * .75, 0, 7); x.fill(); }
  for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(255,95,162,${r() * .5})`; x.fillRect(60 + r() * 900, 40 + r() * 240, 2, 2); }
  graffitiTex = new THREE.CanvasTexture(c); graffitiTex.colorSpace = THREE.SRGBColorSpace; graffitiTex.anisotropy = 8;
  return graffitiTex;
}
function graffiti(boxes, def, group) {
  const [sx, sz] = def.spawn, solid = boxes.filter(b => !b.hide && b.color !== undefined), inside = (x, y, z) => solid.some(b => (b.y0 || 0) <= y && b.h >= y && Math.abs(x - b.x) < b.w / 2 && Math.abs(z - b.z) < b.d / 2);
  let best = null;
  for (const b of solid) {
    if ((b.y0 || 0) > .05 || b.h < 2.8 || b.tex === 'glass') continue;
    for (const [nx, nz] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const len = nx ? b.d : b.w; if (len < 5) continue;
      const fx = b.x + nx * b.w / 2, fz = b.z + nz * b.d / 2, d = Math.hypot(fx - sx, fz - sz);
      if (d < 7 || Math.abs(fx) > def.size + .5 || Math.abs(fz) > def.size + .5) continue;   // inside faces only (the arena's own walls count)
      // the face must be open: nothing in front of it for a few metres, all along the middle of the wall
      let open = true;
      for (const k of [-.3, 0, .3]) for (const out of [.3, 1.5, 3]) { const px = fx + nx * out + (nz ? k * len : 0), pz = fz + nz * out + (nx ? k * len : 0); if (inside(px, 1.6, pz)) { open = false; break; } }
      if (!open) continue;
      const score = d - Math.min(len, 14) * 1.5; if (!best || score < best.score) best = { score, fx, fz, nx, nz, len, h: b.h };
    }
  }
  world.graffiti = null; if (!best) return;
  const w = Math.min(best.len * .85, 8), hgt = w * .3125, m = new THREE.Mesh(new THREE.PlaneGeometry(w, hgt),
    new THREE.MeshStandardMaterial({ map: graffitiTex || graffitiTexture(), transparent: true, roughness: .8, polygonOffset: true, polygonOffsetFactor: -2, depthWrite: false }));
  m.position.set(best.fx + best.nx * .03, Math.min(Math.max(1.7, hgt / 2 + .4), best.h - hgt / 2 - .1), best.fz + best.nz * .03);
  m.rotation.y = Math.atan2(best.nx, best.nz); m.receiveShadow = true; m.raycast = () => {}; m.name = 'graffiti'; group.add(m); world.graffiti = { x: m.position.x, y: m.position.y, z: m.position.z, nx: best.nx, nz: best.nz, w };
}
export function loadMap(def) {
  if (mapGroup) { scene.remove(mapGroup); mapGroup.traverse(o => { o.geometry?.dispose(); }); }
  mapGroup = new THREE.Group(); scene.add(mapGroup);
  reliefMats.clear(); world.def = def; world.size = def.size; world.colliders.length = 0; world.solids.length = 0; grid = new Map();
  const t = def.theme, S = def.size, rawTheme = def.id.split('-')[0], themeId = ({ market: 'city', works: 'yard', village: 'garden', suburb: 'garden', jungle: 'garden', temple: 'garden', highlands: 'garden', caverns: 'fort', mine: 'fort', canyon: 'desert', metro: 'city', range: 'fort' })[rawTheme] || rawTheme; // new themes reuse a close ground texture
  const CH = S > 110 ? BIG_CHUNK : CHUNK; blockChunks.length = 0; // bigger pieces on big maps: fewer draw calls
  DAY.ground = new THREE.Color(t.floor).lerp(new THREE.Color(0x8a7a66), .35).getHex(); hemi.groundColor.set(DAY.ground); // light bouncing up off this map's ground
  scene.background = new THREE.Color(t.bg); setSky(t.bg); scene.fog = new THREE.Fog(t.bg, t.fog[0], t.fog[1]);
  // the sun's shadow box follows the player (see followShadow) instead of stretching over the whole map
  shadowBox();
  applyShadowSize();
  setClouds(cloudList.length, cloudMesh.castShadow); // spread the clouds over the new map
  // ground: a painted texture per theme, 8m per tile
  const gTex = ground(THREE, themeId).clone(); gTex.needsUpdate = true; gTex.repeat.set((S * 2 + 10) / 8, (S * 2 + 10) / 8);
  const gN = normalFrom(THREE, ground(THREE, themeId), RELIEF.ground[themeId] ?? 2.5).clone(); gN.needsUpdate = true; gN.repeat.copy(gTex.repeat);
  const floor = world.floor = new THREE.Mesh(new THREE.PlaneGeometry(S * 2 + 10, S * 2 + 10), relief(new THREE.MeshStandardMaterial({ color: t.floor, map: gTex, roughness: .95 }), gN, .9));
  floor.material.userData.mix = 1; // the ground texture never visibly repeats
  floor.rotation.x = -Math.PI / 2; floor.receiveShadow = true; mapGroup.add(floor);
  const B = specs(def), mats = {}, SURF = surfaces(THREE);
  // one material per surface; the colour rides in the vertices (see tint)
  const kmat = kind => {
    if (mats[kind]) return mats[kind]; const m = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, map: SURF[kind], roughness: kind === 'metal' ? .42 : kind === 'planks' ? .72 : .88, metalness: kind === 'metal' ? .35 : 0 }); m.userData.mix = kind === 'plaster' || kind === 'concrete' ? 1 : 0;
    return (mats[kind] = relief(m, normalFrom(THREE, SURF[kind], RELIEF[kind] ?? 2), 1));
  };
  const mat = (c, kind = 'plaster') => ({ m: kmat(kind), c });
  const leafM = new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, map: SURF.concrete, roughness: .9, flatShading: true }), leaf = c => ({ m: leafM, c });
  const buckets = new Map(), edges = new Map();
  // returns a handle to the piece, so a breakable can hide it later
  const put = (mm, geo, x, z, shadow = true) => { const m = mm.m || mm; tint(geo, mm.m ? mm.c : 0xffffff); const k = m.uuid + '|' + Math.floor(x / CH) + "," + Math.floor(z / CH) + (shadow ? '' : '|n'); let b = buckets.get(k); if (!b) buckets.set(k, b = { m, list: [], shadow, mesh: null }); b.list.push(geo); return { b, geo }; };
  // blocks that touch often share a face exactly (flush walls, roofs at the same height), and the two faces flicker
  // through each other. Each block is drawn a few millimetres bigger by a different amount, so one face always wins.
  // Only the look changes: collisions use the real size.
  let zi = 0; const zpad = () => .002 + (zi++ * 7) % 6 * .0018;
  const addCollider = (b, y0) => { const c = { minX: b.x - b.w / 2, maxX: b.x + b.w / 2, minZ: b.z - b.d / 2, maxZ: b.z + b.d / 2, h: b.h, y0, _s: 0, hide: !!b.hide,
    box: new THREE.Box3(new THREE.Vector3(b.x - b.w / 2, y0, b.z - b.d / 2), new THREE.Vector3(b.x + b.w / 2, b.h, b.z + b.d / 2)) }; world.colliders.push(c); gridAdd(c); };
  planSurfaces(B.boxes, themeId);
  for (const b of B.boxes) {
    const y0 = b.y0 || 0, hh = b.h - y0;
    if (b.hide) { addCollider(b, y0); continue; } // invisible: the collision shape inside a round rock or tank
    const e = zpad(), geo = new THREE.BoxGeometry(b.w + e * 2, hh + e, b.d + e * 2); geo.translate(b.x, y0 + hh / 2 + e / 2, b.z); worldUVs(geo);
    put(mat(b.color, surfaceFor(b, hh, themeId)), geo, b.x, b.z);
    if (b.w * b.d > 1.5 || hh > 1.5) { const k = Math.floor(b.x / CHUNK) + ',' + Math.floor(b.z / CHUNK); let e = edges.get(k); if (!e) edges.set(k, e = []); boxEdges(e, b.x - b.w / 2, y0, b.z - b.d / 2, b.x + b.w / 2, b.h, b.z + b.d / 2); }
    addCollider(b, y0);
  }
  for (const d of B.decorList) {
    const geo = d.kind === 'ball' ? new THREE.IcosahedronGeometry(.5, 2) : d.kind === 'cyl' ? new THREE.CylinderGeometry(.5, .5, 1, 28) : new THREE.BoxGeometry(1, 1, 1);
    const e = zpad(); geo.scale(d.w + e * 2, d.h + e * 2, d.d + e * 2); geo.translate(d.x, d.y, d.z); if (d.kind !== 'ball' && d.kind !== 'cyl') worldUVs(geo);
    put(d.kind === 'ball' ? leaf(d.color) : mat(d.color, d.kind === 'cyl' ? 'metal' : 'plaster'), geo, d.x, d.z, d.shadow);
  }
  buildExtras(B, mat, themeId, put);
  graffiti(B.boxes, def, mapGroup);
  for (const b of buckets.values()) { const m = b.mesh = new THREE.Mesh(mergeGeos(b.list), b.m); m.name = 'chunk'; m.castShadow = b.shadow; m.receiveShadow = true; m.raycast = () => {}; if (b.m.transparent) m.renderOrder = 2; mapGroup.add(m); m.geometry.computeBoundingBox(); blockChunks.push(m); farLook(m); }
  // outlines: one line mesh per chunk, only drawn near you (far away, thousands of 1-pixel lines blur into stripes)
  edgeChunks.length = 0;
  for (const e of edges.values()) { const g = new THREE.BufferGeometry(); g.setAttribute("position", new THREE.Float32BufferAttribute(e, 3)); g.computeBoundingSphere(); const l = new THREE.LineSegments(g, edgeMat); l.raycast = () => {}; mapGroup.add(l); edgeChunks.push(l); }
  mapGroup.add(contactShadows(B.boxes));
  scatterGround(themeId, S);
  // the map never moves: work out its matrices once instead of every frame (jump pads, added after, still animate)
  mapGroup.updateMatrixWorld(true); mapGroup.matrixAutoUpdate = false; for (const o of mapGroup.children) o.matrixAutoUpdate = false;
  world.pads = B.pads;
  buildPads(B.pads, mapGroup);
  // bots walk under anything that starts above head height
  // huge maps use a coarser path grid so it stays light on memory
  world.nav = new Nav(S, world.colliders.filter(c => c.y0 < 2.3 && !c.glass && !c.door), S > 200 ? 1.5 : 1); world.nav.keepReachable(def.spawn[0], def.spawn[1]);
  if (extras) { extras.matrixAutoUpdate = true; extras.traverse(o => { o.matrixAutoUpdate = true; }); } // doors swing, so they keep updating
  setNight(false);
  clearFx();
  themeFx.group = mapGroup; try { themeFx.onMap?.(mapGroup); } catch (e) { console.warn('theme', e); }
}

// ---------- surface detail ----------
// Relief (normal) maps are on from Medium up; Potato and Low skip them (one less texture to read per pixel).
// ---------- weather on the world's surfaces: wet shine, puddles with rain ripples, settling snow ----------
// Added to every floor and wall material. It costs nothing in clear weather (one check per pixel). In rain, surfaces
// darken and get glossy, puddles slowly collect in low spots on flat ground (smooth water that mirrors the sky, and
// the world too when ray-traced reflections are on), and raindrops ripple their surface. In snow, white builds up on
// everything that faces up. The amounts are uniforms, so they fade in and out over time without rebuilding shaders.
export const WXU = { wxWet: { value: 0 }, wxPud: { value: 0 }, wxSnow: { value: 0 }, wxRain: { value: 0 }, wxTime: { value: 0 }, wxDetail: { value: 1 }, wxSky: { value: new THREE.Color(0xc8d2e0) }, wxZen: { value: new THREE.Color(0x8d9bb3) } };
function weatherSurface(m) {
  m.customProgramCacheKey = () => 'wx3';
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, WXU); sh.uniforms.wxMix = { value: m.userData.mix ?? 0 };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWxPos;')
      .replace('#include <project_vertex>', `#include <project_vertex>
  { vec4 wxp = vec4(transformed, 1.0);
  #ifdef USE_INSTANCING
    wxp = instanceMatrix * wxp;
  #endif
    vWxPos = (modelMatrix * wxp).xyz; }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>
varying vec3 vWxPos; uniform float wxWet, wxPud, wxSnow, wxRain, wxTime, wxDetail, wxMix; uniform vec3 wxSky, wxZen;
float wxH(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float wxN(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3. - 2. * f);
  return mix(mix(wxH(i), wxH(i + vec2(1, 0)), f.x), mix(wxH(i + vec2(0, 1)), wxH(i + vec2(1, 1)), f.x), f.y); }
// rain ripples: in each small cell a ring spreads from a random point at a random moment (two layers so they overlap)
vec2 wxRipple(vec2 p, float t) {
  vec2 g = vec2(0.);
  for (int L = 0; L < 2; L++) {
    vec2 q = p * (L == 0 ? 2.6 : 3.7) + float(L) * 7.3, c = floor(q);
    for (int j = -1; j <= 1; j++) for (int i = -1; i <= 1; i++) {
      vec2 cc = c + vec2(i, j); float h = wxH(cc);
      vec2 o = cc + .5 + .5 * (vec2(wxH(cc + 3.1), wxH(cc + 5.7)) - .5);
      float ph = fract(t * (.8 + .6 * h) + h * 7.), rad = ph * .85; vec2 d = q - o; float r = length(d);
      float w = sin(clamp((r - rad) * 30., -3.1416, 3.1416)) * (1. - ph) * (1. - ph) * step(abs(r - rad), .105);
      g += d / max(r, 1e-3) * w;
    }
  }
  return g;
}`)
      // No two tiles look the same: on grainy surfaces (plaster, concrete, ground) a second copy of the texture, shifted,
      // fades in and out in patches; on every surface large soft patches of weathering and grime near the ground.
      .replace('#include <map_fragment>', `#ifdef USE_MAP
  vec4 sampledDiffuseColor = texture2D(map, vMapUv);
  if (wxMix > 0.) { vec2 wc = vWxPos.xz + vWxPos.yy * .7; float b = smoothstep(.3, .7, wxN(wc * .23 + 4.1));
    sampledDiffuseColor = mix(sampledDiffuseColor, texture2D(map, vMapUv * vec2(-1., 1.) + vec2(.43, .71)), b * wxMix); }
  diffuseColor *= sampledDiffuseColor;
#endif`)
      .replace('#include <color_fragment>', `#include <color_fragment>
  { vec3 q = vWxPos; float big = wxN(q.xz * .045 + q.y * .03) * .6 + wxN(q.xz * .17 + q.yy * .21 + 2.3) * .4;
    float streak = wxN(vec2((q.x + q.z) * 1.7, q.y * .12)) ; // rain streaks run down walls
    float grime = (1. - smoothstep(0., .9, q.y)) * .09;   // darker near the ground
    diffuseColor.rgb *= (.9 + .2 * big) * (1. - grime) * (1. - .05 * smoothstep(.55, .9, streak));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(1.03, 1., .95), smoothstep(.45, .8, big) * .6); } // sun-faded warm patches
  float wxPm = 0., wxSn = 0., wxWt = 0.;
  if (wxWet + wxSnow > .001) {
    vec3 fN = normalize(cross(dFdx(vWxPos), dFdy(vWxPos)));
    float up = smoothstep(.8, .97, fN.y);
    float n = wxN(vWxPos.xz * .16) * .62 + wxN(vWxPos.xz * .63 + 9.) * .38;
    float lip = 1. - wxPud * .5;
    wxPm = smoothstep(lip, lip + .06, n) * up * step(.001, wxPud);
    wxWt = wxWet * (.55 + .45 * up);
    float rim = smoothstep(lip - .09, lip, n) * up * step(.001, wxPud); // soaked, darker ground around each puddle
    diffuseColor.rgb *= 1. - wxWt * .3 - rim * .25;
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * .14 + vec3(.008, .011, .016), wxPm * .95);
    float sn = wxN(vWxPos.xz * 1.2) * .55 + wxN(vWxPos.xz * 4.1 + 3.) * .45;
    wxSn = smoothstep(.2, .6, fN.y) * smoothstep(1. - wxSnow * 1.15, 1.15 - wxSnow * 1.15, sn);
    diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.92, .95, 1.), wxSn);
  }`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
  roughnessFactor = mix(roughnessFactor, roughnessFactor * .42, wxWt * (1. - wxSn));
  roughnessFactor = mix(roughnessFactor, .035, wxPm);
  roughnessFactor = mix(roughnessFactor, .8, wxSn);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
  metalnessFactor *= 1. - max(wxPm, wxSn);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
  if (wxPm > .01) {
    vec3 vUp = normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz);
    normal = normalize(mix(normal, vUp, wxPm));
    if (wxRain > .01 && wxDetail > .5) { vec2 g = wxRipple(vWxPos.xz, wxTime) * wxRain * .3 * wxPm; normal = normalize(normal + (viewMatrix * vec4(g.x, 0., g.y, 0.)).xyz); }
  }
  if (wxSn > .01) normal = normalize(mix(normal, normalize((viewMatrix * vec4(0., 1., 0., 0.)).xyz), wxSn * .6));`)
      // puddles mirror the sky: a reflection of the sky's colours, strongest at low angles (like real water). Ray-traced
      // reflections (when on) add the world on top.
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
  if (wxPm > .01) {
    vec3 V = normalize(vViewPosition), R = reflect(V, normal);
    vec3 Rw = (vec4(R, 0.) * viewMatrix).xyz; // view space back to world space
    float fres = .04 + .96 * pow(1. - clamp(dot(-V, normal), 0., 1.), 5.);
    vec3 sky = mix(wxSky, wxZen, smoothstep(0., .6, Rw.y));
    totalEmissiveRadiance += sky * fres * wxPm * .55;
  }`);
  };
  m.needsUpdate = true;
}
const reliefMats = new Set();
function relief(m, nm, k) { m.userData.nm = nm; m.userData.nk = k; reliefMats.add(m); applyRelief(m); weatherSurface(m); return m; }
function applyRelief(m) { const on = (QUALITY[quality.level] || {}).relief ?? !['potato', 'low'].includes(quality.level); const want = on ? m.userData.nm : null; if (m.normalMap !== want) { m.normalMap = want; m.normalScale.setScalar(m.userData.nk); m.needsUpdate = true; } }
// Little things on the ground: pebbles, rocks and tufts of grass (or dry grass, snow lumps, rubble, toy bricks), so open
// ground isn't a flat sheet. Two instanced meshes for the whole map; how many are drawn depends on the preset.
const SCATTER = { potato: 0, low: 0, medium: .35, high: .65, ultra: 1, superultra: 1.6 };
const SCATTER_LOOK = {
  desert: { rock: [0xd9b98c, 0xc7a27a, 0xb08a64], tuft: [0xd8c27a, 0xc9ae62, 0xb79f5c] }, garden: { rock: [0xbdb7a8, 0xa9a394], tuft: [0x7fb069, 0x93c47d, 0x6a9f58, 0xffd6e0] },
  frost: { rock: [0xf4f8ff, 0xdce8f4, 0xb8c9d9], tuft: [0xe8f1fa, 0xcfdcea] }, city: { rock: [0xb9b6b0, 0x9d9a94, 0xd8d3c8], tuft: [0x9cb07f, 0xb9b6b0] },
  yard: { rock: [0xa8a49c, 0x8f8b84, 0xc4bfb5], tuft: [0x9aab74, 0xa59a7e] }, fort: { rock: [0xc9b79c, 0xb5a283, 0xa08d72], tuft: [0x93b06f, 0xb4b878] },
  toybox: { rock: [0xff8fab, 0x8fb8ff, 0xffc86b, 0x7bd8b5, 0xc49bff], tuft: [0xfffaf0, 0xffd6e0] } };
const scatterMeshes = [];
const tuftGeo = (() => { // five thin blades leaning out from a point
  const p = [], n = []; for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2 + .3, lx = Math.cos(a), lz = Math.sin(a), w = .035, hgt = 1, lean = .35;
    const bx = -lz * w, bz = lx * w; p.push(bx, 0, bz, -bx, 0, -bz, lx * lean, hgt, lz * lean); n.push(lx, .4, lz, lx, .4, lz, lx, .6, lz); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); return g; })();
function scatterGround(themeId, S) {
  scatterMeshes.length = 0; const look = SCATTER_LOOK[themeId] || SCATTER_LOOK.fort;
  const area = (S * 2) * (S * 2), max = Math.min(14000, Math.round(area * .55)), rnd = mulberry(world.def.id.length * 977 + Math.round(S));
  const mk = (geo, mat, cols, n, size, isTuft) => {
    const m = new THREE.InstancedMesh(geo, mat, n), o = new THREE.Object3D(), c = new THREE.Color(); let k = 0;
    for (let tries = 0; k < n && tries < n * 3; tries++) {
      const x = (rnd() * 2 - 1) * S, z = (rnd() * 2 - 1) * S; if (boxAt(new THREE.Vector3(x, .05, z), .15)) continue;
      const s = size * (.4 + rnd() * rnd() * 1.6); o.position.set(x, isTuft ? 0 : s * .25, z); o.rotation.set(isTuft ? (rnd() - .5) * .3 : rnd() * 6, rnd() * 6, isTuft ? (rnd() - .5) * .3 : rnd() * 6);
      o.scale.set(s * (isTuft ? 1 : .8 + rnd() * .6), s * (isTuft ? .8 + rnd() * .8 : .45 + rnd() * .3), s); o.updateMatrix(); m.setMatrixAt(k, o.matrix);
      m.setColorAt(k, c.set(cols[Math.floor(rnd() * cols.length)]).multiplyScalar(.85 + rnd() * .3)); k++;
    }
    m.userData.full = k; m.receiveShadow = true; m.castShadow = false; m.raycast = () => {}; m.computeBoundingSphere(); mapGroup.add(m); scatterMeshes.push(m); return m;
  };
  mk(new THREE.IcosahedronGeometry(1, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .85, flatShading: true }), look.rock, Math.round(max * .55), .09, false);
  mk(tuftGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .9, side: THREE.DoubleSide }), look.tuft, Math.round(max * .45), .22, true);
  applyScatter();
}
function applyScatter() { const k = Math.min(1, ((QUALITY[quality.level] || {}).scatter ?? SCATTER[quality.level] ?? .65) / 1.6); for (const m of scatterMeshes) { m.count = Math.round(m.userData.full * k); m.visible = m.count > 0; } }
const mulberry = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };

// ---------- night waves ----------
// Some waves are pitch black: no sun, no sky, no fill or bounce light. Your Tac Light and a tiny glow around you are the only light,
// and only blocks near you are drawn. Night vision goggles light the whole map up in green instead.
const selfGlow = new THREE.PointLight(0xbfcaff, 0, 2.5, 2); scene.add(selfGlow);
export function setNight(on, nvg = false) {
  const def = world.def, t = def?.theme; if (!t) return;
  world.night = on && !nvg; world.nvg = on && nvg;
  const bg = !on ? t.bg : nvg ? 0x0a3a16 : NIGHT_BG, far = (def.size || 100) * 3;
  scene.background = new THREE.Color(bg); setSky(bg, on);
  scene.fog = !on ? new THREE.Fog(t.bg, t.fog[0], t.fog[1]) : nvg ? new THREE.Fog(bg, far * .6, far) : new THREE.Fog(bg, 0, NIGHT_R);
  hemi.color.set(on && nvg ? 0x9dffa8 : DAY.sky); hemi.groundColor.set(on && nvg ? 0x1f6b2c : DAY.ground);
  hemi.intensity = !on ? DAY.hemi : nvg ? 1.6 : 0; sun.intensity = on ? 0 : DAY.sun; sun.castShadow = !on && quality.shadow > 0; motes.visible = !on; cloudMesh.visible = !on;
  fill.intensity = on ? 0 : DAY.fill; scene.environmentIntensity = on && !nvg ? 0 : .5; selfGlow.intensity = on && !nvg ? 1.2 : 0;
  camera.far = on && !nvg ? NIGHT_R + 6 : 700; camera.updateProjectionMatrix();
  for (const m of blockChunks) m.visible = true;
  if (!on) weatherLook(); // rain and snow keep their grey (or white) skies after a night wave
}
export function followGlow(p) { if (selfGlow.intensity) selfGlow.position.copy(p); }
// ---------- collision ----------
const _nr = [], _ng = [], _nc = [], _nb = [];
// Push a circle out of walls. Boxes entirely above headY (you're walking under them) or below the step height are ignored.
export function resolveCircle(p, rad, feetY, stepUp = 0, headY = feetY + 1.8) {
  let hit = null;
  for (const b of near(p.x - rad - .1, p.z - rad - .1, p.x + rad + .1, p.z + rad + .1, _nr)) {
    if (b.h - feetY <= stepUp || feetY >= b.h - .05 || headY <= b.y0) continue;
    const cx = clamp(p.x, b.minX, b.maxX), cz = clamp(p.z, b.minZ, b.maxZ);
    const dx = p.x - cx, dz = p.z - cz, d2 = dx * dx + dz * dz;
    if (d2 >= rad * rad) continue;
    hit = b;
    if (d2 > 1e-8) { const d = Math.sqrt(d2); p.x = cx + dx / d * rad; p.z = cz + dz / d * rad; }
    else {
      const l = p.x - b.minX, r = b.maxX - p.x, t = p.z - b.minZ, bb = b.maxZ - p.z, m = Math.min(l, r, t, bb);
      if (m === l) p.x = b.minX - rad; else if (m === r) p.x = b.maxX + rad; else if (m === t) p.z = b.minZ - rad; else p.z = b.maxZ + rad;
    }
  }
  return hit;
}
export function groundAt(x, z, rad, feetY, stepUp = .36) {
  let g = 0; const m = rad * .7;
  for (const b of near(x - m, z - m, x + m, z + m, _ng)) if (x > b.minX - m && x < b.maxX + m && z > b.minZ - m && z < b.maxZ + m && feetY >= b.h - stepUp) g = Math.max(g, b.h);
  return g;
}
// Lowest underside of anything above your feet (so jumping under a roof bumps your head).
export function ceilingAt(x, z, rad, feetY) {
  let c = Infinity; const m = rad * .6;
  for (const b of near(x - m, z - m, x + m, z + m, _nc)) if (b.y0 > feetY + .2 && x > b.minX - m && x < b.maxX + m && z > b.minZ - m && z < b.maxZ + m) c = Math.min(c, b.y0);
  return c;
}
const _ray = new THREE.Ray(), _hit = new THREE.Vector3(), _losD = new THREE.Vector3();
// Walk along a ray in 8m steps, testing only the colliders in the cells it passes. Returns { c, d } of the first box hit or null.
function march(a, dir, maxD, stopEarly, seeThrough) {
  _ray.origin.copy(a); _ray.direction.copy(dir).normalize();
  const dx = _ray.direction.x, dz = _ray.direction.z, s = ++stampN;
  let best = null, bd = maxD;
  for (let t = 0; t < maxD; t += GC) {
    const t1 = Math.min(maxD, t + GC), x0 = a.x + dx * t, z0 = a.z + dz * t, x1 = a.x + dx * t1, z1 = a.z + dz * t1;
    const i0 = Math.floor((Math.min(x0, x1) - .5) / GC), i1 = Math.floor((Math.max(x0, x1) + .5) / GC), j0 = Math.floor((Math.min(z0, z1) - .5) / GC), j1 = Math.floor((Math.max(z0, z1) + .5) / GC);
    for (let i = i0; i <= i1; i++) for (let j = j0; j <= j1; j++) {
      const bk = grid.get(gkey(i, j)); if (!bk) continue;
      for (const c of bk) {
        if (c._s === s) continue; c._s = s; if (c.broken || (seeThrough && c.glass)) continue; // you can see through windows
        if (_ray.intersectBox(c.box, _hit)) { const d = a.distanceTo(_hit); if (d < bd && d > .01) { bd = d; best = c; if (stopEarly) return { c, d }; } }
      }
    }
    if (best && bd <= t1) break;  // nothing further along can be closer
  }
  return best ? { c: best, d: bd } : null;
}
export function lineOfSight(a, b) {
  const dist = a.distanceTo(b); if (dist < .01) return true;
  return !march(a, _losD.subVectors(b, a), dist - .2, true, true);
}
// First wall (or ground) hit along a ray within maxD: { point, normal, d } or null.
export function rayWall(a, dir, maxD) {
  const r = march(a, dir, maxD, false), nd = dir.clone().normalize();
  const gt = nd.y < 0 ? -a.y / nd.y : Infinity;
  if (gt < maxD && (!r || gt < r.d)) return { point: a.clone().addScaledVector(nd, gt), normal: new THREE.Vector3(0, 1, 0), d: gt };
  if (!r) return null;
  const p = a.clone().addScaledVector(nd, r.d), c = r.c, e = .02, n = new THREE.Vector3();
  if (Math.abs(p.x - c.minX) < e) n.set(-1, 0, 0); else if (Math.abs(p.x - c.maxX) < e) n.set(1, 0, 0);
  else if (Math.abs(p.z - c.minZ) < e) n.set(0, 0, -1); else if (Math.abs(p.z - c.maxZ) < e) n.set(0, 0, 1);
  else if (Math.abs(p.y - c.h) < e) n.set(0, 1, 0); else n.set(0, -1, 0);
  return { point: p, normal: n, d: r.d, c };
}
// people = true counts broken windows too (they still block bodies, not shots or grenades)
export function boxAt(p, m = 0, people = false) {
  for (const c of near(p.x - m, p.z - m, p.x + m, p.z + m, _nb)) if ((people || !c.broken) && p.x > c.minX - m && p.x < c.maxX + m && p.z > c.minZ - m && p.z < c.maxZ + m && p.y < c.h && p.y >= c.y0) return c;
  return undefined;
}
export function insideSolid(p, m = 0, people = false) { return !!boxAt(p, m, people); }
export function openPoint() {
  const nav = world.nav, n = nav.n;
  for (let i = 0; i < 400; i++) { const k = Math.floor(Math.random() * n * n); if (!nav.blocked[k]) { const c = nav.centre(k); return new THREE.Vector3(c.x, 0, c.z); } }
  return new THREE.Vector3(0, 0, 0);
}

// ---------- effects ----------
// Particles (blood drops, sparks, gore chunks, shell casings), splats and bullet holes are all drawn with instanced meshes:
// thousands of them cost a handful of draw calls, and nothing is created or thrown away while you play.
export const fxSettings = { blood: 'red', gore: 'extreme', lite: 1 };
// Lighter surfaces on Potato and Low: the shiny extras (clear coat, sheen, brushed-metal streaks, see-through glass and the
// fine bump maps) are the most expensive part of drawing a gun or a robot, and on a small, low-res picture they barely
// show. They're switched off on every material in a scene, and put back when you pick a higher preset.
const LITE_KEYS = ['clearcoat', 'sheen', 'anisotropy', 'iridescence', 'transmission'];
export function liteMats(root, on) {
  root.traverse(o => {
    if (!o.material) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m || !(m.isMeshStandardMaterial) || (m.userData.liteOn || false) === on) continue;
      const u = m.userData;
      if (on) { u.liteWas = { normalMap: m.normalMap, roughnessMap: m.roughnessMap }; for (const k of LITE_KEYS) if (m[k] !== undefined) u.liteWas[k] = m[k], m[k] = 0; m.normalMap = null; m.roughnessMap = null; }
      else if (u.liteWas) { Object.assign(m, u.liteWas); u.liteWas = null; }
      u.liteOn = on; m.needsUpdate = true;
    }
  });
}
const V = THREE.Vector3, UP = new V(0, 1, 0), _o = new THREE.Object3D(), _c = new THREE.Color(), _e = new THREE.Euler(), _p = new V();
const fx = [], emitters = [];
function addFx(obj, life, extra = {}) { scene.add(obj); fx.push({ obj, life, max: life, ...extra }); }
function soft(size, draw) { const c = document.createElement('canvas'); c.width = c.height = size; draw(c.getContext('2d'), size); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; }
const smokeTex = soft(64, (x, s) => { const g = x.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2); g.addColorStop(0, 'rgba(255,255,255,.55)'); g.addColorStop(.6, 'rgba(255,255,255,.18)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, s, s); });
// splatter shapes: a blob with droplets thrown out to the side; the last one is a long drip
const splatTex = [0, 1, 2].map(v => soft(128, (x, s) => {
  x.fillStyle = '#fff'; let seed = v * 97 + 5; const r = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  for (let i = 0; i < 9; i++) { const a = r() * 7, d = r() * 18; x.beginPath(); x.arc(s / 2 + Math.cos(a) * d, s / 2 + Math.sin(a) * d, 10 + r() * 16, 0, 7); x.fill(); }
  for (let i = 0; i < 26; i++) { const a = r() * 7, d = 26 + r() * 34, rr = 1 + r() * 5; x.beginPath(); x.arc(s / 2 + Math.cos(a) * d, s / 2 + Math.sin(a) * d, rr, 0, 7); x.fill(); }
  for (let i = 0; i < 6; i++) { const a = r() * 7; x.beginPath(); x.ellipse(s / 2 + Math.cos(a) * 30, s / 2 + Math.sin(a) * 30, 14, 3, a, 0, 7); x.fill(); }
}));
const dripTex = soft(64, (x, s) => { x.fillStyle = '#fff'; x.beginPath(); x.ellipse(s / 2, s * .3, s * .3, s * .22, 0, 0, 7); x.fill(); for (let i = 0; i < 4; i++) { const cx = s * (.3 + i * .14), w = 2 + (i % 2) * 2; x.fillRect(cx - w / 2, s * .3, w, s * (.35 + (i * 37 % 5) / 10)); x.beginPath(); x.arc(cx, s * (.65 + (i * 37 % 5) / 10), w * .9, 0, 7); x.fill(); } });
const BLOOD = { red: [0x7a1414, 0x9b1d1d, 0x5c0d0d, 0xb32222], oil: [0x101118, 0x181a24, 0x1f1a2a, 0x141c18] };
// robots bleed oil: mostly near-black, with the odd squirt of glowing coolant
export function bloodColor(base) { const m = fxSettings.blood; if (m === 'paint') return base; if (m === 'oil' && Math.random() < .12) return 0x3ce0c0; const p = BLOOD[m] || BLOOD.red; return p[Math.floor(Math.random() * p.length)]; }
const extreme = () => fxSettings.gore !== 'normal';
// how much blood: Bloodbath doubles it, Over the top gets a bit extra, Potato quality cuts it down to stay fast
const gmul = () => (fxSettings.gore === 'bath' ? 2.2 : fxSettings.gore === 'extreme' ? 1.3 : 1) * fxSettings.lite;

// --- instanced particle pools ---
function ipool(geo, mat, max, shadow = false) {
  const mesh = new THREE.InstancedMesh(geo, mat, max);
  mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
  mesh.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(max * 3), 3); mesh.instanceColor.setUsage(THREE.DynamicDrawUsage);
  mesh.count = 0; mesh.frustumCulled = false; mesh.raycast = () => {}; mesh.castShadow = shadow; scene.add(mesh);
  return { mesh, max, list: [] };
}
const P_DROP = ipool(new THREE.IcosahedronGeometry(.035, 1), new THREE.MeshBasicMaterial({ color: 0xffffff }), 6000);
const P_SPARK = ipool(new THREE.BoxGeometry(.07, .07, .07), new THREE.MeshBasicMaterial({ color: 0xffffff }), 700);
const P_GIB = ipool(new THREE.DodecahedronGeometry(.1, 0), new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .32, metalness: .05 }), 800, true);
// Spent cases, lathed from real profiles and lying along x: a bottlenecked rifle case, a short pistol case and a
// shotgun hull. The rim and primer end is darker (vertex colours); brass, steel or nickel comes from the instance colour.
function caseGeo(prof, cols) {
  const g = new THREE.LatheGeometry(prof.map(([r, y]) => new THREE.Vector2(r, y)), 12), pos = g.attributes.position, c = [];
  for (let i = 0; i < pos.count; i++) { const k = cols(pos.getY(i)); c.push(k[0], k[1], k[2]); }
  g.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
  const top = prof[prof.length - 1][1]; g.translate(0, -top / 2, 0); g.rotateZ(-Math.PI / 2); return g;
}
const rim = y => y < .0028 ? [.55, .5, .45] : [1, 1, 1];
const caseMat = () => new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, metalness: .85, roughness: .26 });
const P_SHELL = ipool(caseGeo([[.0001, 0], [.0058, 0], [.0058, .002], [.005, .0028], [.0057, .0036], [.0057, .034], [.0041, .039], [.0036, .0405], [.0036, .045], [.0001, .045]], rim), caseMat(), 420);
const P_PCASE = ipool(caseGeo([[.0001, 0], [.0049, 0], [.0049, .0015], [.0043, .0021], [.0048, .0027], [.0048, .019], [.0045, .0192], [.0001, .0192]], rim), caseMat(), 300);
const P_HULL = ipool(caseGeo([[.0001, 0], [.0113, 0], [.0113, .0018], [.0108, .0024], [.0108, .014], [.0104, .0146], [.0104, .064], [.0096, .067], [.0001, .067]],
  y => y < .0024 ? [.55, .45, .2] : y < .0142 ? [.86, .66, .24] : [.84, .26, .23]), new THREE.MeshStandardMaterial({ color: 0xffffff, vertexColors: true, metalness: .35, roughness: .42 }), 70);
const POOLS = [P_DROP, P_SPARK, P_GIB, P_SHELL, P_PCASE, P_HULL];
// o: { p, v, col (hex or Color), s, life, g, kind: 'drop'|'spark'|'gib'|'shell', spin }
function emit(ps, o) {
  o.max = o.life; o.rx = o.rx || 0; o.ry = o.ry || 0; o.rz = o.rz || 0;
  o.c = o.col instanceof THREE.Color ? o.col : new THREE.Color(o.col);
  if (ps.list.length >= ps.max) ps.list[Math.floor(Math.random() * ps.max)] = o; else ps.list.push(o);
}
function updatePool(ps, dt) {
  const L = ps.list, m = ps.mesh;
  for (let i = L.length - 1; i >= 0; i--) {
    const q = L[i]; q.life -= dt;
    if (q.life <= 0) { L[i] = L[L.length - 1]; L.pop(); continue; }
    if (!q.rest) {
      q.v.y -= q.g * dt; _p.copy(q.p); q.p.addScaledVector(q.v, dt);
      if (q.spin) { if (q.kind === 'shell') { q.ry += q.spin * .8 * dt; q.rz += q.spin * .55 * dt; q.rx += q.spin * .3 * dt; } else { q.rx += q.spin * dt; q.rz += q.spin * .7 * dt; } } // cases tumble end over end
      if (q.kind === 'drop') {
        if (q.p.y < .02) { if (Math.random() < .35) splat(new V(q.p.x, .011, q.p.z), UP, q.s * rand(.07, .18), q.c.getHex()); L[i] = L[L.length - 1]; L.pop(); continue; }
        if ((q.n = (q.n || 0) + 1) % 2 === 0 && insideSolid(q.p)) {
          // hit a wall: find which face and leave a splat there
          const w = rayWall(_p, q.v, q.v.length() * dt * 3 + .2);
          if (w && Math.random() < .6) splat(w.point, w.normal, q.s * rand(.1, .26), q.c.getHex());
          L[i] = L[L.length - 1]; L.pop(); continue;
        }
      } else if (q.kind === 'shell' ? q.p.y < (q.fl = groundAt(q.p.x, q.p.z, .02, _p.y + .02, .02)) + q.r : q.p.y < q.r) {
        // gibs, casings and sparks bounce, then settle (cases land on roofs and crates too, not just the ground)
        const hard = Math.abs(q.v.y); q.p.y = (q.kind === 'shell' ? q.fl : 0) + q.r; q.v.y *= q.kind === 'shell' ? -.42 : -.38; q.v.x *= .55; q.v.z *= .55; q.spin *= q.kind === 'shell' ? .6 : .5;
        if (q.kind === 'shell') { if (hard > .8 && q.tinks-- > 0) SND.casing(); if (Math.abs(q.v.y) < .5) { q.rz = 0; q.spin = 0; } } // lie flat once it stops hopping
        if (q.kind === 'gib' && !q.smear) { q.smear = true; splat(new V(q.p.x, .012, q.p.z), UP, rand(.25, .5) * q.s, bloodColor(q.base)); }
        if (Math.abs(q.v.y) < .5 && q.v.x * q.v.x + q.v.z * q.v.z < .3) q.rest = true;
      } else if (q.kind === 'shell' && (q.n = (q.n || 0) + 1) % 2 === 0 && insideSolid(q.p)) { q.p.x = _p.x; q.p.z = _p.z; q.v.x *= -.4; q.v.z *= -.4; // bounced off a wall
      } else if (q.kind === 'gib') {
        if (insideSolid(q.p)) { q.p.copy(_p); q.v.x *= -.35; q.v.z *= -.35; }
        // flying chunks spray a trail of drops
        if (q.trail && Math.random() < dt * 30) emit(P_DROP, { p: q.p.clone(), v: q.v.clone().multiplyScalar(.2).add(new V(rand(-.5, .5), rand(0, .6), rand(-.5, .5))), col: bloodColor(q.base), s: rand(.5, 1), life: 1.4, g: 16, kind: 'drop' });
      }
    }
    const fade = q.kind === 'spark' ? q.life / q.max : Math.min(1, q.life * 2);
    _o.position.copy(q.p); _o.rotation.order = q.kind === 'shell' ? 'YXZ' : 'XYZ'; _o.rotation.set(q.rx, q.ry, q.rz); _o.scale.setScalar(q.s * fade);
    if (q.sx) _o.scale.set(q.s * q.sx * fade, q.s * q.sy * fade, q.s * q.sz * fade);
    _o.updateMatrix(); m.setMatrixAt(i, _o.matrix); m.instanceColor.setXYZ(i, q.c.r, q.c.g, q.c.b);
  }
  m.count = L.length; m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true;
}

// --- instanced splats, bullet holes ---
function flatPool(map, max, op, offs, glossy) {
  // oil stains are shiny, with a rainbow film on top like a real oil slick; blood and paint are flat
  const mat = glossy ? new THREE.MeshPhysicalMaterial({ color: 0xffffff, map, transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: offs, polygonOffsetUnits: offs, roughness: .12, metalness: .35, iridescence: .9, iridescenceIOR: 1.35, iridescenceThicknessRange: [180, 520], envMapIntensity: 1.3 })
    : new THREE.MeshBasicMaterial({ color: 0xffffff, map, transparent: true, opacity: op, depthWrite: false, polygonOffset: true, polygonOffsetFactor: offs, polygonOffsetUnits: offs });
  const ps = ipool(new THREE.PlaneGeometry(1, 1), mat, max); ps.next = 0; return ps;
}
const SPLATS = splatTex.map(t => flatPool(t, 1000, .93, -3)), DRIPS = flatPool(dripTex, 450, .93, -3), OIL = splatTex.map(t => flatPool(t, 500, .96, -3, true));
const HOLES = flatPool(soft(32, (x, s) => { x.fillStyle = '#fff'; x.beginPath(); x.arc(s / 2, s / 2, s * .42, 0, 7); x.fill(); }), 250, .8, -2);
const growing = [];
let splatN = 0;
function place(ps, p, n, sx, sy, rot, col) {
  const i = ps.next % ps.max; ps.next++; ps.mesh.count = Math.min(ps.next, ps.max);
  _o.position.copy(p).addScaledVector(n, .012 + (splatN++ % 200) * .00004); _o.lookAt(_p.copy(_o.position).add(n)); _o.rotateZ(rot); _o.scale.set(sx, sy, 1);
  _o.updateMatrix(); ps.mesh.setMatrixAt(i, _o.matrix); _c.set(col); ps.mesh.instanceColor.setXYZ(i, _c.r, _c.g, _c.b);
  ps.mesh.instanceMatrix.needsUpdate = true; ps.mesh.instanceColor.needsUpdate = true;
  return i;
}
export function decal(p, n) { place(HOLES, p, n, .12, .12, 0, 0x2b2d42); }
// a flat splat stuck to a wall or the floor; grow = seconds to spread out (pools)
// ---------- electricity: arcs jumping out of damaged robots ----------
// A small pool of jagged glowing lines, each lives a tenth of a second or so and flickers. Reused, never rebuilt.
const ARCS = [], ARC_N = 32, ARC_PTS = 9;
for (let i = 0; i < ARC_N; i++) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(ARC_PTS * 3), 3).setUsage(THREE.DynamicDrawUsage));
  const l = new THREE.Line(g, new THREE.LineBasicMaterial({ color: new THREE.Color(0xbfe4ff).multiplyScalar(6), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  l.visible = false; l.frustumCulled = false; scene.add(l); ARCS.push({ l, t: 0, life: 0 });
}
let arcI = 0;
export function arc(p, r = .4, col) {
  if (fxSettings.lite < .5 && Math.random() < .5) return;
  const A = ARCS[arcI++ % ARC_N], pos = A.l.geometry.attributes.position.array, end = new V(rand(-1, 1), rand(-.6, 1), rand(-1, 1)).normalize().multiplyScalar(r * rand(.6, 1.4));
  for (let k = 0; k < ARC_PTS; k++) { const f = k / (ARC_PTS - 1), j = (k && k < ARC_PTS - 1) ? r * .35 : 0; pos[k * 3] = p.x + end.x * f + rand(-j, j); pos[k * 3 + 1] = p.y + end.y * f + rand(-j, j); pos[k * 3 + 2] = p.z + end.z * f + rand(-j, j); }
  A.l.geometry.attributes.position.needsUpdate = true; A.l.material.color.set(col || (Math.random() < .3 ? 0xd9b8ff : 0xbfe4ff)).multiplyScalar(6);
  A.l.visible = true; A.t = 0; A.life = rand(.06, .14);
}
function updateArcs(dt) { for (const A of ARCS) if (A.l.visible) { A.t += dt; A.l.visible = A.t < A.life && Math.random() > .15; if (A.t >= A.life) A.l.visible = false; } }
// a robot shorting out as it dies: arcs crackle all over it, a blue-white flash, a shower of sparks
export function shortCircuit(p, size = 1) {
  const X = extreme(), n = Math.round((X ? 8 : 4) * size);
  for (let i = 0; i < n; i++) setTimeout(() => arc(new V(p.x + rand(-.3, .3) * size, p.y + rand(-.5, .5) * size, p.z + rand(-.3, .3) * size), rand(.3, .8) * size), i * rand(20, 70));
  flashLight(p, 0x9fd4ff, 14 * size, 7, .1);
  sparks(p, 0xffe2a0, Math.round((X ? 34 : 14) * size * fxSettings.lite + 4), 7); sparks(p, 0x9fd4ff, Math.round((X ? 14 : 6) * size), 5);
}
export function splat(p, n, size, col, grow = 0) {
  if (fxSettings.blood === 'off') return;
  const ps = (fxSettings.blood === 'oil' && col !== 0x3ce0c0 ? OIL : SPLATS)[Math.floor(Math.random() * 3)], rot = rand(0, 6.28);
  const i = place(ps, p, n, grow ? size * .15 : size, grow ? size * .15 : size, rot, col);
  if (grow) growing.push({ ps, i, p: p.clone(), n: n.clone(), size, grow, rot, col, t: 0, gen: ps.next });
  // on walls, extreme gore runs down in drips
  if (extreme() && Math.abs(n.y) < .3 && size > .25 && Math.random() < .7) {
    const d = size * rand(.5, 1.1);
    place(DRIPS, _p.copy(p).add(new V(0, -d * .45, 0)), n, size * rand(.35, .6), d * 1.4, 0, col);
  }
}
const tracerGeo = new THREE.CylinderGeometry(1, 1, 1, 5, 1, true), sphereGeo = new THREE.SphereGeometry(1, 20, 14), ringGeo = new THREE.RingGeometry(.8, 1, 32);
const tracerPool = [];
export function tracer(a, b, color = 0xffc46b, life = .06) {
  // a thin glowing streak (HDR-bright so it blooms); the meshes are reused
  const len = a.distanceTo(b); if (len < .05) return;
  let t = tracerPool.find(x => !x.busy);
  if (!t) { if (tracerPool.length >= 40) t = tracerPool[0]; else { t = { m: new THREE.Mesh(tracerGeo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false })) }; t.m.raycast = () => {}; tracerPool.push(t); scene.add(t.m); } }
  t.busy = true; t.life = t.max = life; t.m.visible = true; t.m.material.color.set(color).multiplyScalar(3.2); t.m.material.opacity = 1;
  t.m.position.copy(a).add(b).multiplyScalar(.5); t.m.quaternion.setFromUnitVectors(UP, _p.copy(b).sub(a).normalize()); t.m.scale.set(.011, len, .011);
}
export function beam(a, b, color, r = .05, life = .5) {
  const len = a.distanceTo(b), m = new THREE.Mesh(tracerGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(2.5), transparent: true, depthWrite: false }));
  m.position.copy(a).add(b).multiplyScalar(.5); m.quaternion.setFromUnitVectors(UP, b.clone().sub(a).normalize()); m.scale.set(r, len, r);
  addFx(m, life, { grow: r, len });
}
export function sparks(p, color, n = 6, speed = 4) {
  const c = new THREE.Color(color).multiplyScalar(2.4);
  for (let i = 0; i < n; i++) emit(P_SPARK, { p: p.clone(), v: new V(rand(-speed, speed), rand(1, speed * 1.5), rand(-speed, speed)), col: c, s: rand(.4, 1), life: .4, g: 18, kind: 'spark', r: .03, spin: rand(5, 12) });
}
const smokePool = [];
function puff(p, size, life, col = 0xe8e2d6, op = .7, grow = rand(2.5, 4), rise = 1) {
  let s = smokePool.find(x => x.life <= 0);
  if (!s) { if (smokePool.length >= 70) s = smokePool.reduce((a, b) => (a.life < b.life ? a : b)); else { s = { o: new THREE.Sprite(new THREE.SpriteMaterial({ map: smokeTex, transparent: true, depthWrite: false })), life: 0 }; s.o.raycast = () => {}; smokePool.push(s); scene.add(s.o); } }
  s.o.visible = true; s.o.material.color.set(col); s.o.position.copy(p); s.max = s.life = life;
  s.vel = new V(rand(-.3, .3), rand(.3, .8) * rise, rand(-.3, .3)); s.base = size; s.puff = size * grow; s.op = op;
}
export function smoke(p, n = 1, size = .25, life = .9) { for (let i = 0; i < n; i++) puff(p, size, life * rand(.8, 1.2)); }
const mist = (p, col, size, life = .35, op = .8) => puff(p, size, life, col, op, 4, .3);
// kind: 'rifle', 'big' (sniper), 'pistol' (pistols and SMGs) or 'hull' (shotguns). yaw: the shooter's facing, so the
// case leaves lying along the barrel and tumbles end over end as it flies.
const CASE_LIFE = { potato: 12, low: 20, medium: 20, high: 25, ultra: 30, superultra: 45 }; // seconds a spent case lies on the floor
export function shell(pos, vel, color = 0xd4a73a, kind = 'rifle', yaw) {
  const pool = kind === 'hull' ? P_HULL : kind === 'pistol' ? P_PCASE : P_SHELL, s = kind === 'big' ? 1.35 : 1;
  emit(pool, { p: pos.clone(), v: vel.clone(), col: kind === 'hull' ? 0xffffff : color, s, life: CASE_LIFE[quality.level] ?? 20, g: 11, kind: 'shell',
    r: (kind === 'hull' ? .0108 : kind === 'pistol' ? .0048 : .0057) * s, spin: rand(14, 26) * (Math.random() < .5 ? -1 : 1), rx: rand(0, 6), ry: (yaw ?? rand(0, 6)) + Math.PI / 2, rz: rand(-.4, .4), tinks: 3 });
}
// Spray of droplets along dir; they leave splats where they land. Big hits paint the wall behind.
export function blood(p, dir, n, base = 0x9b1d1d) {
  const mode = fxSettings.blood;
  if (mode === 'off') { sparks(p, base, Math.min(n, 5), 3); return; }
  const X = extreme(), d = dir.clone().normalize(), count = Math.round(n * (X ? 3.4 : 1.5) * gmul());
  for (let i = 0; i < count; i++) {
    const sp = rand(1.5, X ? 11 : 7), v = d.clone().multiplyScalar(sp).add(new V(rand(-2.2, 2.2), rand(.2, X ? 4.2 : 3), rand(-2.2, 2.2)));
    if (i % 4 === 0) v.multiplyScalar(-.45); // some splashes back toward you
    emit(P_DROP, { p: p.clone(), v, col: bloodColor(base), s: rand(.7, X ? 2.6 : 1.8), life: 1.8, g: 16, kind: 'drop' });
  }
  mist(p.clone(), bloodColor(base), .32 + (X ? .22 : 0), .5, .85); if (X) mist(p.clone().addScaledVector(d, .35), bloodColor(base), .45, .6, .7);   // a puff of spray, and the exit mist behind
  if (mode === 'oil') { sparks(p, Math.random() < .5 ? 0xffd27a : 0x9fd4ff, Math.round(Math.min(n, 10) * (X ? 1.2 : .7)), 5); if (Math.random() < (X ? .55 : .3)) arc(p, .25 + n * .015); } // torn wiring
  // the wall behind gets painted
  const w = rayWall(p, d, X ? 5 : 3.5);
  if (w) { splat(w.point, w.normal, rand(.45, .85) * Math.min(X ? 2.8 : 1.8, .7 + n / 10) * (fxSettings.gore === 'bath' ? 1.4 : 1), bloodColor(base)); if (X && n > 6) splat(w.point.clone().add(new V(rand(-.4, .4), rand(-.3, .3), rand(-.4, .4))), w.normal, rand(.2, .45), bloodColor(base)); }
  if (fxSettings.gore === 'bath' && fxSettings.lite === 1 && n > 4) { const f = rayWall(p, new V(rand(-.4, .4), -1, rand(-.4, .4)).normalize(), 3); if (f) splat(f.point, f.normal, rand(.3, .6), bloodColor(base)); }
}
export function pool(p, size, base) { splat(new V(p.x, .012, p.z), UP, size * (fxSettings.gore === 'bath' ? 2.6 : extreme() ? 2.1 : 1.3), bloodColor(base), 1.6); }
// Chunks that fly, bounce, smear the ground and drip as they go.
// clean: debris from things (sand, stone, wood, metal), not bodies: their own colour, no blood trails or smears
export function gibs(p, dir, n, base, force = 5, partCol, clean = false) {
  if (fxSettings.blood === 'off' && !clean) return;
  n = Math.max(1, Math.round(n * gmul()));
  for (let i = 0; i < n; i++) {
    const v = dir.clone().multiplyScalar(force * rand(.3, 1.1)).add(new V(rand(-4, 4), rand(2.5, 8), rand(-4, 4)));
    const s = rand(.6, 1.7), meat = !clean && Math.random() < .75;
    emit(P_GIB, { p: p.clone().add(new V(rand(-.2, .2), rand(-.3, .3), rand(-.2, .2))), v, col: meat ? bloodColor(base) : (partCol ?? base), base, s, sx: rand(.7, 1.4), sy: rand(.6, 1.2), sz: rand(.7, 1.4),
      life: rand(5, 7), g: 18, kind: "gib", r: .08 * s, spin: rand(6, 14), rx: rand(0, 6), trail: !clean && Math.random() < .8, smear: clean });
  }
}
// A jet of blood that keeps spraying for dur seconds, following obj if given (a headless body part, for example).
export function fountain(p, base, dur = 1.2, obj = null, rate = 120) {
  if (fxSettings.blood === 'off' || !extreme()) return;
  emitters.push({ p: p.clone(), obj, base, t: dur, rate, acc: 0 });
}
// The big over-the-top death burst.
export function goreBurst(p, dir, base, power = 1, partCol) {
  if (fxSettings.blood === 'off') return;
  const X = extreme(), d = dir.clone().setY(0).normalize();
  const n = Math.max(1, Math.round((X ? 130 : 45) * power * gmul()));
  for (let i = 0; i < n; i++) {
    const a = rand(0, Math.PI * 2), out = new V(Math.cos(a), 0, Math.sin(a));
    const v = out.multiplyScalar(rand(1, X ? 9 : 5)).addScaledVector(d, rand(0, 6) * power).add(new V(0, rand(1, X ? 9 : 5), 0));
    emit(P_DROP, { p: p.clone(), v, col: bloodColor(base), s: rand(.8, X ? 2.8 : 1.6), life: 2, g: 16, kind: 'drop' });
  }
  gibs(p, d, Math.round((X ? 20 : 6) * power), base, 6 * power, partCol);
  for (let i = 0; i < (X ? 3 : 1); i++) mist(p.clone().add(new V(rand(-.3, .3), rand(-.2, .4), rand(-.3, .3))), bloodColor(base), .5 + power * .3, .6, .85);
  // paint every nearby wall
  for (let i = 0; i < Math.round((X ? 10 : 3) * (fxSettings.gore === 'bath' ? 1.7 : 1) * fxSettings.lite + .4); i++) {
    const a = rand(0, Math.PI * 2), rd = new V(Math.cos(a), rand(-.6, .3), Math.sin(a)).addScaledVector(d, .8).normalize();
    const w = rayWall(p, rd, X ? 7 : 4);
    if (w) splat(w.point, w.normal, rand(.6, 1.4) * (X ? 1.4 : 1) * Math.max(.6, 1 - w.d / 9), bloodColor(base));
  }
}
export function explosionFx(p, radius) {
  const ball = new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xffb347).multiplyScalar(3), transparent: true, depthWrite: false }));
  ball.position.copy(p); addFx(ball, .45, { boom: radius });
  const core = new THREE.Mesh(sphereGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0xfff1c0).multiplyScalar(6), transparent: true, depthWrite: false }));
  core.position.copy(p); addFx(core, .2, { boom: radius * .55 });
  const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0x2b2d42, transparent: true, side: THREE.DoubleSide }));
  ring.rotation.x = -Math.PI / 2; ring.position.set(p.x, .05, p.z); addFx(ring, .6, { boom: radius * 1.3 });
  flashLight(p, 0xffa040, 60, radius * 5, .25);
  sparks(p, 0xff8a3d, 18, 9); sparks(p, 0x2b2d42, 10, 6); smoke(p, 6, 1.2, 2.2);
  splat(new V(p.x, .013, p.z), UP, radius * .7, 0x2b2d42);
}
export function updateFx(dt) {
  updateArcs(dt);
  for (const s of lightPool) if (s.t > 0) { s.t -= dt; s.l.intensity = s.t > 0 ? s.peak * (s.t / s.max) : 0; }
  for (let i = growing.length - 1; i >= 0; i--) {
    const g = growing[i]; g.t += dt;
    if (g.ps.next - g.gen >= g.ps.max) { growing.splice(i, 1); continue; } // its slot was reused
    const k = g.size * (.15 + .85 * Math.min(1, g.t / g.grow) ** .5);
    _o.position.copy(g.p).addScaledVector(g.n, .012); _o.lookAt(_p.copy(_o.position).add(g.n)); _o.rotateZ(g.rot); _o.scale.set(k, k, 1); _o.updateMatrix();
    g.ps.mesh.setMatrixAt(g.i, _o.matrix); g.ps.mesh.instanceMatrix.needsUpdate = true;
    if (g.t >= g.grow) growing.splice(i, 1);
  }
  for (let i = emitters.length - 1; i >= 0; i--) {
    const e = emitters[i]; e.t -= dt; if (e.obj) e.p.copy(e.obj.position);
    e.acc += dt * e.rate * Math.min(1, e.t * 1.5) * gmul();
    while (e.acc > 1) { e.acc--; emit(P_DROP, { p: e.p.clone(), v: new V(rand(-1.2, 1.2), rand(4, 8.5), rand(-1.2, 1.2)), col: bloodColor(e.base), s: rand(.7, 1.8), life: 2, g: 16, kind: 'drop' }); }
    if (e.t <= 0) emitters.splice(i, 1);
  }
  for (const ps of POOLS) updatePool(ps, dt);
  for (const t of tracerPool) if (t.busy) { t.life -= dt; t.m.material.opacity = Math.max(0, t.life / t.max); if (t.life <= 0) { t.busy = false; t.m.visible = false; } }
  for (const s of smokePool) if (s.life > 0) {
    s.life -= dt; const k = Math.max(0, s.life / s.max);
    s.vel.y += .2 * dt; s.o.position.addScaledVector(s.vel, dt); s.o.scale.setScalar(s.base + (1 - k) * s.puff); s.o.material.opacity = s.op * k;
    if (s.life <= 0) s.o.visible = false;
  }
  for (let i = fx.length - 1; i >= 0; i--) {
    const f = fx[i], o = f.obj; f.life -= dt; const t = clamp(f.life / f.max, 0, 1);
    if (f.boom) o.scale.setScalar(.3 + (1 - t) * f.boom);
    if (f.grow) o.scale.set(f.grow * (1 + (1 - t) * 2), f.len, f.grow * (1 + (1 - t) * 2));
    o.material.opacity = t;
    if (f.life <= 0) { scene.remove(o); o.material.dispose(); fx.splice(i, 1); }
  }
}
export function clearFx() {
  fx.forEach(f => scene.remove(f.obj)); fx.length = 0; emitters.length = 0; growing.length = 0;
  for (const ps of POOLS) { ps.list.length = 0; ps.mesh.count = 0; }
  for (const ps of [...SPLATS, DRIPS, HOLES]) { ps.next = 0; ps.mesh.count = 0; }
  for (const t of tracerPool) { t.busy = false; t.m.visible = false; }
  for (const s of smokePool) { s.life = 0; s.o.visible = false; }
}

// ---------- atmosphere: gradient sky dome and drifting dust ----------
const skyGeo = new THREE.SphereGeometry(300, 32, 16);
const sky = new THREE.Mesh(skyGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.BackSide, fog: false, depthWrite: false }));
sky.renderOrder = -10; sky.frustumCulled = false; scene.add(sky);
// the secret COMRADE theme (theme_v….js): a red and gold sky and haze, and a hook after every map load
export const themeFx = { on: false, onMap: null, last: [0x9cc5d6, false], fog: new THREE.Color(0xd8452b), group: null };
export function setSky(bg, night = false) {
  themeFx.last = [bg, night];
  let red = false;
  if (themeFx.on) { const hsl = new THREE.Color(bg).getHSL({ h: 0, s: 0, l: 0 }); red = night || hsl.l < .22 ? 'night' : 'day'; themeFx.fog.set(red === 'night' ? 0x3a0a08 : 0xd8452b); bg = themeFx.fog.getHex(); }
  const base = new THREE.Color(bg), horizon = base.clone(); // horizon matches the fog so distant ground blends in
  const top = red ? new THREE.Color(red === 'night' ? 0x6b0f0f : 0xffc93c) : night ? base.clone() : base.clone().lerp(new THREE.Color(0x9cc5d6), .45);
  const pos = skyGeo.attributes.position, cols = new Float32Array(pos.count * 3), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) { const h = pos.getY(i) / 300; c.copy(h > 0 ? horizon.clone().lerp(top, Math.min(1, h * 1.6)) : horizon.clone().lerp(base, Math.min(1, -h * 4))); cols.set([c.r, c.g, c.b], i * 3); }
  skyGeo.setAttribute('color', new THREE.BufferAttribute(cols, 3));
}
const MOTES = 260, moteGeo = new THREE.BufferGeometry(), moteArr = new Float32Array(MOTES * 3);
for (let i = 0; i < MOTES; i++) moteArr.set([rand(-20, 20), rand(0, 8), rand(-20, 20)], i * 3);
moteGeo.setAttribute('position', new THREE.BufferAttribute(moteArr, 3));
const motes = new THREE.Points(moteGeo, new THREE.PointsMaterial({ color: 0xfffaf0, size: .05, transparent: true, opacity: .55, depthWrite: false }));
motes.frustumCulled = false; scene.add(motes);
let atmosT = 0;
export function updateAtmos(dt) {
  if (themeFx.on) { if (scene.fog) scene.fog.color.copy(themeFx.fog); if (scene.background?.isColor) scene.background.copy(themeFx.fog); }
  atmosT += dt; sky.position.copy(camera.position); driftClouds(dt); updateWeather(dt);
  if (!motes.visible || fxSettings.lite < .5) return;  // Potato and night skip the drifting dust
  const p = camera.position;
  for (let i = 0; i < MOTES; i++) {
    let x = moteArr[i * 3] + Math.sin(atmosT * .3 + i) * dt * .25, y = moteArr[i * 3 + 1] + dt * .08, z = moteArr[i * 3 + 2] + Math.cos(atmosT * .25 + i * 1.3) * dt * .25;
    // keep every mote within 20m of the camera so the cloud always surrounds you
    if (x - p.x > 20) x -= 40; else if (x - p.x < -20) x += 40;
    if (z - p.z > 20) z -= 40; else if (z - p.z < -20) z += 40;
    if (y > p.y + 8) y -= 10;
    moteArr[i * 3] = x; moteArr[i * 3 + 1] = y; moteArr[i * 3 + 2] = z;
  }
  moteGeo.attributes.position.needsUpdate = true;
}
// ---------- clouds: soft puffy pastel clouds drifting high over the tower ----------
// How many depends on the graphics preset (none on Potato). One draw call for all of them. Super Ultra clouds cast
// moving shadows on the ground.
const CLOUD_N = { potato: 0, low: 8, medium: 14, high: 22, ultra: 32, superultra: 48 }, PUFFS = 9;
const cloudMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xffeef2, emissiveIntensity: .45, fog: false });
const cloudMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1, 2), cloudMat, 48 * PUFFS);
cloudMesh.count = 0; cloudMesh.frustumCulled = false; scene.add(cloudMesh);
let cloudList = [];
const _cm = new THREE.Matrix4(), _cq = new THREE.Quaternion(), _cp = new THREE.Vector3(), _cs = new THREE.Vector3();
function cloudSpan() { return (world.size || 100) + 160; }
export function setClouds(n, shadows = false) {
  const span = cloudSpan(); cloudList = [];
  for (let i = 0; i < n; i++) {
    const len = rand(14, 34), puffs = [];
    for (let k = 0; k < PUFFS; k++) {
      const f = k / (PUFFS - 1) - .5, big = 1 - Math.abs(f) * 1.2; // fattest in the middle
      puffs.push({ x: f * len + rand(-2, 2), y: rand(-1, 2.5) * big, z: rand(-4, 4), r: rand(4, 7) * Math.max(.45, big) });
    }
    cloudList.push({ x: rand(-span, span), y: rand(58, 88), z: rand(-span, span), puffs, flat: rand(.45, .6), spd: rand(.7, 1.3) });
  }
  cloudMesh.count = n * PUFFS; cloudMesh.castShadow = !!shadows; placeClouds();
}
function placeClouds() {
  let i = 0; _cq.identity();
  for (const c of cloudList) for (const u of c.puffs) {
    _cm.compose(_cp.set(c.x + u.x, c.y + u.y, c.z + u.z), _cq, _cs.set(u.r, u.r * c.flat, u.r)); cloudMesh.setMatrixAt(i++, _cm);
  }
  cloudMesh.instanceMatrix.needsUpdate = true;
}
// a gentle wind; clouds that drift off one side come back on the other
function driftClouds(dt) {
  if (!cloudList.length || !cloudMesh.visible) return;
  const span = cloudSpan();
  const wk = 1 + (wx.wind || 0) / 3; // windy weather blows the clouds along faster
  for (const c of cloudList) { c.x += dt * 1.6 * c.spd * wk; c.z += dt * .5 * c.spd * wk; if (c.x > span) c.x -= span * 2; if (c.z > span) c.z -= span * 2; }
  placeClouds();
}
const cloudCount = level => (QUALITY[level] || {}).clouds ?? CLOUD_N[level] ?? ((QUALITY[level] || {}).post ? 18 : 6);
// ---------- weather: rain, thunderstorms, snow, blizzards, thick fog and sandstorms ----------
// The look lives here: rain, snow or blowing sand around the camera, greyer (or whiter, or sandier) skies and clouds,
// closer fog, a layer of mist drifting along the ground, lightning bolts and flashes.
// What weather does to the fight (slower running, slippery snow, lightning, gusts) is in the game file.
export const WEATHER = {
  clear: { id: 'clear', name: 'Clear', icon: '☀' },
  rain: { id: 'rain', name: 'Rain', icon: '🌧', fog: .62, tint: 0x8d9bb3, mix: .45, light: .8, drops: 1, wind: 3, mist: .18, mistCol: 0xdfe6f0, cloud: 0xb7c0d0 },
  storm: { id: 'storm', name: 'Thunderstorm', icon: '⛈', fog: .45, tint: 0x5d6684, mix: .62, light: .58, drops: 1.5, wind: 7, mist: .26, mistCol: 0xc3cbdb, cloud: 0x737c95 },
  snow: { id: 'snow', name: 'Snow', icon: '❄', fog: .55, tint: 0xe9eef7, mix: .55, light: .95, snow: true, flakes: 1, wind: 1.2, mist: .14, mistCol: 0xffffff, cloud: 0xf2f5fa },
  blizzard: { id: 'blizzard', name: 'Blizzard', icon: '🌨', fog: .22, tint: 0xeef2f8, mix: .78, light: .85, snow: true, flakes: 2.4, wind: 11, mist: .45, mistCol: 0xffffff, cloud: 0xe4e9f1, exp: .028 },
  fog: { id: 'fog', name: 'Thick Fog', icon: '🌫', fog: .2, tint: 0xe6e3e8, mix: .72, light: .82, wind: .6, mist: .6, mistCol: 0xf4f1f4, cloud: 0xe8e6ea, exp: .034 },
  hail: { id: 'hail', name: 'Hail', icon: '🧊', fog: .6, tint: 0xb9c4d2, mix: .5, light: .72, hail: true, drops: .9, wind: 2.5, mist: .15, mistCol: 0xeef2f6, cloud: 0x8f9aab },
  sand: { id: 'sand', name: 'Sandstorm', icon: '🏜', fog: .26, tint: 0xd9b47c, mix: .7, light: .78, sand: true, drops: 1.4, wind: 16, mist: .4, mistCol: 0xe6c690, cloud: 0xd6b382, exp: .026 },
};
const DROPS = { potato: 800, low: 1000, medium: 2200, high: 3800, ultra: 5600, superultra: 9000 };
let wx = WEATHER.clear, precip = null, pArr = null, pN = 0, flashT = 0, roofs = null, roofI = 0;
const BOX = 26, TOP = 22;
const flakeTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d'); const g = x.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(.5, 'rgba(255,255,255,.8)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 32, 32); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t; })();
// rain is short slanted lines, sand is fast near-sideways streaks, snow is soft round flakes; all live in a box that follows the camera
// Admin panel (Weather tab) overrides: how much falls, how strong the wind is, how far puddles and snow spread, fog thickness
export const WX_OPT = { amount: 1, wind: 1, puddles: 1, snow: 1, fog: 1, splash: 1 };
// rain and sand: soft streaks that always face you, drawn from one small quad per drop (the drop positions still move on
// the CPU so they can stop at roofs). Snow stays as round flakes.
const streakMat = () => new THREE.ShaderMaterial({
  transparent: true, depthWrite: false,
  uniforms: { uDir: { value: new THREE.Vector3(0, -1, 0) }, uLen: { value: .7 }, uWid: { value: .011 }, uCol: { value: new THREE.Color(0xc5d2e6) }, uOp: { value: .5 }, uFar: { value: 24 } },
  // worked out in camera space: each streak runs along the fall direction as seen on screen, with its width across it
  vertexShader: `attribute vec4 ofs; uniform vec3 uDir; uniform float uLen, uWid, uFar; varying vec2 vUv; varying float vA;
    void main() {
      vec4 mv = viewMatrix * modelMatrix * vec4(ofs.xyz, 1.); float d = length(mv.xyz);
      vec3 dv = normalize((viewMatrix * vec4(uDir, 0.)).xyz);
      vec2 sd = normalize(vec2(-dv.y, dv.x) + vec2(1e-5, 0.));
      float w = uWid * (1. + d * .045); // far streaks are a touch wider so they don't flicker away to nothing
      vec3 p = mv.xyz - dv * uLen * ofs.w * position.y + vec3(sd, 0.) * w * position.x;
      vUv = position.xy; vA = (1. - smoothstep(uFar * .3, uFar, d)) * smoothstep(.4, 1.6, d); // (smoothstep needs its edges low to high, or some GPUs give 0)
      gl_Position = projectionMatrix * vec4(p, 1.);
    }`,
  fragmentShader: `uniform vec3 uCol; uniform float uOp; varying vec2 vUv; varying float vA;
    void main() { float a = (1. - abs(vUv.x)) * smoothstep(0., .25, vUv.y) * (1. - vUv.y * .55) * uOp * vA; if (a < .004) discard; gl_FragColor = vec4(uCol, a); }`,
});
const streakQuad = (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); return g; })();
function buildPrecip() {
  if (precip) { scene.remove(precip); if (precip.geometry !== streakQuad) precip.geometry.dispose(); precip.material.dispose(); precip = null; }
  const base = (QUALITY[quality.level] || {}).drops ?? DROPS[quality.level] ?? ((QUALITY[quality.level] || {}).post ? 1800 : 600);
  pN = Math.round(base * (wx.snow ? .8 * wx.flakes : wx.drops || 0) * WX_OPT.amount); if (!pN || wx.id === 'clear') return;
  const pellets = wx.snow || wx.hail;
  roofs = new Float32Array(pN).fill(-1e9); // the underside of any roof above each drop, so rain stops at roofs
  if (pellets) {
    const g = new THREE.BufferGeometry(); pArr = new Float32Array(pN * 3);
    for (let i = 0; i < pN; i++) pArr.set([rand(-BOX, BOX), rand(0, TOP), rand(-BOX, BOX)], i * 3);
    g.setAttribute('position', new THREE.BufferAttribute(pArr, 3));
    precip = new THREE.Points(g, new THREE.PointsMaterial({ map: flakeTex, size: wx.hail ? .07 : wx.id === 'blizzard' ? .13 : .16, transparent: true, opacity: .95, depthWrite: false, color: wx.hail ? 0xf2f8ff : 0xffffff }));
  } else {
    const g = new THREE.InstancedBufferGeometry(); g.index = streakQuad.index; g.setAttribute('position', streakQuad.attributes.position);
    pArr = new Float32Array(pN * 4);
    for (let i = 0; i < pN; i++) pArr.set([rand(-BOX, BOX), rand(0, TOP), rand(-BOX, BOX), rand(.7, 1.3)], i * 4);
    const at = new THREE.InstancedBufferAttribute(pArr, 4); at.setUsage(THREE.DynamicDrawUsage); g.setAttribute('ofs', at); g.instanceCount = pN;
    const m = streakMat(), U = m.uniforms;
    U.uCol.value.set(wx.sand ? 0xe9cf9a : wx.id === 'storm' ? 0xdfe7f5 : 0xeef3fc); U.uOp.value = wx.sand ? .4 : wx.id === 'storm' ? .8 : .72;
    U.uLen.value = wx.sand ? .3 : wx.id === 'storm' ? 1 : .75; U.uWid.value = wx.sand ? .026 : .02; U.uFar.value = wx.sand ? 16 : 26;
    precip = new THREE.Mesh(g, m);
  }
  precip.frustumCulled = false; precip.renderOrder = 3; scene.add(precip);
}
// lowest roof (block underside) above a point, or -1e9 when it's open sky
function roofOver(x, z) { if (!world.def) return -1e9; const c = ceilingAt(x, z, .05, -.5); return c === Infinity || c < .3 ? -1e9 : c; }
// is this spot (or the player) under cover? used for muffled rain and no drops on the lens
export const underCover = (x, z, y) => { const c = ceilingAt(x, z, .3, y); return c !== Infinity && c < y + 30; };
// splashes: where rain lands (ground and roofs) a ring spreads and a few tiny droplets jump up and fall back.
// Rings are one instanced draw (additive, so fading their colour to black fades them out); droplets are one point cloud.
const SPL = 280, splash = new THREE.InstancedMesh(new THREE.RingGeometry(.55, 1, 16), new THREE.MeshBasicMaterial({ color: 0xffffff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, side: THREE.DoubleSide }), SPL);
splash.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(SPL * 3), 3); splash.frustumCulled = false; splash.count = 0; scene.add(splash);
const DROPLETS = 900, dropPos = new Float32Array(DROPLETS * 3), dropVel = new Float32Array(DROPLETS * 3), dropLife = new Float32Array(DROPLETS);
const dropGeo = new THREE.BufferGeometry(); dropGeo.setAttribute('position', new THREE.BufferAttribute(dropPos, 3).setUsage(THREE.DynamicDrawUsage)); dropGeo.setDrawRange(0, 0);
const droplets = new THREE.Points(dropGeo, new THREE.PointsMaterial({ map: flakeTex, size: .05, color: 0xe6eef9, transparent: true, opacity: .85, depthWrite: false }));
droplets.frustumCulled = false; scene.add(droplets);
const spl = [], _sm = new THREE.Matrix4(), _sq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(1, 0, 0), -Math.PI / 2), _sp = new THREE.Vector3(), _ss = new THREE.Vector3(), _sc = new THREE.Color();
let splashN = 0, splashAcc = 0, dropI = 0, dropMax = 0;
function updateSplashes(dt) {
  const rate = !wx.drops || wx.sand || world.night ? 0 : (wx.id === 'storm' ? 220 : 130) * WX_OPT.amount * WX_OPT.splash * (fxSettings.lite < .5 ? .4 : 1); // Potato: fewer, but still there
  splashAcc += rate * dt;
  while (splashAcc >= 1) {
    splashAcc--; const c = camera.position, a = Math.random() * Math.PI * 2, r = 1 + Math.sqrt(Math.random()) * 14, x = c.x + Math.cos(a) * r, z = c.z + Math.sin(a) * r;
    const y = groundAt(x, z, .05, c.y + 25, 60); if (y > c.y + 8 || y === -Infinity) continue;
    const s = spl.length < SPL ? (spl.push({}), spl[spl.length - 1]) : spl[splashN++ % SPL];
    s.x = x; s.y = y + .02; s.z = z; s.t = 0; s.life = rand(.25, .45); s.size = rand(.07, .16);
    // a crown of droplets (only close by, where you'd see them)
    if (r < 9) for (let k = 0, m = 3 + (Math.random() * 3 | 0); k < m; k++) {
      const i = dropI++ % DROPLETS, j = i * 3, ang = Math.random() * 6.283, sp = rand(.4, 1.1);
      dropPos[j] = x; dropPos[j + 1] = y + .03; dropPos[j + 2] = z; dropVel[j] = Math.cos(ang) * sp; dropVel[j + 1] = rand(1.2, 2.4); dropVel[j + 2] = Math.sin(ang) * sp; dropLife[i] = rand(.25, .45);
      dropMax = Math.max(dropMax, i + 1);
    }
  }
  let n = 0;
  for (const s of spl) {
    if (s.t >= s.life) continue; s.t += dt; const k = Math.min(1, s.t / s.life), b = (1 - k) * .95;
    _sm.compose(_sp.set(s.x, s.y, s.z), _sq, _ss.setScalar(s.size + k * .3)); splash.setMatrixAt(n, _sm); splash.setColorAt(n, _sc.setRGB(b, b, b * 1.06)); n++;
  }
  splash.count = n; if (n) { splash.instanceMatrix.needsUpdate = true; splash.instanceColor.needsUpdate = true; }
  // droplets: fly, fall, and are hidden (sent far below) once they land
  if (dropMax) {
    for (let i = 0; i < dropMax; i++) {
      if (dropLife[i] <= 0) continue; const j = i * 3; dropLife[i] -= dt;
      dropVel[j + 1] -= 9.8 * dt; dropPos[j] += dropVel[j] * dt; dropPos[j + 1] += dropVel[j + 1] * dt; dropPos[j + 2] += dropVel[j + 2] * dt;
      if (dropLife[i] <= 0) dropPos[j + 1] = -1e4;
    }
    dropGeo.setDrawRange(0, dropMax); dropGeo.attributes.position.needsUpdate = true;
  }
  droplets.visible = dropMax > 0; droplets.material.color.set(wx.hail ? 0xffffff : 0xe6eef9); droplets.material.size = wx.hail ? .06 : .05;
}
// one splash at a spot: a ring and a crown of droplets (k scales it: footsteps, landings, rain spouts)
export function splashAt(x, y, z, k = 1) {
  if (y === -Infinity) return;
  const sp = spl.length < SPL ? (spl.push({}), spl[spl.length - 1]) : spl[splashN++ % SPL];
  sp.x = x; sp.y = y + .02; sp.z = z; sp.t = 0; sp.life = .35 + k * .1; sp.size = .1 * k;
  for (let n = 0, m = Math.round(3 + k * 4); n < m; n++) {
    const i = dropI++ % DROPLETS, j = i * 3, ang = Math.random() * 6.283, v = rand(.5, 1.4) * Math.sqrt(k);
    dropPos[j] = x; dropPos[j + 1] = y + .03; dropPos[j + 2] = z; dropVel[j] = Math.cos(ang) * v; dropVel[j + 1] = rand(1.4, 2.8) * Math.sqrt(k); dropVel[j + 2] = Math.sin(ang) * v; dropLife[i] = rand(.3, .55);
    dropMax = Math.max(dropMax, i + 1);
  }
  droplets.visible = true;
}
// how much of a puddle is at x,z: the same noise the ground shader uses (to within float precision), 0 = dry ground
const hsh = (x, y) => { const v = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return v - Math.floor(v); };
const vnoise = (x, y) => { const i = Math.floor(x), j = Math.floor(y); let fx = x - i, fy = y - j; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
  const a = hsh(i, j), b = hsh(i + 1, j), c = hsh(i, j + 1), d = hsh(i + 1, j + 1); return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy; };
export function puddleAt(x, z) { const P = WXU.wxPud.value; if (P < .01) return 0; const n = vnoise(x * .16, z * .16) * .62 + vnoise(x * .63 + 9, z * .63 + 9) * .38, lip = 1 - P * .5; return Math.max(0, Math.min(1, (n - lip) / .06)); }
// your feet in the rain: small splashes on wet ground, big ones in puddles. Returns how wet it was (for the sound).
export function stepSplash(p, k = 1) {
  if (WXU.wxWet.value < .3 || wx.snow || underCover(p.x, p.z, p.y + 1)) return 0;
  const pd = puddleAt(p.x, p.z), w = pd > .3 ? 1 : .35 * WXU.wxWet.value;
  if (fxSettings.lite >= .5 || pd > .3) splashAt(p.x, p.y, p.z, k * (pd > .3 ? 1.4 : .5));
  return w;
}
// ---------- footprints and slide trails in settled snow ----------
const footTex = soft(64, (x, s) => { x.fillStyle = '#fff'; x.beginPath(); x.ellipse(s / 2, s * .36, s * .2, s * .26, 0, 0, 7); x.fill(); x.beginPath(); x.ellipse(s / 2, s * .76, s * .15, s * .16, 0, 0, 7); x.fill(); });
const trailTex = soft(64, (x, s) => { const g = x.createLinearGradient(0, 0, s, 0); g.addColorStop(0, 'rgba(255,255,255,0)'); g.addColorStop(.25, '#fff'); g.addColorStop(.75, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, s, s); });
let FOOT = null, TRAIL = null;
const snowy = () => WXU.wxSnow.value > .25;
export function footprint(p, yaw, side) {
  if (!snowy() || underCover(p.x, p.z, p.y + 1)) return;
  FOOT ||= flatPool(footTex, 400, .5, -2); const o = new V(Math.cos(yaw) * side * .14, 0, -Math.sin(yaw) * side * .14);
  place(FOOT, _p2.set(p.x + o.x, p.y + .005, p.z + o.z), UP, .2, .32, yaw + Math.PI, 0x8f9db3);
  if (fxSettings.lite >= .5) puff(new V(p.x, p.y + .05, p.z), .12, .4, 0xffffff, .6, 2, .3); // a little kick of snow
}
export function slideMark(p, yaw) {
  if (!snowy() || underCover(p.x, p.z, p.y + 1)) return;
  TRAIL ||= flatPool(trailTex, 500, .45, -2);
  place(TRAIL, _p2.set(p.x, p.y + .006, p.z), UP, .7, .5, yaw, 0x8f9db3);
  if (Math.random() < .5) puff(new V(p.x, p.y + .1, p.z), .25, .5, 0xffffff, .7, 2.5, .4);
}
const _p2 = new THREE.Vector3();
// rain makes everything wet: surfaces get darker and much shinier (they pick up the sky's reflection). Dry again after.
function wetWorld(on) {
  scene.traverse(o => {
    if (!o.isMesh || o === splash || o.userData.ui) return;
    for (const m of Array.isArray(o.material) ? o.material : [o.material]) {
      if (!m || !m.isMeshStandardMaterial || m === cloudMat || reliefMats.has(m)) continue; // the world's own floors and walls get wet in their shader (see weatherSurface)
      if (m.userData.dryR === undefined) { m.userData.dryR = m.roughness; m.userData.dryC = m.color.getHex(); }
      if (on) { if (!m.userData.wet) { m.roughness = Math.max(.08, m.userData.dryR * .38); m.color.setHex(m.userData.dryC).multiplyScalar(.8); m.userData.wet = true; } }
      else if (m.userData.wet) { m.roughness = m.userData.dryR; m.color.setHex(m.userData.dryC); m.userData.wet = false; }
    }
  });
}
// ground mist: a few huge soft sheets of cloud just above the floor, sliding with the wind
const mistTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 256; const x = c.getContext('2d');
  for (let i = 0; i < 70; i++) { const px = Math.random() * 256, py = Math.random() * 256, r = 20 + Math.random() * 60, g = x.createRadialGradient(px, py, 0, px, py, r);
    g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g;
    for (const [ox, oy] of [[0, 0], [256, 0], [-256, 0], [0, 256], [0, -256]]) { x.save(); x.translate(ox, oy); x.fillRect(px - r, py - r, r * 2, r * 2); x.restore(); } } // drawn wrapped so it tiles
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(3, 3); return t;
})();
const groundMist = new THREE.Group(); scene.add(groundMist); groundMist.visible = false;
[.35, 1.1, 2.1].forEach((y, i) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(120, 120), new THREE.MeshBasicMaterial({ map: i ? mistTex.clone() : mistTex, transparent: true, depthWrite: false, opacity: 0, color: 0xffffff }));
  m.rotation.x = -Math.PI / 2; m.position.y = y; m.renderOrder = 4; m.userData.k = 1 - i * .25; if (i) { m.material.map.wrapS = m.material.map.wrapT = THREE.RepeatWrapping; m.material.map.repeat.set(2 + i, 2 + i); } groundMist.add(m); });
export function setWeather(id) {
  wx = WEATHER[id] || WEATHER.clear; world.weather = wx.id; buildPrecip();
  wetWorld(!!wx.drops && !wx.sand); splashN = 0;
  // a new floor starts part-way wet (or snowy) so it shows at once; it keeps building up from there
  const w = wxTarget(); WXU.wxWet.value = w.wet * .7; WXU.wxPud.value = w.pud * .45; WXU.wxSnow.value = w.snow * .55;
  groundMist.visible = !!wx.mist && fxSettings.lite >= .5; groundMist.children.forEach(m => { m.material.opacity = (wx.mist || 0) * m.userData.k; m.material.color.set(wx.mistCol || 0xffffff); });
  if (world.def && !world.night && !world.nvg) weatherLook();
}
// darker, greyer (or whiter, or sandier) sky and clouds and much closer fog
function weatherLook() {
  const t = world.def?.theme; if (!t) return;
  cloudMat.color.set(wx.cloud || 0xffffff); cloudMat.emissive.set(wx.cloud ? new THREE.Color(wx.cloud).multiplyScalar(.85) : 0xffeef2);
  if (wx.id === 'clear') { hemi.intensity = DAY.hemi; sun.intensity = DAY.sun; fill.intensity = DAY.fill; return; }
  const bg = new THREE.Color(t.bg).lerp(new THREE.Color(wx.tint), wx.mix);
  scene.background = bg.clone(); setSky(bg.getHex());
  WXU.wxSky.value.copy(bg).multiplyScalar(.62); WXU.wxZen.value.copy(bg).multiplyScalar(.4);
  // thick fog, blizzards and sandstorms use a denser curve: near things are clear, then it closes in fast
  const fk = WX_OPT.fog; scene.fog = wx.exp ? new THREE.FogExp2(bg.getHex(), wx.exp * fk) : new THREE.Fog(bg.getHex(), t.fog[0] * wx.fog / fk, t.fog[1] * wx.fog / fk);
  hemi.intensity = DAY.hemi * (wx.snow ? 1.08 : wx.light); sun.intensity = DAY.sun * wx.light * (wx.snow ? .7 : .6); fill.intensity = DAY.fill * wx.light;
}
// how far you can make anything out (used by the game for the edge of what's drawn)
export const weatherView = () => wx.exp ? 2.3 / (wx.exp * WX_OPT.fog) : 1e9;
// a lightning bolt from the clouds to p: a jagged glowing line with a branch, a blinding flash and the sky lighting up
const bolts = [];
export function lightningBolt(p) {
  const pts = [], top = new THREE.Vector3(p.x + rand(-8, 8), 90, p.z + rand(-8, 8));
  for (let i = 0; i <= 14; i++) { const k = i / 14; pts.push(new THREE.Vector3(lerpN(top.x, p.x, k) + (i && i < 14 ? rand(-2.2, 2.2) : 0), lerpN(top.y, p.y, k), lerpN(top.z, p.z, k) + (i && i < 14 ? rand(-2.2, 2.2) : 0))); }
  const br = [pts[6].clone()]; for (let i = 1; i <= 5; i++) br.push(br[i - 1].clone().add(new THREE.Vector3(rand(-3, 3), -rand(4, 7), rand(-3, 3))));
  const mat = new THREE.LineBasicMaterial({ color: new THREE.Color(0xe6efff).multiplyScalar(9), transparent: true, depthWrite: false, fog: false });
  const g = new THREE.Group(); g.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), mat), new THREE.Line(new THREE.BufferGeometry().setFromPoints(br), mat));
  // a thicker glow around the main bolt (lines are always 1 pixel wide, so a thin tube does the glow)
  const tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 40, .18, 5), new THREE.MeshBasicMaterial({ color: new THREE.Color(0xbcd0ff).multiplyScalar(5), transparent: true, opacity: .8, depthWrite: false, fog: false }));
  g.add(tube); g.traverse(o => o.frustumCulled = false); scene.add(g);
  bolts.push({ g, t: .22 }); flashLight(p.clone().setY(p.y + 4), 0xdfe8ff, 260, 90, .3); skyFlash(1);
}
const lerpN = (a, b, k) => a + (b - a) * k;
// the whole sky and every surface lights up for a moment (also used on its own for far-off lightning)
export function skyFlash(k = .6) { flashT = Math.max(flashT, k); }
export const windSpeed = () => (wx.wind || 0) * WX_OPT.wind;
// how wet, puddly and snowy the world is heading for in this weather (the admin panel can push puddles and snow further)
function wxTarget() {
  const rain = !!wx.drops && !wx.sand;
  return { wet: rain ? 1 : wx.id === 'fog' ? .35 : 0, pud: rain ? Math.min(1.6, (wx.id === 'storm' ? 1 : .75) * WX_OPT.puddles * Math.min(1.4, WX_OPT.amount)) : 0,
    snow: wx.snow ? Math.min(1.4, (wx.id === 'blizzard' ? 1 : .7) * WX_OPT.snow) : wx.hail ? .32 * WX_OPT.snow : 0, rain: rain ? Math.min(1.5, (wx.id === 'storm' ? 1.2 : .9) * WX_OPT.amount) : 0 };
}
export function refreshWeather() { buildPrecip(); if (world.def && !world.night && !world.nvg) weatherLook(); }
function updateWeather(dt) {
  // the ground soaks up rain over about 10 s, puddles spread over about 40 s, snow settles over about a minute; all dry
  // or melt more slowly once the weather clears
  { const T = wxTarget(), go = (u, to, up, down) => { const v = u.value; u.value = v < to ? Math.min(to, v + dt / up) : Math.max(to, v - dt / down); };
    go(WXU.wxWet, T.wet, 10, 30); go(WXU.wxPud, T.pud, 40, 60); go(WXU.wxSnow, T.snow, 60, 90); go(WXU.wxRain, T.rain, 2, 4);
    WXU.wxTime.value = performance.now() / 1000; WXU.wxDetail.value = fxSettings.lite; }
  updateSplashes(dt);
  for (let i = bolts.length - 1; i >= 0; i--) { const b = bolts[i]; b.t -= dt; b.g.visible = b.t > .12 || Math.random() < .6; // flicker
    if (b.t <= 0) { scene.remove(b.g); b.g.traverse(o => { o.geometry?.dispose(); o.material?.dispose(); }); bolts.splice(i, 1); } }
  if (flashT > 0) {
    flashT = Math.max(0, flashT - dt * 3.2);
    const base = world.night ? 0 : wx.id === 'clear' ? 1.15 : 1.15 * wx.light;
    hemi.intensity = base + flashT * 3.5;
    if (!world.night && !world.nvg) scene.environmentIntensity = .45 + flashT * 1.5;
  }
  const c = camera.position, t = performance.now() / 1000, wind = (wx.wind || 0) * WX_OPT.wind;
  if (groundMist.visible) {
    groundMist.position.set(Math.round(c.x / 8) * 8, 0, Math.round(c.z / 8) * 8);
    groundMist.children.forEach((m, i) => { const o = m.material.map.offset; o.x = (t * (wind * .004 + .003) * (1 + i * .4)) % 1; o.y = (t * .002 * (i + 1)) % 1; });
  }
  if (!precip) return;
  // re-check a slice of the drops each frame for roofs overhead (the box of drops moves with you)
  const ox = c.x, oy = c.y - 6, oz = c.z, per = wx.snow || wx.hail ? 3 : 4, slice = Math.ceil(pN / 40);
  for (let s = 0; s < slice; s++) { roofI = (roofI + 1) % pN; const j = roofI * per; roofs[roofI] = roofOver(pArr[j] + ox, pArr[j + 2] + oz); }
  precip.position.set(c.x, c.y - 6, c.z);
  const a = pArr, n = pN;
  if (wx.snow || wx.hail) {
    const fall = wx.hail ? 17 : wx.id === 'blizzard' ? 3.6 : 2.2, wob = wx.hail ? 0 : 1; // hail drops straight and fast
    for (let i = 0; i < n; i++) {
      const j = i * 3; a[j] += (Math.sin(t * .8 + i) * .6 * wob + wind) * dt; a[j + 1] -= fall * dt * (.7 + (i % 7) * .07); a[j + 2] += (Math.cos(t * .6 + i * 1.7) * .5 * wob + wind * .3) * dt;
      if (a[j + 1] < 0 || a[j + 1] + oy < roofs[i]) { a[j + 1] = TOP; a[j] = rand(-BOX, BOX); a[j + 2] = rand(-BOX, BOX); roofs[i] = roofOver(a[j] + ox, a[j + 2] + oz); }
      if (a[j] > BOX) a[j] -= BOX * 2; if (a[j + 2] > BOX) a[j + 2] -= BOX * 2; if (a[j] < -BOX) a[j] += BOX * 2;
    }
    precip.geometry.attributes.position.needsUpdate = true;
  } else {
    // rain falls fast with a slant from the wind; sand mostly blows sideways and only drifts down
    const fall = wx.sand ? 2.5 : wx.id === 'storm' ? 30 : 26;
    for (let i = 0; i < n; i++) {
      const j = i * 4; let y = a[j + 1] - fall * dt * (wx.sand ? .5 + (i % 5) * .25 : .85 + a[j + 3] * .15), x = a[j] + wind * dt * (wx.sand ? .8 + (i % 3) * .2 : 1);
      if (y < 0 || y + oy < roofs[i]) {
        y = TOP; x = rand(-BOX, BOX); a[j + 2] = rand(-BOX, BOX); roofs[i] = roofOver(x + ox, a[j + 2] + oz);
      }
      if (x > BOX) { x -= BOX * 2; a[j + 2] = rand(-BOX, BOX); } else if (x < -BOX) { x += BOX * 2; a[j + 2] = rand(-BOX, BOX); }
      a[j] = x; a[j + 1] = y;
    }
    const U = precip.material.uniforms; U.uDir.value.set(wind * (wx.sand ? 1 : .9) / fall, -1, 0).normalize();
    precip.geometry.attributes.ofs.needsUpdate = true;
  }
}
// a free spot within r metres of p (used for local patrols on huge maps)
export function openPointNear(p, r) {
  const nav = world.nav;
  for (let i = 0; i < 60; i++) { const x = p.x + rand(-r, r), z = p.z + rand(-r, r); if (Math.abs(x) < world.size - 2 && Math.abs(z) < world.size - 2 && nav.free(x, z)) return new THREE.Vector3(x, 0, z); }
  return openPoint();
}
// one blood drop (trails behind flying robot parts)
export function drip(p, base, v) {
  if (fxSettings.blood === 'off') return;
  emit(P_DROP, { p: p.clone(), v: v ? v.clone() : new V(rand(-.4, .4), rand(-.2, .4), rand(-.4, .4)), col: bloodColor(base), s: rand(.5, 1.2), life: 1.5, g: 16, kind: 'drop' });
}
// Show building outlines only within ~110 m (they fade with distance before that); called every frame.
const edgeChunks = [];
// Far away, buildings drop their surface bumps (the normal map): from that distance you can't see them, and they're
// a good part of the cost of every wall pixel. Up close they come back. Same colours, same light, same shapes.
const farMats = new Map(), _bx = new THREE.Vector3();
function farLook(m) {
  const near = m.material; if (!near.isMeshStandardMaterial || !reliefMats.has(near) || near.transparent) return;
  let far = farMats.get(near); if (!far) { far = near.clone(); far.normalMap = null; far.userData = { ...near.userData, far: true }; weatherSurface(far); farMats.set(near, far); }
  m.userData.near = near; m.userData.far = far;
}
const boxDist = (g, eye) => { const b = g.boundingBox; _bx.copy(eye).clamp(b.min, b.max); return Math.hypot(_bx.x - eye.x, _bx.z - eye.z); };
export function updateEdges(eye) {
  const farR = (QUALITY[quality.level] || {}).noAuto ? Infinity : 70;   // Super Ultra keeps full detail everywhere
  for (const m of blockChunks) if (m.userData.far) { const d = boxDist(m.geometry, eye), far = m.material === m.userData.far; if (!far && d > farR + 6) m.material = m.userData.far; else if (far && d < farR) m.material = m.userData.near; }
  const far = world.night ? NIGHT_R : (QUALITY[quality.level] || QUALITY.high).edges || 110;
  for (const l of edgeChunks) { const c = l.geometry.boundingSphere.center, r = l.geometry.boundingSphere.radius, dx = c.x - eye.x, dz = c.z - eye.z; l.visible = Math.hypot(dx, dz) - r < far; }
  // night maps: only the blocks within the torch radius are drawn
  if (world.night) for (const m of blockChunks) { const g = m.geometry; if (!g.boundingSphere) g.computeBoundingSphere(); const s = g.boundingSphere; m.visible = Math.hypot(s.center.x - eye.x, s.center.z - eye.z) - s.radius < NIGHT_R + 4; }
}
