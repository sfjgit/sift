// File: celebrate.ts
// Path: src/lib/celebrate.ts
//
// A small reward when someone logs real work (a call, a comment, a meeting, a task done):
// a three.js burst of light from the button they pressed, ~1 s, then everything is disposed.
//  • three is loaded only the first time (it is already a dependency — the AI orb, the landing globe)
//  • nothing runs for people who ask for reduced motion
//  • fires `sift:worked`, so the top-bar Today counter refreshes and bumps
// Call it after the save succeeded, never before.

let lastX = -1;
let lastY = -1;
if (typeof window !== 'undefined') {
  window.addEventListener(
    'pointerdown',
    e => {
      lastX = e.clientX;
      lastY = e.clientY;
    },
    { capture: true, passive: true }
  );
}

export type WorkKind = 'call' | 'comment' | 'email' | 'meeting' | 'task';

const PALETTE: Record<WorkKind, number[]> = {
  call: [0x22c55e, 0x4ade80, 0xa3e635, 0xfacc15],
  comment: [0x6366f1, 0x818cf8, 0x38bdf8, 0xe879f9],
  email: [0x0ea5e9, 0x38bdf8, 0x67e8f9, 0x818cf8],
  meeting: [0xf59e0b, 0xfbbf24, 0xf472b6, 0xfb7185],
  task: [0x14b8a6, 0x2dd4bf, 0x4ade80, 0x60a5fa],
};

let running = 0;

export function celebrate(kind: WorkKind = 'task') {
  if (typeof window === 'undefined') return;
  window.dispatchEvent(new CustomEvent('sift:worked', { detail: { kind } }));
  if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  if (running >= 2) return; // a burst of bursts helps no one
  const x = lastX >= 0 ? lastX : window.innerWidth / 2;
  const y = lastY >= 0 ? lastY : window.innerHeight / 2;
  running++;
  void burst(x, y, PALETTE[kind])
    .catch(() => {})
    .finally(() => {
      running--;
    });
}

async function burst(cx: number, cy: number, colors: number[]) {
  const THREE = await import('three');
  const w = window.innerWidth;
  const h = window.innerHeight;

  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  Object.assign(canvas.style, {
    position: 'fixed',
    inset: '0',
    width: '100vw',
    height: '100vh',
    pointerEvents: 'none',
    zIndex: '9999',
  });
  document.body.appendChild(canvas);

  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(w, h, false);

  // screen-space camera: 1 unit = 1 CSS pixel, origin top-left
  const camera = new THREE.OrthographicCamera(0, w, 0, h, -10, 10);
  const scene = new THREE.Scene();

  // a soft round sprite drawn once
  const dot = document.createElement('canvas');
  dot.width = dot.height = 64;
  const g = dot.getContext('2d')!;
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grad.addColorStop(0, 'rgba(255,255,255,1)');
  grad.addColorStop(0.35, 'rgba(255,255,255,0.85)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 64, 64);
  const tex = new THREE.CanvasTexture(dot);

  // particles: fly out, slow down, fall a little, fade
  const N = 90;
  const pos = new Float32Array(N * 3);
  const col = new Float32Array(N * 3);
  const vel: { x: number; y: number }[] = [];
  const c = new THREE.Color();
  for (let i = 0; i < N; i++) {
    pos[i * 3] = cx;
    pos[i * 3 + 1] = cy;
    pos[i * 3 + 2] = 0;
    const a = Math.random() * Math.PI * 2;
    const s = 3 + Math.random() * 7;
    vel.push({ x: Math.cos(a) * s, y: Math.sin(a) * s - 2.5 });
    c.setHex(colors[i % colors.length]);
    col[i * 3] = c.r;
    col[i * 3 + 1] = c.g;
    col[i * 3 + 2] = c.b;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
  const mat = new THREE.PointsMaterial({
    size: 11,
    map: tex,
    vertexColors: true,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    sizeAttenuation: false,
  });
  scene.add(new THREE.Points(geo, mat));

  // a ring that ripples out from the button
  const ringGeo = new THREE.RingGeometry(0.82, 1, 64);
  const ringMat = new THREE.MeshBasicMaterial({
    color: colors[0],
    transparent: true,
    opacity: 0.7,
    side: THREE.DoubleSide,
  });
  const ring = new THREE.Mesh(ringGeo, ringMat);
  ring.position.set(cx, cy, 0);
  scene.add(ring);

  const DURATION = 1100;
  const t0 = performance.now();
  await new Promise<void>(resolve => {
    const frame = (now: number) => {
      const t = Math.min(1, (now - t0) / DURATION);
      for (let i = 0; i < N; i++) {
        const v = vel[i];
        v.x *= 0.955;
        v.y = v.y * 0.955 + 0.22; // gravity (y grows downward)
        pos[i * 3] += v.x;
        pos[i * 3 + 1] += v.y;
      }
      geo.attributes.position.needsUpdate = true;
      mat.opacity = 1 - t * t;
      mat.size = 11 * (1 - t * 0.5);
      const r = 14 + 90 * (1 - Math.pow(1 - Math.min(1, t * 1.6), 3));
      ring.scale.set(r, r, 1);
      ringMat.opacity = 0.7 * Math.max(0, 1 - t * 1.6);
      renderer.render(scene, camera);
      if (t < 1) requestAnimationFrame(frame);
      else resolve();
    };
    requestAnimationFrame(frame);
  });

  geo.dispose();
  mat.dispose();
  tex.dispose();
  ringGeo.dispose();
  ringMat.dispose();
  renderer.dispose();
  renderer.forceContextLoss();
  canvas.remove();
}
