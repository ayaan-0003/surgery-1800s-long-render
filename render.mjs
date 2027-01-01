// Dual-mode headless Chromium renderer for surgery-1800s-long (1920x1080 @ 30fps)
// Usage:
//   Stills: node render.mjs stills 10,800,1600 1 0.90
//   Pipe  : node render.mjs pipe out/ch00.mp4 0-1200 0.92 [gpu|cpu|auto]
import http from 'http';
import fs from 'fs';
import path from 'path';
import { spawn } from 'child_process';
import { createRequire } from 'module';

// Resolve Playwright cleanly from local node_modules
import { chromium } from 'playwright';

const [, , mode, target, spec, qualStr = '0.92', gpuMode = 'auto'] = process.argv;
if (!mode || !target || !spec) {
  console.error('Usage: node render.mjs <stills|pipe> <outDirOrMp4> <spec> [qual] [auto|gpu|cpu]');
  process.exit(1);
}
const qual = +qualStr;

const frames = [];
for (const part of spec.split(',')) {
  if (part.includes('-')) {
    const [a, b] = part.split('-').map(Number);
    for (let f = a; f <= b; f++) frames.push(f);
  } else frames.push(+part);
}

const root = path.resolve('web');
const mime = {
  '.js': 'text/javascript', '.html': 'text/html', '.json': 'application/json',
  '.ttf': 'font/ttf', '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg',
  '.glb': 'model/gltf-binary', '.gltf': 'model/gltf+json', '.hdr': 'application/octet-stream',
};
const srv = http.createServer((q, s) => {
  const url = decodeURIComponent(q.url.split('?')[0]);
  const p = path.join(root, url === '/' ? 'index.html' : url);
  if (!fs.existsSync(p) || fs.statSync(p).isDirectory()) { console.log('404:', url); s.writeHead(404); return s.end(); }
  s.writeHead(200, { 'Content-Type': mime[path.extname(p)] || 'application/octet-stream' });
  fs.createReadStream(p).pipe(s);
}).listen(0);
await new Promise(r => srv.on('listening', r));

const candidates = [];
if (gpuMode === 'cpu') {
  candidates.push({ label: 'cpu-swiftshader', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage', '--no-sandbox'] });
} else if (process.platform === 'linux' && fs.existsSync('/dev/nvidia0')) {
  candidates.push({ label: 'gpu-egl', args: ['--use-gl=angle', '--use-angle=gl-egl', '--enable-webgl', '--ignore-gpu-blocklist', '--disable-dev-shm-usage', '--no-sandbox'] });
  candidates.push({ label: 'gpu-vulkan', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-features=Vulkan', '--enable-webgl', '--ignore-gpu-blocklist', '--disable-dev-shm-usage', '--no-sandbox'] });
  candidates.push({ label: 'gpu-desktop', args: ['--use-gl=egl', '--enable-webgl', '--ignore-gpu-blocklist', '--disable-dev-shm-usage', '--no-sandbox'] });
  candidates.push({ label: 'cpu-swiftshader-fallback', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage', '--no-sandbox'] });
} else if (gpuMode === 'gpu') {
  candidates.push({ label: 'gpu-vulkan', args: ['--use-gl=angle', '--use-angle=vulkan', '--enable-features=Vulkan', '--ignore-gpu-blocklist', '--disable-dev-shm-usage', '--no-sandbox'] });
  candidates.push({ label: 'cpu-swiftshader-fallback', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage', '--no-sandbox'] });
} else {
  candidates.push({ label: 'cpu-swiftshader', args: ['--use-angle=swiftshader', '--enable-unsafe-swiftshader', '--ignore-gpu-blocklist', '--disable-dev-shm-usage', '--no-sandbox'] });
}

async function launchPage(args) {
  const browser = await chromium.launch({ headless: true, args });
  const pg = await browser.newPage({ viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1 });
  pg.on('console', m => { if (m.type() === 'error') console.log('PAGEERR:', m.text()); });
  pg.on('pageerror', e => console.log('ERR:', e.message));
  await pg.goto(`http://localhost:${srv.address().port}/index.html`);
  await pg.waitForFunction(() => window.ready || window.err, null, { timeout: 120000 });
  if (await pg.evaluate(() => window.err)) {
    const msg = await pg.evaluate(() => window.errMsg || 'unknown');
    await browser.close();
    throw new Error('WebGL scene boot failed: ' + msg);
  }
  const rendererName = await pg.evaluate(() => window.glRenderer || 'unknown');
  return { browser, pg, rendererName };
}

let ctx = null;
for (const c of candidates) {
  try {
    console.log(`Trying WebGL backend: ${c.label}...`);
    ctx = await launchPage(c.args);
    break;
  } catch (e) {
    console.warn(`Backend ${c.label} failed: ${e.message}`);
  }
}
if (!ctx) { console.error('No WebGL backend succeeded'); process.exit(1); }

const { browser, pg, rendererName } = ctx;
console.log(`WebGL renderer: ${rendererName} | Mode: ${mode} | Frames: ${frames.length}`);

const t0 = Date.now();
if (mode === 'stills') {
  fs.mkdirSync(target, { recursive: true });
  // Warm up the exact starting frame twice before piping so shadows, shaders, and PBR textures are 100% resident!
  if (frames.length > 0) {
    await pg.evaluate((f) => { window.renderFrame(f); window.renderFrame(f); }, frames[0]);
  }
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    const d = await pg.evaluate(([f, q]) => {
      window.renderFrame(f);
      return document.getElementById('out').toDataURL('image/jpeg', q);
    }, [f, qual]);
    fs.writeFileSync(path.join(target, `f${String(f).padStart(5, '0')}.jpg`), Buffer.from(d.split(',')[1], 'base64'));
    console.log(`still ${i + 1}/${frames.length} (f=${f}) ${((Date.now() - t0) / (i + 1) / 1000).toFixed(2)} s/f`);
  }
} else if (mode === 'pipe') {
  fs.mkdirSync(path.dirname(path.resolve(target)), { recursive: true });
  const ff = spawn('ffmpeg', [
    '-v', 'error', '-y',
    '-f', 'image2pipe', '-vcodec', 'mjpeg', '-framerate', '30', '-i', '-',
    '-r', '30', '-fps_mode', 'cfr',
    '-c:v', 'libx264', '-preset', 'fast', '-crf', '20',
    '-profile:v', 'high', '-level', '4.1', '-pix_fmt', 'yuv420p',
    '-g', '30', '-keyint_min', '30', '-sc_threshold', '0', '-bf', '0',
    '-video_track_timescale', '90000',
    '-movflags', '+faststart', target,
  ], { stdio: ['pipe', 'inherit', 'inherit'] });

  const ffDone = new Promise((res, rej) => {
    ff.on('exit', c => (c === 0 ? res() : rej(new Error(`ffmpeg exited ${c}`))));
  });

  // Warm up the exact starting frame twice before piping so shadows, shaders, and PBR textures are 100% resident!
  if (frames.length > 0) {
    await pg.evaluate((f) => { window.renderFrame(f); window.renderFrame(f); }, frames[0]);
  }
  for (let i = 0; i < frames.length; i++) {
    const f = frames[i];
    const d = await pg.evaluate(([f, q]) => {
      window.renderFrame(f);
      return document.getElementById('out').toDataURL('image/jpeg', q);
    }, [f, qual]);
    const buf = Buffer.from(d.split(',')[1], 'base64');
    if (!ff.stdin.write(buf)) await new Promise(r => ff.stdin.once('drain', r));
    if ((i + 1) % 30 === 0 || i === frames.length - 1) {
      const elapsed = (Date.now() - t0) / 1000;
      const fps = (i + 1) / elapsed;
      const eta = (frames.length - i - 1) / Math.max(0.01, fps);
      console.log(`frame ${i + 1}/${frames.length} (${fps.toFixed(2)} fps, ETA ${eta.toFixed(0)}s)`);
    }
  }
  ff.stdin.end();
  await ffDone;
  console.log(`Saved ${target} (${frames.length} frames) in ${((Date.now() - t0) / 1000).toFixed(1)}s`);
}

await browser.close();
srv.close();
