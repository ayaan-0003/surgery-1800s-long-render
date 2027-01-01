// Studio Cartoon Wrapper around REAL toon.js (toonbase.js + cast1800.js)
// v2: Cached canvas redraws, soft radial steam sprites, live ECG monitor, autoclave dial, framed art!
import * as THREE from 'three';
import { Pen, draw1800Front, fxStars } from './toon.js';

const CW = 600, CH = 1000;

function rr(g, x, y, w, h, r) {
  g.beginPath(); g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r);
  g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}

const MOOD_TO_EXPR = {
  neutral: 'neutral', happy: 'smile', laugh: 'laugh', grin: 'grin',
  shock: 'shock', angry: 'stern', sad: 'nervous', pained: 'pained',
  sleepy: 'snore', dazed: 'dazed', smug: 'stubborn', deadpan: 'squint',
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
    const expr = (talk > 0.18 && !['shock', 'snore', 'dazed'].includes(baseExpr))
      ? (Math.sin(t * 16) > 0 ? 'talk' : baseExpr)
      : baseExpr;
    const bob = Math.sin(t * 3.4 + seed) * 0.015;
    const headTilt = Math.sin(t * 1.6 + seed) * 3.6;
    draw1800Front(pen, role, {
      expr,
      blink: opts.blink ? 1 : 0,
      look: Math.sin(t * 1.0 + seed) * 0.45,
      facing: opts.facing ?? 0,
      seed,
      L: opts.wave === -1 ? 'wave' : (opts.L || 'hang'),
      R: opts.wave === 1 ? 'wave' : (opts.R || 'hang'),
      wv: t * 10,
      bob,
      tilt: opts.walk ? Math.sin(t * 8.0) * 4.5 : Math.sin(t * 1.3 + seed) * 1.4,
      headTilt,
      step: opts.walk ? (t * 1.6) % 1 : 0,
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
      const qt = Math.round((opts.t || 0) * 30) / 30;
      const qtalk = Math.round((opts.talk || 0) * 10) / 10;
      const key = `${qt}|${opts.mood || ''}|${qtalk}|${opts.blink ? 1 : 0}|${opts.wave || 0}|${opts.walk ? 1 : 0}|${opts.scrub ? 1 : 0}|${opts.raiseBlade ? 1 : 0}`;
      if (key === this.lastKey) return;
      this.lastKey = key;
      paint({ ...opts, t: qt, talk: qtalk });
      tex.needsUpdate = true;
    },
  };
}

export function makeSoftSmokeTex(innerHex = '#ffffff', outerRgba = 'rgba(255,255,255,0)') {
  const cv = document.createElement('canvas'); cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, innerHex);
  gr.addColorStop(0.38, innerHex + 'aa');
  gr.addColorStop(0.72, innerHex + '33');
  gr.addColorStop(1, outerRgba);
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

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

export function makeBadge(text, bg = '#151c27', fg = '#ffd84d', border = '#d4aa4c', widthM = 2.6) {
  const cv = document.createElement('canvas'); cv.width = 768; cv.height = 256;
  const g = cv.getContext('2d'); const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  let lastTxt = null;
  const draw = (txt) => {
    if (txt === lastTxt) return;
    lastTxt = txt;
    g.clearRect(0, 0, 768, 256); rr(g, 18, 22, 732, 212, 42);
    g.fillStyle = bg; g.fill(); g.lineWidth = 14; g.strokeStyle = border; g.stroke();
    g.fillStyle = fg; let fs = 78; g.font = `700 ${fs}px PoppinsBold, sans-serif`;
    while (fs > 34 && g.measureText(txt).width > 640) { fs -= 4; g.font = `700 ${fs}px PoppinsBold, sans-serif`; }
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, 384, 130); tex.needsUpdate = true;
  };
  draw(text);
  const mesh = new THREE.Mesh(new THREE.PlaneGeometry(widthM, widthM * (256 / 768)), new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.15, side: THREE.DoubleSide }));
  return { mesh, setText: draw };
}

export function makeChartBoard(title, lLabel, lVal, lCol, rLabel, rVal, rCol, widthM = 6.2, maxScale = 60, decimals = 0) {
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 640;
  const g = cv.getContext('2d'); const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  let lastKey = '';
  const fmt = (v) => decimals > 0 ? v.toFixed(decimals) : String(Math.round(v));
  const draw = (prog = 1, curR = rVal) => {
    const key = `${Math.round(prog * 40)}|${Math.round(curR * 10)}`;
    if (key === lastKey) return;
    lastKey = key;
    g.clearRect(0, 0, 1024, 640); rr(g, 14, 14, 996, 612, 32);
    g.fillStyle = '#0f172a'; g.fill(); g.lineWidth = 10; g.strokeStyle = '#d4aa4c'; g.stroke();
    // Accent bar under title
    g.fillStyle = '#d4aa4c'; g.fillRect(140, 114, 744, 4);
    g.fillStyle = '#fff9e6'; g.font = '700 48px PoppinsBold, sans-serif'; g.textAlign = 'center'; g.fillText(title, 512, 84);
    // Subtle grid lines
    g.strokeStyle = 'rgba(148,163,184,0.22)'; g.lineWidth = 2;
    for (let k = 1; k <= 3; k++) { const yy = 500 - (k * 310) / 3; g.beginPath(); g.moveTo(140, yy); g.lineTo(884, yy); g.stroke(); }
    g.strokeStyle = '#94a3b8'; g.lineWidth = 6; g.beginPath(); g.moveTo(140, 500); g.lineTo(884, 500); g.stroke();
    const maxH = 310;
    const hL = Math.max(14, maxH * Math.min(1, lVal / maxScale) * prog);
    const hR = Math.max(14, maxH * Math.min(1, curR / maxScale) * prog);
    g.fillStyle = lCol; rr(g, 220, 500 - hL, 210, hL, 14); g.fill();
    g.fillStyle = rCol; rr(g, 594, 500 - hR, 210, hR, 14); g.fill();
    g.fillStyle = '#ffffff'; g.font = '700 54px PoppinsBold, sans-serif';
    g.fillText(`${fmt(lVal * prog)}%`, 325, 474 - hL);
    g.fillText(`${fmt(curR * prog)}%`, 699, 474 - hR);
    g.fillStyle = '#cbd5e1'; g.font = '700 34px PoppinsBold, sans-serif';
    g.fillText(lLabel, 325, 560); g.fillText(rLabel, 699, 560);
    tex.needsUpdate = true;
  };
  draw(1, rVal);
  return { mesh: new THREE.Mesh(new THREE.PlaneGeometry(widthM, widthM * (640 / 1024)), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide })), draw };
}

export function makeECGMonitor(widthM = 2.6) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 320;
  const g = cv.getContext('2d'); const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const draw = (t) => {
    g.fillStyle = '#07131e'; g.fillRect(0, 0, 512, 320);
    g.strokeStyle = 'rgba(34,211,238,0.12)'; g.lineWidth = 1;
    for (let x = 0; x <= 512; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 320); g.stroke(); }
    for (let y = 0; y <= 320; y += 32) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
    g.strokeStyle = '#38bdf8'; g.lineWidth = 8; g.strokeRect(4, 4, 504, 312);
    // Live sweeping ECG line
    g.strokeStyle = '#22c55e'; g.lineWidth = 5; g.beginPath();
    const head = (t * 180) % 440;
    for (let x = 20; x < 360; x += 3) {
      const ph = ((x - head * 0.7) % 120 + 120) % 120;
      let y = 175;
      if (ph > 40 && ph < 50) y -= (ph - 40) * 1.4;
      else if (ph >= 50 && ph < 56) y += (ph - 50) * 3.5;
      else if (ph >= 56 && ph < 63) y -= 75 - Math.abs(ph - 59.5) * 20;
      else if (ph >= 63 && ph < 70) y += 26 - (ph - 63) * 3.7;
      else if (ph >= 82 && ph < 96) y -= Math.sin(((ph - 82) / 14) * Math.PI) * 16;
      if (x === 20) g.moveTo(x, y); else g.lineTo(x, y);
    }
    g.stroke();
    g.fillStyle = '#4ade80'; g.font = '700 44px PoppinsBold, sans-serif'; g.textAlign = 'right'; g.fillText('72', 490, 92);
    g.fillStyle = '#86efac'; g.font = '700 18px PoppinsBold, sans-serif'; g.fillText('BPM', 490, 118);
    g.fillStyle = '#38bdf8'; g.font = '700 34px PoppinsBold, sans-serif'; g.fillText('99%', 490, 200);
    g.fillStyle = '#7dd3fc'; g.font = '700 18px PoppinsBold, sans-serif'; g.fillText('SpO2', 490, 224);
    g.fillStyle = '#facc15'; g.font = '700 24px PoppinsBold, sans-serif'; g.textAlign = 'left'; g.fillText('STERILE A/C · 20°C', 24, 48);
    g.fillStyle = '#cbd5e1'; g.font = '700 20px PoppinsBold, sans-serif'; g.fillText('BP 118 / 76   TEMP 36.8°C', 24, 286);
    tex.needsUpdate = true;
  };
  draw(0);
  return { mesh: new THREE.Mesh(new THREE.PlaneGeometry(widthM, widthM * (320 / 512)), new THREE.MeshBasicMaterial({ map: tex })), draw };
}

export function makePressureGauge(size = 0.72) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d'); const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  const draw = (val = 0.6) => {
    g.clearRect(0, 0, 256, 256);
    g.fillStyle = '#eab63e'; g.beginPath(); g.arc(128, 128, 120, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#fffdf4'; g.beginPath(); g.arc(128, 128, 102, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#22c55e'; g.lineWidth = 14; g.beginPath(); g.arc(128, 128, 78, Math.PI * 0.9, Math.PI * 1.65); g.stroke();
    g.strokeStyle = '#ef4444'; g.lineWidth = 14; g.beginPath(); g.arc(128, 128, 78, Math.PI * 1.65, Math.PI * 2.1); g.stroke();
    g.fillStyle = '#0f172a'; g.font = '700 24px PoppinsBold, sans-serif'; g.textAlign = 'center'; g.fillText('121°C', 128, 198);
    const a = Math.PI * (0.9 + Math.min(1, Math.max(0, val)) * 1.2);
    g.strokeStyle = '#dc2626'; g.lineWidth = 10; g.lineCap = 'round';
    g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.cos(a) * 74, 128 + Math.sin(a) * 74); g.stroke();
    g.fillStyle = '#1e293b'; g.beginPath(); g.arc(128, 128, 14, 0, Math.PI * 2); g.fill();
    tex.needsUpdate = true;
  };
  draw(0.6);
  return { mesh: new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: tex, transparent: true })), draw };
}

export function makeFramedArt(kind = 'anatomy', wM = 2.4, hM = 3.0) {
  const cv = document.createElement('canvas'); cv.width = 480; cv.height = 600;
  const g = cv.getContext('2d');
  g.fillStyle = '#3b2416'; g.fillRect(0, 0, 480, 600);
  g.fillStyle = '#c89e47'; g.fillRect(18, 18, 444, 564);
  g.fillStyle = kind === 'portrait' ? '#2c221b' : '#efe3c6'; g.fillRect(32, 32, 416, 536);
  if (kind === 'anatomy') {
    g.strokeStyle = '#473322'; g.lineWidth = 5;
    g.beginPath(); g.ellipse(240, 290, 92, 165, 0, 0, Math.PI * 2); g.stroke();
    for (let r = 0; r < 6; r++) { g.beginPath(); g.ellipse(240, 220 + r * 26, 62 - r * 3, 10, 0, 0, Math.PI * 2); g.stroke(); }
    g.fillStyle = '#8b2626'; g.beginPath(); g.arc(240, 238, 22, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#2d1e12'; g.font = '700 28px Georgia, serif'; g.textAlign = 'center'; g.fillText('ANATOMIA · 1840', 240, 520);
  } else if (kind === 'portrait') {
    g.fillStyle = '#4a3525'; g.beginPath(); g.arc(240, 230, 86, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#f2dfc8'; g.beginPath(); g.arc(240, 235, 62, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#1e1b18'; g.beginPath(); g.moveTo(140, 530); g.lineTo(185, 320); g.lineTo(295, 320); g.lineTo(340, 530); g.closePath(); g.fill();
    g.fillStyle = '#e8d8b0'; g.font = '700 24px Georgia, serif'; g.textAlign = 'center'; g.fillText('EDINBURGH · 1847', 240, 540);
  } else if (kind === 'diploma') {
    g.strokeStyle = '#92400e'; g.lineWidth = 4; g.strokeRect(52, 52, 376, 496);
    g.fillStyle = '#1f2937'; g.font = '700 32px Georgia, serif'; g.textAlign = 'center'; g.fillText('ROYAL COLLEGE', 240, 140);
    g.font = '400 22px Georgia, serif';
    for (let k = 0; k < 6; k++) g.fillRect(100, 210 + k * 34, 280, 6);
    g.fillStyle = '#b91c1c'; g.beginPath(); g.arc(240, 470, 34, 0, Math.PI * 2); g.fill();
  }
  const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace;
  return new THREE.Mesh(new THREE.PlaneGeometry(wM, hM), new THREE.MeshStandardMaterial({ map: tex, roughness: 0.72 }));
}

export function makeGerm(size = 0.56) {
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
