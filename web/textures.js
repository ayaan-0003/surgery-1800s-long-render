// Procedural painted CanvasTextures for rich tactile 2.5D stylized worlds
import * as THREE from './lib/three.module.js';

function makeTex(size, drawFn, repX = 1, repY = 1) {
  const cv = document.createElement('canvas');
  cv.width = cv.height = size;
  const g = cv.getContext('2d');
  drawFn(g, size);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(repX, repY);
  t.anisotropy = 4;
  return t;
}

export function woodPlanks(base = '#6b472d', seam = '#332014', repX = 4, repY = 4, sawdust = false) {
  return makeTex(512, (g, s) => {
    g.fillStyle = base;
    g.fillRect(0, 0, s, s);
    const rows = 8;
    const rh = s / rows;
    for (let r = 0; r < rows; r++) {
      const shade = ((r * 37) % 19) - 9;
      g.fillStyle = `rgba(${shade > 0 ? 255 : 0},${shade > 0 ? 225 : 0},${shade > 0 ? 180 : 0},${Math.abs(shade) * 0.008})`;
      g.fillRect(0, r * rh, s, rh);
      // Grain strokes
      for (let i = 0; i < 18; i++) {
        g.strokeStyle = i % 2 ? 'rgba(255,220,175,0.06)' : 'rgba(30,15,5,0.08)';
        g.lineWidth = 2;
        g.beginPath();
        const yy = r * rh + (i / 18) * rh;
        g.moveTo(0, yy);
        g.bezierCurveTo(s * 0.3, yy + Math.sin(i + r) * 5, s * 0.7, yy - Math.cos(i) * 5, s, yy);
        g.stroke();
      }
      g.fillStyle = seam;
      g.fillRect(0, r * rh, s, 3);
      const jx = ((r * 173 + 90) % s);
      g.fillRect(jx, r * rh, 3, rh);
    }
    if (sawdust) {
      for (let i = 0; i < 420; i++) {
        const x = (Math.sin(i * 12.9898) * 43758.5453) % 1;
        const y = (Math.sin(i * 78.233) * 43758.5453) % 1;
        g.fillStyle = i % 3 ? 'rgba(222,190,126,0.42)' : 'rgba(182,145,88,0.35)';
        g.fillRect(Math.abs(x) * s, Math.abs(y) * s, 3 + (i % 3), 2 + (i % 2));
      }
    }
  }, repX, repY);
}

export function brickWall(base = '#5d473d', brick = '#73584b', mortar = '#362721', repX = 4, repY = 2) {
  return makeTex(512, (g, s) => {
    g.fillStyle = mortar;
    g.fillRect(0, 0, s, s);
    const rows = 8, cols = 4;
    const rh = s / rows, cw = s / cols;
    for (let r = 0; r < rows; r++) {
      const off = (r % 2) * (cw / 2);
      for (let c = -1; c <= cols; c++) {
        const jit = ((r * 13 + c * 29) % 15) - 7;
        g.fillStyle = (r + c) % 3 === 0 ? base : brick;
        g.fillRect(c * cw + off + 4, r * rh + 4, cw - 8, rh - 8);
        g.fillStyle = `rgba(${jit > 0 ? 255 : 15},${jit > 0 ? 230 : 10},${jit > 0 ? 200 : 10},${Math.abs(jit) * 0.012})`;
        g.fillRect(c * cw + off + 4, r * rh + 4, cw - 8, rh - 8);
      }
    }
  }, repX, repY);
}

export function plasterWall(base = '#d7cbb5', stain = '#9b8c72', repX = 2, repY = 1) {
  return makeTex(512, (g, s) => {
    g.fillStyle = base;
    g.fillRect(0, 0, s, s);
    for (let i = 0; i < 65; i++) {
      const x = Math.abs(Math.sin(i * 41.3)) * s;
      const y = Math.abs(Math.cos(i * 27.1)) * s;
      const rad = 28 + (i % 5) * 18;
      const grad = g.createRadialGradient(x, y, 2, x, y, rad);
      grad.addColorStop(0, stain + '20');
      grad.addColorStop(1, stain + '00');
      g.fillStyle = grad;
      g.fillRect(x - rad, y - rad, rad * 2, rad * 2);
    }
    // Wainscoting seam hint
    g.fillStyle = 'rgba(0,0,0,0.08)';
    g.fillRect(0, s * 0.68, s, 6);
  }, repX, repY);
}

export function checkFloor(c1 = '#ddd6c8', c2 = '#516068', repX = 6, repY = 4) {
  return makeTex(512, (g, s) => {
    const n = 4, w = s / n;
    for (let y = 0; y < n; y++) {
      for (let x = 0; x < n; x++) {
        g.fillStyle = (x + y) % 2 === 0 ? c1 : c2;
        g.fillRect(x * w, y * w, w, w);
        g.strokeStyle = 'rgba(0,0,0,0.12)';
        g.lineWidth = 3;
        g.strokeRect(x * w, y * w, w, w);
      }
    }
  }, repX, repY);
}

export function modernTile(c1 = '#eef6fb', grout = '#c4d8e6', repX = 6, repY = 4) {
  return makeTex(512, (g, s) => {
    g.fillStyle = c1;
    g.fillRect(0, 0, s, s);
    const n = 4, w = s / n;
    g.strokeStyle = grout;
    g.lineWidth = 4;
    for (let i = 0; i <= n; i++) {
      g.beginPath(); g.moveTo(i * w, 0); g.lineTo(i * w, s); g.stroke();
      g.beginPath(); g.moveTo(0, i * w); g.lineTo(s, i * w); g.stroke();
    }
  }, repX, repY);
}

export function contactShadowTex() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  const grad = g.createRadialGradient(64, 64, 6, 64, 64, 60);
  grad.addColorStop(0, 'rgba(8,10,18,0.62)');
  grad.addColorStop(0.55, 'rgba(8,10,18,0.24)');
  grad.addColorStop(1, 'rgba(8,10,18,0.0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function bumpNoiseTex(repX = 4, repY = 4) {
  return makeTex(256, (g, s) => {
    const img = g.createImageData(s, s);
    for (let i = 0; i < img.data.length; i += 4) {
      const p = i / 4;
      const x = p % s, y = Math.floor(p / s);
      const v = Math.floor(110 + Math.sin(x * 0.21) * 28 + Math.cos(y * 0.13) * 24 + (((x * 37 ^ y * 17) & 31) * 1.4));
      img.data[i] = img.data[i + 1] = img.data[i + 2] = Math.max(0, Math.min(255, v));
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  }, repX, repY);
}

export function softParticleTex(col = '#ffffff') {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 1, 32, 32, 30);
  gr.addColorStop(0, col);
  gr.addColorStop(0.35, col + 'aa');
  gr.addColorStop(1, col + '00');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
