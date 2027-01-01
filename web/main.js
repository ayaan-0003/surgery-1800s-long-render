// MASTER CINEMA 3D ENGINE v2 — "What It Was Really Like to Have Surgery in the 1800s"
// Authentic toon.js bean-head cast + Poly Haven 1K PBR sets + Rich Set Dressing
// ZERO glitches | Soft radial steam & ether sprites | Smooth pivot falls | LIVE word-by-word yellow karaoke captions!
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FPS, W, H, TOTAL_FRAMES, DURATION, CHAPTERS, LINES, CAPS, LIP_ENV } from './timings.js';
import { loadPBRSet, loadHDRIEnv, makeContactAOTex, makeSoftParticleTex, waitAllTextures } from './pbr.js';
import {
  makeCharacter, makeBadge, makeChartBoard, makeGerm, makeFxZ, makeFxStars,
  makeSoftSmokeTex, makeECGMonitor, makePressureGauge, makeFramedArt
} from './sprites.js';

const billboards = [];
function makeHuman(role, lying = false, heightM = 2.28) {
  const ch = makeCharacter(role, heightM);
  if (!lying) billboards.push(ch.mesh);
  return ch;
}

const outCanvas = document.getElementById('out');
const ctx = outCanvas.getContext('2d');
const glCanvas = document.createElement('canvas');
glCanvas.width = W; glCanvas.height = H;

let renderer, composer, scene, camera, sun, rim, hemi, amb, skyMat, skyMesh;
let envWarm, envHosp;
const ZONE_X = [0, 80, 160, 240, 320, 400, 480];

const ZONE_ATMO = [
  { env: 'warm', top: '#1c2a42', hor: '#996b42', fog: '#3b291d', fogD: 0.0045, sunC: '#ffe0ad', sunI: 2.7, rimC: '#80b8ff', rimI: 1.35, hSky: '#8fa9cc', hGnd: '#6b472d', ambI: 0.28, sunOff: [9, 13, 9] },
  { env: 'warm', top: '#2b1c20', hor: '#704434', fog: '#34201b', fogD: 0.0055, sunC: '#ffc18c', sunI: 2.3, rimC: '#9cc5e8', rimI: 1.15, hSky: '#7d6b75', hGnd: '#4a3126', ambI: 0.26, sunOff: [-8, 12, 8] },
  { env: 'hosp', top: '#3a86e0', hor: '#eaf3fc', fog: '#ccdceb', fogD: 0.0028, sunC: '#fff8e8', sunI: 2.6, rimC: '#ffdca8', rimI: 1.10, hSky: '#b7dafc', hGnd: '#9c8366', ambI: 0.28, sunOff: [7, 15, 8] },
  { env: 'warm', top: '#20203a', hor: '#784836', fog: '#2d1e1c', fogD: 0.0048, sunC: '#ffd28e', sunI: 2.2, rimC: '#a78bfa', rimI: 1.10, hSky: '#8492c7', hGnd: '#593d2e', ambI: 0.26, sunOff: [6, 11, 8] },
  { env: 'hosp', top: '#4a90d6', hor: '#f2ead4', fog: '#d9d1bc', fogD: 0.0020, sunC: '#fff7de', sunI: 2.3, rimC: '#a8dcff', rimI: 0.95, hSky: '#c4e0f7', hGnd: '#b5a282', ambI: 0.26, sunOff: [-7, 14, 9] },
  { env: 'hosp', top: '#3b85cc', hor: '#def2f7', fog: '#c7dfe6', fogD: 0.0020, sunC: '#fff9e6', sunI: 2.4, rimC: '#ffe18c', rimI: 1.00, hSky: '#b5e2f5', hGnd: '#807059', ambI: 0.26, sunOff: [10, 15, 9] },
  { env: 'hosp', top: '#1f7be8', hor: '#c8ecff', fog: '#cfeaff', fogD: 0.0014, sunC: '#ffffff', sunI: 2.4, rimC: '#90e0ff', rimI: 1.05, hSky: '#cbeaff', hGnd: '#b3cde0', ambI: 0.30, sunOff: [8, 16, 10] },
];

const contactTex = makeContactAOTex();
const dustTex = makeSoftParticleTex('#fff7d6');
const etherSmokeTex = makeSoftSmokeTex('#aef4ff', 'rgba(174,244,255,0)');
const carbolicSmokeTex = makeSoftSmokeTex('#fff5d6', 'rgba(255,245,214,0)');
const allClouds = [];
const allDust = [];
const allRays = [];
const zoneRefs = {};
const M = {};

function addContactAO(parent, x, z, sx = 1.35, sz = 1.05, op = 0.62) {
  const m = new THREE.Mesh(
    new THREE.PlaneGeometry(sx, sz),
    new THREE.MeshBasicMaterial({ map: contactTex, transparent: true, opacity: op, depthWrite: false })
  );
  m.rotation.x = -Math.PI / 2; m.position.set(x, 0.012, z);
  parent.add(m); return m;
}
function box(parent, w, h, d, mat, x, y, z, cast = true, recv = true) {
  const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
  m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = recv;
  parent.add(m); return m;
}
function cyl(parent, rt, rb, h, seg, mat, x, y, z, cast = true) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
  m.position.set(x, y, z); m.castShadow = cast; m.receiveShadow = true;
  parent.add(m); return m;
}
function addVolumetricShaft(parent, x, y, z, rTop, rBot, height, col = '#ffebc2', op = 0.11, rotZ = 0.16) {
  const mat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    uniforms: { uColor: { value: new THREE.Color(col) }, uOpacity: { value: op }, uTime: { value: 0 } },
    vertexShader: `varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ vUv=uv; vec4 mv=modelViewMatrix*vec4(position,1.0); vN=normalize(normalMatrix*normal); vV=normalize(-mv.xyz); gl_Position=projectionMatrix*mv; }`,
    fragmentShader: `uniform vec3 uColor; uniform float uOpacity; uniform float uTime;
      varying vec2 vUv; varying vec3 vN; varying vec3 vV;
      void main(){ float edge=pow(abs(dot(vN,vV)),1.65); float fadeY=smoothstep(0.0,0.35,vUv.y)*smoothstep(1.0,0.65,vUv.y);
        float sh=0.88+0.12*sin(vUv.y*8.0-uTime*0.7); gl_FragColor=vec4(uColor, edge*fadeY*uOpacity*sh); }`,
  });
  const m = new THREE.Mesh(new THREE.CylinderGeometry(rTop, rBot, height, 22, 1, true), mat);
  m.position.set(x, y, z); m.rotation.z = rotZ; parent.add(m); allRays.push(mat); return m;
}
function addDustMotes(parent, spreadX = 14, minY = 0.7, maxY = 5.8, spreadZ = 9, count = 70, col = '#ffe9b8') {
  const pos = new Float32Array(count * 3);
  const ph = new Float32Array(count);
  for (let i = 0; i < count; i++) {
    pos[i * 3] = Math.sin(i * 19.3) * 0.5 * spreadX;
    pos[i * 3 + 1] = minY + Math.abs(Math.cos(i * 7.7)) * (maxY - minY);
    pos[i * 3 + 2] = Math.sin(i * 31.1) * 0.5 * spreadZ;
    ph[i] = i * 1.3;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(geo, new THREE.PointsMaterial({
    map: dustTex, color: col, size: 0.14, transparent: true, opacity: 0.58,
    depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  pts.userData = { base: pos.slice(), phases: ph };
  parent.add(pts); allDust.push(pts);
}
function addLamp(parent, x, y, z, color = '#ffcf7a', intensity = 3.0) {
  cyl(parent, 0.035, 0.035, 0.9, 8, M.brass, x, y + 0.45, z, false);
  const shade = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.24, 14, 1, true), M.brass);
  shade.position.set(x, y + 0.1, z); parent.add(shade);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.14, 14, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.6) }));
  bulb.position.set(x, y - 0.02, z); parent.add(bulb);
  const pl = new THREE.PointLight(color, intensity, 18, 1.5);
  pl.position.set(x, y - 0.16, z); parent.add(pl);
  return pl;
}
function addOpTable(parent, x, z) {
  box(parent, 3.2, 0.15, 1.2, M.darkWood, x, 0.88, z);
  for (const lx of [-1.35, 1.35]) for (const lz of [-0.46, 0.46]) box(parent, 0.15, 0.88, 0.15, M.darkWood, x + lx, 0.44, z + lz);
  box(parent, 2.95, 0.10, 1.06, M.linen, x, 1.0, z);
  box(parent, 0.52, 0.15, 0.82, M.linen, x - 1.08, 1.12, z);
  for (const sx of [-0.62, 0.62]) box(parent, 0.10, 0.04, 1.14, M.iron, x + sx, 1.06, z);
  addContactAO(parent, x, z, 3.9, 2.0, 0.65);
}
function addWindow(parent, x, y, z, w = 2.6, h = 4.2, skyHex = '#1e3a5f', glow = false) {
  box(parent, w + 0.28, h + 0.28, 0.22, M.darkWood, x, y, z, false, true);
  const pane = new THREE.Mesh(
    new THREE.PlaneGeometry(w, h),
    new THREE.MeshBasicMaterial({ color: glow ? new THREE.Color(skyHex).multiplyScalar(1.25) : skyHex })
  );
  pane.position.set(x, y, z + 0.13); parent.add(pane);
  box(parent, 0.10, h, 0.14, M.darkWood, x, y, z + 0.16, false, false);
  box(parent, w, 0.10, 0.14, M.darkWood, x, y + 0.4, z + 0.16, false, false);
  box(parent, w, 0.10, 0.14, M.darkWood, x, y - 0.8, z + 0.16, false, false);
}
function addBookshelf(parent, x, z, rotY = 0) {
  const shelf = new THREE.Group(); shelf.position.set(x, 0, z); shelf.rotation.y = rotY;
  box(shelf, 2.8, 4.2, 0.55, M.darkWood, 0, 2.1, 0);
  const bookCols = ['#7f1d1d', '#1e3a5f', '#14532d', '#78350f', '#4c1d95', '#a16207'];
  for (let row = 0; row < 4; row++) {
    const sy = 0.65 + row * 0.92;
    box(shelf, 2.6, 0.08, 0.50, M.darkWood, 0, sy, 0.06);
    for (let k = 0; k < 10; k++) {
      const bw = 0.17 + (k % 3) * 0.03;
      const bh = 0.52 + ((k + row) % 3) * 0.11;
      box(shelf, bw, bh, 0.34, new THREE.MeshStandardMaterial({ color: bookCols[(k + row * 2) % bookCols.length], roughness: 0.78 }), -1.08 + k * 0.23, sy + 0.04 + bh / 2, 0.12, false, false);
    }
  }
  parent.add(shelf);
}
function makeSkyDome() {
  skyMat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uTop: { value: new THREE.Color('#2d5a9e') }, uHor: { value: new THREE.Color('#e6dfd2') } },
    vertexShader: `varying vec3 vP; void main(){ vP=normalize(position); gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
    fragmentShader: `uniform vec3 uTop; uniform vec3 uHor; varying vec3 vP;
      void main(){ float h=clamp(vP.y,0.0,1.0); gl_FragColor=vec4(mix(uHor,uTop,smoothstep(0.02,0.55,h)),1.0); }`,
  });
  skyMesh = new THREE.Mesh(new THREE.SphereGeometry(320, 32, 20), skyMat);
  scene.add(skyMesh);
  const cMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92, emissive: '#e8f4ff', emissiveIntensity: 0.22 });
  for (let i = 0; i < 42; i++) {
    const g = new THREE.Group();
    const ox = (i / 42) * 560 - 30;
    const by = 5.5 + (i % 4) * 2.8, bz = -26 - (i % 3) * 10;
    for (let k = 0; k < 3; k++) {
      const p = new THREE.Mesh(new THREE.SphereGeometry(2.2 + (k === 1 ? 1.1 : 0), 10, 8), cMat);
      p.position.set((k - 1) * 2.2, k === 1 ? 0.8 : 0, 0); p.scale.set(1.35, 0.72, 0.85); g.add(p);
    }
    g.position.set(ox, by, bz); g.userData = { baseX: ox, spd: 0.35 + (i % 3) * 0.16 };
    scene.add(g); allClouds.push(g);
  }
}

// =========================================================================
// ZONE 0: LONDON 1841 AMPHITHEATER (Continuous tiered gallery + railings!)
// =========================================================================
function buildZone0() {
  const ox = ZONE_X[0]; const g = new THREE.Group(); g.position.set(ox, 0, 0); scene.add(g);
  box(g, 42, 0.2, 32, M.planks, 0, -0.1, 0, false, true);
  box(g, 42, 14, 0.5, M.plasterDark, 0, 7, -11, false, true);
  box(g, 0.5, 14, 32, M.plasterDark, -18, 7, 0, false, true);
  box(g, 0.5, 14, 32, M.plasterDark, 18, 7, 0, false, true);
  // Wainscoting + pilasters + framed anatomy chart
  box(g, 36, 2.2, 0.2, M.darkWood, 0, 1.1, -10.65, false, true);
  for (const px of [-10, -5, 5, 10]) box(g, 0.65, 12, 0.6, M.darkWood, px, 6, -10.6);
  const art1 = makeFramedArt('anatomy', 2.4, 3.0); art1.position.set(-7.6, 5.4, -10.6); g.add(art1);
  const art2 = makeFramedArt('diploma', 2.4, 3.0); art2.position.set(7.6, 5.4, -10.6); g.add(art2);
  addWindow(g, 0, 7.6, -10.65, 5.2, 3.4, '#ffebc2', true);
  addVolumetricShaft(g, -0.4, 5.2, 0.2, 2.0, 4.8, 11.5, '#ffe8b8', 0.14, 0.15);
  addDustMotes(g, 13, 0.7, 6.2, 8, 85, '#ffe4a8');

  // Continuous curved stepped wooden bleachers + brass safety railings!
  const spectators = [];
  for (let row = 0; row < 3; row++) {
    const rad = 6.0 + row * 1.9, h = 0.85 + row * 1.05;
    for (let i = -5; i <= 5; i++) {
      const a = (i / 6.2) * (Math.PI * 0.68);
      const bx = Math.sin(a) * rad, bz = -Math.cos(a) * rad - 0.5;
      const blk = box(g, 2.5, h, 2.1, M.darkWood, bx, h / 2, bz);
      blk.rotation.y = -a;
      if (row === 0) {
        const rail = box(g, 2.5, 0.08, 0.08, M.brass, bx, h + 0.65, bz + 0.9);
        rail.rotation.y = -a;
      }
      if (Math.abs(i) <= 4 && (i + row) % 1 === 0) {
        if ((row === 2 && Math.abs(i) === 4)) continue;
        const sp = makeHuman((i + row) % 2 ? 'spectator' : 'spectator2', false, 2.12);
        sp.mesh.position.set(bx, h - 0.02, bz + 0.12);
        g.add(sp.mesh); spectators.push({ sp, phase: i * 0.8 + row * 1.4 });
      }
    }
  }
  addLamp(g, -5.8, 4.8, -4.0, '#ffbe6b', 3.4);
  addLamp(g, 5.8, 4.8, -4.0, '#ffbe6b', 3.4);
  addLamp(g, 0, 6.8, 1.0, '#ffe0a3', 3.8);

  addOpTable(g, 0, 0.3);
  // Instrument cart with clean steel tray & bottles
  box(g, 1.5, 0.84, 0.88, M.darkWood, 2.85, 0.42, 0.85);
  box(g, 0.92, 0.04, 0.52, M.steel, 2.8, 0.86, 0.85);
  cyl(g, 0.08, 0.08, 0.28, 10, new THREE.MeshPhysicalMaterial({ color: '#a16207', roughness: 0.15, transparent: true, opacity: 0.8 }), 3.25, 0.98, 0.72);
  addContactAO(g, 2.85, 0.85, 2.0, 1.4, 0.55);

  const liston = makeHuman('liston');
  liston.mesh.position.set(-1.35, 0, 1.35); g.add(liston.mesh);
  addContactAO(g, -1.35, 1.35, 1.3, 1.0);

  const patient = makeHuman('patient_awake', true, 2.25);
  patient.mesh.position.set(-0.78, 1.18, 0.30); patient.mesh.rotation.set(-Math.PI / 2, 0, -Math.PI / 2); g.add(patient.mesh);

  const assist = makeHuman('assistant');
  assist.mesh.position.set(1.72, 0, 0.78); g.add(assist.mesh);
  addContactAO(g, 1.72, 0.78, 1.2, 0.9);

  const bYear = makeBadge('LONDON · 1841', '#141923', '#ffd84d', '#ffd84d', 3.0);
  bYear.mesh.position.set(0, 3.65, -1.5); g.add(bYear.mesh);
  const bStat = makeBadge('25–30 SEC!', '#991b1b', '#fff6d6', '#ffd84d', 2.7);
  bStat.mesh.position.set(2.4, 2.95, 0.8); bStat.mesh.visible = false; g.add(bStat.mesh);
  const bMyth = makeBadge('300% MORTALITY?', '#141923', '#ff6454', '#ff6454', 3.3);
  bMyth.mesh.position.set(0, 3.25, 0.7); bMyth.mesh.visible = false; g.add(bMyth.mesh);

  const watchGrp = new THREE.Group(); watchGrp.position.set(-2.95, 2.35, 0.65);
  cyl(watchGrp, 0.72, 0.72, 0.14, 28, M.brass, 0, 0, 0).rotation.x = Math.PI / 2;
  cyl(watchGrp, 0.60, 0.60, 0.16, 28, new THREE.MeshStandardMaterial({ color: '#fffdf2', roughness: 0.32 }), 0, 0, 0).rotation.x = Math.PI / 2;
  cyl(watchGrp, 0.12, 0.12, 0.18, 14, M.brass, 0, 0.78, 0);
  for (let h = 0; h < 12; h++) {
    const a = (h / 12) * Math.PI * 2;
    box(watchGrp, 0.04, h % 3 === 0 ? 0.12 : 0.065, 0.04, M.iron, Math.sin(a) * 0.48, Math.cos(a) * 0.48, 0.09).rotation.z = -a;
  }
  const wHand = box(watchGrp, 0.05, 0.44, 0.05, new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.3 }), 0, 0.17, 0.11);
  g.add(watchGrp);

  const bTwist = makeBadge('PLOT TWIST!', '#7c2d12', '#ffd84d', '#facc15', 3.0);
  bTwist.mesh.position.set(2.3, 3.3, 0.9); bTwist.mesh.visible = false; g.add(bTwist.mesh);
  zoneRefs[0] = { liston, patient, assist, spectators, bYear, bStat, bMyth, bTwist, watchGrp, wHand };
}

// =========================================================================
// ZONE 1: 1800s SURGICAL WARD (Iron beds, cabinets, arched windows, sawdust!)
// =========================================================================
function buildZone1() {
  const ox = ZONE_X[1]; const g = new THREE.Group(); g.position.set(ox, 0, 0); scene.add(g);
  box(g, 42, 0.2, 32, M.planksDark, 0, -0.1, 0, false, true);
  box(g, 42, 12, 0.5, M.brick, 0, 6, -10, false, true);
  box(g, 0.5, 12, 32, M.brick, -18, 6, 0, false, true);
  box(g, 0.5, 12, 32, M.brick, 18, 6, 0, false, true);
  // Ceiling rafters + tall arched moonlight windows
  for (const wx of [-8.0, 8.0]) {
    addWindow(g, wx, 4.9, -9.75, 2.8, 4.2, '#3a5f8a', true);
    addVolumetricShaft(g, wx, 3.6, -5.0, 1.4, 3.2, 9.5, '#ffcca0', 0.09, wx < 0 ? -0.22 : 0.22);
  }
  box(g, 36, 1.6, 0.22, M.darkWood, 0, 0.8, -9.7, false, true);
  addDustMotes(g, 14, 0.8, 5.5, 9, 65, '#c2ffa8');

  // Iron hospital beds + pillows + wooden bedside cabinets
  for (const bx of [-5.8, 0.0, 5.8]) {
    box(g, 2.3, 0.14, 3.3, M.iron, bx, 0.62, -3.6);
    box(g, 2.1, 0.26, 3.0, M.linenWarm, bx, 0.82, -3.6);
    box(g, 1.5, 0.18, 0.68, M.linen, bx, 1.00, -4.62); // pillow
    // Iron headboard & footboard bars
    for (const px of [-1.05, 1.05]) {
      cyl(g, 0.05, 0.05, 1.85, 8, M.iron, bx + px, 0.92, -5.2);
      cyl(g, 0.05, 0.05, 1.25, 8, M.iron, bx + px, 0.62, -2.0);
    }
    box(g, 2.18, 0.08, 0.08, M.iron, bx, 1.72, -5.2);
    box(g, 2.18, 0.08, 0.08, M.iron, bx, 1.15, -2.0);
    // Bedside cabinet
    box(g, 0.85, 1.0, 0.72, M.darkWood, bx + 1.75, 0.5, -4.4);
    cyl(g, 0.08, 0.08, 0.28, 8, new THREE.MeshPhysicalMaterial({ color: '#15803d', roughness: 0.12 }), bx + 1.75, 1.14, -4.4);
    addContactAO(g, bx, -3.6, 2.9, 4.0, 0.65);
  }
  // Sawdust mounds scattered cleanly on planks
  const sawM = new THREE.MeshStandardMaterial({ color: '#c8a96e', roughness: 0.98 });
  for (const [sx, sz, sr] of [[-2.4, 0.6, 0.85], [1.9, 1.2, 0.7], [-3.8, 2.1, 0.65], [3.2, -0.5, 0.9]]) {
    const mound = new THREE.Mesh(new THREE.SphereGeometry(sr, 12, 8), sawM);
    mound.scale.set(1.4, 0.10, 1.1); mound.position.set(sx, 0.03, sz); g.add(mound);
  }
  addLamp(g, -3.2, 4.5, -1.8, '#ffaa66', 3.0);
  addLamp(g, 3.2, 4.5, -1.8, '#ffaa66', 3.0);

  // Dirty frock coat stand cleanly placed off to left (zero pole clipping!)
  const coatRack = new THREE.Group(); coatRack.position.set(-4.35, 0, 0.8);
  cyl(coatRack, 0.34, 0.42, 0.14, 14, M.darkWood, 0, 0.07, 0);
  cyl(coatRack, 0.055, 0.07, 2.55, 10, M.darkWood, 0, 1.32, 0);
  box(coatRack, 1.15, 0.10, 0.10, M.darkWood, 0, 2.38, 0);
  box(coatRack, 0.98, 1.32, 0.22, new THREE.MeshStandardMaterial({ color: '#1b1715', roughness: 0.94 }), 0, 1.66, 0.08);
  box(coatRack, 0.42, 0.28, 0.24, new THREE.MeshStandardMaterial({ color: '#7f1d1d', roughness: 0.88 }), 0.18, 1.52, 0.10);
  box(coatRack, 0.03, 0.45, 0.03, new THREE.MeshBasicMaterial({ color: '#fef9c3' }), 0.32, 1.24, 0.22, false, false);
  g.add(coatRack);
  addContactAO(g, -4.35, 0.8, 1.2, 1.0, 0.52);

  // Murky bucket & reused sea sponge prop!
  cyl(g, 0.30, 0.24, 0.48, 16, M.darkWood, 2.1, 0.24, 1.15);
  cyl(g, 0.26, 0.26, 0.06, 16, new THREE.MeshStandardMaterial({ color: '#3b4a41', roughness: 0.18 }), 2.1, 0.46, 1.15);
  const sponge = new THREE.Mesh(new THREE.DodecahedronGeometry(0.18, 1), new THREE.MeshStandardMaterial({ color: '#a16207', roughness: 0.96 }));
  sponge.position.set(2.1, 0.54, 1.15); g.add(sponge);
  addContactAO(g, 2.1, 1.15, 0.95, 0.95, 0.5);

  const dirtyDoc = makeHuman('dirty_doctor');
  dirtyDoc.mesh.position.set(-0.5, 0, 1.35); g.add(dirtyDoc.mesh);
  addContactAO(g, -0.5, 1.35, 1.3, 1.0);
  const sickPat = makeHuman('patient_awake', true);
  sickPat.mesh.position.set(5.8, 1.06, -2.55); sickPat.mesh.rotation.set(-Math.PI / 2, 0, 0); g.add(sickPat.mesh);

  const germs = [];
  const germCoords = [[-5.6, 2.5, -1.2], [-4.4, 3.8, -2.4], [4.9, 2.4, -1.2], [6.8, 3.4, -2.2], [-6.8, 3.3, -2.8], [7.2, 2.8, 0.5]];
  germCoords.forEach(([gx, gy, gz], i) => {
    const gm = makeGerm(0.52 + (i % 2) * 0.10);
    gm.position.set(gx, gy, gz); gm.userData = { bx: gx, by: gy, bz: gz, p: i * 1.3 };
    g.add(gm); germs.push(gm); billboards.push(gm);
  });

  const chart = makeChartBoard('1800s WARD MORTALITY', 'SURVIVED', 55, '#3b82f6', 'DIED (SEPSIS)', 45, '#ef4444', 5.8, 60, 0);
  chart.mesh.position.set(0, 4.1, -8.2); g.add(chart.mesh);
  zoneRefs[1] = { dirtyDoc, sickPat, germs, chart };
}

// =========================================================================
// ZONE 2: BOSTON ETHER DOME (Marble columns, brass rails, SOFT vapor!)
// =========================================================================
function buildZone2() {
  const ox = ZONE_X[2]; const g = new THREE.Group(); g.position.set(ox, 0, 0); scene.add(g);
  box(g, 42, 0.2, 32, M.checkTile, 0, -0.1, 0, false, true);
  box(g, 42, 12, 0.5, M.plasterLight, 0, 6, -11, false, true);
  box(g, 0.5, 12, 32, M.plasterLight, -18, 6, 0, false, true);
  box(g, 0.5, 12, 32, M.plasterLight, 18, 6, 0, false, true);
  // Classical marble columns + tall dome skylight panel + brass railing
  for (const cx of [-9.5, -5.0, 5.0, 9.5]) {
    cyl(g, 0.42, 0.46, 10.5, 18, M.marble, cx, 5.25, -9.8);
    box(g, 1.1, 0.35, 1.1, M.marble, cx, 0.18, -9.8);
  }
  addWindow(g, 0, 7.3, -10.65, 6.2, 3.6, '#d9f2ff', true);
  addVolumetricShaft(g, 0, 5.2, 0.2, 2.2, 5.0, 11.5, '#e8f7ff', 0.12, 0.12);
  addDustMotes(g, 14, 0.9, 6.2, 9, 60, '#d6f7ff');

  const spectators = [];
  for (let row = 0; row < 2; row++) {
    const h = 0.85 + row * 0.98;
    for (let i = -4; i <= 4; i++) {
      const a = (i / 5.6) * (Math.PI * 0.62);
      const bx = Math.sin(a) * (7.0 + row * 1.9), bz = -Math.cos(a) * (7.0 + row * 1.9) - 0.5;
      const blk = box(g, 2.4, h, 1.8, M.marble, bx, h / 2, bz); blk.rotation.y = -a;
      if (row === 0) { const rl = box(g, 2.4, 0.08, 0.08, M.brass, bx, h + 0.62, bz + 0.8); rl.rotation.y = -a; }
      const sp = makeHuman((i + row) % 2 ? 'spectator' : 'spectator2', false, 2.08);
      sp.mesh.position.set(bx, h - 0.02, bz + 0.12); g.add(sp.mesh);
      spectators.push({ sp, phase: i * 0.9 + row * 1.2 });
    }
  }
  addOpTable(g, 0, 0.4);
  // Glass ether inhaler globe on brass stand (with SOFT feathered sprites — ZERO opaque balls!)
  const etherStand = new THREE.Group(); etherStand.position.set(-1.35, 1.0, 1.15);
  cyl(etherStand, 0.04, 0.04, 0.45, 10, M.brass, 0, 0.22, 0);
  const globe = new THREE.Mesh(new THREE.SphereGeometry(0.32, 26, 20), M.glassEther);
  globe.position.set(0, 0.62, 0); etherStand.add(globe);
  g.add(etherStand);

  const vapors = [];
  for (let i = 0; i < 8; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: etherSmokeTex, transparent: true, opacity: 0.34, depthWrite: false, blending: THREE.AdditiveBlending,
    }));
    sp.scale.set(0.7, 0.7, 1); sp.userData = { i }; g.add(sp); vapors.push(sp);
  }
  addLamp(g, 0, 7.0, 0, '#fff7e0', 3.4);

  const wells = makeHuman('wells'); wells.mesh.position.set(-2.5, 0, 1.3); g.add(wells.mesh); addContactAO(g, -2.5, 1.3, 1.3, 1.0);
  const morton = makeHuman('morton'); morton.mesh.position.set(-1.95, 0, 1.45); g.add(morton.mesh); addContactAO(g, -1.95, 1.45, 1.3, 1.0);
  const warren = makeHuman('warren'); warren.mesh.position.set(1.85, 0, 1.20); g.add(warren.mesh); addContactAO(g, 1.85, 1.20, 1.3, 1.0);
  const abbott = makeHuman('patient_asleep', true);
  abbott.mesh.position.set(-0.78, 1.18, 0.40); abbott.mesh.rotation.set(-Math.PI / 2, 0, -Math.PI / 2); g.add(abbott.mesh);

  const bSign = makeBadge('OCT 16, 1846', '#16354d', '#7be7ff', '#7be7ff', 3.1);
  bSign.mesh.position.set(0, 3.85, -1.8); g.add(bSign.mesh);
  const bHumbug = makeBadge('HUMBUG!', '#991b1b', '#ffd84d', '#ffd84d', 3.0);
  bHumbug.mesh.position.set(-2.3, 3.1, 1.1); bHumbug.mesh.visible = false; g.add(bHumbug.mesh);
  const bNoHumbug = makeBadge('NO HUMBUG!', '#0f4c5c', '#ffd84d', '#7be7ff', 3.2);
  bNoHumbug.mesh.position.set(0.6, 3.2, 0.9); bNoHumbug.mesh.visible = false; g.add(bNoHumbug.mesh);

  zoneRefs[2] = { wells, morton, warren, abbott, etherStand, vapors, bSign, bHumbug, bNoHumbug, spectators };
}

// =========================================================================
// ZONE 3: 52 QUEEN ST EDINBURGH (Cozy Victorian study + smooth pivot falls!)
// =========================================================================
function buildZone3() {
  const ox = ZONE_X[3]; const g = new THREE.Group(); g.position.set(ox, 0, 0); scene.add(g);
  box(g, 40, 0.2, 30, M.darkWood, 0, -0.1, 0, false, true);
  box(g, 40, 12, 0.5, M.plasterTeal, 0, 6, -9, false, true);
  box(g, 0.5, 12, 30, M.plasterTeal, -18, 6, 0, false, true);
  box(g, 0.5, 12, 30, M.plasterTeal, 18, 6, 0, false, true);
  box(g, 36, 2.0, 0.2, M.darkWood, 0, 1.0, -8.68, false, true);

  // Full Victorian fireplace + glowing animated embers!
  box(g, 3.8, 3.2, 1.1, M.brick, 0, 1.6, -8.2);
  box(g, 4.4, 0.24, 1.35, M.darkWood, 0, 3.28, -8.1);
  box(g, 2.0, 1.6, 0.85, new THREE.MeshBasicMaterial({ color: '#140c0a' }), 0, 0.85, -7.85, false, false);
  const fire = new THREE.Mesh(new THREE.ConeGeometry(0.62, 1.15, 8), new THREE.MeshBasicMaterial({ color: new THREE.Color('#ff8c24').multiplyScalar(1.5) }));
  fire.position.set(0, 0.72, -7.7); g.add(fire);
  const fireLight = new THREE.PointLight('#ff9a3c', 4.5, 16, 1.4); fireLight.position.set(0, 1.4, -6.6); g.add(fireLight);

  // Bookshelves + portrait + velvet drapes
  addBookshelf(g, -5.2, -8.2, 0);
  addBookshelf(g, 5.2, -8.2, 0);
  const port = makeFramedArt('portrait', 2.0, 2.5); port.position.set(0, 4.9, -8.62); g.add(port);

  // Plush rug + mahogany dinner table + brass candle lamp + chloroform bottle & 3 tumblers!
  box(g, 11.0, 0.04, 7.2, new THREE.MeshStandardMaterial({ color: '#7d1e2b', roughness: 0.94 }), 0, 0.02, 0, false, true);
  box(g, 4.8, 0.16, 2.1, M.darkWood, 0, 0.92, -0.3);
  for (const lx of [-2.0, 2.0]) for (const lz of [-0.75, 0.75]) box(g, 0.18, 0.92, 0.18, M.darkWood, lx, 0.46, -0.3 + lz);
  // Brass decanter + tumblers (NO weird purple cone!)
  cyl(g, 0.08, 0.18, 0.56, 14, new THREE.MeshPhysicalMaterial({ color: '#fde68a', roughness: 0.08, transparent: true, opacity: 0.78, emissive: '#f59e0b', emissiveIntensity: 0.35 }), 0, 1.28, -0.3);
  for (const tx of [-1.2, 0.75, 1.45]) {
    cyl(g, 0.10, 0.08, 0.24, 12, new THREE.MeshPhysicalMaterial({ color: '#bae6fd', roughness: 0.08, transparent: true, opacity: 0.65 }), tx, 1.12, 0.1);
  }
  addContactAO(g, 0, -0.3, 5.4, 2.9, 0.6);
  addLamp(g, 0, 5.1, 0, '#ffd890', 3.6);
  addVolumetricShaft(g, 0, 3.8, 0, 1.2, 3.6, 8.5, '#ffd89e', 0.10, 0);
  addDustMotes(g, 11, 0.7, 5.0, 7, 50, '#ffd89e');

  // Bottom-anchored PIVOT groups so Simpson, Keith & Duncan fall smoothly with ZERO teleport/snap!
  const makeFaller = (role, px, pz) => {
    const piv = new THREE.Group(); piv.position.set(px, 0.04, pz); g.add(piv);
    const ch = makeCharacter(role, 2.25); piv.add(ch.mesh);
    addContactAO(g, px, pz, 1.35, 1.0);
    return { piv, ch };
  };
  const simp = makeFaller('simpson', 0, 1.85);
  const col1 = makeFaller('spectator', -2.6, 1.25);
  const col2 = makeFaller('spectator2', 2.6, 1.25);

  const bSign = makeBadge('52 QUEEN ST · 1847', '#2b1936', '#ffd84d', '#f59e0b', 3.3);
  bSign.mesh.position.set(0, 3.25, -1.6); g.add(bSign.mesh);
  const fxz = makeFxZ(1.0); fxz.mesh.position.set(-2.3, 1.5, 1.3); fxz.mesh.visible = false; g.add(fxz.mesh); billboards.push(fxz.mesh);
  const fxs = makeFxStars(0.95); fxs.mesh.position.set(0.0, 1.35, 1.85); fxs.mesh.visible = false; g.add(fxs.mesh); billboards.push(fxs.mesh);
  const germs = [];
  for (let i = 0; i < 8; i++) {
    const gm = makeGerm(0.55);
    gm.position.set((i - 3.5) * 1.15, 1.7 + (i % 3) * 0.75, -1.5 + (i % 2) * 1.4);
    gm.visible = false; gm.userData = { bx: gm.position.x, by: gm.position.y, bz: gm.position.z, p: i };
    g.add(gm); germs.push(gm); billboards.push(gm);
  }
  zoneRefs[3] = { simp, col1, col2, bSign, germs, fxz, fxs, fire, fireLight };
}

// =========================================================================
// ZONE 4: VIENNA GENERAL HOSPITAL (Arched double doors, decimal chart!)
// =========================================================================
function buildZone4() {
  const ox = ZONE_X[4]; const g = new THREE.Group(); g.position.set(ox, 0, 0); scene.add(g);
  box(g, 42, 0.2, 32, M.marble, 0, -0.1, 0, false, true);
  box(g, 42, 12, 0.5, M.plasterCream, 0, 6, -9.5, false, true);
  box(g, 0.5, 12, 32, M.plasterCream, -18, 6, 0, false, true);
  box(g, 0.5, 12, 32, M.plasterCream, 18, 6, 0, false, true);
  box(g, 36, 1.8, 0.2, M.darkWood, 0, 0.9, -9.18, false, true);
  addVolumetricShaft(g, 0, 5.0, -1.5, 2.2, 5.5, 11, '#fff3d4', 0.10, -0.14);
  addDustMotes(g, 16, 0.8, 5.8, 9, 55, '#d6f5ff');

  // Grand double doors with glass transoms
  for (const [dx, col, txt, brd] of [[-6.5, '#7f1d1d', 'CLINIC 1: DOCTORS', '#ef4444'], [6.5, '#0f4c75', 'CLINIC 2: MIDWIVES', '#38bdf8']]) {
    box(g, 3.6, 5.2, 0.3, M.darkWood, dx, 2.6, -9.1);
    box(g, 3.1, 4.7, 0.34, new THREE.MeshStandardMaterial({ color: col, roughness: 0.62 }), dx, 2.45, -9.05);
    box(g, 0.10, 4.7, 0.38, M.brass, dx, 2.45, -9.02);
    box(g, 2.6, 1.0, 0.38, new THREE.MeshBasicMaterial({ color: '#dbeafe' }), dx, 4.2, -9.02);
    const bd = makeBadge(txt, col, '#fff6d6', brd, 3.5); bd.mesh.position.set(dx, 5.8, -8.5); g.add(bd.mesh);
  }
  addLamp(g, -3.5, 5.2, -5.0, '#ffe4b5', 2.8);
  addLamp(g, 3.5, 5.2, -5.0, '#ffe4b5', 2.8);

  const chart = makeChartBoard('VIENNA MATERNITY (1846 → 1848)', 'CLINIC 1 (1846)', 11.4, '#ef4444', 'AFTER WASHING', 11.4, '#22c55e', 6.4, 15, 1);
  chart.mesh.position.set(0, 4.1, -8.2); g.add(chart.mesh);

  // Sparkling chlorinated-lime handwashing basin placed cleanly BESIDE Semmelweis (zero leg overlap!)
  cyl(g, 0.68, 0.48, 0.34, 20, M.marble, 0.45, 1.0, 1.55);
  cyl(g, 0.56, 0.56, 0.10, 20, new THREE.MeshPhysicalMaterial({ color: '#66e0ff', roughness: 0.06, clearcoat: 1.0, emissive: '#38bdf8', emissiveIntensity: 0.50 }), 0.45, 1.15, 1.55);
  box(g, 0.24, 0.85, 0.24, M.darkWood, 0.45, 0.42, 1.55);
  addContactAO(g, 0.45, 1.55, 1.6, 1.6, 0.52);

  const sem = makeHuman('semmelweis'); sem.mesh.position.set(-1.30, 0, 1.60); g.add(sem.mesh); addContactAO(g, -1.30, 1.60, 1.3, 1.0);
  const midw = makeHuman('midwife'); midw.mesh.position.set(5.4, 0, -2.5); g.add(midw.mesh); addContactAO(g, 5.4, -2.5, 1.2, 0.9);
  const mock1 = makeHuman('mock_doctor'); mock1.mesh.position.set(2.5, 0, 1.45); g.add(mock1.mesh); addContactAO(g, 2.5, 1.45, 1.3, 1.0);
  const mock2 = makeHuman('dirty_doctor'); mock2.mesh.position.set(-5.2, 0, -2.6); g.add(mock2.mesh); addContactAO(g, -5.2, -2.6, 1.3, 1.0);

  const bubbles = [];
  const bubM = new THREE.MeshBasicMaterial({ color: '#9cf6ff', transparent: true, opacity: 0.72 });
  for (let i = 0; i < 8; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.09 + (i % 3) * 0.035, 8, 6), bubM);
    b.position.set(0.45, 1.25, 1.55); b.userData = { i }; g.add(b); bubbles.push(b);
  }
  zoneRefs[4] = { sem, midw, mock1, mock2, chart, bubbles };
}

// =========================================================================
// ZONE 5: GLASGOW / BERLIN / BALTIMORE (Clean soft steam BEHIND Lister!)
// =========================================================================
function buildZone5() {
  const ox = ZONE_X[5]; const g = new THREE.Group(); g.position.set(ox, 0, 0); scene.add(g);
  box(g, 22, 0.2, 32, M.planks, -9, -0.1, 0, false, true);
  box(g, 24, 0.2, 32, M.marble, 14, -0.1, 0, false, true);
  box(g, 46, 12, 0.5, M.plasterCream, 2, 6, -9.5, false, true);
  // Divider pillar + windows + apothecary shelves
  box(g, 0.65, 10, 0.65, M.steel, 2.0, 5, -8.8);
  addWindow(g, -7.8, 5.2, -9.15, 2.8, 3.8, '#e8f4fa', true);
  addWindow(g, 13.5, 5.2, -9.15, 3.8, 4.0, '#def4ff', true);
  addBookshelf(g, -9.5, -8.6, 0);
  addVolumetricShaft(g, -3.2, 5.0, 0.5, 1.9, 4.6, 11, '#fff3c4', 0.10, 0.14);
  addVolumetricShaft(g, 10.0, 5.2, 0.5, 2.0, 4.6, 11, '#daf5ff', 0.10, -0.12);
  addDustMotes(g, 24, 0.8, 5.8, 8, 65, '#ffefba');

  // Lister's brass donkey engine placed slightly BEHIND & LEFT — shoots SOFT translucent mist UP-LEFT away from faces & chart!
  const sprayer = new THREE.Group(); sprayer.position.set(-5.6, 0, 0.0);
  cyl(sprayer, 0.06, 0.06, 1.5, 10, M.iron, 0, 0.75, 0);
  cyl(sprayer, 0.40, 0.40, 0.76, 20, M.brass, 0, 1.78, 0);
  box(sprayer, 0.68, 0.10, 0.10, M.brass, -0.42, 2.05, 0).rotation.z = -0.35;
  g.add(sprayer); addContactAO(g, -5.6, 0.0, 1.3, 1.3, 0.55);

  const mistPuffs = [];
  for (let i = 0; i < 10; i++) {
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({
      map: carbolicSmokeTex, transparent: true, opacity: 0.28, depthWrite: false,
    }));
    sp.scale.set(1.1, 1.1, 1); sp.userData = { i }; g.add(sp); mistPuffs.push(sp);
  }
  const wheel = cyl(g, 0.55, 0.55, 0.18, 20, M.darkWood, -1.8, 0.55, -2.2); wheel.rotation.x = Math.PI / 2;

  // Gleaming stainless steel autoclave + LIVE spinning pressure gauge!
  const autoclave = cyl(g, 0.62, 0.62, 1.48, 24, M.steel, 4.4, 0.74, -0.6);
  const gauge = makePressureGauge(0.75);
  gauge.mesh.position.set(4.4, 2.05, -0.2); g.add(gauge.mesh);
  addContactAO(g, 4.4, -0.6, 1.7, 1.7, 0.5);

  const lister = makeHuman('lister'); lister.mesh.position.set(-3.1, 0, 1.45); g.add(lister.mesh); addContactAO(g, -3.1, 1.45, 1.3, 1.0);
  const james = makeHuman('james_boy', false, 1.85); james.mesh.position.set(-1.1, 0, 1.50); g.add(james.mesh); addContactAO(g, -1.1, 1.50, 1.05, 0.85);
  const bergmann = makeHuman('bergmann'); bergmann.mesh.position.set(5.9, 0, 1.15); g.add(bergmann.mesh); addContactAO(g, 5.9, 1.15, 1.3, 1.0);

  // FIXED chart: shows 45.7% -> 15.0% cleanly with 1 decimal!
  const chart = makeChartBoard('THE LANCET (1870) DEATHS', 'BEFORE', 45.7, '#ef4444', 'CARBOLIC ACID', 45.7, '#22c55e', 5.8, 55, 1);
  chart.mesh.position.set(-2.4, 4.5, -6.8); g.add(chart.mesh);

  const halsted = makeHuman('halsted'); halsted.mesh.position.set(9.4, 0, 1.3); g.add(halsted.mesh); addContactAO(g, 9.4, 1.3, 1.3, 1.0);
  const caroline = makeHuman('caroline'); caroline.mesh.position.set(11.6, 0, 1.3); g.add(caroline.mesh); addContactAO(g, 11.6, 1.3, 1.3, 1.0);
  // Rubber gloves display stand
  box(g, 1.2, 0.9, 0.65, M.steel, 10.5, 0.45, 0.0);
  const bLove = makeBadge('1889 · RUBBER GLOVES', '#0f4c75', '#ffd84d', '#7be7ff', 3.4);
  bLove.mesh.position.set(10.5, 3.25, -0.8); g.add(bLove.mesh);
  zoneRefs[5] = { lister, james, bergmann, autoclave, gauge, chart, mistPuffs, halsted, caroline, bLove, wheel };
}

// =========================================================================
// ZONE 6: MODERN STERILE OR (Surgical boom lights, LIVE ECG monitor, outro!)
// =========================================================================
function buildZone6() {
  const ox = ZONE_X[6]; const g = new THREE.Group(); g.position.set(ox, 0, 0); scene.add(g);
  box(g, 42, 0.2, 32, M.marble, 0, -0.1, 0, false, true);
  const wallM = new THREE.MeshStandardMaterial({ color: '#eef5fa', roughness: 0.45 });
  box(g, 10, 10, 0.4, wallM, -14, 5, -9, false, true);
  box(g, 10, 10, 0.4, wallM, 14, 5, -9, false, true);
  box(g, 18, 2.0, 0.4, wallM, 0, 1.0, -9, false, true);
  box(g, 18, 1.4, 0.4, wallM, 0, 9.3, -9, false, true);
  for (const mx of [-6, 0, 6]) box(g, 0.18, 7.2, 0.24, M.steel, mx, 5.4, -8.9, false, false);
  // Overhead curved surgical LED boom light
  cyl(g, 0.08, 0.08, 2.8, 10, M.steel, 0, 6.4, 0.8);
  cyl(g, 1.15, 1.05, 0.22, 24, M.steel, 0, 4.95, 0.8);
  cyl(g, 0.92, 0.92, 0.24, 24, new THREE.MeshBasicMaterial({ color: new THREE.Color('#eefcff').multiplyScalar(1.3) }), 0, 4.92, 0.8);
  addVolumetricShaft(g, 0, 3.2, 0.8, 0.9, 3.2, 4.2, '#e8f7ff', 0.11, 0);
  addDustMotes(g, 12, 0.8, 5.2, 8, 40, '#d6f7ff');

  // LIVE animated ECG monitor!
  const ecg = makeECGMonitor(2.8);
  box(g, 3.0, 1.95, 0.18, M.iron, -4.1, 2.6, -1.9);
  ecg.mesh.position.set(-4.1, 2.6, -1.78); g.add(ecg.mesh);
  cyl(g, 0.06, 0.06, 1.9, 10, M.steel, -4.1, 0.95, -1.9);

  // Stainless instrument console & IV drip stand
  box(g, 1.7, 0.95, 0.85, M.steel, 3.6, 0.48, -1.1);
  addContactAO(g, 3.6, -1.1, 2.2, 1.4, 0.42);
  cyl(g, 0.035, 0.035, 2.3, 8, M.steel, -1.9, 1.15, -0.4);
  box(g, 0.18, 0.34, 0.08, new THREE.MeshPhysicalMaterial({ color: '#bae6fd', transparent: true, opacity: 0.72 }), -1.9, 2.1, -0.4);

  cyl(g, 0.38, 0.26, 0.62, 16, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.28 }), -5.8, 0.31, -1.5);
  const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(0.78, 1), new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.68 }));
  foliage.position.set(-5.8, 1.2, -1.5); foliage.castShadow = true; g.add(foliage);

  const pat = makeHuman('modern_patient'); pat.mesh.position.set(-0.9, 0, 1.2); g.add(pat.mesh); addContactAO(g, -0.9, 1.2, 1.3, 1.0);
  const doc = makeHuman('modern_doc'); doc.mesh.position.set(1.5, 0, 1.1); g.add(doc.mesh); addContactAO(g, 1.5, 1.1, 1.3, 1.0);
  const gagListon = makeHuman('liston'); gagListon.mesh.position.set(5.4, 0, 0.7); gagListon.mesh.visible = false; g.add(gagListon.mesh);
  addContactAO(g, 5.4, 0.7, 1.3, 1.0);

  const bGlow = makeBadge('1800  →  TODAY', '#0f4c75', '#ffd84d', '#38bdf8', 3.4); bGlow.mesh.position.set(0, 3.35, -1.2); g.add(bGlow.mesh);
  zoneRefs[6] = { pat, doc, gagListon, bGlow, foliage, ecg };
}

// =========================================================================
// v3 CINEMATIC SHOTS — 1 smooth continuous glide per beat (ZERO mid-beat snaps!)
// Dutch-angle horror tilts (roll), low-angle hero, true OTS, bird's-eye, tight CUs!
// =========================================================================
const SHOTS = {
  // Cold Open (0–35s) — dramatic skylight crash-zoom, Dutch horror patient CU, towering low-angle Liston!
  cold_crash:          { p0: [0.5, 6.8, 12.8], p1: [-0.8, 2.7, 6.2], l0: [0, 1.4, 0.2], l1: [-0.6, 1.5, 0.4], fov0: 52, fov1: 44, roll: 0.0 },
  cold_patient_dutch:  { p0: [1.1, 2.2, 4.1],  p1: [0.2, 1.85, 3.3], l0: [-0.7, 1.2, 0.3], l1: [-0.75, 1.25, 0.3], fov0: 42, fov1: 37, roll: -0.09 },
  cold_crowd_low:      { p0: [-3.8, 1.4, 4.8], p1: [3.6, 2.1, 5.2],  l0: [0.0, 2.6, -5.5], l1: [-0.2, 2.9, -5.2], fov0: 50, fov1: 48, roll: 0.04 },
  cold_liston_rise:    { p0: [-3.4, 0.9, 5.2], p1: [-2.1, 1.55, 3.8], l0: [-1.35, 1.7, 1.2], l1: [-1.35, 1.85, 1.2], fov0: 44, fov1: 38, roll: -0.05 },
  cold_hook_slam:      { p0: [-0.1, 1.8, 5.1], p1: [-0.4, 1.95, 6.2], l0: [-1.1, 1.9, 1.0], l1: [-0.9, 1.85, 1.0], fov0: 45, fov1: 47, roll: 0.06 },
  cold_bridge:         { p0: [0.8, 3.0, 9.2],  p1: [-0.6, 2.5, 8.0], l0: [0, 1.65, 0.1], l1: [0, 1.6, 0.2], fov0: 48, fov1: 44, roll: 0.0 },

  // Chapter 1 — Speedrunner, Whiskey, Mesmerism, 300% Rumor & Fact-Check!
  ch1_card:            { p0: [0.0, 3.4, 10.0], p1: [0.0, 2.9, 8.6], l0: [0, 1.9, -1.0], l1: [0, 1.75, -0.5], fov0: 48, fov1: 45, roll: 0.0 },
  ch1_liston_hero:     { p0: [-3.6, 1.15, 5.2], p1: [2.2, 2.0, 5.6], l0: [-1.2, 1.65, 1.2], l1: [-0.8, 1.6, 1.0], fov0: 43, fov1: 45, roll: -0.03 },
  ch1_stopwatch:       { p0: [-1.0, 2.35, 5.4], p1: [-1.5, 2.05, 6.4], l0: [-2.0, 2.05, 0.9], l1: [-1.7, 1.95, 0.9], fov0: 45, fov1: 46, roll: 0.0 },
  ch1_whiskey_twist:   { p0: [3.2, 2.1, 5.0],  p1: [1.8, 2.4, 4.4], l0: [2.2, 1.3, 0.85], l1: [0.8, 1.4, 0.6], fov0: 43, fov1: 41, roll: 0.05 },
  ch1_twist_mesmer:    { p0: [-2.2, 2.1, 5.6], p1: [-0.2, 1.7, 4.4], l0: [-0.7, 1.5, 0.7], l1: [-0.9, 1.45, 0.8], fov0: 44, fov1: 39, roll: -0.06 },
  ch1_mesmer_fired:    { p0: [2.8, 2.3, 6.4],  p1: [1.6, 2.0, 5.0], l0: [-0.4, 1.6, 0.5], l1: [-0.8, 1.6, 0.7], fov0: 45, fov1: 42, roll: 0.0 },
  ch1_legend_wide:     { p0: [0.0, 5.2, 9.2],  p1: [0.2, 2.9, 7.6], l0: [0, 1.8, 0.2], l1: [0, 2.0, 0.3], fov0: 49, fov1: 45, roll: 0.03 },
  ch1_legend_1:        { p0: [0.9, 2.5, 4.5],  p1: [0.2, 2.2, 3.8], l0: [-0.6, 1.3, 0.3], l1: [-0.6, 1.35, 0.3], fov0: 43, fov1: 40, roll: -0.05 },
  ch1_legend_2:        { p0: [3.6, 1.8, 4.6],  p1: [2.8, 2.1, 4.1], l0: [1.5, 1.55, 0.7], l1: [1.6, 1.6, 0.7], fov0: 43, fov1: 40, roll: 0.05 },
  ch1_legend_3:        { p0: [-3.8, 2.6, 4.4], p1: [-2.6, 2.9, 5.6], l0: [1.2, 2.1, -4.8], l1: [0.6, 2.3, -4.5], fov0: 48, fov1: 46, roll: -0.08 },
  ch1_factcheck:       { p0: [0.2, 2.4, 7.6],  p1: [-0.2, 2.7, 6.6], l0: [0, 2.0, 0.4], l1: [0, 2.1, 0.5], fov0: 46, fov1: 43, roll: 0.0 },
  ch1_outro:           { p0: [0.6, 4.2, 10.2], p1: [0.2, 6.2, 8.8], l0: [0, 1.5, -0.8], l1: [0, 1.2, -0.2], fov0: 48, fov1: 50, roll: 0.0 },

  // Chapter 2 — Ward, Coat, Sponge Twist, Germs, Mortality!
  ch2_card:            { p0: [0, 3.2, 10.0],   p1: [-0.8, 2.6, 8.2], l0: [0, 1.9, -2.5], l1: [0, 1.75, -2.0], fov0: 48, fov1: 45, roll: 0.0 },
  ch2_stink:           { p0: [-3.8, 1.9, 5.6], p1: [-2.2, 2.2, 4.8], l0: [-0.4, 1.5, -0.6], l1: [-0.2, 1.5, -0.4], fov0: 45, fov1: 43, roll: -0.04 },
  ch2_coat:            { p0: [-6.4, 1.85, 4.6], p1: [-5.1, 1.75, 3.6], l0: [-4.2, 1.65, 0.8], l1: [-4.25, 1.6, 0.8], fov0: 42, fov1: 38, roll: 0.0 },
  ch2_badge:           { p0: [-2.8, 1.4, 4.8], p1: [-1.8, 1.85, 3.8], l0: [-0.5, 1.6, 1.3], l1: [-0.5, 1.65, 1.3], fov0: 42, fov1: 39, roll: 0.04 },
  ch2_threads:         { p0: [-5.6, 1.75, 3.6], p1: [-4.9, 1.55, 2.8], l0: [-4.1, 1.55, 0.85], l1: [-4.05, 1.45, 0.9], fov0: 38, fov1: 35, roll: -0.03 },
  ch2_sponge_twist:    { p0: [3.8, 1.75, 3.6], p1: [2.8, 1.15, 2.8], l0: [2.1, 0.5, 1.15], l1: [2.1, 0.5, 1.15], fov0: 40, fov1: 35, roll: 0.07 },
  ch2_germs:           { p0: [3.6, 2.7, 7.2],  p1: [2.2, 2.2, 5.6], l0: [0.0, 2.0, -1.8], l1: [-0.4, 1.9, -1.5], fov0: 47, fov1: 44, roll: -0.04 },
  ch2_chart:           { p0: [0.0, 3.6, 4.0],  p1: [0.0, 3.7, 2.6], l0: [0, 3.9, -8.2], l1: [0, 4.0, -8.2], fov0: 44, fov1: 41, roll: 0.0 },

  // Chapter 3 — Wells, Ether Dome, Refusal, Wells Twist, Queen Victoria, Infections Twist!
  ch3_card:            { p0: [0, 3.2, 9.8],    p1: [0.4, 2.6, 8.2], l0: [0, 1.8, 0.2], l1: [0, 1.7, 0.2], fov0: 47, fov1: 44, roll: 0.0 },
  ch3_wells_demo:      { p0: [-3.9, 1.8, 5.4], p1: [-1.8, 2.0, 4.8], l0: [-2.0, 1.5, 1.1], l1: [-1.4, 1.45, 0.8], fov0: 44, fov1: 42, roll: 0.0 },
  ch3_wells_fail:      { p0: [-3.5, 2.0, 6.4], p1: [-2.7, 2.2, 5.4], l0: [-2.1, 2.1, 1.0], l1: [-2.1, 2.15, 1.0], fov0: 47, fov1: 45, roll: -0.08 },
  ch3_ether_setup:     { p0: [-3.4, 1.9, 5.0], p1: [-2.4, 2.0, 4.2], l0: [-1.4, 1.6, 1.1], l1: [-1.3, 1.65, 1.1], fov0: 42, fov1: 39, roll: 0.0 },
  ch3_ether_sleep:     { p0: [1.1, 2.3, 4.6],  p1: [0.3, 2.0, 3.8], l0: [-0.8, 1.35, 0.5], l1: [-0.8, 1.3, 0.5], fov0: 42, fov1: 38, roll: 0.0 },
  ch3_humbug_flip:     { p0: [3.6, 1.6, 5.6],  p1: [2.8, 2.2, 4.8], l0: [0.6, 1.85, 0.9], l1: [0.8, 1.95, 0.9], fov0: 45, fov1: 43, roll: 0.04 },
  ch3_pain_refusal:    { p0: [-2.8, 2.3, 6.4], p1: [-1.2, 2.1, 5.4], l0: [0.0, 1.7, 0.5], l1: [0.4, 1.75, 0.6], fov0: 45, fov1: 43, roll: -0.04 },
  ch3_wells_twist:     { p0: [-3.2, 1.8, 5.2], p1: [-3.8, 2.3, 6.2], l0: [-2.3, 1.5, 1.2], l1: [-2.1, 1.45, 1.1], fov0: 42, fov1: 45, roll: 0.06 },
  ch3_liston_quote:    { p0: [0.6, 2.8, 8.2],  p1: [-0.4, 2.4, 7.0], l0: [0, 1.9, 0.2], l1: [0, 1.95, 0.3], fov0: 46, fov1: 43, roll: 0.0 },
  ch3_simpson_intro:   { p0: [0.0, 2.8, 8.0],  p1: [-0.8, 2.3, 6.4], l0: [0, 1.6, -0.5], l1: [0, 1.5, -0.3], fov0: 47, fov1: 44, roll: 0.0 },
  ch3_simpson_passout: { p0: [2.2, 3.1, 6.6],  p1: [0.8, 5.2, 5.8], l0: [0, 0.95, 1.0], l1: [0, 0.7, 1.2], fov0: 46, fov1: 48, roll: 0.05 },
  ch3_victoria_twist:  { p0: [-2.8, 2.6, 7.0], p1: [1.6, 2.8, 6.8], l0: [0, 1.5, 0.4], l1: [0, 1.7, 0.2], fov0: 46, fov1: 45, roll: 0.0 },
  ch3_twist:           { p0: [0.2, 6.4, 6.8],  p1: [-0.4, 4.0, 5.8], l0: [0, 0.8, 0.8], l1: [0, 0.9, 0.8], fov0: 48, fov1: 44, roll: -0.09 },

  // Chapter 4 — Vienna Maternity, Semmelweis & Tragedy!
  ch4_card:            { p0: [0, 3.3, 11.2],   p1: [0, 2.8, 9.6], l0: [0, 2.2, -3.5], l1: [0, 2.1, -3.2], fov0: 48, fov1: 45, roll: 0.0 },
  ch4_wards:           { p0: [-1.8, 3.1, 10.2], p1: [1.8, 3.1, 10.2], l0: [0, 2.6, -8.5], l1: [0, 2.6, -8.5], fov0: 49, fov1: 49, roll: 0.0 },
  ch4_stats:           { p0: [0, 3.6, 4.0],    p1: [0, 3.7, 2.7], l0: [0, 4.0, -8.2], l1: [0, 4.05, -8.2], fov0: 44, fov1: 41, roll: 0.0 },
  ch4_beg:             { p0: [-4.0, 1.5, 5.2], p1: [-4.8, 2.2, 4.2], l0: [-5.2, 1.6, -2.5], l1: [-5.3, 1.7, -2.6], fov0: 44, fov1: 40, roll: -0.05 },
  ch4_kolletschka:     { p0: [-3.0, 1.8, 5.0], p1: [-2.2, 1.7, 4.0], l0: [-1.3, 1.5, 1.5], l1: [-1.3, 1.55, 1.5], fov0: 42, fov1: 38, roll: 0.04 },
  ch4_eureka:          { p0: [-2.6, 1.4, 4.4], p1: [-1.8, 1.9, 3.6], l0: [-1.3, 1.6, 1.6], l1: [-1.3, 1.7, 1.6], fov0: 41, fov1: 37, roll: 0.0 },
  ch4_wash:            { p0: [1.8, 1.9, 5.2],  p1: [0.4, 2.0, 4.4], l0: [-0.4, 1.25, 1.55], l1: [-0.5, 1.3, 1.55], fov0: 43, fov1: 41, roll: 0.0 },
  ch4_mock:            { p0: [4.5, 1.5, 4.8],  p1: [3.6, 1.9, 3.9], l0: [2.3, 1.55, 1.4], l1: [2.4, 1.6, 1.4], fov0: 42, fov1: 39, roll: -0.06 },
  ch4_tragic:          { p0: [-1.0, 1.9, 5.2], p1: [-1.8, 2.6, 7.6], l0: [-1.3, 1.5, 1.6], l1: [-1.2, 1.4, 1.6], fov0: 42, fov1: 46, roll: 0.04 },

  // Chapter 5 — Lister, Carbolic Smell, Victoria, Autoclave & Love Story!
  ch5_card:            { p0: [-2.6, 3.0, 9.8], p1: [-2.6, 2.5, 8.2], l0: [-2.4, 1.8, -0.5], l1: [-2.4, 1.7, -0.3], fov0: 48, fov1: 45, roll: 0.0 },
  ch5_pasteur:         { p0: [-5.4, 2.0, 5.4], p1: [-4.0, 2.1, 4.6], l0: [-2.6, 1.65, 1.0], l1: [-2.8, 1.65, 1.1], fov0: 44, fov1: 42, roll: 0.0 },
  ch5_james:           { p0: [1.4, 1.6, 5.0],  p1: [0.4, 1.8, 4.2], l0: [-1.1, 1.2, 1.4], l1: [-1.1, 1.25, 1.4], fov0: 42, fov1: 39, roll: 0.0 },
  ch5_carbolic:        { p0: [-2.0, 1.6, 5.8], p1: [-2.2, 2.0, 4.6], l0: [-2.0, 1.5, 1.4], l1: [-2.0, 1.55, 1.4], fov0: 44, fov1: 41, roll: 0.0 },
  ch5_spray:           { p0: [-5.4, 2.1, 7.0], p1: [-3.8, 2.4, 5.8], l0: [-3.5, 1.9, 0.3], l1: [-3.1, 1.8, 0.5], fov0: 46, fov1: 43, roll: -0.04 },
  ch5_smell_twist:     { p0: [-4.2, 2.4, 6.2], p1: [-2.4, 2.0, 5.0], l0: [-3.0, 1.6, 0.9], l1: [-2.2, 1.6, 1.1], fov0: 44, fov1: 41, roll: 0.05 },
  ch5_chart_drop:      { p0: [-2.4, 4.1, 2.9], p1: [-2.4, 4.2, 1.8], l0: [-2.4, 4.4, -6.8], l1: [-2.4, 4.45, -6.8], fov0: 44, fov1: 41, roll: 0.0 },
  ch5_bergmann:        { p0: [4.2, 1.8, 6.2],  p1: [5.2, 2.1, 4.8], l0: [5.0, 1.45, 0.2], l1: [5.0, 1.5, 0.3], fov0: 45, fov1: 42, roll: 0.0 },
  ch5_gloves_story:    { p0: [10.0, 1.9, 6.4], p1: [11.0, 1.8, 5.2], l0: [10.5, 1.55, 1.2], l1: [10.5, 1.6, 1.2], fov0: 44, fov1: 41, roll: 0.0 },
  ch5_gloves_payoff:   { p0: [10.5, 2.2, 7.8], p1: [10.5, 2.0, 6.2], l0: [10.5, 1.75, 0.9], l1: [10.5, 1.7, 1.0], fov0: 45, fov1: 42, roll: 0.0 },

  // Chapter 6 — Modern OR, Speed Kicker, Liston Gag & Outro!
  ch6_card:            { p0: [0, 3.0, 9.8],    p1: [0.3, 2.5, 8.2], l0: [0, 1.7, -0.5], l1: [0, 1.65, -0.3], fov0: 48, fov1: 45, roll: 0.0 },
  ch6_modern:          { p0: [-1.8, 2.3, 6.6], p1: [1.8, 2.0, 5.8], l0: [-1.4, 2.0, -0.6], l1: [0.2, 1.65, 0.9], fov0: 46, fov1: 44, roll: 0.0 },
  ch6_speed_kicker:    { p0: [2.2, 2.1, 6.2],  p1: [0.8, 1.85, 5.2], l0: [0.3, 1.65, 0.9], l1: [0.4, 1.7, 0.9], fov0: 44, fov1: 41, roll: 0.04 },
  ch6_gag:             { p0: [0.8, 2.0, 7.6],  p1: [2.2, 1.8, 6.2], l0: [2.8, 1.6, 0.9], l1: [3.4, 1.65, 0.8], fov0: 45, fov1: 42, roll: -0.05 },
  ch6_cta:             { p0: [0.0, 2.5, 8.4],  p1: [0.0, 2.35, 7.8], l0: [0, 1.8, 0.2], l1: [0, 1.8, 0.2], fov0: 46, fov1: 45, roll: 0.0 },
};

function easeOutCubic(x) { return 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3); }
function easeInOut(x) { x = Math.max(0, Math.min(1, x)); return x < 0.5 ? 2 * x * x : 1 - Math.pow(-2 * x + 2, 2) / 2; }
function getActiveLine(t) {
  if (t < LINES[0].s - 0.12) return { line: LINES[0], idx: 0 };
  for (let i = 0; i < LINES.length; i++) {
    const l = LINES[i], nextS = i + 1 < LINES.length ? LINES[i + 1].s : DURATION + 1;
    if (t >= l.s - 0.12 && t < nextS - 0.12) return { line: l, idx: i };
  }
  return { line: LINES[LINES.length - 1], idx: LINES.length - 1 };
}
function getActiveChapter(t) {
  for (let i = CHAPTERS.length - 1; i >= 0; i--) if (t >= CHAPTERS[i].s) return CHAPTERS[i];
  return CHAPTERS[0];
}

// =========================================================================
// TRUE LIVE WORD-BY-WORD YELLOW KARAOKE CAPTIONS (exact Whisper timings!)
// =========================================================================
function drawKaraokeCard(card, t, yCenter, alpha = 1) {
  if (alpha <= 0.02 || !card || !card.words || !card.words.length) return;
  ctx.save(); ctx.globalAlpha = alpha;
  const baseFont = 52;
  ctx.font = `800 ${baseFont}px PoppinsBold, sans-serif`; ctx.textBaseline = 'middle';
  const words = card.words;
  const gap = 32;
  const widths = words.map(w => ctx.measureText(w.w).width);
  const totalW = widths.reduce((a, b) => a + b, 0) + gap * (words.length - 1);

  // Subtle dark pill behind phrase so readability is 100% crisp on EVERY scene
  const padX = 34, pillH = 88;
  ctx.fillStyle = 'rgba(8,12,20,0.62)';
  ctx.beginPath(); ctx.roundRect(W / 2 - totalW / 2 - padX, yCenter - pillH / 2, totalW + padX * 2, pillH, 20); ctx.fill();

  // Determine exact currently spoken word index!
  let activeIdx = -1;
  for (let i = 0; i < words.length; i++) {
    if (t >= words[i].s - 0.04 && t <= words[i].e + 0.09) { activeIdx = i; break; }
  }
  if (activeIdx === -1) {
    // Keep highlight on the latest word already started within this card (no flicker in micro-gaps!)
    for (let i = words.length - 1; i >= 0; i--) {
      if (t >= words[i].s - 0.04) { activeIdx = i; break; }
    }
  }

  let curX = W / 2 - totalW / 2;
  ctx.lineJoin = 'round';
  for (let i = 0; i < words.length; i++) {
    const w = words[i];
    const ww = widths[i];
    const cx = curX + ww / 2;
    const isActive = i === activeIdx;
    const isDone = activeIdx > i || t > w.e + 0.09;
    let sc = 1.0;
    if (isActive) {
      const pop = Math.min(1, Math.max(0, (t - (w.s - 0.04)) / 0.09));
      sc = 1.0 + 0.14 * Math.sin(pop * Math.PI * 0.5);
    }
    ctx.save();
    ctx.translate(cx, yCenter);
    ctx.scale(sc, sc);
    ctx.textAlign = 'center';
    ctx.lineWidth = isActive ? 13 : 10;
    ctx.strokeStyle = '#070a10';
    ctx.strokeText(w.w, 0, 0);
    if (isActive) {
      ctx.fillStyle = '#ffd84d';
    } else if (isDone) {
      ctx.fillStyle = '#ffffff';
    } else {
      ctx.fillStyle = 'rgba(255,255,255,0.68)';
    }
    ctx.fillText(w.w, 0, 0);
    ctx.restore();
    curX += ww + gap;
  }
  ctx.restore();
}

function drawChapterCard(ch, t) {
  const dt = t - ch.s; if (ch.id === 0 || dt < 0 || dt > 2.7) return;
  const enter = easeOutCubic(Math.min(1, dt / 0.36));
  const exit = dt > 2.15 ? Math.max(0, 1 - (dt - 2.15) / 0.55) : 1;
  ctx.save(); ctx.globalAlpha = enter * exit;
  const sc = 0.88 + 0.12 * enter;
  ctx.translate(W / 2, 128 - 22 * (1 - enter)); ctx.scale(sc, sc);
  ctx.fillStyle = 'rgba(10,15,24,0.92)'; ctx.strokeStyle = '#ffd84d'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(-360, -56, 720, 112, 22); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffd84d'; ctx.font = '800 22px PoppinsBold, sans-serif'; ctx.fillText(ch.tag, 0, -21);
  ctx.fillStyle = '#ffffff'; ctx.font = '800 36px PoppinsBold, sans-serif'; ctx.fillText(ch.title, 0, 23);
  ctx.restore();
}

function drawOutroOverlay(t, lineStart) {
  const p = easeOutCubic(Math.min(1, (t - lineStart) / 0.55));
  if (p <= 0.02) return;
  ctx.save(); ctx.globalAlpha = p;
  const pulse = 1.0 + 0.05 * Math.sin(t * 6.5);
  // Floating sleek end-screen header card (clear of ECG 72 BPM!)
  ctx.translate(W / 2 + 60, 185);
  ctx.fillStyle = 'rgba(10,15,24,0.90)'; ctx.strokeStyle = '#ffd84d'; ctx.lineWidth = 6;
  ctx.beginPath(); ctx.roundRect(-340, -78, 680, 156, 26); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'center';
  ctx.fillStyle = '#ffd84d'; ctx.font = '800 56px PoppinsBold, sans-serif'; ctx.fillText('WAIT, REALLY?', 0, -8);
  ctx.fillStyle = '#e2e8f0'; ctx.font = '700 24px PoppinsBold, sans-serif'; ctx.fillText('History gets even weirder next time!', 0, 44);
  ctx.restore();
  // Pulsing Subscribe pill
  ctx.save(); ctx.globalAlpha = p; ctx.translate(W / 2 + 60, 332); ctx.scale(pulse, pulse);
  ctx.fillStyle = '#dc2626'; ctx.strokeStyle = '#ffffff'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(-155, -34, 310, 68, 34); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = '#ffffff'; ctx.font = '800 30px PoppinsBold, sans-serif'; ctx.fillText('SUBSCRIBE', 0, 2);
  ctx.restore();
}

function springPop(mesh, t, start, baseScale = 1.0) {
  const dt = Math.max(0, t - start);
  const s = dt < 0.35 ? baseScale * (1 - Math.exp(-9 * dt) * Math.cos(14 * dt)) : baseScale;
  mesh.scale.setScalar(Math.max(0.01, s));
}

function updateScene(t) {
  const { line, idx } = getActiveLine(t);
  const ch = getActiveChapter(t);
  const zone = line.zone, ox = ZONE_X[zone], camTag = line.cam, fx = line.fx || 'none', spk = line.speaker || 'none';
  const lip = LIP_ENV[Math.min(LIP_ENV.length - 1, Math.floor(t * 30))] || 0;

  const at = ZONE_ATMO[zone];
  scene.environment = at.env === 'hosp' ? envHosp : envWarm;
  skyMesh.position.set(ox, 0, 0);
  skyMat.uniforms.uTop.value.set(at.top); skyMat.uniforms.uHor.value.set(at.hor);
  scene.fog.color.set(at.fog); scene.fog.density = at.fogD;
  sun.color.set(at.sunC); sun.intensity = at.sunI;
  sun.position.set(ox + at.sunOff[0], at.sunOff[1], at.sunOff[2]);
  sun.target.position.set(ox, 0, 0); sun.target.updateMatrixWorld();
  rim.color.set(at.rimC); rim.intensity = at.rimI;
  rim.position.set(ox - at.sunOff[0] * 0.9, 9, -11); rim.target.position.set(ox, 1.5, 0); rim.target.updateMatrixWorld();
  hemi.color.set(at.hSky); hemi.groundColor.set(at.hGnd); amb.intensity = at.ambI;

  for (const r of allRays) r.uniforms.uTime.value = t;
  for (const c of allClouds) c.position.x = c.userData.baseX + Math.sin(t * 0.08 * c.userData.spd) * 6;
  for (const pts of allDust) {
    const pos = pts.geometry.attributes.position.array, base = pts.userData.base, ph = pts.userData.phases;
    for (let i = 0; i < ph.length; i++) {
      pos[i * 3] = base[i * 3] + Math.sin(t * 0.55 + ph[i]) * 0.35;
      pos[i * 3 + 1] = base[i * 3 + 1] + Math.cos(t * 0.4 + ph[i]) * 0.25;
    }
    pts.geometry.attributes.position.needsUpdate = true;
  }

  if (zone === 0) {
    const z = zoneRefs[0];
    const blink = (Math.floor(t * 0.45 + idx * 0.3) !== Math.floor((t - 0.14) * 0.45 + idx * 0.3));
    z.wHand.rotation.z = -t * (camTag.includes('stopwatch') || camTag === 'cold_hook_slam' ? 4.2 : 1.4);
    z.watchGrp.rotation.z = Math.sin(t * 2.1) * 0.04;
    z.liston.update({ t, mood: camTag === 'cold_hook_slam' ? 'angry' : (['ch1_factcheck', 'ch1_liston_hero'].includes(camTag) ? 'grin' : (camTag === 'ch1_mesmer_fired' ? 'deadpan' : 'neutral')), talk: spk === 'liston' ? lip : 0, raiseBlade: ['cold_hook_slam', 'cold_liston_rise', 'ch1_legend_3'].includes(camTag), wave: camTag === 'ch1_twist_mesmer' ? -1 : 0, blink });
    z.patient.update({ t, mood: camTag === 'ch1_whiskey_twist' ? 'dazed' : 'shock', lying: true });
    z.assist.update({ t: t + 0.4, mood: camTag === 'ch1_legend_2' ? 'shock' : (camTag === 'ch1_whiskey_twist' ? 'grin' : 'neutral'), wave: camTag === 'ch1_legend_2' ? 1 : 0, blink });
    z.bYear.mesh.visible = ch.id === 0 || camTag === 'ch1_card';
    if (z.bYear.mesh.visible) springPop(z.bYear.mesh, t, ch.s);
    z.bStat.mesh.visible = ['ch1_stopwatch', 'ch1_liston_hero'].includes(camTag);
    if (z.bStat.mesh.visible) springPop(z.bStat.mesh, t, line.s);
    z.bMyth.mesh.visible = camTag.startsWith('ch1_legend') || camTag === 'ch1_factcheck';
    if (z.bMyth.mesh.visible) {
      z.bMyth.setText(camTag === 'ch1_factcheck' ? 'ZERO PROOF!' : '300% MORTALITY?');
      springPop(z.bMyth.mesh, t, line.s);
    }
    z.bTwist.mesh.visible = ['ch1_twist_mesmer', 'ch1_whiskey_twist'].includes(camTag);
    if (z.bTwist.mesh.visible) {
      z.bTwist.setText(camTag === 'ch1_twist_mesmer' ? 'TWIST #2: HYPNOSIS?' : 'WHISKEY = WORSE!');
      springPop(z.bTwist.mesh, t, line.s);
    }
    for (const s of z.spectators) {
      s.sp.update({ t: t + s.phase, mood: camTag === 'ch1_legend_3' ? 'shock' : (camTag === 'ch1_mesmer_fired' ? 'angry' : 'neutral'), wave: (['cold_hook_slam', 'cold_crowd_low'].includes(camTag) && Math.sin(s.phase) > 0) ? 1 : 0 });
    }
  }
  if (zone === 1) {
    const z = zoneRefs[1];
    z.dirtyDoc.update({ t, mood: camTag === 'ch2_badge' ? 'grin' : (camTag === 'ch2_sponge_twist' ? 'shock' : 'neutral'), talk: spk === 'dirty_doc' ? lip : 0, wave: camTag === 'ch2_badge' ? 1 : 0 });
    z.sickPat.update({ t, mood: 'sad', lying: true });
    for (const gm of z.germs) {
      gm.position.y = gm.userData.by + Math.sin(t * 2.2 + gm.userData.p) * 0.22;
      gm.position.x = gm.userData.bx + Math.cos(t * 1.4 + gm.userData.p) * 0.18;
    }
    z.chart.draw(camTag === 'ch2_chart' ? Math.min(1, (t - line.s) / 1.8) : 1, 45);
  }
  if (zone === 2) {
    const z = zoneRefs[2]; const isWells = camTag.startsWith('ch3_wells');
    z.wells.mesh.visible = isWells; z.morton.mesh.visible = !isWells; z.etherStand.visible = !isWells;
    z.bHumbug.mesh.visible = camTag === 'ch3_wells_fail';
    if (z.bHumbug.mesh.visible) springPop(z.bHumbug.mesh, t, line.s);
    z.bNoHumbug.mesh.visible = ['ch3_humbug_flip', 'ch3_liston_quote'].includes(camTag);
    if (z.bNoHumbug.mesh.visible) springPop(z.bNoHumbug.mesh, t, line.s);
    z.wells.update({ t, mood: camTag === 'ch3_wells_twist' ? 'sad' : (camTag === 'ch3_wells_fail' ? 'shock' : 'neutral'), talk: spk === 'wells' ? lip : 0, wave: camTag === 'ch3_wells_fail' ? -1 : 0 });
    z.morton.update({ t, mood: camTag === 'ch3_pain_refusal' ? 'deadpan' : 'happy', talk: spk === 'morton' ? lip : 0 });
    z.warren.update({ t: t + 0.3, mood: camTag === 'ch3_humbug_flip' ? 'happy' : (camTag === 'ch3_pain_refusal' ? 'angry' : 'neutral'), talk: spk === 'warren' ? lip : 0, wave: camTag === 'ch3_humbug_flip' ? 1 : 0 });
    z.abbott.update({ t, mood: isWells ? 'shock' : 'sleepy', lying: true });
    for (const s of z.spectators) s.sp.update({ t: t + s.phase, mood: camTag === 'ch3_wells_fail' ? 'angry' : 'neutral', wave: (camTag === 'ch3_humbug_flip' && Math.sin(s.phase) > 0) ? 1 : 0 });
    for (const vp of z.vapors) {
      vp.visible = !isWells;
      const ph = (t * 0.65 + vp.userData.i * 0.14) % 1;
      vp.position.set(-1.35 + ph * 0.55 + Math.sin(ph * 5 + vp.userData.i) * 0.16, 1.82 + ph * 1.15, 1.15 - ph * 0.45);
      vp.scale.setScalar(0.55 + ph * 0.85);
      vp.material.opacity = Math.sin(ph * Math.PI) * 0.34;
    }
  }
  if (zone === 3) {
    const z = zoneRefs[3];
    z.fire.scale.set(1 + Math.sin(t * 14) * 0.08, 1 + Math.cos(t * 17) * 0.14, 1);
    z.fireLight.intensity = 4.2 + Math.sin(t * 11) * 0.7;
    const slumped = camTag === 'ch3_simpson_passout'
      ? easeInOut(Math.min(1, Math.max(0, (t - line.s - 0.5) / 1.15)))
      : (camTag === 'ch3_twist' ? 1.0 : 0.0);
    for (const d of [z.simp, z.col1, z.col2]) {
      d.piv.rotation.x = -slumped * (Math.PI / 2 - 0.05);
      d.piv.rotation.z = slumped * 0.12;
      d.piv.position.y = 0.05;
      d.ch.mesh.rotation.set(0, 0, 0);
    }
    z.bSign.setText(camTag === 'ch3_victoria_twist' ? '1853: QUEEN VICTORIA!' : '52 QUEEN ST · 1847');
    z.simp.ch.update({ t, mood: slumped > 0.45 ? 'sleepy' : (camTag === 'ch3_victoria_twist' ? 'grin' : 'smug'), talk: spk === 'simpson' ? lip * (1 - slumped) : 0, wave: camTag === 'ch3_victoria_twist' ? 1 : 0 });
    z.col1.ch.update({ t: t + 0.5, mood: slumped > 0.45 ? 'sleepy' : 'deadpan' });
    z.col2.ch.update({ t: t + 1.1, mood: slumped > 0.45 ? 'sleepy' : 'happy' });
    z.fxz.mesh.visible = slumped > 0.65 && camTag === 'ch3_simpson_passout';
    if (z.fxz.mesh.visible) z.fxz.draw(t);
    z.fxs.mesh.visible = slumped > 0.65 && camTag === 'ch3_simpson_passout';
    if (z.fxs.mesh.visible) z.fxs.draw(t);
    const showTwist = camTag === 'ch3_twist';
    for (const gm of z.germs) { gm.visible = showTwist; if (showTwist) gm.position.y = gm.userData.by + Math.sin(t * 2.5 + gm.userData.p) * 0.25; }
  }
  if (zone === 4) {
    const z = zoneRefs[4];
    z.sem.update({ t, mood: camTag === 'ch4_tragic' ? 'sad' : (['ch4_wash', 'ch4_eureka'].includes(camTag) ? 'happy' : 'neutral'), scrub: camTag === 'ch4_wash', talk: spk === 'semmelweis' ? lip : 0 });
    z.midw.update({ t, mood: 'happy' });
    z.mock1.update({ t, mood: camTag === 'ch4_mock' ? 'angry' : 'neutral', talk: spk === 'mock_doctor' ? lip : 0, wave: camTag === 'ch4_mock' ? 1 : 0 });
    z.mock2.update({ t: t + 0.6, mood: 'neutral' });
    const drop = camTag === 'ch4_wash' ? Math.min(1, (t - line.s) / 2.2) : (['ch4_mock', 'ch4_tragic'].includes(camTag) ? 1 : 0);
    z.chart.draw(1, 11.4 - 10.1 * drop);
    for (const b of z.bubbles) {
      const ph = (t * 1.1 + b.userData.i * 0.25) % 1;
      b.position.set(0.45 + Math.sin(b.userData.i * 2.3) * 0.32, 1.22 + ph * 0.38, 1.55 + Math.cos(b.userData.i * 1.9) * 0.24);
      b.scale.setScalar(0.50 + (1 - ph) * 0.32);
      b.visible = camTag === 'ch4_wash';
    }
    if (camTag === 'ch4_tragic') { skyMat.uniforms.uTop.value.set('#1f2c48'); skyMat.uniforms.uHor.value.set('#4c5c75'); sun.intensity = 1.65; }
  }
  if (zone === 5) {
    const z = zoneRefs[5]; const isGloves = camTag.includes('gloves'), isBerg = camTag === 'ch5_bergmann';
    z.lister.update({ t, mood: camTag === 'ch5_smell_twist' ? 'deadpan' : 'happy', talk: spk === 'lister' ? lip : 0 });
    z.james.update({ t: t + 0.4, mood: 'happy', wave: camTag === 'ch5_carbolic' ? 1 : 0 });
    z.bergmann.update({ t: t + 0.2, mood: 'happy', talk: spk === 'bergmann' ? lip : 0 });
    z.halsted.update({ t, mood: 'happy', talk: spk === 'halsted' ? lip : 0, wave: isGloves ? 1 : 0 });
    z.caroline.update({ t, mood: camTag === 'ch5_gloves_story' ? 'sad' : 'happy' });
    const drop = camTag === 'ch5_chart_drop' ? Math.min(1, (t - line.s) / 2.0) : (isGloves || isBerg ? 1 : 0);
    z.chart.draw(1, 45.7 - 30.7 * drop);
    z.gauge.draw(0.55 + 0.18 * Math.sin(t * 2.2));
    z.wheel.rotation.y = t * 0.45;
    for (const p of z.mistPuffs) {
      const ph = (t * 0.58 + p.userData.i * 0.11) % 1;
      p.position.set(-6.05 - ph * 1.9 + Math.sin(ph * 4) * 0.2, 2.15 + ph * 2.3, -0.15 - ph * 0.6);
      p.scale.setScalar(0.85 + ph * 1.8);
      p.material.opacity = Math.sin(ph * Math.PI) * 0.28;
      p.visible = !isGloves && !isBerg;
    }
  }
  if (zone === 6) {
    const z = zoneRefs[6];
    z.ecg.draw(t);
    z.pat.update({ t, mood: 'happy' });
    z.doc.update({ t: t + 0.3, mood: 'happy', talk: spk === 'modern_doc' ? lip : 0, wave: camTag === 'ch6_cta' ? 1 : 0 });
    const showGag = camTag === 'ch6_gag';
    z.gagListon.mesh.visible = showGag;
    if (showGag) {
      const wp = easeOutCubic(Math.min(1, (t - line.s) / 2.2));
      z.gagListon.mesh.position.x = 6.2 - wp * 2.4;
      z.gagListon.update({ t, mood: 'grin', talk: spk === 'liston' ? lip : 0, walk: wp < 0.94, raiseBlade: wp >= 0.94 });
    }
    z.bGlow.mesh.visible = camTag !== 'ch6_cta';
    z.bGlow.setText(camTag === 'ch6_speed_kicker' ? 'SPEED STILL SAVES!' : '1800  →  TODAY');
    z.foliage.rotation.y = Math.sin(t * 0.9) * 0.08;
  }

  // Smooth CONTINUOUS camera glide per beat (ZERO mid-word snap cuts!) + Dutch-angle tilt!
  const sh = SHOTS[camTag] || SHOTS.ch1_card;
  const beatDur = Math.max(0.8, line.e - line.s);
  const eT = easeInOut(Math.max(0, Math.min(1, (t - line.s) / beatDur)));

  let sx = 0, sy = 0;
  if (fx === 'flash_shake') {
    const dt = t - line.s;
    if (dt >= 0 && dt < 0.40) {
      const k = 1 - dt / 0.40;
      sx = Math.sin(dt * 92) * 0.20 * k;
      sy = Math.cos(dt * 108) * 0.14 * k;
    }
  }
  const px = sh.p0[0] + (sh.p1[0] - sh.p0[0]) * eT + sx;
  const py = sh.p0[1] + (sh.p1[1] - sh.p0[1]) * eT + Math.sin(t * 1.1) * 0.04 + sy;
  const pz = sh.p0[2] + (sh.p1[2] - sh.p0[2]) * eT;
  const lx = sh.l0[0] + (sh.l1[0] - sh.l0[0]) * eT;
  const ly = sh.l0[1] + (sh.l1[1] - sh.l0[1]) * eT;
  const lz = sh.l0[2] + (sh.l1[2] - sh.l0[2]) * eT;

  camera.fov = sh.fov0 + (sh.fov1 - sh.fov0) * eT;
  camera.updateProjectionMatrix();
  camera.position.set(ox + px, py, pz);
  camera.lookAt(ox + lx, ly, lz);
  if (sh.roll) camera.rotation.z += sh.roll * Math.sin(eT * Math.PI * 0.85 + 0.15);

  // Keep ALL standing inked bean-head sprites 100% upright facing camera ("seedha" from side views!)
  for (const bm of billboards) {
    if (!bm.visible) continue;
    bm.lookAt(camera.position.x, bm.position.y, camera.position.z);
  }

  composer.render();

  // Transition effects: chapter whip-pan blur & impact flash!
  let whip = 0;
  for (const c of CHAPTERS) if (c.id > 0) { const d = Math.abs(t - c.s); if (d < 0.24) whip = Math.max(whip, 1 - d / 0.24); }
  let flash = 0;
  if (fx === 'flash' || fx === 'flash_shake') {
    const dt = t - line.s;
    if (dt >= 0 && dt < 0.22) flash = (1 - dt / 0.22) * (fx === 'flash_shake' ? 0.55 : 0.30);
  }

  ctx.save(); ctx.clearRect(0, 0, W, H);
  ctx.drawImage(glCanvas, 0, 0, W, H);
  if (whip > 0.05) {
    ctx.globalAlpha = 0.30 * whip;
    ctx.drawImage(glCanvas, -whip * 68, 0, W, H);
    ctx.drawImage(glCanvas, whip * 68, 0, W, H);
    ctx.globalAlpha = 1;
  }
  if (flash > 0.01) {
    ctx.fillStyle = `rgba(255,250,230,${flash})`;
    ctx.fillRect(0, 0, W, H);
  }

  // Subtle cinematic vignette
  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.38, W / 2, H / 2, H * 0.90);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(4,6,12,0.40)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H);

  // Subtle cinema letterbox bars during tension beats (Cold Open + Semmelweis Tragedy)
  const lbTarget = fx === 'letterbox' ? 68 : 0;
  if (lbTarget > 0) {
    ctx.fillStyle = '#05070b';
    ctx.fillRect(0, 0, W, lbTarget);
    ctx.fillRect(0, H - lbTarget, W, lbTarget);
  }

  drawChapterCard(ch, t);

  // Watermark top-right
  ctx.save(); ctx.globalAlpha = 0.55; ctx.font = '800 22px PoppinsBold, sans-serif'; ctx.textAlign = 'right';
  ctx.fillStyle = '#ffffff'; ctx.fillText('WAIT, REALLY?', W - 44, 46); ctx.restore();

  // Animated end-screen during final CTA beat!
  if (camTag === 'ch6_cta') drawOutroOverlay(t, line.s);

  // LIVE word-by-word yellow karaoke caption!
  for (const card of CAPS) {
    if (t >= card.s - 0.06 && t <= card.e + 0.14) {
      const a = Math.min(Math.min(1, (t - (card.s - 0.06)) / 0.10), Math.min(1, ((card.e + 0.14) - t) / 0.12));
      drawKaraokeCard(card, t, H - 104, a);
      break;
    }
  }

  // Thin gold bottom progress bar
  ctx.fillStyle = 'rgba(255,255,255,0.14)'; ctx.fillRect(0, H - 6, W, 6);
  ctx.fillStyle = '#ffd84d'; ctx.fillRect(0, H - 6, W * Math.min(1, t / Math.max(1, DURATION)), 6);

  ctx.restore();
}

async function boot() {
  try {
    await document.fonts.load('800 52px PoppinsBold');
    renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    renderer.setSize(W, H, false); renderer.setPixelRatio(1);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.90;

    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    window.glRenderer = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);

    scene = new THREE.Scene(); scene.fog = new THREE.FogExp2('#3a291f', 0.008);
    camera = new THREE.PerspectiveCamera(48, W / H, 0.2, 420);

    const [hw, hh] = await Promise.all([
      loadHDRIEnv(renderer, './assets/hdri/warm_studio_1k.hdr'),
      loadHDRIEnv(renderer, './assets/hdri/hospital_1k.hdr'),
    ]);
    envWarm = hw; envHosp = hh; scene.environment = envWarm;

    M.planks = loadPBRSet('planks', 6, 5, { normalScale: 1.35, roughness: 0.95 });
    M.planksDark = loadPBRSet('planks', 6, 5, { color: '#9c7f67', normalScale: 1.35, roughness: 0.95 });
    M.darkWood = loadPBRSet('dark_wood', 3, 2, { normalScale: 1.25, roughness: 0.85 });
    M.brick = loadPBRSet('brick', 5, 3, { normalScale: 1.6, roughness: 1.0 });
    M.plasterDark = loadPBRSet('plaster', 4, 2, { color: '#a68c74', normalScale: 1.15, roughness: 1.0 });
    M.plasterLight = loadPBRSet('plaster', 4, 2, { color: '#efeae0', normalScale: 0.85, roughness: 0.95 });
    M.plasterTeal = loadPBRSet('plaster', 4, 2, { color: '#467480', normalScale: 1.05, roughness: 0.95 });
    M.plasterCream = loadPBRSet('plaster', 4, 2, { color: '#ede3ce', normalScale: 0.9, roughness: 0.95 });
    M.marble = loadPBRSet('marble', 6, 5, { normalScale: 0.5, roughness: 0.35, envMapIntensity: 0.45 });
    M.checkTile = loadPBRSet('check_tile', 6, 5, { normalScale: 0.9, roughness: 0.55, envMapIntensity: 0.35 });
    M.linen = new THREE.MeshStandardMaterial({ color: '#ece9e1', roughness: 0.90 });
    M.linenWarm = new THREE.MeshStandardMaterial({ color: '#cbbda8', roughness: 0.92 });
    M.iron = new THREE.MeshPhysicalMaterial({ color: '#333d4a', roughness: 0.26, metalness: 0.92, clearcoat: 0.5, envMapIntensity: 1.5 });
    M.steel = new THREE.MeshPhysicalMaterial({ color: '#e6eef7', roughness: 0.10, metalness: 0.96, clearcoat: 1.0, envMapIntensity: 1.9 });
    M.brass = new THREE.MeshPhysicalMaterial({ color: '#eab63e', roughness: 0.18, metalness: 0.94, clearcoat: 0.85, envMapIntensity: 1.7 });
    M.glassEther = new THREE.MeshPhysicalMaterial({ color: '#7be7ff', roughness: 0.04, metalness: 0.12, transparent: true, opacity: 0.58, clearcoat: 1.0, envMapIntensity: 2.0, emissive: '#38bdf8', emissiveIntensity: 0.20 });
    // CRITICAL FIX: Wait for ALL 18 Poly Haven PBR JPG textures to finish decoding BEFORE setting window.ready!
    await waitAllTextures();

    sun = new THREE.DirectionalLight('#ffe0ad', 3.4);
    sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
    sun.shadow.camera.near = 1; sun.shadow.camera.far = 48;
    sun.shadow.camera.left = -15; sun.shadow.camera.right = 15;
    sun.shadow.camera.top = 14; sun.shadow.camera.bottom = -14;
    sun.shadow.bias = -0.0005; sun.shadow.normalBias = 0.025; sun.shadow.radius = 2.8;
    scene.add(sun); scene.add(sun.target);

    rim = new THREE.DirectionalLight('#7bb4ff', 1.55); scene.add(rim); scene.add(rim.target);
    hemi = new THREE.HemisphereLight('#8fa9cc', '#6b472d', 0.85); scene.add(hemi);
    amb = new THREE.AmbientLight('#ffffff', 0.34); scene.add(amb);

    makeSkyDome();
    buildZone0(); buildZone1(); buildZone2(); buildZone3(); buildZone4(); buildZone5(); buildZone6();

    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), 0.10, 0.28, 1.18));
    composer.addPass(new OutputPass());

    window.renderFrame = (f) => { updateScene(Math.min(DURATION, f / FPS)); };
    // Pre-compile shaders & warm up WebGL framebuffer + image decode before any worker captures frame 0!
    renderer.compile(scene, camera);
    window.renderFrame(0);
    await new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r)));
    window.TOTAL_FRAMES = TOTAL_FRAMES;
    window.ready = true;
  } catch (e) {
    console.error(e);
    window.err = true;
    window.errMsg = String(e && e.stack ? e.stack : e);
  }
}

boot();
