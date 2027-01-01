// Real Photographic CC0 1K PBR Material & HDRI Loader (Poly Haven)
// Every wall, floor, wood plank, brick, marble tile, and Victorian cloth coat uses real Albedo + Normal + Roughness maps!
import * as THREE from 'three';
import { RGBELoader } from 'three/addons/loaders/RGBELoader.js';

const texPromises = [];
const tLoader = new THREE.TextureLoader();
const hdrLoader = new RGBELoader();

function loadTex(path, srgb = false, repX = 4, repY = 4) {
  const t = new THREE.Texture();
  const p = tLoader.loadAsync(path).then((loaded) => {
    t.image = loaded.image;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(repX, repY);
    t.anisotropy = 8;
    t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    t.needsUpdate = true;
    return t;
  });
  texPromises.push(p);
  return t;
}

export async function waitAllTextures() {
  await Promise.all(texPromises);
}

export function loadPBRSet(shortName, repX = 4, repY = 4, opts = {}) {
  const base = `./assets/tex/${shortName}`;
  const m = new THREE.MeshStandardMaterial({
    map: loadTex(`${base}_diff.jpg`, true, repX, repY),
    normalMap: loadTex(`${base}_nor.jpg`, false, repX, repY),
    roughnessMap: loadTex(`${base}_rough.jpg`, false, repX, repY),
    normalScale: new THREE.Vector2(opts.normalScale ?? 1.15, opts.normalScale ?? 1.15),
    roughness: opts.roughness ?? 1.0,
    metalness: opts.metalness ?? 0.0,
    color: opts.color ? new THREE.Color(opts.color) : new THREE.Color('#ffffff'),
    envMapIntensity: opts.envMapIntensity ?? 0.25,
  });
  return m;
}

export function loadFabricMat(colorHex, rep = 6, rough = 1.0) {
  const base = './assets/tex/fabric';
  return new THREE.MeshStandardMaterial({
    color: new THREE.Color(colorHex),
    normalMap: loadTex(`${base}_nor.jpg`, false, rep, rep),
    normalScale: new THREE.Vector2(0.85, 0.85),
    roughness: 0.88,
    metalness: 0.0,
    envMapIntensity: 0.16,
  });
}

export function loadHDRIEnv(renderer, hdrPath) {
  return new Promise((resolve, reject) => {
    hdrLoader.load(hdrPath, (hdr) => {
      hdr.mapping = THREE.EquirectangularReflectionMapping;
      const pmrem = new THREE.PMREMGenerator(renderer);
      pmrem.compileEquirectangularShader();
      const envRT = pmrem.fromEquirectangular(hdr);
      hdr.dispose();
      pmrem.dispose();
      resolve(envRT.texture);
    }, undefined, reject);
  });
}

export function makeContactAOTex() {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 128;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(64, 64, 4, 64, 64, 62);
  gr.addColorStop(0, 'rgba(5,7,12,0.68)');
  gr.addColorStop(0.55, 'rgba(5,7,12,0.28)');
  gr.addColorStop(1, 'rgba(5,7,12,0.0)');
  g.fillStyle = gr;
  g.fillRect(0, 0, 128, 128);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}

export function makeSoftParticleTex(col = '#fff6d6') {
  const cv = document.createElement('canvas');
  cv.width = cv.height = 64;
  const g = cv.getContext('2d');
  const gr = g.createRadialGradient(32, 32, 1, 32, 32, 30);
  gr.addColorStop(0, col);
  gr.addColorStop(0.32, col + 'bb');
  gr.addColorStop(1, col + '00');
  g.fillStyle = gr;
  g.fillRect(0, 0, 64, 64);
  const t = new THREE.CanvasTexture(cv);
  t.colorSpace = THREE.SRGBColorSpace;
  return t;
}
