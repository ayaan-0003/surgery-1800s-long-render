// Studio Cartoon Wrapper around REAL toon.js (toonbase.js + cast1800.js from cartoon-short-kit!)
// ZERO hand-rolled AI-slop ovals! ZERO skull emojis! ZERO meme stamps!
import * as THREE from 'three';
import { Pen, draw1800Front, fxStars, fxPuff, fxBurst } from './toon.js';

const CW = 600, CH = 1000;

function rr(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

const MOOD_TO_EXPR = {
  neutral: 'neutral',
  happy:   'smile',
  laugh:   'laugh',
  grin:    'grin',
  shock:   'shock',
  angry:   'stern',
  sad:     'nervous',
  pained:  'pained',
  sleepy:  'snore',
  dazed:   'dazed',
  smug:    'stubborn',
  deadpan: 'squint',
};

export function makeCharacter(role, heightM = 2.25) {
  const cv = document.createElement('canvas'); cv.width = CW; cv.height = CH;
  const g = cv.getContext('2d');
  const pen = new Pen(g);
  const seed = Math.abs([...role].reduce((a, c) => a * 31 + c.charCodeAt(0), 7)) % 97 + 1;

  const paint = (opts = {}) => {
    g.clearRect(0, 0, CW, CH);
    const t = opts.t || 0;
    const talk = opts.talk || 0;
    const mood = opts.mood || 'neutral';
    const baseExpr = MOOD_TO_EXPR[mood] || 'neutral';
    const expr = (talk > 0.20 && !['shock', 'snore', 'dazed'].includes(baseExpr)) ? (Math.sin(t * 14) > 0 ? 'talk' : baseExpr) : baseExpr;
    const bob = Math.sin(t * 3.0 + seed) * 0.012;
    const headTilt = Math.sin(t * 1.4 + seed) * 3.2;
    draw1800Front(pen, role, {
      expr,
      blink: opts.blink ? 1 : 0,
      look: Math.sin(t * 0.9 + seed) * 0.4,
      facing: opts.facing ?? 0,
      seed,
      L: opts.wave === -1 ? 'wave' : (opts.L || 'hang'),
      R: opts.wave === 1 ? 'wave' : (opts.R || 'hang'),
      wv: t * 9,
      bob,
      tilt: opts.walk ? Math.sin(t * 7.5) * 4 : Math.sin(t * 1.2 + seed) * 1.2,
      headTilt,
      step: opts.walk ? (t * 1.5) % 1 : 0,
      raiseBlade: !!opts.raiseBlade,
      scrub: !!opts.scrub,
    });
  };

  paint({ t: 0 });
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4;

  const wM = heightM * (CW / CH);
  const geo = new THREE.PlaneGeometry(wM, heightM);
  geo.translate(0, heightM / 2, 0);
  const mat = new THREE.MeshStandardMaterial({
    map: tex, alphaTest: 0.5, transparent: true, side: THREE.DoubleSide,
    roughness: 0.88, metalness: 0.0, envMapIntensity: 0.14,
  });
  const mesh = new THREE.Mesh(geo, mat);
  mesh.castShadow = true; mesh.receiveShadow = false;
  mesh.customDepthMaterial = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking, map: tex, alphaTest: 0.5 });

  return {
    mesh, cv, tex, role, lastKey: '',
    update(opts = {}) {
      const qt = Math.round((opts.t || 0) * 12) / 12;
      const qtalk = Math.round((opts.talk || 0) * 5) / 5;
      const key = `${qt}|${opts.mood || ''}|${qtalk}|${opts.blink ? 1 : 0}|${opts.wave || 0}|${opts.walk ? 1 : 0}|${opts.scrub ? 1 : 0}|${opts.raiseBlade ? 1 : 0}`;
      if (key === this.lastKey) return;
      this.lastKey = key;
      paint({ ...opts, t: qt, talk: qtalk });
      tex.needsUpdate = true;
    },
  };
}

// Authentic cartoon-short FX cards (Zzz for sleep, Stars for dizzy/chloroform knock-out!)
export function makeFxZ(size = 1.2) {
  const cv = document.createElement('canvas'); cv.width = 600; cv.height = 800;
  const g = cv.getContext('2d');
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const draw = (t) => {
    g.clearRect(0, 0, 600, 800); g.font = '900 120px PoppinsBold, Arial Black, sans-serif'; g.lineJoin = 'round';
    for (let i = 0; i < 3; i++) {
      const k = (t * 0.65 + i / 3) % 1;
      g.save(); g.translate(220 + i * 70 + Math.sin(k * 6) * 18, 700 - k * 520);
      const s = 0.5 + k * 0.6; g.scale(s, s); g.globalAlpha = Math.min(1, (1 - k) * 2.5);
      g.lineWidth = 16; g.strokeStyle = '#241726'; g.strokeText('Z', 0, 0);
      g.fillStyle = '#ffffff'; g.fillText('Z', 0, 0); g.restore();
    }
    tex.needsUpdate = true;
  };
  draw(0);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size * 1.33), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  return { mesh, draw };
}

export function makeFxStars(size = 1.0) {
  const cv = document.createElement('canvas'); cv.width = 600; cv.height = 600;
  const g = cv.getContext('2d'); const pen = new Pen(g);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const draw = (t) => { g.clearRect(0, 0, 600, 600); fxStars(pen, t); tex.needsUpdate = true; };
  draw(0);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false, side: THREE.DoubleSide }));
  return { mesh, draw };
}

// Clean floating studio sign / badge (auto-fit font -> zero clipping!)
export function makeBadge(text, bg = '#151c27', fg = '#ffd84d', border = '#d4aa4c', widthM = 2.6) {
  const cv = document.createElement('canvas'); cv.width = 768; cv.height = 256;
  const g = cv.getContext('2d'); const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const draw = (txt) => {
    g.clearRect(0, 0, 768, 256); rr(g, 16, 20, 736, 216, 40);
    g.fillStyle = bg; g.fill(); g.lineWidth = 14; g.strokeStyle = border; g.stroke();
    g.fillStyle = fg; let fs = 78; g.font = `700 ${fs}px PoppinsBold, sans-serif`;
    while (fs > 36 && g.measureText(txt).width > 640) { fs -= 4; g.font = `700 ${fs}px PoppinsBold, sans-serif`; }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 384, 130); tex.needsUpdate = true;
  };
  draw(text);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(widthM, widthM * (256 / 768)), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.15, side: THREE.DoubleSide }));
  return { mesh, setText: draw };
}

export function makeChartBoard(title, lLabel, lVal, lCol, rLabel, rVal, rCol, widthM = 6.2) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 640;
  const g = cv.getContext('2d'); const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const draw = (prog = 1, curR = rVal) => {
    g.clearRect(0, 0, 1024, 640); rr(g, 14, 14, 996, 612, 32);
    g.fillStyle = '#151c27'; g.fill(); g.lineWidth = 12; g.strokeStyle = '#d4aa4c'; g.stroke();
    g.fillStyle = '#fff9e6'; g.font = '700 54px PoppinsBold, sans-serif'; g.textAlign = 'center'; g.fillText(title, 512, 92);
    g.strokeStyle = '#607089'; g.lineWidth = 6; g.beginPath(); g.moveTo(140, 500); g.lineTo(884, 500); g.stroke();
    const maxH = 310, hL = Math.max(12, maxH * (lVal / 60) * prog), hR = Math.max(12, maxH * (curR / 60) * prog);
    g.fillStyle = lCol; rr(g, 220, 500 - hL, 210, hL, 16); g.fill();
    g.fillStyle = rCol; rr(g, 594, 500 - hR, 210, hR, 16); g.fill();
    g.fillStyle = '#ffffff'; g.font = '700 56px PoppinsBold, sans-serif';
    g.fillText(`${Math.round(lVal * prog)}%`, 325, 480 - hL); g.fillText(`${Math.round(curR * prog)}%`, 699, 480 - hR);
    g.fillStyle = '#cbd5e1'; g.font = '700 38px PoppinsBold, sans-serif';
    g.fillText(lLabel, 325, 560); g.fillText(rLabel, 699, 560); tex.needsUpdate = true;
  };
  draw(1, rVal);
  return { mesh: new THREE.Mesh(new THREE.PlaneGeometry(widthM, widthM * (640 / 1024)), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })), draw };
}

export function makeGerm(size = 0.65) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d');
  g.translate(128, 128); g.fillStyle = '#7dff6b'; g.strokeStyle = '#241726'; g.lineWidth = 10;
  g.beginPath();
  for (let i = 0; i < 16; i++) { const a = (i / 16) * Math.PI * 2, r = i % 2 === 0 ? 86 : 64; i === 0 ? g.moveTo(Math.cos(a) * r, Math.sin(a) * r) : g.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
  g.closePath(); g.fill(); g.stroke();
  g.fillStyle = '#ffffff'; g.beginPath(); g.arc(-22, -8, 18, 0, Math.PI * 2); g.fill(); g.stroke(); g.beginPath(); g.arc(22, -8, 18, 0, Math.PI * 2); g.fill(); g.stroke();
  g.fillStyle = '#241726'; g.beginPath(); g.arc(-20, -6, 8, 0, Math.PI * 2); g.fill(); g.beginPath(); g.arc(24, -6, 8, 0, Math.PI * 2); g.fill();
  g.beginPath(); g.moveTo(-26, 28); g.quadraticCurveTo(0, 48, 26, 28); g.stroke();
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.4, side: THREE.DoubleSide }));
}
