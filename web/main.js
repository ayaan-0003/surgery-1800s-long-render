// MASTER CINEMA 3D ENGINE — "What It Was Really Like to Have Surgery in the 1800s"
// Real Rigged GLB Humans (Xbot + Michelle Mixamo) | Real Poly Haven 1K PBR Maps & HDRIs | Three.js EffectComposer UnrealBloomPass
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { FPS, W, H, TOTAL_FRAMES, DURATION, CHAPTERS, LINES, CAPS, LIP_ENV } from './timings.js';
import { loadPBRSet, loadHDRIEnv, makeContactAOTex, makeSoftParticleTex } from './pbr.js';
import { makeCharacter, makeBadge, makeChartBoard, makeGerm, makeFxZ, makeFxStars } from './sprites.js';

const billboards = [];
function makeHuman(role, lying = false) {
  const ch = makeCharacter(role, 2.25);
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
  { env: 'warm', top: '#1e2c44', hor: '#8f6440', fog: '#3a291f', fogD: 0.005, sunC: '#ffe0ad', sunI: 2.6, rimC: '#7bb4ff', rimI: 1.25, hSky: '#8fa9cc', hGnd: '#6b472d', ambI: 0.24, sunOff: [9, 13, 9] },
  { env: 'warm', top: '#2b1d22', hor: '#6e4535', fog: '#36221c', fogD: 0.006, sunC: '#ffc18c', sunI: 2.2, rimC: '#9cc5e8', rimI: 1.05, hSky: '#7d6b75', hGnd: '#4a3126', ambI: 0.22, sunOff: [-8, 12, 8] },
  { env: 'hosp', top: '#3a86e0', hor: '#eaf3fc', fog: '#ccdceb', fogD: 0.003, sunC: '#fff8e8', sunI: 2.5, rimC: '#ffdca8', rimI: 1.05, hSky: '#b7dafc', hGnd: '#9c8366', ambI: 0.24, sunOff: [7, 15, 8] },
  { env: 'warm', top: '#202647', hor: '#754d60', fog: '#322230', fogD: 0.005, sunC: '#ffd59a', sunI: 2.3, rimC: '#c29eff', rimI: 1.20, hSky: '#8492c7', hGnd: '#593d2e', ambI: 0.22, sunOff: [6, 11, 8] },
  { env: 'hosp', top: '#4a90d6', hor: '#f2ead4', fog: '#d9d1bc', fogD: 0.002, sunC: '#fff7de', sunI: 2.2, rimC: '#a8dcff', rimI: 0.90, hSky: '#c4e0f7', hGnd: '#b5a282', ambI: 0.22, sunOff: [-7, 14, 9] },
  { env: 'hosp', top: '#3b85cc', hor: '#def2f7', fog: '#c7dfe6', fogD: 0.002, sunC: '#fff9e6', sunI: 2.3, rimC: '#ffe18c', rimI: 0.95, hSky: '#b5e2f5', hGnd: '#807059', ambI: 0.22, sunOff: [10, 15, 9] },
  { env: 'hosp', top: '#1f7be8', hor: '#c8ecff', fog: '#cfeaff', fogD: 0.0015, sunC: '#ffffff', sunI: 2.3, rimC: '#90e0ff', rimI: 0.95, hSky: '#cbeaff', hGnd: '#b3cde0', ambI: 0.26, sunOff: [8, 16, 10] },
];

const contactTex = makeContactAOTex();
const dustTex = makeSoftParticleTex('#fff7d6');
const allClouds = [];
const allDust = [];
const allRays = [];
const zoneRefs = {};
const M = {}; // shared real Poly Haven PBR materials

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

function addDustMotes(parent, spreadX = 14, minY = 0.7, maxY = 5.8, spreadZ = 9, count = 75, col = '#ffe9b8') {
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
    map: dustTex, color: col, size: 0.14, transparent: true, opacity: 0.65,
    depthWrite: false, blending: THREE.AdditiveBlending,
  }));
  pts.userData = { base: pos.slice(), phases: ph };
  parent.add(pts); allDust.push(pts);
}

function addLamp(parent, x, y, z, color = '#ffcf7a', intensity = 3.2) {
  cyl(parent, 0.035, 0.035, 0.85, 8, M.brass, x, y + 0.42, z, false);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.16, 14, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(color).multiplyScalar(1.8) }));
  bulb.position.set(x, y, z); parent.add(bulb);
  const pl = new THREE.PointLight(color, intensity, 18, 1.6);
  pl.position.set(x, y - 0.12, z); parent.add(pl);
}

function addOpTable(parent, x, z) {
  box(parent, 3.1, 0.15, 1.15, M.darkWood, x, 0.88, z);
  for (const lx of [-1.3, 1.3]) for (const lz of [-0.44, 0.44]) box(parent, 0.14, 0.88, 0.14, M.darkWood, x + lx, 0.44, z + lz);
  box(parent, 2.85, 0.10, 1.02, M.linen, x, 1.0, z);
  box(parent, 0.50, 0.14, 0.78, M.linen, x - 1.05, 1.11, z);
  for (const sx of [-0.62, 0.62]) box(parent, 0.10, 0.04, 1.10, M.iron, x + sx, 1.06, z);
  addContactAO(parent, x, z, 3.8, 1.9, 0.65);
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
  const cMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.92, emissive: '#e8f4ff', emissiveIntensity: 0.25 });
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
// BUILD ALL 7 PHOTOGRAPHIC PBR 3D WORLDS WITH REAL MIXAMO HUMAN CAST!
// =========================================================================

function buildZone0() {
  const ox = ZONE_X[0]; const g = new THREE.Group(); g.position.set(ox, 0, 0); scene.add(g);
  box(g, 42, 0.2, 32, M.planks, 0, -0.1, 0, false, true);
  box(g, 42, 14, 0.5, M.plasterDark, 0, 7, -11, false, true);
  box(g, 0.5, 14, 32, M.plasterDark, -20, 7, 0, false, true);
  box(g, 0.5, 14, 32, M.plasterDark, 20, 7, 0, false, true);
  addVolumetricShaft(g, -0.4, 5.2, 0.2, 1.9, 4.6, 11.5, '#ffe8b8', 0.13, 0.16);
  addDustMotes(g, 13, 0.7, 6.2, 8, 85, '#ffe4a8');

  const spectators = [];
  for (let row = 0; row < 3; row++) {
    const rad = 6.2 + row * 1.9, h = 0.85 + row * 1.05;
    for (let i = -4; i <= 4; i++) {
      const a = (i / 5.4) * (Math.PI * 0.62);
      const bx = Math.sin(a) * rad, bz = -Math.cos(a) * rad - 0.5;
      box(g, 1.9, h, 1.35, M.darkWood, bx, h / 2, bz);
      if (Math.abs(i) <= 3 || row === 0) {
        const sp = makeHuman((i + row) % 2 ? 'spectator' : 'spectator2');
        sp.mesh.position.set(bx, h - 0.02, bz + 0.15);
        sp.mesh.lookAt(0, h - 0.02, 0.5);
        g.add(sp.mesh); spectators.push({ sp, phase: i * 0.8 + row * 1.4 });
      }
    }
  }
  addLamp(g, -6, 4.6, -4.5, '#ffbe6b', 3.4);
  addLamp(g, 6, 4.6, -4.5, '#ffbe6b', 3.4);
  addLamp(g, 0, 6.5, 1.2, '#ffe0a3', 3.8);

  addOpTable(g, 0, 0.3);
  box(g, 1.4, 0.82, 0.85, M.darkWood, 2.9, 0.41, 0.9);
  box(g, 0.78, 0.03, 0.14, M.steel, 2.8, 0.85, 0.9);
  addContactAO(g, 2.9, 0.9, 2.0, 1.4, 0.55);

  const liston = makeHuman('liston');
  liston.mesh.position.set(-1.35, 0, 1.30); liston.mesh.rotation.y = 0.65; g.add(liston.mesh);
  addContactAO(g, -1.35, 1.30, 1.3, 1.0);

  const patient = makeHuman('patient_awake', true);
  patient.mesh.position.set(-0.78, 1.18, 0.30); patient.mesh.rotation.set(-Math.PI / 2, 0, -Math.PI / 2); g.add(patient.mesh);

  const assist = makeHuman('assistant');
  assist.mesh.position.set(1.75, 0, 0.70); assist.mesh.rotation.y = -0.75; g.add(assist.mesh);
  addContactAO(g, 1.75, 0.70, 1.2, 0.9);

  const bYear = makeBadge('LONDON · 1841', '#141923', '#ffd84d', '#ffd84d', 2.8);
  bYear.mesh.position.set(0, 3.85, -2.2); g.add(bYear.mesh);
  const bStat = makeBadge('< 30 SEC!', '#8a1c1c', '#fff6d6', '#ffd84d', 2.5);
  bStat.mesh.position.set(3.2, 2.8, 0.2); bStat.mesh.visible = false; g.add(bStat.mesh);
  const bMyth = makeBadge('300% MORTALITY?', '#141923', '#ff6454', '#ff6454', 3.1);
  bMyth.mesh.position.set(0, 3.30, 0.6); bMyth.mesh.visible = false; g.add(bMyth.mesh);

  const watchGrp = new THREE.Group(); watchGrp.position.set(-3.3, 2.25, 0.5);
  cyl(watchGrp, 0.62, 0.62, 0.14, 28, M.brass, 0, 0, 0).rotation.x = Math.PI / 2;
  cyl(watchGrp, 0.52, 0.52, 0.16, 28, new THREE.MeshStandardMaterial({ color: '#fffdf2', roughness: 0.32 }), 0, 0, 0).rotation.x = Math.PI / 2;
  for (let h = 0; h < 12; h++) {
    const a = (h / 12) * Math.PI * 2;
    box(watchGrp, 0.035, h % 3 === 0 ? 0.11 : 0.06, 0.04, M.iron, Math.sin(a) * 0.41, Math.cos(a) * 0.41, 0.09).rotation.z = -a;
  }
  const wHand = box(watchGrp, 0.045, 0.38, 0.05, new THREE.MeshStandardMaterial({ color: '#b91c1c', roughness: 0.3 }), 0, 0.15, 0.11);
  g.add(watchGrp);

  zoneRefs[0] = { liston, patient, assist, spectators, bYear, bStat, bMyth, watchGrp, wHand };
}

function buildZone1() {
  const ox = ZONE_X[1]; const g = new THREE.Group(); g.position.set(ox, 0, 0); scene.add(g);
  box(g, 42, 0.2, 32, M.planksDark, 0, -0.1, 0, false, true);
  box(g, 42, 12, 0.5, M.brick, 0, 6, -10, false, true);
  box(g, 0.5, 12, 32, M.brick, -20, 6, 0, false, true);
  box(g, 0.5, 12, 32, M.brick, 20, 6, 0, false, true);
  addVolumetricShaft(g, -2.5, 4.8, -1.5, 1.6, 4.0, 10.5, '#ffcca0', 0.10, -0.18);
  addDustMotes(g, 14, 0.8, 5.5, 9, 65, '#c2ffa8');

  for (const bx of [-6.0, 0.0, 6.0]) {
    box(g, 2.2, 0.72, 3.2, M.darkWood, bx, 0.36, -3.5);
    box(g, 2.0, 0.24, 2.9, M.linenWarm, bx, 0.82, -3.5);
    box(g, 2.2, 1.35, 0.18, M.darkWood, bx, 0.72, -5.05);
    addContactAO(g, bx, -3.5, 2.8, 3.9, 0.65);
  }
  addLamp(g, -4, 4.4, -2.0, '#ffaa66', 3.0);
  addLamp(g, 4, 4.4, -2.0, '#ffaa66', 3.0);

  cyl(g, 0.06, 0.08, 2.7, 10, M.darkWood, -3.6, 1.35, 0.8);
  box(g, 1.0, 1.35, 0.22, new THREE.MeshStandardMaterial({ color: '#1b1815', roughness: 0.92 }), -3.6, 1.9, 0.8);
  box(g, 0.45, 0.32, 0.24, new THREE.MeshStandardMaterial({ color: '#7f1d1d', roughness: 0.85 }), -3.4, 1.72, 0.82);

  const dirtyDoc = makeHuman('dirty_doctor');
  dirtyDoc.mesh.position.set(-0.7, 0, 1.35); dirtyDoc.mesh.rotation.y = 0.40; g.add(dirtyDoc.mesh);
  addContactAO(g, -0.7, 1.35, 1.3, 1.0);

  const sickPat = makeHuman('patient_awake', true);
  sickPat.mesh.position.set(6.0, 1.05, -2.35); sickPat.mesh.rotation.set(-Math.PI / 2, 0, 0); g.add(sickPat.mesh);

  const germs = [];
  const germCoords = [[-5.6, 2.5, -1.0], [-4.8, 3.9, -2.4], [-2.0, 2.8, 0.4], [5.5, 2.2, -1.4], [6.8, 3.6, -2.2], [-6.8, 3.3, -2.8], [7.2, 2.9, 0.5], [-1.5, 4.6, -1.2]];
  germCoords.forEach(([gx, gy, gz], i) => {
    const gm = makeGerm(0.54 + (i % 2) * 0.14);
    gm.position.set(gx, gy, gz); gm.userData = { bx: gx, by: gy, bz: gz, p: i * 1.3 };
    g.add(gm); germs.push(gm);
  });

  const chart = makeChartBoard('1800s WARD MORTALITY', 'SURVIVED', 55, '#3b82f6', 'DIED (SEPSIS)', 45, '#ef4444', 5.8);
  chart.mesh.position.set(2.4, 4.2, -7.2); g.add(chart.mesh);
  zoneRefs[1] = { dirtyDoc, sickPat, germs, chart };
}

function buildZone2() {
  const ox = ZONE_X[2]; const g = new THREE.Group(); g.position.set(ox, 0, 0); scene.add(g);
  box(g, 42, 0.2, 32, M.checkTile, 0, -0.1, 0, false, true);
  box(g, 42, 12, 0.5, M.plasterLight, 0, 6, -11, false, true);
  box(g, 0.5, 12, 32, M.plasterLight, -20, 6, 0, false, true);
  box(g, 0.5, 12, 32, M.plasterLight, 20, 6, 0, false, true);
  addVolumetricShaft(g, 0, 5.2, 0.2, 2.2, 5.2, 11.5, '#e8f7ff', 0.12, 0.12);
  addDustMotes(g, 14, 0.9, 6.2, 9, 65, '#d6f7ff');

  const spectators = [];
  for (let row = 0; row < 2; row++) {
    const h = 0.85 + row * 0.95;
    for (let i = -3; i <= 3; i++) {
      const a = (i / 5.2) * (Math.PI * 0.56);
      const bx = Math.sin(a) * (7.2 + row * 1.8), bz = -Math.cos(a) * (7.2 + row * 1.8) - 0.5;
      box(g, 2.0, h, 1.3, M.marble, bx, h / 2, bz);
      const sp = makeHuman((i + row) % 2 ? 'spectator' : 'spectator2');
      sp.mesh.position.set(bx, h - 0.02, bz + 0.12); sp.mesh.lookAt(0, h - 0.02, 0.6); g.add(sp.mesh);
      spectators.push({ sp, phase: i * 0.9 + row * 1.2 });
    }
  }
  addOpTable(g, 0, 0.4);
  const etherStand = new THREE.Group(); etherStand.position.set(-1.35, 1.35, 1.05);
  etherStand.add(new THREE.Mesh(new THREE.SphereGeometry(0.42, 26, 20), M.glassEther));
  g.add(etherStand);
  const vapors = [];
  const vapM = new THREE.MeshBasicMaterial({ color: '#9cf6ff', transparent: true, opacity: 0.42 });
  for (let i = 0; i < 10; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.22 + (i % 3) * 0.1, 10, 8), vapM);
    p.position.set(-1.0 + i * 0.15, 1.4, 0.7); p.userData = { i }; g.add(p); vapors.push(p);
  }
  addLamp(g, 0, 7.2, 0, '#fff7e0', 3.4);

  const wells = makeHuman('wells');
  wells.mesh.position.set(-2.8, 0, 1.25); wells.mesh.rotation.y = 0.65; g.add(wells.mesh); addContactAO(g, -2.8, 1.25, 1.3, 1.0);
  const morton = makeHuman('morton');
  morton.mesh.position.set(-1.85, 0, 1.4); morton.mesh.rotation.y = 0.55; g.add(morton.mesh); addContactAO(g, -1.85, 1.4, 1.3, 1.0);
  const warren = makeHuman('warren');
  warren.mesh.position.set(1.85, 0, 1.15); warren.mesh.rotation.y = -0.60; g.add(warren.mesh); addContactAO(g, 1.85, 1.15, 1.3, 1.0);
  const abbott = makeHuman('patient_asleep', true);
  abbott.mesh.position.set(-0.78, 1.18, 0.40); abbott.mesh.rotation.set(-Math.PI / 2, 0, -Math.PI / 2); g.add(abbott.mesh);

  const bSign = makeBadge('OCT 16, 1846', '#16354d', '#7be7ff', '#7be7ff', 3.0);
  bSign.mesh.position.set(0, 4.1, -2.4); g.add(bSign.mesh);
  const bHumbug = makeBadge('HUMBUG!', '#8c1d1d', '#ffd84d', '#ffd84d', 2.8);
  bHumbug.mesh.position.set(-2.9, 3.0, 1.1); bHumbug.mesh.visible = false; g.add(bHumbug.mesh);
  const bNoHumbug = makeBadge('NO HUMBUG!', '#0f4c5c', '#ffd84d', '#7be7ff', 3.0);
  bNoHumbug.mesh.position.set(0.8, 3.1, 0.7); bNoHumbug.mesh.visible = false; g.add(bNoHumbug.mesh);

  zoneRefs[2] = { wells, morton, warren, abbott, etherStand, vapors, bSign, bHumbug, bNoHumbug, spectators };
}

function buildZone3() {
  const ox = ZONE_X[3]; const g = new THREE.Group(); g.position.set(ox, 0, 0); scene.add(g);
  box(g, 40, 0.2, 30, M.darkWood, 0, -0.1, 0, false, true);
  box(g, 40, 12, 0.5, M.plasterTeal, 0, 6, -9, false, true);
  box(g, 0.5, 12, 30, M.plasterTeal, -19, 6, 0, false, true);
  box(g, 0.5, 12, 30, M.plasterTeal, 19, 6, 0, false, true);
  box(g, 10.2, 0.05, 6.6, new THREE.MeshStandardMaterial({ color: '#7d1e2b', roughness: 0.94 }), 0, 0.025, 0, false, true);
  box(g, 4.4, 0.16, 2.0, M.darkWood, 0, 0.92, 0);
  for (const lx of [-1.85, 1.85]) for (const lz of [-0.75, 0.75]) box(g, 0.18, 0.92, 0.18, M.darkWood, lx, 0.46, lz);
  cyl(g, 0.14, 0.22, 0.62, 16, new THREE.MeshPhysicalMaterial({ color: '#b86bff', roughness: 0.10, clearcoat: 1.0, emissive: '#a855f7', emissiveIntensity: 0.85 }), 0, 1.32, 0);
  addContactAO(g, 0, 0, 5.2, 2.8, 0.62);
  addLamp(g, 0, 5.1, 0, '#ffd890', 3.6);
  addVolumetricShaft(g, 0, 3.8, 0, 1.2, 3.8, 8.5, '#ffd89e', 0.11, 0);
  addDustMotes(g, 11, 0.7, 5.0, 7, 55, '#ecc8ff');

  const simp = makeHuman('simpson');
  simp.mesh.position.set(0, 0, 1.85); g.add(simp.mesh); addContactAO(g, 0, 1.85, 1.3, 1.0);
  const col1 = makeHuman('spectator');
  col1.mesh.position.set(-2.55, 0, 1.15); col1.mesh.rotation.y = 0.65; g.add(col1.mesh); addContactAO(g, -2.55, 1.15, 1.3, 1.0);
  const col2 = makeHuman('spectator2');
  col2.mesh.position.set(2.55, 0, 1.15); col2.mesh.rotation.y = -0.65; g.add(col2.mesh); addContactAO(g, 2.55, 1.15, 1.3, 1.0);

  const bSign = makeBadge('52 QUEEN ST · 1847', '#2b1936', '#ffd84d', '#c084fc', 3.2);
  bSign.mesh.position.set(0, 3.05, -1.6); g.add(bSign.mesh);
  const fxz = makeFxZ(1.1); fxz.mesh.position.set(-2.3, 1.5, 1.0); fxz.mesh.visible = false; g.add(fxz.mesh); billboards.push(fxz.mesh);
  const fxs = makeFxStars(0.95); fxs.mesh.position.set(0.0, 1.35, 1.8); fxs.mesh.visible = false; g.add(fxs.mesh); billboards.push(fxs.mesh);
  const germs = [];
  for (let i = 0; i < 10; i++) {
    const gm = makeGerm(0.65);
    gm.position.set((i - 4.5) * 1.15, 1.5 + (i % 3) * 0.85, -1.8 + (i % 2) * 1.4);
    gm.visible = false; gm.userData = { bx: gm.position.x, by: gm.position.y, bz: gm.position.z, p: i };
    g.add(gm); germs.push(gm);
  }
  zoneRefs[3] = { simp, col1, col2, bSign, germs, fxz, fxs };
}

function buildZone4() {
  const ox = ZONE_X[4]; const g = new THREE.Group(); g.position.set(ox, 0, 0); scene.add(g);
  box(g, 42, 0.2, 32, M.marble, 0, -0.1, 0, false, true);
  box(g, 42, 12, 0.5, M.plasterCream, 0, 6, -9.5, false, true);
  box(g, 0.5, 12, 32, M.plasterCream, -20, 6, 0, false, true);
  box(g, 0.5, 12, 32, M.plasterCream, 20, 6, 0, false, true);
  addVolumetricShaft(g, 0, 5.0, -1.5, 2.2, 5.5, 11, '#fff3d4', 0.10, -0.14);
  addDustMotes(g, 16, 0.8, 5.8, 9, 60, '#d6f5ff');

  box(g, 3.0, 4.8, 0.4, new THREE.MeshStandardMaterial({ color: '#7f1d1d', roughness: 0.65 }), -6.5, 2.4, -9.1);
  box(g, 3.0, 4.8, 0.4, new THREE.MeshStandardMaterial({ color: '#1d6fa3', roughness: 0.65 }), 6.5, 2.4, -9.1);
  const bW1 = makeBadge('CLINIC 1: DOCTORS', '#7f1d1d', '#fff6d6', '#ef4444', 3.4); bW1.mesh.position.set(-6.5, 5.4, -8.5); g.add(bW1.mesh);
  const bW2 = makeBadge('CLINIC 2: MIDWIVES', '#0f4c75', '#e0f7ff', '#38bdf8', 3.4); bW2.mesh.position.set(6.5, 5.4, -8.5); g.add(bW2.mesh);

  const chart = makeChartBoard('VIENNA MATERNITY (1846→1848)', 'CLINIC 1 (1846)', 11, '#ef4444', 'AFTER WASHING', 11, '#22c55e', 6.4);
  chart.mesh.position.set(0, 4.1, -8.2); g.add(chart.mesh);

  cyl(g, 0.65, 0.48, 0.34, 20, M.marble, -0.4, 1.0, 1.6);
  cyl(g, 0.55, 0.55, 0.10, 20, new THREE.MeshPhysicalMaterial({ color: '#66e0ff', roughness: 0.06, clearcoat: 1.0, emissive: '#38bdf8', emissiveIntensity: 0.55 }), -0.4, 1.15, 1.6);
  box(g, 0.22, 0.85, 0.22, M.darkWood, -0.4, 0.42, 1.6);
  addContactAO(g, -0.4, 1.6, 1.6, 1.6, 0.52);

  const sem = makeHuman('semmelweis'); sem.mesh.position.set(-1.35, 0, 1.65); sem.mesh.rotation.y = 1.25; g.add(sem.mesh); addContactAO(g, -1.35, 1.65, 1.3, 1.0);
  const midw = makeHuman('midwife'); midw.mesh.position.set(5.4, 0, -2.5); midw.mesh.rotation.y = -0.35; g.add(midw.mesh); addContactAO(g, 5.4, -2.5, 1.2, 0.9);
  const mock1 = makeHuman('mock_doctor'); mock1.mesh.position.set(2.1, 0, 1.45); mock1.mesh.rotation.y = -0.85; g.add(mock1.mesh); addContactAO(g, 2.1, 1.45, 1.3, 1.0);
  const mock2 = makeHuman('dirty_doctor'); mock2.mesh.position.set(-5.2, 0, -2.6); mock2.mesh.rotation.y = 0.45; g.add(mock2.mesh); addContactAO(g, -5.2, -2.6, 1.3, 1.0);

  const bubbles = [];
  const bubM = new THREE.MeshBasicMaterial({ color: '#9cf6ff', transparent: true, opacity: 0.78 });
  for (let i = 0; i < 8; i++) {
    const b = new THREE.Mesh(new THREE.SphereGeometry(0.11 + (i % 3) * 0.04, 8, 6), bubM);
    b.position.set(-0.4, 1.3, 1.6); b.userData = { i }; g.add(b); bubbles.push(b);
  }
  zoneRefs[4] = { sem, midw, mock1, mock2, chart, bubbles };
}

function buildZone5() {
  const ox = ZONE_X[5]; const g = new THREE.Group(); g.position.set(ox, 0, 0); scene.add(g);
  box(g, 22, 0.2, 32, M.planks, -9, -0.1, 0, false, true);
  box(g, 24, 0.2, 32, M.marble, 14, -0.1, 0, false, true);
  box(g, 46, 12, 0.5, M.plasterCream, 2, 6, -9.5, false, true);
  addVolumetricShaft(g, -3.2, 5.0, 0.5, 1.9, 4.6, 11, '#fff3c4', 0.11, 0.14);
  addVolumetricShaft(g, 10.0, 5.2, 0.5, 2.0, 4.6, 11, '#daf5ff', 0.11, -0.12);
  addDustMotes(g, 24, 0.8, 5.8, 8, 70, '#ffefba');

  // Donkey-engine brass steam carbolic sprayer!
  const sprayer = new THREE.Group(); sprayer.position.set(-5.2, 0, 1.3);
  cyl(sprayer, 0.06, 0.06, 1.5, 10, M.iron, 0, 0.75, 0);
  cyl(sprayer, 0.38, 0.38, 0.72, 20, M.brass, 0, 1.75, 0);
  box(sprayer, 0.65, 0.10, 0.10, M.brass, 0.45, 1.88, 0);
  g.add(sprayer); addContactAO(g, -5.2, 1.3, 1.2, 1.2, 0.55);

  const mistPuffs = [];
  const mistM = new THREE.MeshBasicMaterial({ color: '#ffdf78', transparent: true, opacity: 0.42 });
  for (let i = 0; i < 12; i++) {
    const p = new THREE.Mesh(new THREE.SphereGeometry(0.24 + (i % 3) * 0.12, 10, 8), mistM);
    p.position.set(-4.3 + i * 0.28, 1.9, 1.2); p.userData = { i }; g.add(p); mistPuffs.push(p);
  }
  const wheel = cyl(g, 0.55, 0.55, 0.18, 20, M.darkWood, -1.8, 0.55, -2.0); wheel.rotation.x = Math.PI / 2;

  // Gleaming stainless steel autoclave drum (Bergmann & Schimmelbusch 1886!)
  const autoclave = cyl(g, 0.55, 0.55, 1.35, 22, M.steel, 4.6, 0.68, -0.6);
  addContactAO(g, 4.6, -0.6, 1.6, 1.6, 0.5);

  const lister = makeHuman('lister'); lister.mesh.position.set(-3.2, 0, 1.25); lister.mesh.rotation.y = 0.5; g.add(lister.mesh); addContactAO(g, -3.2, 1.25, 1.3, 1.0);
  const james = makeHuman('james_boy'); james.mesh.position.set(-1.1, 0, 1.35); james.mesh.rotation.y = -0.3; g.add(james.mesh); addContactAO(g, -1.1, 1.35, 1.1, 0.85);
  const bergmann = makeHuman('bergmann'); bergmann.mesh.position.set(5.4, 0, 1.1); bergmann.mesh.rotation.y = -0.4; g.add(bergmann.mesh); addContactAO(g, 5.4, 1.1, 1.3, 1.0);

  const chart = makeChartBoard('THE LANCET (1870) DEATHS', 'BEFORE', 46, '#ef4444', 'CARBOLIC ACID', 46, '#22c55e', 5.6);
  chart.mesh.position.set(-3.4, 4.1, -6.5); g.add(chart.mesh);

  const halsted = makeHuman('halsted'); halsted.mesh.position.set(9.2, 0, 1.2); halsted.mesh.rotation.y = 0.90; g.add(halsted.mesh); addContactAO(g, 9.2, 1.2, 1.3, 1.0);
  const caroline = makeHuman('caroline'); caroline.mesh.position.set(11.6, 0, 1.2); caroline.mesh.rotation.y = -0.90; g.add(caroline.mesh); addContactAO(g, 11.6, 1.2, 1.3, 1.0);

  const bLove = makeBadge('1889 · RUBBER GLOVES', '#0f4c75', '#ffd84d', '#7be7ff', 3.4);
  bLove.mesh.position.set(10.4, 3.0, -1.0); g.add(bLove.mesh);
  zoneRefs[5] = { lister, james, bergmann, autoclave, chart, mistPuffs, halsted, caroline, bLove, wheel };
}

function buildZone6() {
  const ox = ZONE_X[6]; const g = new THREE.Group(); g.position.set(ox, 0, 0); scene.add(g);
  box(g, 42, 0.2, 32, M.marble, 0, -0.1, 0, false, true);
  const wallM = new THREE.MeshStandardMaterial({ color: '#eef5fa', roughness: 0.45 });
  box(g, 10, 10, 0.4, wallM, -14, 5, -9, false, true);
  box(g, 10, 10, 0.4, wallM, 14, 5, -9, false, true);
  box(g, 18, 2.2, 0.4, wallM, 0, 1.1, -9, false, true);
  box(g, 18, 1.4, 0.4, wallM, 0, 9.3, -9, false, true);
  for (const mx of [-6, 0, 6]) box(g, 0.18, 7.2, 0.24, M.steel, mx, 5.4, -8.9, false, false);
  addVolumetricShaft(g, 0, 4.6, -2.5, 4.0, 6.2, 9.5, '#e8f7ff', 0.10, 0.18);
  addDustMotes(g, 12, 0.8, 5.2, 8, 45, '#d6f7ff');

  box(g, 1.6, 1.0, 0.16, M.iron, -3.5, 2.9, -2.5);
  box(g, 1.4, 0.8, 0.18, new THREE.MeshBasicMaterial({ color: new THREE.Color('#38bdf8').multiplyScalar(1.4) }), -3.5, 2.9, -2.47);
  box(g, 1.5, 0.9, 0.8, M.steel, 3.4, 0.45, -1.2);
  addContactAO(g, 3.4, -1.2, 2.1, 1.4, 0.42);
  cyl(g, 0.36, 0.26, 0.58, 16, new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.28 }), -5.6, 0.29, -1.5);
  const foliage = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 1), new THREE.MeshStandardMaterial({ color: '#22c55e', roughness: 0.68 }));
  foliage.position.set(-5.6, 1.15, -1.5); foliage.castShadow = true; g.add(foliage);

  const pat = makeHuman('modern_patient'); pat.mesh.position.set(-0.9, 0, 1.15); pat.mesh.rotation.y = 0.45; g.add(pat.mesh); addContactAO(g, -0.9, 1.15, 1.3, 1.0);
  const doc = makeHuman('modern_doc'); doc.mesh.position.set(1.6, 0, 1.0); doc.mesh.rotation.y = -0.45; g.add(doc.mesh); addContactAO(g, 1.6, 1.0, 1.3, 1.0);
  const gagListon = makeHuman('liston'); gagListon.mesh.position.set(5.6, 0, 0.6); gagListon.mesh.rotation.y = -1.0; gagListon.mesh.visible = false; g.add(gagListon.mesh);
  addContactAO(g, 5.6, 0.6, 1.3, 1.0);

  const bGlow = makeBadge('1800  →  TODAY', '#0f4c75', '#ffd84d', '#38bdf8', 3.4); bGlow.mesh.position.set(0, 3.25, -1.2); g.add(bGlow.mesh);
  const bCta = makeBadge('WAIT, REALLY?', '#111827', '#ffd84d', '#ffd84d', 3.2); bCta.mesh.position.set(0, 3.05, 0.2); bCta.mesh.visible = false; g.add(bCta.mesh);
  zoneRefs[6] = { pat, doc, gagListon, bGlow, bCta, foliage };
}

const CAMERA_PRESETS = {
  0: [
    { p: [0.4, 2.9, 9.6], l: [0, 1.6, 0], fov: 48 },
    { p: [-4.6, 1.8, 4.4], l: [-0.9, 1.4, 0.9], fov: 46 }, // Close true 3D side-view Liston + blade!
    { p: [4.6, 2.2, 5.6], l: [-0.3, 1.5, 0.6], fov: 46 },
    { p: [0.6, 5.0, 9.0], l: [0, 1.4, -0.5], fov: 49 },
    { p: [-3.2, 1.75, 5.2], l: [-1.0, 1.5, 1.0], fov: 44 },
  ],
  1: [
    { p: [0, 3.1, 10.2], l: [0, 1.9, -1.8], fov: 48 },
    { p: [-4.8, 1.8, 4.8], l: [-0.9, 1.4, 1.1], fov: 46 },
    { p: [4.4, 2.9, 7.6], l: [1.4, 2.4, -4.0], fov: 46 },
    { p: [0.6, 4.8, 9.4], l: [0.4, 1.7, -2.5], fov: 48 },
  ],
  2: [
    { p: [0, 3.1, 10.4], l: [0, 1.8, 0.2], fov: 48 },
    { p: [-4.8, 1.8, 4.8], l: [-0.9, 1.45, 0.9], fov: 48 },
    { p: [4.6, 2.0, 5.4], l: [0.2, 1.6, 0.8], fov: 47 },
    { p: [0, 5.8, 8.2], l: [0, 1.3, 0], fov: 48 },
  ],
  3: [
    { p: [0, 2.8, 8.8], l: [0, 1.2, 0.4], fov: 46 },
    { p: [-4.8, 1.6, 4.6], l: [0, 0.9, 1.0], fov: 45 },
    { p: [4.6, 2.1, 5.0], l: [0, 1.0, 0.8], fov: 45 },
    { p: [0, 5.2, 6.6], l: [0, 0.8, 0.8], fov: 46 },
  ],
  4: [
    { p: [0, 3.2, 11.2], l: [0, 2.0, -2.0], fov: 48 },
    { p: [-4.2, 1.75, 4.6], l: [-0.8, 1.25, 1.4], fov: 45 },
    { p: [4.6, 2.3, 6.0], l: [1.0, 2.2, -2.0], fov: 45 },
    { p: [0.2, 5.6, 8.6], l: [0, 1.9, -2.5], fov: 46 },
  ],
  5: [
    { p: [-2.6, 2.8, 9.6], l: [-2.6, 1.7, 0.2], fov: 48 },
    { p: [-6.0, 1.8, 4.9], l: [-2.4, 1.45, 1.1], fov: 47 },
    { p: [5.4, 2.0, 6.6], l: [5.0, 1.3, 0.2], fov: 46 },     // Bergmann & stainless steam autoclave!
    { p: [10.4, 2.4, 9.0], l: [10.4, 1.7, 0.8], fov: 49 },
    { p: [13.2, 1.9, 5.8], l: [10.2, 1.6, 1.0], fov: 49 },  // Halsted + Michelle/Caroline!
  ],
  6: [
    { p: [0, 2.9, 9.8], l: [0, 1.7, -0.5], fov: 49 },
    { p: [-4.4, 1.8, 5.4], l: [0.2, 1.5, 0.9], fov: 48 },
    { p: [4.4, 2.2, 6.4], l: [0.4, 1.6, 0.8], fov: 48 },
    { p: [1.2, 2.6, 9.6], l: [2.4, 1.6, 0.6], fov: 49 },
  ],
};

function easeOutCubic(x) { return 1 - Math.pow(1 - Math.max(0, Math.min(1, x)), 3); }
function getActiveLine(t) {
  for (let i = 0; i < LINES.length; i++) {
    const l = LINES[i], nextS = i + 1 < LINES.length ? LINES[i + 1].s : DURATION + 1;
    if (t >= l.s - 0.15 && t < nextS - 0.15) return { line: l, idx: i };
  }
  return { line: LINES[LINES.length - 1], idx: LINES.length - 1 };
}
function getActiveChapter(t) {
  for (let i = CHAPTERS.length - 1; i >= 0; i--) if (t >= CHAPTERS[i].s) return CHAPTERS[i];
  return CHAPTERS[0];
}

function drawCaptionLine(text, yCenter, alpha = 1) {
  if (alpha <= 0.02) return;
  ctx.save(); ctx.globalAlpha = alpha;
  ctx.font = '700 46px PoppinsBold, sans-serif'; ctx.textBaseline = 'middle';
  const tokens = []; let isGold = false; let buf = '';
  for (const ch of text) { if (ch === '*') { if (buf) tokens.push({ txt: buf, gold: isGold }); buf = ''; isGold = !isGold; } else buf += ch; }
  if (buf) tokens.push({ txt: buf, gold: isGold });
  const totalW = tokens.reduce((acc, tk) => acc + ctx.measureText(tk.txt).width, 0);
  ctx.fillStyle = 'rgba(8,12,20,0.56)';
  ctx.beginPath(); ctx.roundRect(W / 2 - totalW / 2 - 28, yCenter - 39, totalW + 56, 78, 16); ctx.fill();
  let curX = W / 2 - totalW / 2; ctx.lineJoin = 'round'; ctx.lineWidth = 10;
  for (const tk of tokens) {
    ctx.strokeStyle = '#090c12'; ctx.strokeText(tk.txt, curX, yCenter);
    ctx.fillStyle = tk.gold ? '#ffd84d' : '#ffffff'; ctx.fillText(tk.txt, curX, yCenter);
    curX += ctx.measureText(tk.txt).width;
  }
  ctx.restore();
}

function drawChapterCard(ch, t) {
  const dt = t - ch.s; if (ch.id === 0 || dt < 0 || dt > 2.8) return;
  const enter = easeOutCubic(Math.min(1, dt / 0.45)), exit = dt > 2.25 ? Math.max(0, 1 - (dt - 2.25) / 0.55) : 1;
  ctx.save(); ctx.globalAlpha = enter * exit; ctx.translate(W / 2, 130 - 28 * (1 - enter));
  ctx.fillStyle = 'rgba(12,17,26,0.90)'; ctx.strokeStyle = '#ffd84d'; ctx.lineWidth = 4;
  ctx.beginPath(); ctx.roundRect(-340, -56, 680, 112, 20); ctx.fill(); ctx.stroke();
  ctx.textAlign = 'center'; ctx.fillStyle = '#ffd84d'; ctx.font = '700 22px PoppinsBold, sans-serif'; ctx.fillText(ch.tag, 0, -22);
  ctx.fillStyle = '#ffffff'; ctx.font = '700 36px PoppinsBold, sans-serif'; ctx.fillText(ch.title, 0, 22);
  ctx.restore();
}

function updateScene(t) {
  const { line, idx } = getActiveLine(t);
  const ch = getActiveChapter(t);
  const zone = line.zone, ox = ZONE_X[zone], camTag = line.cam;
  const lip = LIP_ENV[Math.min(LIP_ENV.length - 1, Math.floor(t * 15))] || 0;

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
    for (let i = 0; i < ph.length; i++) { pos[i * 3] = base[i * 3] + Math.sin(t * 0.5 + ph[i]) * 0.35; pos[i * 3 + 1] = base[i * 3 + 1] + Math.cos(t * 0.35 + ph[i]) * 0.25; }
    pts.geometry.attributes.position.needsUpdate = true;
  }

  if (zone === 0) {
    const z = zoneRefs[0];
    const blink = (Math.floor(t * 0.42 + idx * 0.3) !== Math.floor((t - 0.14) * 0.42 + idx * 0.3));
    z.wHand.rotation.z = -t * (camTag.includes('stopwatch') ? 3.5 : 1.2);
    z.liston.update({ t, mood: camTag === 'cold_hook_slam' ? 'angry' : 'neutral', talk: lip, raiseBlade: camTag === 'cold_hook_slam' || camTag === 'cold_liston_low', blink });
    z.patient.update({ t, mood: 'shock', lying: true });
    z.assist.update({ t: t + 0.4, mood: camTag === 'ch1_legend_2' ? 'shock' : 'neutral', wave: camTag === 'ch1_legend_2' ? 1 : 0, blink });
    z.bYear.mesh.visible = ch.id === 0 || camTag === 'ch1_card';
    z.bStat.mesh.visible = camTag === 'ch1_stopwatch' || camTag === 'ch1_hands_pov';
    z.bMyth.mesh.visible = camTag.startsWith('ch1_legend') || camTag === 'ch1_factcheck';
    z.bMyth.setText(camTag === 'ch1_factcheck' ? 'NO PROOF!' : '300% MORTALITY?');
    for (const s of z.spectators) s.sp.update({ t: t + s.phase, mood: camTag === 'ch1_legend_3' ? 'shock' : 'neutral', wave: (camTag === 'cold_hook_slam' && Math.sin(s.phase) > 0) ? 1 : 0, baseY: s.sp.mesh.position.y });
  }
  if (zone === 1) {
    const z = zoneRefs[1];
    z.dirtyDoc.update({ t, mood: 'neutral', talk: lip, wave: camTag === 'ch2_badge' ? 1 : 0 });
    z.sickPat.update({ t, mood: 'sad', lying: true });
    for (const gm of z.germs) { gm.position.y = gm.userData.by + Math.sin(t * 2.1 + gm.userData.p) * 0.25; gm.position.x = gm.userData.bx + Math.cos(t * 1.4 + gm.userData.p) * 0.22; }
    z.chart.draw(camTag === 'ch2_chart' ? Math.min(1, (t - line.s) / 1.8) : 1, 45);
  }
  if (zone === 2) {
    const z = zoneRefs[2]; const isWells = camTag.startsWith('ch3_wells');
    z.wells.mesh.visible = isWells; z.morton.mesh.visible = !isWells; z.etherStand.visible = !isWells;
    z.bHumbug.mesh.visible = camTag === 'ch3_wells_fail'; z.bNoHumbug.mesh.visible = camTag === 'ch3_humbug_flip' || camTag === 'ch3_liston_quote';
    z.wells.update({ t, mood: camTag === 'ch3_wells_fail' ? 'shock' : 'neutral', wave: camTag === 'ch3_wells_fail' ? -1 : 0 });
    z.morton.update({ t, mood: 'happy', talk: lip * 0.7 });
    z.warren.update({ t: t + 0.3, mood: camTag === 'ch3_humbug_flip' ? 'happy' : 'neutral', wave: camTag === 'ch3_humbug_flip' ? 1 : 0 });
    z.abbott.update({ t, mood: isWells ? 'shock' : 'sleepy', lying: true });
    for (const s of z.spectators) s.sp.update({ t: t + s.phase, mood: 'neutral', wave: (camTag === 'ch3_humbug_flip' && Math.sin(s.phase) > 0) ? 1 : 0, baseY: s.sp.mesh.position.y });
    for (const vp of z.vapors) { vp.visible = !isWells; const ph = (t * 0.9 + vp.userData.i * 0.35) % 1; vp.position.set(-1.3 + ph * 1.9, 1.3 + Math.sin(ph * Math.PI) * 0.9, 0.95 - ph * 0.5); vp.scale.setScalar(0.5 + ph * 1.3); }
  }
  if (zone === 3) {
    const z = zoneRefs[3];
    const slumped = camTag === 'ch3_simpson_passout' ? Math.min(1, Math.max(0, (t - line.s - 1.0) / 1.4)) : (camTag === 'ch3_twist' ? 0.96 : 0);
    for (const d of [z.simp, z.col1, z.col2]) {
      d.mesh.userData.skipBillboard = slumped > 0.25;
      if (slumped > 0.25) {
        d.mesh.rotation.set(-slumped * (Math.PI / 2 - 0.08), 0, 0.15);
        d.mesh.position.y = 0.06;
      } else {
        d.mesh.position.y = 0;
      }
    }
    z.simp.update({ t, mood: slumped > 0.4 ? 'sleepy' : 'smug', talk: lip * (1 - slumped) });
    z.col1.update({ t: t + 0.5, mood: slumped > 0.4 ? 'sleepy' : 'deadpan' });
    z.col2.update({ t: t + 1.1, mood: slumped > 0.4 ? 'sleepy' : 'happy' });
    z.fxz.mesh.visible = slumped > 0.5 && camTag === 'ch3_simpson_passout';
    if (z.fxz.mesh.visible) z.fxz.draw(t);
    z.fxs.mesh.visible = slumped > 0.5 && camTag === 'ch3_simpson_passout';
    if (z.fxs.mesh.visible) z.fxs.draw(t);
    const showTwist = camTag === 'ch3_twist';
    for (const gm of z.germs) { gm.visible = showTwist; if (showTwist) gm.position.y = gm.userData.by + Math.sin(t * 2.5 + gm.userData.p) * 0.3; }
  }
  if (zone === 4) {
    const z = zoneRefs[4];
    z.sem.update({ t, mood: camTag === 'ch4_tragic' ? 'sad' : (camTag === 'ch4_wash' ? 'happy' : 'neutral'), scrub: camTag === 'ch4_wash', talk: lip * 0.8 });
    z.midw.update({ t, mood: 'happy' });
    z.mock1.update({ t, mood: camTag === 'ch4_mock' ? 'angry' : 'neutral', wave: camTag === 'ch4_mock' ? 1 : 0 });
    z.mock2.update({ t: t + 0.6, mood: 'neutral' });
    const drop = camTag === 'ch4_wash' ? Math.min(1, (t - line.s) / 2.2) : (['ch4_mock', 'ch4_tragic'].includes(camTag) ? 1 : 0);
    z.chart.draw(1, Math.max(1, Math.round(11 - 10 * drop)));
    for (const b of z.bubbles) { const ph = (t * 1.1 + b.userData.i * 0.25) % 1; b.position.set(-0.4 + Math.sin(b.userData.i * 2.3) * 0.36, 1.25 + ph * 0.9, 1.6 + Math.cos(b.userData.i * 1.9) * 0.3); b.visible = camTag === 'ch4_wash'; }
    if (camTag === 'ch4_tragic') { skyMat.uniforms.uTop.value.set('#1f2c48'); skyMat.uniforms.uHor.value.set('#4c5c75'); sun.intensity = 1.6; }
  }
  if (zone === 5) {
    const z = zoneRefs[5]; const isGloves = camTag.includes('gloves'), isBerg = camTag === 'ch5_bergmann';
    z.lister.update({ t, mood: 'happy', talk: lip * 0.7 });
    z.james.update({ t: t + 0.4, mood: 'happy', wave: camTag === 'ch5_carbolic' ? 1 : 0 });
    z.bergmann.update({ t: t + 0.2, mood: 'happy', talk: isBerg ? lip : 0 });
    z.halsted.update({ t, mood: 'happy', wave: isGloves ? 1 : 0 });
    z.caroline.update({ t, mood: camTag === 'ch5_gloves_story' ? 'sad' : 'happy', soreHands: camTag === 'ch5_gloves_story' });
    const drop = camTag === 'ch5_chart_drop' ? Math.min(1, (t - line.s) / 2.0) : (isGloves || isBerg ? 1 : 0);
    z.chart.draw(1, Math.round(46 - 31 * drop));
    z.wheel.rotation.y = t * 0.4;
    for (const p of z.mistPuffs) { const ph = (t * 1.0 + p.userData.i * 0.22) % 1; p.position.set(-4.6 + ph * 3.8, 1.85 + Math.sin(ph * 4) * 0.25, 1.25); p.scale.setScalar(0.45 + ph * 1.4); p.visible = !isGloves && !isBerg; }
  }
  if (zone === 6) {
    const z = zoneRefs[6];
    z.pat.update({ t, mood: 'happy' });
    z.doc.update({ t: t + 0.3, mood: 'happy', wave: camTag === 'ch6_cta' ? 1 : 0 });
    const showGag = camTag === 'ch6_gag';
    z.gagListon.mesh.visible = showGag;
    if (showGag) {
      const wp = Math.min(1, (t - line.s) / 2.6);
      z.gagListon.mesh.position.x = 6.2 - wp * 2.4;
      z.gagListon.update({ t, mood: 'neutral', walk: wp < 0.96, raiseBlade: wp >= 0.96 });
    }
    z.bCta.mesh.visible = camTag === 'ch6_cta'; z.bGlow.mesh.visible = camTag !== 'ch6_cta';
    z.foliage.rotation.y = Math.sin(t * 0.9) * 0.08;
  }

  // Strict <= 2.25s orbiting / side-angle cameras!
  const segLen = 2.25, subIdx = Math.floor((t - line.s) / segLen), subT = Math.max(0, Math.min(1, ((t - line.s) % segLen) / segLen));
  const pool = CAMERA_PRESETS[zone];
  const pIdx = (zone === 5 && camTag.includes('gloves')) ? (3 + (Math.abs(subIdx) % 2))
             : (zone === 5 && camTag === 'ch5_bergmann') ? 2
             : (zone === 5 ? (Math.abs(subIdx) % 2) : (idx + Math.abs(subIdx)) % pool.length);
  const pr = pool[pIdx], drift = (subT - 0.5) * 1.4, pushIn = subT * 0.65, dir = subIdx % 2 === 0 ? 1 : -1;

  camera.fov = pr.fov - subT * 1.5; camera.updateProjectionMatrix();
  camera.position.set(ox + pr.p[0] + drift * dir, pr.p[1] + Math.sin(t * 1.15) * 0.06, pr.p[2] - pushIn);
  camera.lookAt(ox + pr.l[0] + drift * 0.12 * dir, pr.l[1], pr.l[2]);

  // Keep EVERY standing inked bean-head card 100% UPRIGHT facing camera ("seedha" from every side view!)
  for (const bm of billboards) {
    if (!bm.visible || bm.userData.skipBillboard) continue;
    bm.lookAt(camera.position.x, bm.position.y, camera.position.z);
  }

  // REAL EffectComposer + UnrealBloomPass + OutputPass render!
  composer.render();

  let whip = 0;
  for (const c of CHAPTERS) if (c.id > 0) { const d = Math.abs(t - c.s); if (d < 0.22) whip = Math.max(whip, 1 - d / 0.22); }

  ctx.save(); ctx.clearRect(0, 0, W, H);
  ctx.drawImage(glCanvas, 0, 0, W, H);
  if (whip > 0.05) { ctx.globalAlpha = 0.28 * whip; ctx.drawImage(glCanvas, -whip * 54, 0, W, H); ctx.drawImage(glCanvas, whip * 54, 0, W, H); ctx.globalAlpha = 1; }

  const vig = ctx.createRadialGradient(W / 2, H / 2, H * 0.36, W / 2, H / 2, H * 0.90);
  vig.addColorStop(0, 'rgba(0,0,0,0)'); vig.addColorStop(1, 'rgba(4,6,12,0.42)');
  ctx.fillStyle = vig; ctx.fillRect(0, 0, W, H);

  drawChapterCard(ch, t);

  ctx.save(); ctx.globalAlpha = 0.50; ctx.font = '700 22px PoppinsBold, sans-serif'; ctx.textAlign = 'right'; ctx.fillStyle = '#ffffff'; ctx.fillText('WAIT, REALLY?', W - 44, 48); ctx.restore();

  for (const cap of CAPS) {
    if (t >= cap.s - 0.05 && t <= cap.e + 0.12) {
      drawCaptionLine(cap.txt, H - 94, Math.min(Math.min(1, (t - (cap.s - 0.05)) / 0.12), Math.min(1, ((cap.e + 0.12) - t) / 0.14)));
      break;
    }
  }
  ctx.restore();
}

async function boot() {
  try {
    await document.fonts.load('700 48px PoppinsBold');
    renderer = new THREE.WebGLRenderer({ canvas: glCanvas, antialias: true, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
    renderer.setSize(W, H, false); renderer.setPixelRatio(1);
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 0.88;

    const gl = renderer.getContext();
    const dbg = gl.getExtension('WEBGL_debug_renderer_info');
    window.glRenderer = dbg ? gl.getParameter(dbg.UNMASKED_RENDERER_WEBGL) : gl.getParameter(gl.RENDERER);

    scene = new THREE.Scene(); scene.fog = new THREE.FogExp2('#3a291f', 0.009);
    camera = new THREE.PerspectiveCamera(48, W / H, 0.2, 420);

    // Load REAL Poly Haven HDRIs in parallel!
    const [hw, hh] = await Promise.all([
      loadHDRIEnv(renderer, './assets/hdri/warm_studio_1k.hdr'),
      loadHDRIEnv(renderer, './assets/hdri/hospital_1k.hdr'),
    ]);
    envWarm = hw; envHosp = hh; scene.environment = envWarm;

    // Load REAL Poly Haven 1K PBR Texture Sets!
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
    M.glassEther = new THREE.MeshPhysicalMaterial({ color: '#7be7ff', roughness: 0.04, metalness: 0.12, transparent: true, opacity: 0.62, clearcoat: 1.0, envMapIntensity: 2.0, emissive: '#38bdf8', emissiveIntensity: 0.22 });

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

    // Calibrated UnrealBloomPass: ONLY real light sources/monitors/ether glow (ZERO milky white washout!)
    composer = new EffectComposer(renderer);
    composer.addPass(new RenderPass(scene, camera));
    const bloom = new UnrealBloomPass(new THREE.Vector2(W, H), 0.11, 0.30, 1.15);
    composer.addPass(bloom);
    composer.addPass(new OutputPass());

    window.renderFrame = (f) => { updateScene(Math.min(DURATION, f / FPS)); };
    window.renderFrame(0);
    window.TOTAL_FRAMES = TOTAL_FRAMES;
    window.ready = true;
  } catch (e) {
    console.error(e);
    window.err = true;
    window.errMsg = String(e && e.stack ? e.stack : e);
  }
}

boot();
