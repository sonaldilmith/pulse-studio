/* PULSE — Generative Art Studio
   Flow-field particle renderer. No dependencies. */

(() => {
  'use strict';

  /* ---------------------------------- utils --------------------------------- */
  const APP_VERSION = '4.2.0';
  const TAU = Math.PI * 2;
  const $ = (id) => document.getElementById(id);

  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  const fade = (t) => t * t * t * (t * (t * 6 - 15) + 10);

  function makeNoise(seed) {
    const rnd = mulberry32(seed);
    const perm = new Uint8Array(256);
    for (let i = 0; i < 256; i++) perm[i] = i;
    for (let i = 255; i > 0; i--) {
      const j = (rnd() * (i + 1)) | 0;
      const t = perm[i]; perm[i] = perm[j]; perm[j] = t;
    }
    const p = new Uint8Array(512);
    for (let i = 0; i < 512; i++) p[i] = perm[i & 255];

    const hash = (x, y, z) => p[(p[(p[x & 255] + (y & 255)) & 255] + (z & 255)) & 255] / 255;

    return function noise3(x, y, z) {
      const xi = Math.floor(x), yi = Math.floor(y), zi = Math.floor(z);
      const xf = x - xi, yf = y - yi, zf = z - zi;
      const u = fade(xf), v = fade(yf), w = fade(zf);

      const n000 = hash(xi, yi, zi), n100 = hash(xi + 1, yi, zi);
      const n010 = hash(xi, yi + 1, zi), n110 = hash(xi + 1, yi + 1, zi);
      const n001 = hash(xi, yi, zi + 1), n101 = hash(xi + 1, yi, zi + 1);
      const n011 = hash(xi, yi + 1, zi + 1), n111 = hash(xi + 1, yi + 1, zi + 1);

      const x00 = n000 + (n100 - n000) * u;
      const x10 = n010 + (n110 - n010) * u;
      const x01 = n001 + (n101 - n001) * u;
      const x11 = n011 + (n111 - n011) * u;
      const y0 = x00 + (x10 - x00) * v;
      const y1 = x01 + (x11 - x01) * v;
      return y0 + (y1 - y0) * w;
    };
  }

  /* -------------------------------- palettes -------------------------------- */
  const PALETTES = [
    { name: 'Nebula', bg: '#07070c', colors: ['#7c5cff', '#22d3ee', '#ff4d9d', '#ffd166', '#5ee7a0'] },
    { name: 'Ember',  bg: '#0b0605', colors: ['#ff6b1a', '#ff2d55', '#ffb703', '#ffe066', '#9d4edd'] },
    { name: 'Glacier',bg: '#04080d', colors: ['#a8e6ff', '#3b82f6', '#e2f7ff', '#6ee7f9', '#c084fc'] },
    { name: 'Moss',   bg: '#050a06', colors: ['#5ee7a0', '#a3e635', '#14b8a6', '#fde68a', '#38bdf8'] },
    { name: 'Mono',   bg: '#0a0a0a', colors: ['#ffffff', '#b0b0b0', '#7c7c7c', '#e5e5e5', '#4a4a4a'] },
    { name: 'Candy',  bg: '#0a0610', colors: ['#ff85c0', '#b37feb', '#69c0ff', '#ffd666', '#95de64'] },
    { name: 'Sakura', bg: '#0d0508', colors: ['#ffb3c7', '#ff5c8a', '#ffd6a5', '#c77dff', '#ffe4ec'] },
    { name: 'Toxic',  bg: '#050a04', colors: ['#c6ff00', '#00ffc8', '#7cff4f', '#e7ff8c', '#00b3ff'] },
    { name: 'Abyss',  bg: '#03060b', colors: ['#00c2ff', '#0066ff', '#4de1c1', '#b6f2ff', '#6d5efc'] },
    { name: 'Dusk',   bg: '#0a0612', colors: ['#ff9e64', '#ff6b9d', '#a78bfa', '#fbbf24', '#f472b6'] },
    { name: 'Frost',  bg: '#04070d', colors: ['#e0f2ff', '#7dd3fc', '#a5b4fc', '#f0abfc', '#67e8f9'] },
    { name: 'Citrus', bg: '#0a0803', colors: ['#fde047', '#fb923c', '#a3e635', '#f472b6', '#facc15'] },
  ];

  const BASE_PALETTE_COUNT = PALETTES.length;
  try {
    const savedPalettes = JSON.parse(localStorage.getItem('pulse.palettes') || '[]');
    if (Array.isArray(savedPalettes)) {
      for (const p of savedPalettes) {
        if (p && typeof p.name === 'string' && typeof p.bg === 'string' &&
            Array.isArray(p.colors) && p.colors.length >= 5) {
          PALETTES.push({ name: p.name, bg: p.bg, colors: p.colors.slice(0, 5) });
        }
      }
    }
  } catch (e) { /* storage unavailable */ }

  /* --------------------------------- config --------------------------------- */
  const DEFAULTS = {
    palette: 0, speed: 1.2, scale: 1.0, turb: 0.5, push: 0.6,
    count: 900, fadeAmt: 0.06, life: 260, width: 1.3, glow: 0.55,
    grain: 0.35, vignette: 0.6, depth: 0.5, colorMode: 0, field: 0, symmetry: 0, pointerMode: 0,
  };

  const PRESETS = [
    { name: 'Drift',   ...DEFAULTS },
    { name: 'Storm',   ...DEFAULTS, palette: 1, speed: 2.6, scale: 1.8, turb: 1.2, push: 0.9, count: 1400, fadeAmt: 0.03,  life: 180, width: 0.9, glow: 0.35, depth: 0.85, field: 1 },
    { name: 'Solar',   ...DEFAULTS, palette: 2, speed: 0.8, scale: 0.7, turb: 0.3, push: 0.4, count: 1500, fadeAmt: 0.02,  life: 520, width: 1.6, glow: 0.85, depth: 0.6, field: 3, symmetry: 3, colorMode: 3 },
    { name: 'Etch',    ...DEFAULTS, palette: 4, speed: 1.5, scale: 1.4, turb: 0.9, push: 0.5, count: 600,  fadeAmt: 0.012, life: 420, width: 0.8, glow: 0.1, depth: 0.2, symmetry: 1 },
    { name: 'Meadow',  ...DEFAULTS, palette: 3, speed: 1.0, scale: 1.1, turb: 0.45, push: 0.5, count: 1100, fadeAmt: 0.045, life: 300, width: 1.2, glow: 0.45, depth: 0.55, field: 2, symmetry: 2 },
    { name: 'Aurora',  ...DEFAULTS, palette: 2, speed: 1.0, scale: 0.9, turb: 0.8, push: 0.5, count: 1600, fadeAmt: 0.025, life: 360, width: 1.1, glow: 0.85, depth: 0.8, field: 3 },
    { name: 'Prism',   ...DEFAULTS, palette: 5, speed: 1.3, scale: 1.2, turb: 0.55, push: 0.6, count: 1200, fadeAmt: 0.04, life: 280, width: 1.0, glow: 0.5, field: 4, symmetry: 2, colorMode: 1 },
    { name: 'Bloom',   ...DEFAULTS, palette: 6, speed: 1.1, scale: 0.9, turb: 0.4, push: 0.5, count: 1200, fadeAmt: 0.035, life: 320, width: 1.2, glow: 0.65, depth: 0.7, field: 2, symmetry: 2 },
    { name: 'Acid',    ...DEFAULTS, palette: 7, speed: 2.1, scale: 1.6, turb: 1.0, push: 0.8, count: 1500, fadeAmt: 0.02, life: 200, width: 0.9, glow: 0.7, depth: 0.9, field: 1 },
    { name: 'Nova',    ...DEFAULTS, palette: 8, speed: 1.4, scale: 1.0, turb: 0.6, push: 0.6, count: 1600, fadeAmt: 0.025, life: 300, width: 1.1, glow: 0.8, depth: 0.65, field: 5 },
    { name: 'Drape',   ...DEFAULTS, palette: 9, speed: 1.1, scale: 0.9, turb: 0.6, push: 0.5, count: 1300, fadeAmt: 0.03, life: 260, width: 1.1, glow: 0.55, depth: 0.7, field: 6, symmetry: 1 },
    { name: 'Frostbite', ...DEFAULTS, palette: 10, speed: 0.9, scale: 1.1, turb: 0.35, push: 0.5, count: 1100, fadeAmt: 0.035, life: 300, width: 1.1, glow: 0.6, depth: 0.45, field: 0 },
    { name: 'Chrysalis', ...DEFAULTS, palette: 11, speed: 1.0, scale: 1.0, turb: 0.5, push: 0.5, count: 420, fadeAmt: 0.1, life: 160, width: 0.8, glow: 0.25, depth: 0.35, field: 7, colorMode: 1 },
    { name: 'Nocturne', ...DEFAULTS, palette: 4, speed: 1.2, scale: 0.95, turb: 0.5, push: 0.5, count: 1400, fadeAmt: 0.03, life: 300, width: 1.1, glow: 0.6, depth: 0.5, field: 5, colorMode: 2 },
  ];

  const TITLE_A = ['Crimson', 'Silent', 'Neon', 'Lunar', 'Velvet', 'Electric', 'Amber', 'Midnight',
    'Fractal', 'Gentle', 'Wild', 'Frozen', 'Molten', 'Distant', 'Radiant', 'Hidden', 'Woven',
    'Fading', 'Bright', 'Slow', 'Deep', 'Lucid', 'Charged', 'Quiet'];
  const TITLE_B = ['Tide', 'Bloom', 'Ember', 'Drift', 'Nebula', 'Cascade', 'Pulse', 'Veil', 'Comet',
    'Orbit', 'Harbor', 'Garden', 'Lattice', 'Whisper', 'Symphony', 'Mirage', 'Aurora', 'Beacon',
    'Prism', 'Current', 'Canopy', 'Halo', 'Echo', 'Spire'];

  function artworkTitle(seed) {
    const h = Math.imul((seed + 1) | 0, 2654435761) >>> 0;
    return `${TITLE_A[h % TITLE_A.length]} ${TITLE_B[(h >>> 8) % TITLE_B.length]}`;
  }

  const FIELD_NAMES = ['Flow', 'Vortex', 'Waves', 'Curl', 'Ripple', 'Galaxy', 'Loom', 'Orbit'];
  const FIELD_COUNT = FIELD_NAMES.length;

  /* cos/sin for 60° kaleidoscope rotations */
  const KALEIDO = [];
  for (let k = 0; k < 6; k++) KALEIDO.push([Math.cos(k * TAU / 6), Math.sin(k * TAU / 6)]);

  const state = { ...DEFAULTS, seed: 1337, paused: false, time: 0 };
  let signatureOn = false;
  try { signatureOn = localStorage.getItem('pulse.signature') === '1'; } catch (e) { /* storage unavailable */ }
  const pointer = { x: -9999, y: -9999, active: false };

  /* grain tile + vignette, built once */
  const grainCanvas = document.createElement('canvas');
  grainCanvas.width = grainCanvas.height = 128;
  (() => {
    const g = grainCanvas.getContext('2d');
    const img = g.createImageData(128, 128);
    for (let i = 0; i < img.data.length; i += 4) {
      const v = 90 + Math.random() * 165;
      img.data[i] = img.data[i + 1] = img.data[i + 2] = v;
      img.data[i + 3] = 255;
    }
    g.putImageData(img, 0, 0);
  })();
  let grainPattern = null;

  /* ---------------------------------- engine -------------------------------- */
  const canvas = $('stage');
  let ctx = canvas.getContext('2d');

  let W = 0, H = 0, DPR = 1;
  let dprCap = 2;
  let pxScale = 1;
  let svgRecorder = null;
  let noise = makeNoise(state.seed);
  let particles = [];
  let rnd = mulberry32(state.seed);

  function resize() {
    DPR = Math.min(window.devicePixelRatio || 1, dprCap);
    W = canvas.clientWidth;
    H = canvas.clientHeight;
    canvas.width = Math.floor(W * DPR);
    canvas.height = Math.floor(H * DPR);
    ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
    clearCanvas();
    spawnAll();
    paintPreview();
  }

  function clearCanvas() {
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = PALETTES[state.palette].bg;
    ctx.fillRect(0, 0, W, H);
  }

  /* While paused the render loop is idle, so a short burst keeps the view in
     sync whenever parameters, palette or seed change. */
  function paintPreview(frames = 70) {
    if (!state.paused) return;
    for (let i = 0; i < frames; i++) step();
  }

  let previewTimer = null;
  function schedulePreview() {
    if (!state.paused) return;
    clearTimeout(previewTimer);
    previewTimer = setTimeout(() => { clearCanvas(); paintPreview(50); }, 120);
  }

  const DEPTH_TIERS = 3;
  const DEPTH_WIDTHS = [0.62, 1, 1.6];

  function buildBuckets(pal) {
    const mode = state.colorMode;
    let base;
    if (mode === 0) {
      base = pal.colors;
    } else if (mode === 1) {
      base = [];
      for (let i = 0; i < 24; i++) base.push(`hsl(${i * 15}, 92%, 62%)`);
    } else if (mode === 3 || mode === 4) {
      base = pal.colors;
    } else {
      base = [pal.colors[0], pal.colors[2]];
    }
    const colors = [];
    for (const c of base) for (let t = 0; t < DEPTH_TIERS; t++) colors.push(c);
    const buckets = colors.map((color) => (svgRecorder ? svgRecorder.newPath(color) : new Path2D()));
    return { buckets, colors };
  }

  function bucketIndex(p) {
    const mode = state.colorMode;
    let base;
    if (mode === 0) base = p.color;
    else if (mode === 1) {
      const h = ((p.angle / TAU) % 1 + 1) % 1;
      base = (h * 24) | 0;
    } else if (mode === 3) {
      const dx = p.x - W * 0.5, dy = p.y - H * 0.5;
      const r = Math.sqrt(dx * dx + dy * dy) / (0.5 * Math.sqrt(W * W + H * H));
      const n = PALETTES[state.palette].colors.length;
      base = Math.min(n - 1, (((r * 2.2) % 1) * n) | 0);
    } else if (mode === 4) {
      const n = PALETTES[state.palette].colors.length;
      base = Math.min(n - 1, Math.max(0, (((p.speed - 0.6) / 0.9) * n) | 0));
    } else base = p.color & 1;
    const v = 0.5 + (p.depth - 0.5) * state.depth;
    const tier = v < 1 / 3 ? 0 : v < 2 / 3 ? 1 : 2;
    return base * DEPTH_TIERS + tier;
  }

  function attractorStep(ax, ay) {
    const t = (state.turb - 0.5) * 0.4;
    const a = 1.4 + t, b = -2.3, c = 2.4 - t, d = -2.1;
    return [
      Math.sin(a * ay) - Math.cos(b * ax) + Math.sin(state.time * 0.9) * 0.05,
      Math.sin(c * ax) - Math.cos(d * ay),
    ];
  }

  function makeParticle() {
    const angle = rnd() * TAU;
    const ax = rnd() * 4 - 2;
    const ay = rnd() * 4 - 2;
    const p = {
      x: rnd() * W,
      y: rnd() * H,
      px: 0, py: 0,
      speed: 0.6 + rnd() * 0.9,
      age: (rnd() * state.life) | 0,
      life: state.life * (0.6 + rnd() * 0.9),
      color: (rnd() * PALETTES[state.palette].colors.length) | 0,
      depth: rnd(),
      ax, ay,
      angle,
    };
    if (state.field === 7) {
      const m = attractorStep(ax, ay);
      const span = Math.min(W, H) * 0.16 * state.scale;
      p.ax = m[0]; p.ay = m[1];
      p.x = W * 0.5 + m[0] * span;
      p.y = H * 0.5 + m[1] * span;
    }
    return p;
  }

  function spawnAll() {
    rnd = mulberry32(state.seed);
    particles = new Array(state.count);
    for (let i = 0; i < state.count; i++) particles[i] = makeParticle();
  }

  function resyncColors() {
    const n = PALETTES[state.palette].colors.length;
    for (const p of particles) p.color = (p.color + 1) % n;
  }

  /* Add one particle segment, replicating it according to the symmetry mode. */
  function addSegment(path, x0, y0, x1, y1) {
    path.moveTo(x0, y0);
    path.lineTo(x1, y1);
    const sym = state.symmetry;
    if (sym === 1) {
      path.moveTo(W - x0, y0); path.lineTo(W - x1, y1);
    } else if (sym === 2) {
      path.moveTo(W - x0, y0); path.lineTo(W - x1, y1);
      path.moveTo(x0, H - y0); path.lineTo(x1, H - y1);
      path.moveTo(W - x0, H - y0); path.lineTo(W - x1, H - y1);
    } else if (sym === 3) {
      const cx = W * 0.5, cy = H * 0.5;
      const ax = x0 - cx, ay = y0 - cy, bx = x1 - cx, by = y1 - cy;
      for (let k = 1; k < 6; k++) {
        const c = KALEIDO[k][0], s = KALEIDO[k][1];
        path.moveTo(cx + ax * c - ay * s, cy + ax * s + ay * c);
        path.lineTo(cx + bx * c - by * s, cy + bx * s + by * c);
      }
    }
  }

  let bgKey = '', bgFill = '';

  function step() {
    const { speed, scale, turb, fadeAmt, width, glow } = state;
    const pal = PALETTES[state.palette];

    // Trail fade (colour string cached per palette/fade pair)
    const key = pal.bg + fadeAmt;
    if (key !== bgKey) { bgKey = key; bgFill = hexToRgba(pal.bg, fadeAmt); }
    ctx.globalCompositeOperation = 'source-over';
    ctx.fillStyle = bgFill;
    ctx.fillRect(0, 0, W, H);

    state.time += 0.0016 * speed * 60 * 0.016;

    const { buckets, colors: bucketColors } = buildBuckets(pal);
    const scaleFactor = scale / (420 * pxScale);
    const stepPx = speed * 1.35 * pxScale;
    const t = state.time;
    const field = state.field;
    const cx = W * 0.5, cy = H * 0.5;

    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];

      const nx = p.x * scaleFactor;
      const ny = p.y * scaleFactor;
      let ang;

      if (field === 1) {
        // Vortex: tangential swirl around the centre, wobbling with the noise field
        const dx = p.x - cx, dy = p.y - cy;
        const n1 = noise(nx, ny, t);
        ang = Math.atan2(dy, dx) + Math.PI * 0.5 + (n1 - 0.5) * TAU * turb * 0.6;
      } else if (field === 2) {
        // Waves: interfering sine bands rolling through the canvas
        const n1 = noise(nx, ny, t);
        ang = Math.sin(p.y * scaleFactor * 2.1 + t * 9 + n1 * TAU) * Math.PI
            + Math.cos(p.x * scaleFactor * 1.7 - t * 6) * Math.PI * 0.5 * (0.4 + turb);
      } else if (field === 3) {
        // Curl: divergence-free field from the gradient of the noise potential
        const e = 0.06;
        const a = noise(nx + e, ny, t) - noise(nx - e, ny, t);
        const b = noise(nx, ny + e, t) - noise(nx, ny - e, t);
        ang = Math.atan2(a, -b) + (noise(nx + 9.1, ny + 3.3, t) - 0.5) * turb;
      } else if (field === 4) {
        // Ripple: two drifting sources whose concentric waves interfere
        const ox = Math.cos(t * 0.9) * W * 0.22, oy = Math.sin(t * 1.1) * H * 0.22;
        const dx1 = p.x - (cx + ox), dy1 = p.y - (cy + oy);
        const dx2 = p.x - (cx - ox), dy2 = p.y - (cy - oy);
        const r1 = Math.sqrt(dx1 * dx1 + dy1 * dy1) * scaleFactor;
        const r2 = Math.sqrt(dx2 * dx2 + dy2 * dy2) * scaleFactor;
        const wave = Math.sin(r1 * 16 - t * 8) + Math.sin(r2 * 16 + t * 6);
        const n1 = noise(nx, ny, t);
        ang = Math.atan2(dy1, dx1) + Math.PI * 0.5
            + wave * Math.PI * 0.35 * (0.3 + turb)
            + (n1 - 0.5) * turb * 1.2;
      } else if (field === 5) {
        // Galaxy: logarithmic spiral arms with a gentle inward pull
        const dx = p.x - cx, dy = p.y - cy;
        const d = Math.sqrt(dx * dx + dy * dy) + 1e-3;
        const n1 = noise(nx, ny, t);
        ang = Math.atan2(dy, dx) + Math.PI * 0.55
            + Math.log(d / pxScale + 24) * 1.15
            + (n1 - 0.5) * TAU * turb * 0.45;
      } else if (field === 6) {
        // Loom: soft vertical threads weaving left and right
        const n1 = noise(nx, ny, t);
        const weave = Math.sin(p.y * scaleFactor * 3.1 + t * 4 + n1 * TAU * 1.1);
        ang = Math.PI * 0.5 + weave * (0.4 + turb * 0.6) * 1.15 + (n1 - 0.5) * turb * 0.7;
      } else if (field === 7) {
        // Orbit: Clifford strange attractor — the motion block below maps it
        ang = 0;
      } else {
        // Flow: classic animated Perlin-style flow field
        const n1 = noise(nx, ny, t);
        const n2 = noise(nx + 42.1, ny - 17.3, t + 9.2);
        ang = (n1 * 2 - 1) * TAU * (0.6 + turb) + (n2 - 0.5) * turb * TAU;
      }

      // Pointer force: gently pushes particles away from the cursor.
      if (pointer.active && state.push > 0.01) {
        const dx = p.x - pointer.x;
        const dy = p.y - pointer.y;
        const d2 = dx * dx + dy * dy;
        const R = 170 * pxScale;
        if (d2 < R * R && d2 > 0.5) {
          const d = Math.sqrt(d2);
          const f = (1 - d / R) * state.push * 2.4;
          const mode = state.pointerMode;
          if (mode === 1) {
            p.x -= (dx / d) * f;
            p.y -= (dy / d) * f;
          } else if (mode === 2) {
            p.x += (-dy / d) * f;
            p.y += (dx / d) * f;
          } else {
            p.x += (dx / d) * f;
            p.y += (dy / d) * f;
          }
        }
      }

      if (field === 7) {
        const m = attractorStep(p.ax, p.ay);
        const span = Math.min(W, H) * 0.16 * scale;
        p.ax = Math.max(-4, Math.min(4, m[0]));
        p.ay = Math.max(-4, Math.min(4, m[1]));
        p.angle = Math.atan2(p.ay, p.ax);
        p.px = p.x;
        p.py = p.y;
        p.x = cx + p.ax * span;
        p.y = cy + p.ay * span;
      } else {
        p.angle = ang;

        p.px = p.x;
        p.py = p.y;
        p.x += Math.cos(ang) * p.speed * stepPx;
        p.y += Math.sin(ang) * p.speed * stepPx;

        if (field === 5) {
          const dx = p.x - cx, dy = p.y - cy;
          const d = Math.sqrt(dx * dx + dy * dy) + 1e-3;
          const pull = (0.42 * stepPx) / (1 + d / (140 * pxScale));
          p.x -= (dx / d) * pull;
          p.y -= (dy / d) * pull;
        }
      }

      p.age++;

      addSegment(buckets[bucketIndex(p)], p.px, p.py, p.x, p.y);

      // Respawning at edges with a fresh identity
      if (p.age > p.life || p.x < -20 || p.x > W + 20 || p.y < -20 || p.y > H + 20) {
        const fresh = makeParticle();
        fresh.age = 0;
        particles[i] = fresh;
      }
    }

    ctx.globalCompositeOperation = 'lighter';
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    const lw = width * pxScale;
    ctx.lineWidth = lw;

    // Glow without shadowBlur: a wide, faint pass underneath a crisp pass.
    for (let c = 0; c < buckets.length; c++) {
      const w = lw * DEPTH_WIDTHS[c % DEPTH_TIERS];
      ctx.strokeStyle = bucketColors[c];
      if (glow > 0.02) {
        ctx.lineWidth = w * 4.5;
        ctx.globalAlpha = 0.045 * glow;
        ctx.stroke(buckets[c]);
        ctx.lineWidth = w * 2.2;
        ctx.globalAlpha = 0.11 * glow;
        ctx.stroke(buckets[c]);
        ctx.lineWidth = w;
      }
      ctx.globalAlpha = 0.85;
      ctx.stroke(buckets[c]);
    }
    ctx.globalAlpha = 1;
    ctx.globalCompositeOperation = 'source-over';

    applyFilm();
  }

  /* Grain + vignette: baked into a single cached overlay canvas and blitted
     once per frame, so the expensive gradient/pattern/composite work is not
     repeated at 60 fps. */
  const filmCanvas = document.createElement('canvas');
  let filmKey = '';

  function ensureFilm() {
    const g = state.grain;
    const v = state.vignette;
    const key = `${W}x${H}:${g.toFixed(2)}:${v.toFixed(2)}`;
    if (key === filmKey) return;
    filmKey = key;
    filmCanvas.width = Math.max(1, Math.floor(W));
    filmCanvas.height = Math.max(1, Math.floor(H));
    const f = filmCanvas.getContext('2d');

    const vg = f.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.28, W / 2, H / 2, Math.max(W, H) * 0.78);
    vg.addColorStop(0, 'rgba(0,0,0,0)');
    vg.addColorStop(1, `rgba(0,0,0,${0.9 * v})`);
    f.fillStyle = vg;
    f.fillRect(0, 0, W, H);

    if (g > 0.005) {
      if (!grainPattern) grainPattern = f.createPattern(grainCanvas, 'repeat');
      f.globalAlpha = 0.05 * g;
      f.globalCompositeOperation = 'overlay';
      f.fillStyle = grainPattern;
      f.fillRect(0, 0, W, H);
      f.globalAlpha = 1;
      f.globalCompositeOperation = 'source-over';
    }
  }

  function applyFilm() {
    if (state.grain <= 0.005 && state.vignette <= 0.005) return;
    ensureFilm();
    ctx.globalCompositeOperation = 'source-over';
    ctx.drawImage(filmCanvas, 0, 0, W, H);
  }

  function hexToRgba(hex, a) {
    const h = hex.replace('#', '');
    const v = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    const num = parseInt(v, 16);
    const r = (num >> 16) & 255, g = (num >> 8) & 255, b = num & 255;
    return `rgba(${r},${g},${b},${a})`;
  }

  /* ---------------------------------- loop ---------------------------------- */
  let last = performance.now();
  let fpsAccum = 0, fpsFrames = 0, fpsTimer = 0;
  let slowWindows = 0;
  const STEP_MS = 1000 / 60;
  let stepAcc = 0;

  function frame(now) {
    const dt = Math.min(now - last, 100);
    last = now;

    /* The simulation advances at a fixed 60 Hz cadence regardless of the
       display's refresh rate, so speed is identical at 60/120/144 Hz. At most
       two steps run per frame and slow frames drop their backlog, so weak
       devices degrade gracefully instead of spiralling. */
    if (!state.paused) {
      stepAcc += dt;
      if (stepAcc > 120) stepAcc = STEP_MS;
      let steps = 0;
      while (stepAcc >= STEP_MS && steps < 2) {
        step();
        stepAcc -= STEP_MS;
        steps++;
      }
      if (stepAcc > STEP_MS) stepAcc = 0;
    } else {
      stepAcc = 0;
    }

    fpsAccum += dt; fpsFrames++;
    fpsTimer += dt;
    if (fpsTimer > 500) {
      const fps = 1000 / (fpsAccum / fpsFrames);
      $('fps').textContent = state.paused ? 'paused' : `${Math.round(fps)} fps`;
      if (!state.paused && fps < 26 && dprCap > 1 && (window.devicePixelRatio || 1) > 1) {
        slowWindows++;
        if (slowWindows >= 3) {
          dprCap = 1;
          slowWindows = 0;
          resize();
          toast('Lowered resolution to keep things smooth');
        }
      } else {
        slowWindows = 0;
      }
      fpsAccum = 0; fpsFrames = 0; fpsTimer = 0;
    }

    requestAnimationFrame(frame);
  }

  /* ---------------------------------- UI ------------------------------------ */
  function buildPalettes() {
    const grid = $('palette-grid');
    grid.innerHTML = '';
    PALETTES.forEach((p, i) => {
      const el = document.createElement('button');
      el.className = 'swatch' + (i === state.palette ? ' active' : '');
      el.title = (i >= BASE_PALETTE_COUNT ? `${p.name} — right-click to remove · ` : `${p.name} · `) + p.colors.join(' ');
      el.setAttribute('aria-label', `${p.name} palette`);
      el.setAttribute('aria-pressed', i === state.palette ? 'true' : 'false');
      el.style.background = `linear-gradient(135deg, ${p.colors[0]}, ${p.colors[2]}, ${p.colors[4]})`;
      el.addEventListener('click', () => {
        state.palette = i;
        syncSwatches();
        clearPresetSelection();
        resyncColors();
        clearCanvas();
        paintPreview();
        scheduleHash();
      });
      if (i >= BASE_PALETTE_COUNT) {
        el.addEventListener('contextmenu', (e) => {
          e.preventDefault();
          PALETTES.splice(i, 1);
          persistPalettes();
          if (state.palette >= PALETTES.length) state.palette = 0;
          buildPalettes();
          syncSwatches();
          resyncColors();
          clearCanvas();
          paintPreview();
          toast(`Removed ${p.name}`);
          scheduleHash();
        });
      }
      grid.appendChild(el);
    });
    const add = document.createElement('button');
    add.className = 'swatch add-swatch';
    add.textContent = '+';
    add.title = 'New custom palette';
    add.setAttribute('aria-label', 'New custom palette');
    add.addEventListener('click', () => {
      const builder = $('palette-builder');
      if (builder.hidden) {
        const pal = PALETTES[state.palette];
        $('pb-a').value = pal.colors[0];
        $('pb-b').value = pal.colors[2] || pal.colors[1];
      }
      builder.hidden = !builder.hidden;
    });
    grid.appendChild(add);
  }

  function mixHex(a, b, t) {
    const A = hexToRgb(a), B = hexToRgb(b);
    return '#' + A.map((v, i) => Math.round(v + (B[i] - v) * t).toString(16).padStart(2, '0')).join('');
  }

  function hslToHex(h, s, l) {
    s /= 100; l /= 100;
    const a = s * Math.min(l, 1 - l);
    const f = (n) => {
      const k = (n + h / 30) % 12;
      const c = l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1));
      return Math.round(c * 255).toString(16).padStart(2, '0');
    };
    return `#${f(0)}${f(8)}${f(4)}`;
  }

  function randomPalettePair() {
    const h1 = Math.random() * 360;
    const h2 = (h1 + 90 + Math.random() * 150) % 360;
    $('pb-a').value = hslToHex(h1, 82, 62);
    $('pb-b').value = hslToHex(h2, 82, 62);
  }

  function persistPalettes() {
    try {
      localStorage.setItem('pulse.palettes', JSON.stringify(PALETTES.slice(BASE_PALETTE_COUNT)));
    } catch (e) { /* storage unavailable */ }
  }

  function addCustomPalette() {
    const a = $('pb-a').value, b = $('pb-b').value;
    const pal = {
      name: `Custom ${PALETTES.length - BASE_PALETTE_COUNT + 1}`,
      bg: mixHex('#05050a', mixHex(a, b, 0.5), 0.08),
      colors: [a, mixHex(a, b, 0.25), mixHex(a, b, 0.5), mixHex(a, b, 0.75), b],
    };
    PALETTES.push(pal);
    persistPalettes();
    state.palette = PALETTES.length - 1;
    buildPalettes();
    syncSwatches();
    clearPresetSelection();
    resyncColors();
    clearCanvas();
    paintPreview();
    $('palette-builder').hidden = true;
    toast(`Added ${pal.name}`);
    scheduleHash();
  }

  function buildPresets() {
    const row = $('preset-row');
    row.innerHTML = '';
    PRESETS.forEach((preset, i) => {
      const btn = document.createElement('button');
      btn.className = 'preset-chip' + (i === 0 ? ' active' : '');
      btn.setAttribute('aria-pressed', i === 0 ? 'true' : 'false');
      const dot = document.createElement('span');
      dot.className = 'chip-dot';
      const pal = PALETTES[preset.palette];
      dot.style.background = `linear-gradient(135deg, ${pal.colors[0]}, ${pal.colors[2] || pal.colors[1]})`;
      btn.appendChild(dot);
      btn.appendChild(document.createTextNode(preset.name));
      btn.title = `${preset.name} — ${pal.name} · ${FIELD_NAMES[preset.field]}`;
      btn.addEventListener('click', () => {
        cancelPresetPreview();
        document.querySelectorAll('.preset-chip').forEach((c, k) => {
          const on = k === i;
          c.classList.toggle('active', on);
          c.setAttribute('aria-pressed', on ? 'true' : 'false');
        });
        applyPreset(preset);
      });
      btn.addEventListener('pointerenter', () => schedulePresetPreview(preset, btn));
      btn.addEventListener('pointerleave', cancelPresetPreview);
      btn.addEventListener('focus', () => schedulePresetPreview(preset, btn));
      btn.addEventListener('blur', cancelPresetPreview);
      row.appendChild(btn);
    });
    renderLooks();
  }

  /* Hovering a preset renders a small preview of it with the current seed. */
  const presetPreviewCache = new Map();
  let presetPreviewTimer = null;

  function cancelPresetPreview() {
    clearTimeout(presetPreviewTimer);
    presetPreviewTimer = null;
    const el = $('preset-preview');
    if (el) el.hidden = true;
  }

  function presetPreviewUrl(preset) {
    const key = `${preset.name}:${state.seed}`;
    if (presetPreviewCache.has(key)) return presetPreviewCache.get(key);
    const keep = {};
    for (const k of LOOK_KEYS) keep[k] = state[k];
    for (const k of LOOK_KEYS) if (k in preset) state[k] = preset[k];
    let off;
    try {
      off = renderAt(220, 124, 220 / Math.max(1, W), 140);
    } finally {
      for (const k of LOOK_KEYS) state[k] = keep[k];
    }
    const url = off.toDataURL('image/jpeg', 0.82);
    if (presetPreviewCache.size > 30) presetPreviewCache.clear();
    presetPreviewCache.set(key, url);
    return url;
  }

  function schedulePresetPreview(preset, chip) {
    clearTimeout(presetPreviewTimer);
    presetPreviewTimer = setTimeout(() => {
      try {
        const pal = PALETTES[preset.palette];
        $('preset-preview-img').src = presetPreviewUrl(preset);
        $('preset-preview-text').textContent = `${preset.name} — ${(pal || PALETTES[0]).name} · ${FIELD_NAMES[preset.field] || FIELD_NAMES[0]}`;
        const el = $('preset-preview');
        el.hidden = false;
        const r = chip.getBoundingClientRect();
        const width = 244;
        const height = 168;
        const left = Math.min(window.innerWidth - width - 8, Math.max(8, r.left + r.width / 2 - width / 2));
        let top = r.bottom + 8;
        if (top + height > window.innerHeight) top = Math.max(8, r.top - height - 8);
        el.style.left = left + 'px';
        el.style.top = top + 'px';
      } catch (e) { /* preview is best-effort */ }
    }, 260);
  }

  const LOOK_KEYS = ['palette', 'speed', 'scale', 'turb', 'push', 'count', 'fadeAmt', 'life',
    'width', 'glow', 'grain', 'vignette', 'depth', 'colorMode', 'field', 'symmetry', 'pointerMode'];
  let savedLooks = [];

  function loadLooks() {
    try {
      const raw = JSON.parse(localStorage.getItem('pulse.looks') || '[]');
      if (Array.isArray(raw)) {
        savedLooks = raw
          .filter((l) => l && typeof l.name === 'string' && l.values && typeof l.values === 'object')
          .slice(0, 24);
      }
    } catch (e) { savedLooks = []; }
  }

  function storeLooks() {
    try { localStorage.setItem('pulse.looks', JSON.stringify(savedLooks)); } catch (e) { /* storage unavailable */ }
  }

  function renderLooks() {
    const row = $('preset-row');
    row.querySelectorAll('.preset-chip.custom').forEach((el) => el.remove());
    savedLooks.forEach((look, i) => {
      const btn = document.createElement('button');
      btn.className = 'preset-chip custom';
      btn.setAttribute('aria-pressed', 'false');
      btn.textContent = look.name;
      btn.title = 'Saved look — double-click to rename, right-click to remove';
      btn.addEventListener('pointerenter', () => schedulePresetPreview({ name: look.name, ...look.values }, btn));
      btn.addEventListener('pointerleave', cancelPresetPreview);
      btn.addEventListener('focus', () => schedulePresetPreview({ name: look.name, ...look.values }, btn));
      btn.addEventListener('blur', cancelPresetPreview);
      btn.addEventListener('dblclick', () => {
        const name = window.prompt('Rename look', look.name);
        if (name && name.trim()) {
          look.name = name.trim().slice(0, 40);
          storeLooks();
          renderLooks();
        }
      });
      btn.addEventListener('click', () => {
        clearPresetSelection();
        btn.classList.add('active');
        btn.setAttribute('aria-pressed', 'true');
        const values = {};
        for (const k of LOOK_KEYS) {
          const v = look.values[k];
          if (typeof v === 'number' && isFinite(v)) values[k] = v;
        }
        applyPreset({ name: look.name, ...values });
      });
      btn.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        savedLooks.splice(i, 1);
        storeLooks();
        renderLooks();
        toast(`Removed look · ${look.name}`);
      });
      row.appendChild(btn);
    });
  }

  function saveLook() {
    const base = `${PALETTES[state.palette].name} · ${FIELD_NAMES[state.field]}`;
    let name = base, n = 2;
    while (savedLooks.some((l) => l.name === name)) name = `${base} ${n++}`;
    const values = {};
    for (const k of LOOK_KEYS) values[k] = state[k];
    savedLooks.push({ name, values });
    storeLooks();
    renderLooks();
    toast(`Saved look · ${name}`);
  }

  function applyPreset(preset) {
    const { name, ...values } = preset;
    Object.assign(state, values);
    syncSegments();
    refreshers.forEach((r) => r());
    syncSwatches();
    syncParticlePool();
    spawnAll();
    resyncColors();
    clearCanvas();
    paintPreview();
    scheduleHash();
  }

  function clearPresetSelection() {
    document.querySelectorAll('.preset-chip').forEach((c) => {
      c.classList.remove('active');
      c.setAttribute('aria-pressed', 'false');
    });
  }

  function setActivePreset(index) {
    document.querySelectorAll('.preset-chip').forEach((c, k) => {
      const on = k === index;
      c.classList.toggle('active', on);
      c.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
  }

  function syncSegments() {
    [['color-mode', 'colorMode'], ['field-mode', 'field'], ['symmetry-mode', 'symmetry'], ['pointer-mode', 'pointerMode']].forEach(([id, key]) => {
      document.querySelectorAll(`#${id} button`).forEach((b) => {
        const on = parseInt(b.dataset.mode, 10) === state[key];
        b.classList.toggle('active', on);
        b.setAttribute('aria-pressed', on ? 'true' : 'false');
      });
    });
  }

  function syncSwatches() {
    document.querySelectorAll('.swatch').forEach((s, k) => {
      const on = k === state.palette;
      s.classList.toggle('active', on);
      s.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    syncAccent();
  }

  function hexToRgb(hex) {
    const h = hex.replace('#', '');
    const v = h.length === 3 ? h.split('').map((c) => c + c).join('') : h;
    const num = parseInt(v, 16);
    return [(num >> 16) & 255, (num >> 8) & 255, num & 255];
  }

  function toneAccent(rgb) {
    const max = Math.max(...rgb);
    if (max > 214 && max > 0) return rgb.map((c) => Math.round((c * 214) / max));
    if (max < 70 && max > 0) return rgb.map((c) => Math.min(255, Math.round((c * 95) / max)));
    return rgb;
  }

  function syncAccent() {
    const pal = PALETTES[state.palette];
    const a = toneAccent(hexToRgb(pal.colors[0]));
    const b = toneAccent(hexToRgb(pal.colors[2] || pal.colors[1]));
    const root = document.documentElement.style;
    root.setProperty('--accent-rgb', a.join(', '));
    root.setProperty('--accent-2-rgb', b.join(', '));
    root.setProperty('--accent', `rgb(${a.join(', ')})`);
    root.setProperty('--accent-2', `rgb(${b.join(', ')})`);

    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.setAttribute('content', pal.bg);
    const fav = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="${pal.colors[0]}"/><stop offset="1" stop-color="${pal.colors[2] || pal.colors[1]}"/></linearGradient></defs><rect width="64" height="64" rx="16" fill="url(#g)"/><circle cx="32" cy="32" r="12.5" fill="none" stroke="#07070c" stroke-width="6" stroke-linecap="round" stroke-dasharray="56 23" transform="rotate(-45 32 32)"/><circle cx="32" cy="32" r="3.4" fill="#07070c"/></svg>`;
    const iconLink = document.querySelector('link[rel="icon"]');
    if (iconLink) iconLink.href = 'data:image/svg+xml,' + encodeURIComponent(fav);
  }

  function syncParticlePool() {
    if (particles.length < state.count) {
      while (particles.length < state.count) particles.push(makeParticle());
    } else {
      particles.length = state.count | 0;
    }
  }

  function bindSlider(id, outId, key, fmt, after) {
    const input = $(id), out = $(outId);
    const label = input.closest('.slider-row')?.querySelector('.slider-meta span');
    if (label) input.setAttribute('aria-label', label.textContent);
    const refresh = () => {
      out.textContent = fmt(state[key]);
      input.value = state[key];
    };
    input.addEventListener('input', () => {
      state[key] = parseFloat(input.value);
      out.textContent = fmt(state[key]);
      clearPresetSelection();
      if (after) after();
      schedulePreview();
      scheduleHash();
    });
    refresh();
    return refresh;
  }

  const refreshers = [];
  function bindAllSliders() {
    refreshers.push(bindSlider('rng-speed', 'out-speed', 'speed', (v) => v.toFixed(2)));
    refreshers.push(bindSlider('rng-scale', 'out-scale', 'scale', (v) => v.toFixed(2)));
    refreshers.push(bindSlider('rng-turb', 'out-turb', 'turb', (v) => v.toFixed(2)));
    refreshers.push(bindSlider('rng-push', 'out-push', 'push', (v) => v.toFixed(2)));
    refreshers.push(bindSlider('rng-count', 'out-count', 'count', (v) => String(v | 0), syncParticlePool));
    refreshers.push(bindSlider('rng-fade', 'out-fade', 'fadeAmt', (v) => v.toFixed(3)));
    refreshers.push(bindSlider('rng-life', 'out-life', 'life', (v) => String(v | 0), () => {
      for (const p of particles) p.life = state.life * (0.6 + Math.random() * 0.9);
    }));
    refreshers.push(bindSlider('rng-width', 'out-width', 'width', (v) => v.toFixed(2)));
    refreshers.push(bindSlider('rng-depth', 'out-depth', 'depth', (v) => v.toFixed(2)));
    refreshers.push(bindSlider('rng-glow', 'out-glow', 'glow', (v) => v.toFixed(2)));
    refreshers.push(bindSlider('rng-grain', 'out-grain', 'grain', (v) => v.toFixed(2)));
    refreshers.push(bindSlider('rng-vignette', 'out-vignette', 'vignette', (v) => v.toFixed(2)));
  }

  function bindSegmented(id, key) {
    const wrap = $(id);
    if (!wrap) return;
    wrap.querySelectorAll('button').forEach((btn) => {
      btn.addEventListener('click', () => {
        state[key] = parseInt(btn.dataset.mode, 10);
        clearPresetSelection();
        syncSegments();
        if (key === 'field') spawnAll();
        clearCanvas();
        paintPreview();
        scheduleHash();
      });
    });
  }

  function bindColorModes() {
    bindSegmented('color-mode', 'colorMode');
    bindSegmented('field-mode', 'field');
    bindSegmented('symmetry-mode', 'symmetry');
    bindSegmented('pointer-mode', 'pointerMode');
  }

  function bindTabs() {
    const tabs = $('panel-tabs');
    const buttons = tabs.querySelectorAll('button');
    buttons.forEach((btn) => {
      btn.addEventListener('click', () => {
        buttons.forEach((b) => {
          const on = b === btn;
          b.classList.toggle('active', on);
          b.setAttribute('aria-selected', on ? 'true' : 'false');
        });
        document.querySelectorAll('.tab-page').forEach((page) => {
          page.hidden = page.dataset.page !== btn.dataset.tab;
        });
        try { localStorage.setItem('pulse.tab', btn.dataset.tab); } catch (e) { /* ignore */ }
      });
    });
  }

  function updateSeedLabel() {
    const title = artworkTitle(state.seed);
    $('status-seed').textContent = `seed ${String(state.seed).padStart(4, '0')} · ${title}`;
    document.title = `${title} — PULSE`;
    canvas.setAttribute('aria-label', `Generative artwork — ${title}`);
    const input = $('inp-seed');
    if (input && document.activeElement !== input) input.value = state.seed;
    if (starredSeeds) syncStarButton();
  }

  let starredSeeds = [];

  function loadStars() {
    try {
      const a = JSON.parse(localStorage.getItem('pulse.stars') || '[]');
      if (Array.isArray(a)) {
        starredSeeds = a.filter((n) => typeof n === 'number' && isFinite(n)).slice(0, 12);
      }
    } catch (e) { starredSeeds = []; }
  }

  function storeStars() {
    try { localStorage.setItem('pulse.stars', JSON.stringify(starredSeeds)); } catch (e) { /* ignore */ }
  }

  function syncStarButton() {
    const btn = $('btn-seed-star');
    if (!btn) return;
    const on = starredSeeds.includes(state.seed);
    btn.textContent = on ? '★' : '☆';
    btn.classList.toggle('active', on);
    btn.setAttribute('aria-pressed', on ? 'true' : 'false');
    btn.title = on ? 'Remove seed from favourites' : 'Save seed to favourites';
    document.querySelectorAll('.seed-fav').forEach((c) => {
      c.classList.toggle('active', Number(c.dataset.seed) === state.seed);
    });
  }

  function renderStars() {
    const box = $('seed-favs');
    box.innerHTML = '';
    box.hidden = starredSeeds.length === 0;
    starredSeeds.forEach((seed) => {
      const chip = document.createElement('button');
      chip.className = 'seed-fav';
      chip.dataset.seed = String(seed);
      chip.textContent = `★ ${seed}`;
      chip.title = `${artworkTitle(seed)} — click to load, right-click to remove`;
      chip.addEventListener('click', () => setSeed(seed));
      chip.addEventListener('contextmenu', (e) => {
        e.preventDefault();
        starredSeeds = starredSeeds.filter((s) => s !== seed);
        storeStars();
        renderStars();
        toast('Removed seed');
      });
      box.appendChild(chip);
    });
    syncStarButton();
  }

  function toggleStar() {
    if (starredSeeds.includes(state.seed)) {
      starredSeeds = starredSeeds.filter((s) => s !== state.seed);
      toast('Removed seed');
    } else {
      starredSeeds.unshift(state.seed);
      if (starredSeeds.length > 12) starredSeeds.pop();
      toast(`Saved seed · ${artworkTitle(state.seed)}`);
    }
    storeStars();
    renderStars();
  }

  function setSeed(value) {
    state.seed = Math.max(0, Math.min(999999, Math.floor(value) || 0));
    noise = makeNoise(state.seed);
    clearCanvas();
    spawnAll();
    paintPreview();
    updateSeedLabel();
    scheduleHash();
  }

  function reseed() {
    setSeed((Math.random() * 900000) | 0);
  }

  function stepSeed(delta) {
    setSeed((state.seed + delta + 1000000) % 1000000);
  }

  let lastShuffle = { palette: -1, field: -1 };

  function shuffle() {
    const pick = (arr) => arr[(Math.random() * arr.length) | 0];
    const range = (a, b) => a + Math.random() * (b - a);
    let palette = (Math.random() * PALETTES.length) | 0;
    let field = (Math.random() * FIELD_COUNT) | 0;
    if (palette === lastShuffle.palette) palette = (palette + 1) % PALETTES.length;
    if (field === lastShuffle.field) field = (field + 1) % FIELD_COUNT;
    lastShuffle = { palette, field };

    state.palette = palette;
    state.field = field;
    state.symmetry = pick([0, 1, 2, 2, 3]);
    state.colorMode = pick([0, 0, 0, 1, 2]);
    state.speed = +range(0.6, 2.2).toFixed(2);
    state.scale = +range(0.6, 1.8).toFixed(2);
    state.turb = +range(0.25, 1.1).toFixed(2);
    state.push = +range(0.3, 0.9).toFixed(2);
    state.count = pick([600, 800, 1000, 1200, 1500, 1800]);
    state.fadeAmt = +range(0.015, 0.08).toFixed(3);
    state.life = pick([180, 240, 300, 380, 480]);
    state.width = +range(0.8, 1.8).toFixed(2);
    state.glow = +range(0.25, 0.9).toFixed(2);
    state.grain = +range(0.15, 0.5).toFixed(2);

    syncSegments();
    refreshers.forEach((r) => r());
    syncSwatches();
    clearPresetSelection();
    setSeed((Math.random() * 900000) | 0);
    toast(`Shuffled · ${PALETTES[palette].name} · ${FIELD_NAMES[field]}`);
  }

  function downloadURL(url, filename) {
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.click();
  }

  /* Re-run the simulation offscreen at arbitrary dimensions so high-resolution
     and re-framed exports stay sharp instead of being upscaled. */
  function renderAt(width, height, px, maxSteps = 900) {
    const keep = { ctx, W, H, noise, rnd, particles, time: state.time, pointerActive: pointer.active };
    const off = document.createElement('canvas');
    off.width = Math.max(1, Math.round(width));
    off.height = Math.max(1, Math.round(height));
    ctx = off.getContext('2d');
    W = off.width; H = off.height;
    pxScale = px;
    noise = makeNoise(state.seed);
    rnd = mulberry32(state.seed);
    pointer.active = false;
    particles = [];
    spawnAll();
    state.time = 0;

    const steps = Math.min(maxSteps, Math.max(220, Math.round(state.life * 1.4)));
    for (let i = 0; i < steps; i++) step();

    ctx = keep.ctx; W = keep.W; H = keep.H;
    noise = keep.noise; rnd = keep.rnd; particles = keep.particles;
    state.time = keep.time; pointer.active = keep.pointerActive;
    pxScale = 1;
    return off;
  }

  function renderStill(scale) {
    return renderAt(Math.round(W * scale), Math.round(H * scale), scale);
  }

  function exportVariationSheet() {
    const baseSeed = state.seed;
    const cellW = 640, cellH = 360, cols = 3, rows = 3;
    const prevCount = state.count;
    toast('Rendering 3×3 variations…');
    setTimeout(async () => {
      try {
        const sheet = document.createElement('canvas');
        sheet.width = cellW * cols;
        sheet.height = cellH * rows;
        const sctx = sheet.getContext('2d');
        sctx.fillStyle = '#0a0a10';
        sctx.fillRect(0, 0, sheet.width, sheet.height);

        const seeds = [];
        for (let i = -4; i <= 4; i++) seeds.push((baseSeed + i + 1000000) % 1000000);

        state.count = Math.max(220, Math.round(prevCount * 0.55));

        for (let i = 0; i < seeds.length; i++) {
          const seed = seeds[i];
          state.seed = seed;
          noise = makeNoise(seed);
          const cell = renderAt(cellW, cellH, cellW / W, 170);
          const x = (i % cols) * cellW;
          const y = Math.floor(i / cols) * cellH;
          sctx.drawImage(cell, x, y);

          sctx.save();
          sctx.font = '600 15px "JetBrains Mono", monospace';
          const label = `#${String(seed).padStart(4, '0')}${seed === baseSeed ? '  ●' : ''}`;
          const tw = sctx.measureText(label).width;
          sctx.fillStyle = 'rgba(5,5,10,0.6)';
          sctx.fillRect(x + 12, y + cellH - 40, tw + 20, 26);
          sctx.fillStyle = 'rgba(255,255,255,0.88)';
          sctx.textBaseline = 'middle';
          sctx.fillText(label, x + 22, y + cellH - 27);
          sctx.restore();

          sctx.strokeStyle = 'rgba(255,255,255,0.08)';
          sctx.strokeRect(x + 0.5, y + 0.5, cellW - 1, cellH - 1);

          await new Promise((r) => setTimeout(r, 0));
        }

        state.count = prevCount;
        state.seed = baseSeed;
        noise = makeNoise(baseSeed);
        updateSeedLabel();

        sheet.toBlob((blob) => {
          deliverBlob(blob, `pulse-${baseSeed}-variations.png`);
          toast('Variation sheet saved');
        }, 'image/png');
      } catch (e) {
        state.count = prevCount;
        state.seed = baseSeed;
        noise = makeNoise(baseSeed);
        updateSeedLabel();
        toast('Variation sheet failed');
      }
    }, 40);
  }

  function exportFramed(kind) {
    const dims = kind === 'square' ? { width: 2048, height: 2048 } : { width: 1600, height: 2000 };
    const label = kind === 'square' ? 'Square' : 'Portrait';
    toast(`Rendering ${label} still…`);
    setTimeout(() => {
      const off = renderAt(dims.width, dims.height, dims.width / W);
      stampSignature(off);
      off.toBlob((blob) => {
        deliverBlob(blob, `pulse-${state.seed}-${kind}.png`);
        toast(`Exported ${label} PNG`);
      }, 'image/png');
    }, 40);
  }

  function deliverBlob(blob, name) {
    if (!blob) return;
    const url = URL.createObjectURL(blob);
    downloadURL(url, name);
    setTimeout(() => URL.revokeObjectURL(url), 10000);
  }

  /* Optional artist signature stamped onto exported stills. */
  function stampSignature(cv) {
    if (!signatureOn) return;
    const g = cv.getContext('2d');
    const w = cv.width, h = cv.height;
    const size = Math.max(14, Math.round(Math.min(w, h) * 0.022));
    g.save();
    g.textAlign = 'right';
    g.fillStyle = 'rgba(255, 255, 255, 0.62)';
    g.font = `600 ${size}px Inter, system-ui, sans-serif`;
    g.fillText(artworkTitle(state.seed), w - size * 1.4, h - size * 2.6);
    g.fillStyle = 'rgba(255, 255, 255, 0.45)';
    g.font = `500 ${Math.round(size * 0.72)}px "JetBrains Mono", monospace`;
    g.fillText(`PULSE · seed ${String(state.seed).padStart(4, '0')}`, w - size * 1.4, h - size * 1.25);
    g.restore();
  }

  let recording = false;
  function recordClip(seconds = 8) {
    if (recording) return;
    if (!window.MediaRecorder || !canvas.captureStream) {
      toast('Video capture is not supported in this browser');
      return;
    }
    const mime = ['video/webm;codecs=vp9', 'video/webm;codecs=vp8', 'video/webm']
      .find((t) => MediaRecorder.isTypeSupported(t));
    if (!mime) {
      toast('Video capture is not supported in this browser');
      return;
    }
    try {
      const stream = canvas.captureStream(30);
      const rec = new MediaRecorder(stream, { mimeType: mime, videoBitsPerSecond: 8000000 });
      const chunks = [];
      rec.ondataavailable = (e) => { if (e.data && e.data.size) chunks.push(e.data); };
      rec.onstop = () => {
        recording = false;
        stream.getTracks().forEach((t) => t.stop());
        deliverBlob(new Blob(chunks, { type: 'video/webm' }), `pulse-${state.seed}.webm`);
        toast('Clip saved');
      };
      rec.onerror = () => {
        recording = false;
        stream.getTracks().forEach((t) => t.stop());
        toast('Recording failed');
      };
      rec.start();
      recording = true;
      toast(`Recording ${seconds} s clip…`);
      setTimeout(() => { if (rec.state !== 'inactive') rec.stop(); }, seconds * 1000);
    } catch (e) {
      recording = false;
      toast('Recording failed');
    }
  }

  function exportPNG(scale = 1) {
    if (scale === 1) {
      const src = canvas;
      if (!signatureOn) {
        src.toBlob((blob) => deliverBlob(blob, `pulse-${state.seed}.png`), 'image/png');
      } else {
        const copy = document.createElement('canvas');
        copy.width = canvas.width; copy.height = canvas.height;
        copy.getContext('2d').drawImage(canvas, 0, 0);
        stampSignature(copy);
        copy.toBlob((blob) => deliverBlob(blob, `pulse-${state.seed}.png`), 'image/png');
      }
      toast('Exported PNG');
      return;
    }
    toast(`Rendering ${scale}× still…`);
    setTimeout(() => {
      const off = renderStill(scale);
      stampSignature(off);
      off.toBlob((blob) => {
        deliverBlob(blob, `pulse-${state.seed}@${scale}x.png`);
        toast(`Exported ${scale}× PNG`);
      }, 'image/png');
    }, 40);
  }

  /* ------------------------------ vector export ----------------------------- */
  const MAX_SVG_SEGMENTS = 70000;

  function makeSVGRecorder() {
    const rec = { colors: [], buckets: [] };
    rec.newPath = (color) => {
      const segs = [];
      rec.buckets.push(segs);
      rec.colors.push(color);
      let mx = 0, my = 0;
      return {
        moveTo(x, y) { mx = x; my = y; },
        lineTo(x, y) { segs.push(mx, my, x, y); },
      };
    };
    return rec;
  }

  function makeStubCtx() {
    return {
      fillStyle: '', strokeStyle: '', globalCompositeOperation: '', globalAlpha: 1,
      lineWidth: 1, lineCap: 'butt', lineJoin: 'miter',
      fillRect() {}, stroke() {}, drawImage() {},
    };
  }

  function buildSVG(rec, w, h) {
    const pal = PALETTES[state.palette];
    const px = (n) => Math.round(n * 10) / 10;
    const amt = (n) => Math.round(n * 1000) / 1000;
    const g = state.grain;
    const lwBase = state.width;

    let defs = '';
    let strokes = '';
    rec.buckets.forEach((segs, i) => {
      if (!segs.length) return;
      const lw = lwBase * DEPTH_WIDTHS[i % DEPTH_TIERS];
      let d = '';
      for (let k = 0; k < segs.length; k += 4) {
        d += `M${px(segs[k])} ${px(segs[k + 1])}L${px(segs[k + 2])} ${px(segs[k + 3])}`;
      }
      const id = `p${i}`;
      const color = rec.colors[i] || pal.colors[0];
      defs += `<path id="${id}" d="${d}"/>\n`;
      if (state.glow > 0.02) {
        strokes += `<use href="#${id}" stroke="${color}" stroke-width="${px(lw * 4.5)}" opacity="${amt(0.045 * state.glow)}"/>\n`;
        strokes += `<use href="#${id}" stroke="${color}" stroke-width="${px(lw * 2.2)}" opacity="${amt(0.11 * state.glow)}"/>\n`;
      }
      strokes += `<use href="#${id}" stroke="${color}" stroke-width="${px(lw)}" opacity="0.85"/>\n`;
    });

    const hasGrain = g > 0.005;
    const hasVig = state.vignette > 0.005;
    const vignette = hasVig
      ? `<radialGradient id="vig" cx="50%" cy="50%" r="75%"><stop offset="55%" stop-color="#000" stop-opacity="0"/><stop offset="100%" stop-color="#000" stop-opacity="${amt(0.9 * state.vignette)}"/></radialGradient>`
      : '';
    const grainFilter = hasGrain
      ? `<filter id="grain" x="0" y="0" width="100%" height="100%"><feTurbulence type="fractalNoise" baseFrequency="0.9" numOctaves="2" stitchTiles="stitch"/><feColorMatrix type="saturate" values="0"/></filter>`
      : '';

    const signature = signatureOn
      ? `<g text-anchor="end" font-family="Inter, system-ui, sans-serif" fill="#ffffff"><text x="${w - 24}" y="${h - 42}" font-size="${Math.max(14, Math.round(Math.min(w, h) * 0.022))}" font-weight="600" opacity="0.62">${artworkTitle(state.seed)}</text><text x="${w - 24}" y="${h - 20}" font-family="'JetBrains Mono', monospace" font-size="${Math.max(10, Math.round(Math.min(w, h) * 0.016))}" opacity="0.45">PULSE · seed ${String(state.seed).padStart(4, '0')}</text></g>`
      : '';

    return `<?xml version="1.0" encoding="UTF-8"?>\n<svg xmlns="http://www.w3.org/2000/svg" width="${w}" height="${h}" viewBox="0 0 ${w} ${h}">\n<defs>\n${defs}${vignette}${grainFilter}</defs>\n<rect width="${w}" height="${h}" fill="${pal.bg}"/>\n<g fill="none" stroke-linecap="round" stroke-linejoin="round">\n${strokes}</g>\n${hasVig ? `<rect width="${w}" height="${h}" fill="url(#vig)"/>` : ''}${hasGrain ? `\n<rect width="${w}" height="${h}" filter="url(#grain)" opacity="${amt(0.05 * g)}" style="mix-blend-mode:overlay"/>` : ''}${signature ? `\n${signature}` : ''}\n</svg>`;
  }

  function exportSVG() {
    const symFactor = [1, 2, 4, 6][state.symmetry];
    const minSteps = 70;
    const keep = { ctx, noise, rnd, particles, time: state.time, count: state.count, pointerActive: pointer.active };

    const maxCount = Math.max(160, Math.floor(MAX_SVG_SEGMENTS / (minSteps * symFactor)));
    state.count = Math.min(state.count, maxCount);
    const steps = Math.max(minSteps, Math.min(260, Math.round(MAX_SVG_SEGMENTS / (state.count * symFactor))));

    svgRecorder = makeSVGRecorder();
    ctx = makeStubCtx();
    noise = makeNoise(state.seed);
    rnd = mulberry32(state.seed);
    pointer.active = false;
    particles = [];
    spawnAll();
    state.time = 0;
    for (let i = 0; i < steps; i++) step();
    const rec = svgRecorder;
    svgRecorder = null;

    ctx = keep.ctx; noise = keep.noise; rnd = keep.rnd; particles = keep.particles;
    state.time = keep.time; state.count = keep.count; pointer.active = keep.pointerActive;

    const svg = buildSVG(rec, W, H);
    deliverBlob(new Blob([svg], { type: 'image/svg+xml' }), `pulse-${state.seed}.svg`);
    toast('Exported SVG');
  }

  /* -------------------------------- gallery -------------------------------- */
  const captures = [];
  let toastTimer = null;

  /* Captures persist in IndexedDB so the gallery survives a reload. */
  const GALLERY_DB = 'pulse-gallery';
  let galleryDB = null;

  function openGalleryDB() {
    return new Promise((resolve) => {
      if (galleryDB) return resolve(galleryDB);
      if (!('indexedDB' in window)) return resolve(null);
      try {
        const req = indexedDB.open(GALLERY_DB, 1);
        req.onupgradeneeded = () => {
          const db = req.result;
          if (!db.objectStoreNames.contains('captures')) db.createObjectStore('captures', { keyPath: 'id' });
        };
        req.onsuccess = () => { galleryDB = req.result; resolve(galleryDB); };
        req.onerror = () => resolve(null);
      } catch (e) { resolve(null); }
    });
  }

  async function saveCaptureRecord(rec) {
    const db = await openGalleryDB();
    if (!db) return;
    try {
      db.transaction('captures', 'readwrite').objectStore('captures').put(rec);
    } catch (e) { /* storage unavailable */ }
  }

  async function deleteCaptureRecord(id) {
    const db = await openGalleryDB();
    if (!db) return;
    try {
      db.transaction('captures', 'readwrite').objectStore('captures').delete(id);
    } catch (e) { /* storage unavailable */ }
  }

  async function hydrateGallery() {
    const db = await openGalleryDB();
    if (!db) return;
    try {
      const req = db.transaction('captures', 'readonly').objectStore('captures').getAll();
      req.onsuccess = async () => {
        const rows = (req.result || []).sort((a, b) => b.id - a.id).slice(0, 10);
        for (const row of rows) {
          if (!row.blob) continue;
          const url = URL.createObjectURL(row.blob);
          const img = new Image();
          img.src = url;
          await img.decode().catch(() => {});
          const tw = 150, th = Math.max(1, Math.round(tw * (img.naturalHeight || 84) / (img.naturalWidth || 150)));
          const tc = document.createElement('canvas');
          tc.width = tw; tc.height = th;
          tc.getContext('2d').drawImage(img, 0, 0, tw, th);
          captures.push({ id: row.id, url, thumb: tc.toDataURL('image/jpeg', 0.78), seed: row.seed, name: row.name, values: row.values });
        }
        if (captures.length) renderGallery();
      };
    } catch (e) { /* storage unavailable */ }
  }

  function toast(msg) {
    const el = $('toast');
    el.textContent = msg;
    el.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => el.classList.remove('show'), 1600);
  }

  function snapshotSettings() {
    const values = {};
    for (const k of LOOK_KEYS) values[k] = state[k];
    return values;
  }

  function settingsSummary(values, seed) {
    const parts = [artworkTitle(seed), `seed ${String(seed).padStart(4, '0')}`, PALETTES[values.palette].name, FIELD_NAMES[values.field]];
    if (values.symmetry > 0) parts.push(['', 'Mirror', 'Quad', 'Kaleido'][values.symmetry]);
    if (values.colorMode > 0) parts.push(['', 'Spectrum', 'Duotone', 'Bands', 'Heat'][values.colorMode]);
    return parts.join(' · ');
  }

  function captureStill() {
    const seed = state.seed;
    const values = snapshotSettings();
    canvas.toBlob((blob) => {
      if (!blob) return;
      const url = URL.createObjectURL(blob);
      const id = Date.now() * 1000 + ((Math.random() * 1000) | 0);

      const tw = 150, th = Math.max(1, Math.round(tw * H / W));
      const tc = document.createElement('canvas');
      tc.width = tw; tc.height = th;
      tc.getContext('2d').drawImage(canvas, 0, 0, tw, th);

      const rec = { id, url, thumb: tc.toDataURL('image/jpeg', 0.78), seed, name: `pulse-${seed}.png`, values };
      captures.unshift(rec);
      saveCaptureRecord({ id, blob, seed, name: rec.name, values });
      if (captures.length > 10) {
        const dropped = captures.pop();
        URL.revokeObjectURL(dropped.url);
        deleteCaptureRecord(dropped.id);
        if (lightboxIndex >= captures.length) closeLightbox();
      }
      renderGallery();
      toast(`Captured · ${artworkTitle(seed)}`);
    }, 'image/png');
  }

  function renderGallery() {
    const strip = $('gallery');
    strip.innerHTML = '';
    strip.classList.toggle('has-items', captures.length > 0);
    captures.forEach((c, i) => {
      const tile = document.createElement('div');
      tile.className = 'shot';

      const img = document.createElement('button');
      img.className = 'shot-img';
      img.title = `Preview still · ${artworkTitle(c.seed)} · seed ${c.seed}`;
      img.setAttribute('aria-label', `Preview still ${artworkTitle(c.seed)} from seed ${c.seed}`);
      img.style.backgroundImage = `url(${c.thumb})`;
      img.addEventListener('click', () => openLightbox(i));

      const actions = document.createElement('div');
      actions.className = 'shot-actions';

      const dl = document.createElement('button');
      dl.className = 'shot-btn';
      dl.title = `Save ${c.name}`;
      dl.setAttribute('aria-label', `Save ${c.name}`);
      dl.innerHTML = '<svg viewBox="0 0 24 24"><path d="M12 4v11m0 0l-4-4m4 4l4-4M5 19h14"/></svg>';
      dl.addEventListener('click', () => downloadURL(c.url, c.name));

      const del = document.createElement('button');
      del.className = 'shot-btn';
      del.textContent = '×';
      del.title = 'Remove still';
      del.setAttribute('aria-label', 'Remove still');
      del.addEventListener('click', () => {
        URL.revokeObjectURL(captures[i].url);
        deleteCaptureRecord(captures[i].id);
        captures.splice(i, 1);
        closeLightbox();
        renderGallery();
      });

      actions.appendChild(dl);
      actions.appendChild(del);
      tile.appendChild(img);
      tile.appendChild(actions);
      strip.appendChild(tile);
    });
    if (captures.length) {
      const clear = document.createElement('button');
      clear.className = 'gallery-clear';
      clear.textContent = 'Clear';
      clear.title = 'Remove all stills';
      clear.addEventListener('click', clearGallery);
      strip.appendChild(clear);
    }
  }

  function clearGallery() {
    captures.forEach((c) => URL.revokeObjectURL(c.url));
    captures.length = 0;
    closeLightbox();
    renderGallery();
    openGalleryDB().then((db) => {
      if (!db) return;
      try { db.transaction('captures', 'readwrite').objectStore('captures').clear(); } catch (e) { /* ignore */ }
    });
    toast('Gallery cleared');
  }

  /* -------------------------------- lightbox ------------------------------- */
  let lightboxIndex = -1;
  const lightbox = $('lightbox');

  let lightboxReturnFocus = null;

  function openLightbox(index) {
    const c = captures[index];
    if (!c) return;
    if (lightboxIndex < 0) lightboxReturnFocus = document.activeElement;
    lightboxIndex = index;
    const info = settingsSummary(c.values, c.seed);
    $('lightbox-img').src = c.url;
    $('lightbox-img').alt = `Captured still — ${info}`;
    $('lightbox-info').textContent = info;
    $('lb-prev').hidden = index <= 0;
    $('lb-next').hidden = index >= captures.length - 1;
    lightbox.hidden = false;
    $('lb-close').focus();
  }

  function closeLightbox() {
    if (lightbox.hidden) return;
    lightbox.hidden = true;
    lightboxIndex = -1;
    $('lightbox-img').removeAttribute('src');
    if (lightboxReturnFocus && typeof lightboxReturnFocus.focus === 'function') lightboxReturnFocus.focus();
    lightboxReturnFocus = null;
  }

  function trapTab(container, e) {
    if (e.key !== 'Tab') return;
    const items = [...container.querySelectorAll('button, [href], input, [tabindex]:not([tabindex="-1"])')]
      .filter((el) => !el.disabled && el.offsetParent !== null);
    if (!items.length) return;
    const first = items[0], last = items[items.length - 1];
    if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
    else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
  }

  function stepLightbox(dir) {
    if (lightboxIndex < 0) return;
    const next = lightboxIndex + dir;
    if (next >= 0 && next < captures.length) openLightbox(next);
  }

  $('lb-close').addEventListener('click', closeLightbox);
  $('lb-prev').addEventListener('click', () => stepLightbox(-1));
  $('lb-next').addEventListener('click', () => stepLightbox(1));
  lightbox.addEventListener('click', (e) => { if (e.target === lightbox) closeLightbox(); });
  let lightboxTouchX = null;
  lightbox.addEventListener('touchstart', (e) => { lightboxTouchX = e.touches[0].clientX; }, { passive: true });
  lightbox.addEventListener('touchend', (e) => {
    if (lightboxTouchX === null) return;
    const dx = e.changedTouches[0].clientX - lightboxTouchX;
    lightboxTouchX = null;
    if (Math.abs(dx) > 40) stepLightbox(dx < 0 ? 1 : -1);
  }, { passive: true });
  $('lb-save').addEventListener('click', () => {
    const c = captures[lightboxIndex];
    if (c) downloadURL(c.url, c.name);
  });
  $('lb-copy').addEventListener('click', async () => {
    const c = captures[lightboxIndex];
    if (!c) return;
    try {
      const blob = await (await fetch(c.url)).blob();
      const png = blob.type === 'image/png' ? blob : new Blob([await blob.arrayBuffer()], { type: 'image/png' });
      await navigator.clipboard.write([new ClipboardItem({ 'image/png': png })]);
      toast('Image copied to clipboard');
    } catch (e) {
      toast('Copy not supported here');
    }
  });
  $('lb-reuse').addEventListener('click', () => {
    const c = captures[lightboxIndex];
    if (!c) return;
    applyPreset({ name: c.name, ...c.values });
    setSeed(c.seed);
    closeLightbox();
    toast(`Restored · seed ${c.seed}`);
  });

  /* ---------------------------------- help --------------------------------- */
  const help = $('help');
  let helpReturnFocus = null;
  function openHelp() {
    if (help.hidden) helpReturnFocus = document.activeElement;
    help.hidden = false;
    $('help-close').focus();
  }
  function closeHelp() {
    if (help.hidden) return;
    help.hidden = true;
    if (helpReturnFocus && typeof helpReturnFocus.focus === 'function') helpReturnFocus.focus();
    helpReturnFocus = null;
  }
  $('btn-help').addEventListener('click', openHelp);
  $('help-close').addEventListener('click', closeHelp);
  help.addEventListener('click', (e) => { if (e.target === help) closeHelp(); });

  /* --------------------------------- welcome -------------------------------- */
  const welcome = $('welcome');
  function dismissWelcome() {
    if (welcome.hidden) return;
    welcome.hidden = true;
    try { localStorage.setItem('pulse.welcomed', '1'); } catch (e) { /* storage unavailable */ }
  }
  $('welcome-start').addEventListener('click', dismissWelcome);
  welcome.addEventListener('click', (e) => { if (e.target === welcome) dismissWelcome(); });

  /* ------------------------------ backup / restore -------------------------- */
  function exportBackup() {
    const session = {};
    for (const k of SHARE_KEYS) session[k] = state[k];
    const data = {
      app: 'pulse',
      version: 1,
      appVersion: APP_VERSION,
      exportedAt: new Date().toISOString(),
      session,
      looks: savedLooks,
      palettes: PALETTES.slice(BASE_PALETTE_COUNT),
      stars: starredSeeds,
      signature: signatureOn,
    };
    deliverBlob(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }), 'pulse-studio-backup.json');
    toast('Backup downloaded');
  }

  function restoreBackup(file) {
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result));
        if (!data || data.app !== 'pulse') throw new Error('not a pulse backup');
        if (Array.isArray(data.palettes)) {
          PALETTES.length = BASE_PALETTE_COUNT;
          for (const p of data.palettes) {
            if (p && typeof p.name === 'string' && typeof p.bg === 'string' &&
                Array.isArray(p.colors) && p.colors.length >= 5) {
              PALETTES.push({ name: p.name, bg: p.bg, colors: p.colors.slice(0, 5) });
            }
          }
          persistPalettes();
          buildPalettes();
        }
        if (data.session && typeof data.session === 'object') applyConfig(data.session);
        if (state.palette >= PALETTES.length) state.palette = 0;
        if (Array.isArray(data.looks)) {
          savedLooks = data.looks
            .filter((l) => l && typeof l.name === 'string' && l.values && typeof l.values === 'object')
            .slice(0, 24);
          storeLooks();
          renderLooks();
        }
        if (typeof data.signature === 'boolean') {
          signatureOn = data.signature;
          try { localStorage.setItem('pulse.signature', signatureOn ? '1' : '0'); } catch (e) { /* ignore */ }
          $('sig-state').textContent = signatureOn ? 'On' : 'Off';
        }
        if (Array.isArray(data.stars)) {
          starredSeeds = data.stars.filter((n) => typeof n === 'number' && isFinite(n)).slice(0, 12);
          storeStars();
          renderStars();
        }
        noise = makeNoise(state.seed);
        syncSegments();
        refreshers.forEach((r) => r());
        syncSwatches();
        clearPresetSelection();
        syncParticlePool();
        resyncColors();
        clearCanvas();
        spawnAll();
        paintPreview();
        updateSeedLabel();
        scheduleHash();
        closeHelp();
        const parts = [];
        if (Array.isArray(data.looks)) parts.push(`${savedLooks.length} look${savedLooks.length === 1 ? '' : 's'}`);
        if (Array.isArray(data.palettes)) {
          const n = PALETTES.length - BASE_PALETTE_COUNT;
          parts.push(`${n} palette${n === 1 ? '' : 's'}`);
        }
        if (Array.isArray(data.stars)) parts.push(`${starredSeeds.length} star${starredSeeds.length === 1 ? '' : 's'}`);
        toast(parts.length ? `Restored · ${parts.join(' · ')}` : 'Studio data restored');
      } catch (e) {
        toast('Could not read that backup file');
      }
    };
    reader.readAsText(file);
  }

  $('btn-backup').addEventListener('click', exportBackup);
  $('btn-restore').addEventListener('click', () => $('inp-restore').click());
  $('inp-restore').addEventListener('change', (e) => {
    const file = e.target.files && e.target.files[0];
    if (file) restoreBackup(file);
    e.target.value = '';
  });

  function toggleFullscreen() {
    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    } else if (document.documentElement.requestFullscreen) {
      document.documentElement.requestFullscreen().catch(() => toast('Fullscreen unavailable'));
    }
  }
  $('btn-fullscreen').addEventListener('click', toggleFullscreen);

  let autoTimer = null;
  let autoTick = 0;
  function toggleAuto() {
    if (autoTimer) {
      clearInterval(autoTimer);
      autoTimer = null;
    } else {
      autoTimer = setInterval(() => {
        autoTick++;
        if (autoTick % 6 === 0) {
          const chips = document.querySelectorAll('.preset-chip:not(.custom)');
          const next = ((autoTick / 6) - 1) % chips.length;
          if (chips[next]) chips[next].click();
        } else if (autoTick % 4 === 0) {
          shuffle();
        } else {
          stepSeed(1 + ((Math.random() * 8) | 0));
        }
      }, 12000);
    }
    $('btn-auto').classList.toggle('active', !!autoTimer);
    toast(autoTimer ? 'Live mode on — evolving every 12 s' : 'Live mode off');
  }
  $('btn-auto').addEventListener('click', toggleAuto);

  let presenting = false;
  let presentStartedAuto = false;
  function togglePresent() {
    presenting = !presenting;
    if (presenting) {
      if (!document.fullscreenElement && document.documentElement.requestFullscreen) {
        document.documentElement.requestFullscreen().catch(() => {});
      }
      document.body.classList.add('ui-hidden');
      presentStartedAuto = !autoTimer;
      if (!autoTimer) toggleAuto();
      toast('Present mode on — press G to exit');
    } else {
      if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen().catch(() => {});
      document.body.classList.remove('ui-hidden');
      if (presentStartedAuto && autoTimer) toggleAuto();
      presentStartedAuto = false;
      toast('Present mode off');
    }
  }

  /* ------------------------------ share state ------------------------------ */
  const SHARE_KEYS = ['palette', 'speed', 'scale', 'turb', 'push', 'count', 'fadeAmt', 'life',
    'width', 'glow', 'grain', 'vignette', 'depth', 'colorMode', 'field', 'symmetry', 'pointerMode', 'seed'];

  function syncHash() {
    const out = {};
    for (const k of SHARE_KEYS) out[k] = state[k];
    const json = JSON.stringify(out);
    try {
      history.replaceState(null, '', '#' + encodeURIComponent(json));
    } catch (e) { /* file:// may refuse; ignore */ }
    try {
      localStorage.setItem('pulse.session', json);
    } catch (e) { /* storage unavailable */ }
    recordHistory();
  }

  let hashTimer = null;
  function scheduleHash() {
    clearTimeout(hashTimer);
    hashTimer = setTimeout(syncHash, 350);
  }

  const LIMITS = {
    palette: [0, PALETTES.length - 1], speed: [0.1, 4], scale: [0.2, 4], turb: [0, 2], push: [0, 1],
    count: [100, 4000], fadeAmt: [0.01, 0.3], life: [40, 900], width: [0.4, 5], glow: [0, 1],
    grain: [0, 1], vignette: [0, 1], depth: [0, 1], colorMode: [0, 4], field: [0, FIELD_COUNT - 1], symmetry: [0, 3],
    pointerMode: [0, 2], seed: [0, 999999],
  };
  const INT_KEYS = new Set(['palette', 'count', 'colorMode', 'field', 'symmetry', 'pointerMode', 'seed']);

  function applyConfig(obj) {
    for (const k of SHARE_KEYS) {
      const v = obj[k];
      if (typeof v !== 'number' || !isFinite(v)) continue;
      const [lo, baseHi] = LIMITS[k];
      const hi = k === 'palette' ? PALETTES.length - 1 : baseHi;
      let val = Math.max(lo, Math.min(hi, v));
      if (INT_KEYS.has(k)) val = Math.round(val);
      state[k] = val;
    }
  }

  function readHash() {
    if (!location.hash || location.hash.length < 4) return false;
    try {
      applyConfig(JSON.parse(decodeURIComponent(location.hash.slice(1))));
      return true;
    } catch (e) { return false; /* malformed hash: keep defaults */ }
  }

  function readSession() {
    try {
      const obj = JSON.parse(localStorage.getItem('pulse.session') || 'null');
      if (obj && typeof obj === 'object') { applyConfig(obj); return true; }
    } catch (e) { /* storage unavailable */ }
    return false;
  }

  function cyclePalette(delta) {
    const n = PALETTES.length;
    state.palette = (state.palette + delta + n) % n;
    syncSwatches();
    clearPresetSelection();
    resyncColors();
    clearCanvas();
    paintPreview();
    scheduleHash();
    toast(PALETTES[state.palette].name);
  }

  function cyclePreset(delta) {
    const chips = [...document.querySelectorAll('.preset-chip:not(.custom)')];
    if (!chips.length) return;
    const current = chips.findIndex((c) => c.classList.contains('active'));
    const next = (current + delta + chips.length) % chips.length;
    chips[next].click();
  }

  function cycleSegmented(id, key) {
    const btns = [...document.querySelectorAll(`#${id} button`)];
    if (!btns.length) return;
    const cur = btns.findIndex((b) => parseInt(b.dataset.mode, 10) === state[key]);
    btns[(cur + 1) % btns.length].click();
  }

  async function copyLink() {
    syncHash();
    const url = location.href;
    try {
      await navigator.clipboard.writeText(url);
      toast('Link copied to clipboard');
      return;
    } catch (e) { /* fall through to legacy copy */ }
    try {
      const ta = document.createElement('textarea');
      ta.value = url;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      const ok = document.execCommand('copy');
      ta.remove();
      if (ok) { toast('Link copied to clipboard'); return; }
    } catch (e) { /* fall through */ }
    toast('Copy failed — link is in the address bar');
  }

  /* --------------------------------- history -------------------------------- */
  const undoStack = [];
  let historyIndex = -1;

  function syncHistoryButtons() {
    $('btn-undo').disabled = historyIndex <= 0;
    $('btn-redo').disabled = historyIndex >= undoStack.length - 1;
  }

  function recordHistory() {
    const snap = JSON.stringify((() => { const o = {}; for (const k of SHARE_KEYS) o[k] = state[k]; return o; })());
    if (historyIndex >= 0 && undoStack[historyIndex] === snap) return;
    undoStack.splice(historyIndex + 1);
    undoStack.push(snap);
    if (undoStack.length > 80) undoStack.shift();
    historyIndex = undoStack.length - 1;
    syncHistoryButtons();
  }

  function refreshAll() {
    noise = makeNoise(state.seed);
    syncSegments();
    refreshers.forEach((r) => r());
    syncSwatches();
    clearPresetSelection();
    syncParticlePool();
    resyncColors();
    clearCanvas();
    spawnAll();
    paintPreview();
    updateSeedLabel();
    scheduleHash();
  }

  function applySnapshot(snap) {
    applyConfig(JSON.parse(snap));
    refreshAll();
  }

  function undo() {
    if (historyIndex <= 0) return;
    historyIndex--;
    applySnapshot(undoStack[historyIndex]);
    syncHistoryButtons();
    toast('Undo');
  }

  function redo() {
    if (historyIndex >= undoStack.length - 1) return;
    historyIndex++;
    applySnapshot(undoStack[historyIndex]);
    syncHistoryButtons();
    toast('Redo');
  }

  function togglePlay() {
    state.paused = !state.paused;
    const ico = document.querySelector('#btn-play .ico');
    ico.innerHTML = state.paused
      ? '<path d="M8 5v14l11-7z"/>'
      : '<path d="M6 5h4v14H6zM14 5h4v14h-4z"/>';
    if (state.paused) $('fps').textContent = 'paused';
  }

  /* ---------------------------------- wire ---------------------------------- */
  $('status-seed').addEventListener('click', copyLink);
  $('btn-undo').addEventListener('click', undo);
  $('btn-redo').addEventListener('click', redo);
  $('btn-play').addEventListener('click', togglePlay);
  $('btn-reseed').addEventListener('click', reseed);
  $('btn-shuffle').addEventListener('click', shuffle);
  $('btn-capture').addEventListener('click', captureStill);
  $('btn-share').addEventListener('click', copyLink);
  const exportMenu = $('export-menu');
  const exportBtn = $('btn-export');
  function closeExportMenu() {
    exportMenu.hidden = true;
    exportBtn.setAttribute('aria-expanded', 'false');
  }
  exportBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    const open = exportMenu.hidden;
    exportMenu.hidden = !open;
    exportBtn.setAttribute('aria-expanded', open ? 'true' : 'false');
  });
  exportMenu.querySelectorAll('button').forEach((btn) => {
    btn.addEventListener('click', () => {
      if (btn.dataset.action === 'signature') {
        signatureOn = !signatureOn;
        try { localStorage.setItem('pulse.signature', signatureOn ? '1' : '0'); } catch (e) { /* ignore */ }
        $('sig-state').textContent = signatureOn ? 'On' : 'Off';
        return;
      }
      closeExportMenu();
      if (btn.dataset.action === 'copy') copyLink();
      else if (btn.dataset.action === 'record') recordClip();
      else if (btn.dataset.action === 'sheet') exportVariationSheet();
      else if (btn.dataset.frame) exportFramed(btn.dataset.frame);
      else if (btn.dataset.format === 'svg') exportSVG();
      else exportPNG(parseInt(btn.dataset.scale, 10));
    });
  });
  document.addEventListener('click', (e) => {
    if (!exportMenu.hidden && !(e.target instanceof Element && e.target.closest('.export-wrap'))) closeExportMenu();
  });
  $('btn-save-look').addEventListener('click', saveLook);
  $('pb-add').addEventListener('click', addCustomPalette);
  $('pb-dice').addEventListener('click', randomPalettePair);
  $('btn-seed-random').addEventListener('click', reseed);
  $('btn-seed-prev').addEventListener('click', () => stepSeed(-1));
  $('btn-seed-next').addEventListener('click', () => stepSeed(1));
  $('btn-seed-star').addEventListener('click', toggleStar);
  $('btn-seed-star').addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (!starredSeeds.length) return;
    starredSeeds = [];
    storeStars();
    renderStars();
    toast('Favourites cleared');
  });
  const seedInput = $('inp-seed');
  seedInput.addEventListener('change', (e) => setSeed(parseInt(e.target.value, 10)));
  seedInput.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); seedInput.blur(); } });
  seedInput.addEventListener('focus', () => seedInput.select());
  $('btn-collapse').addEventListener('click', () => {
    const panel = $('panel');
    panel.classList.toggle('collapsed');
    const collapsed = panel.classList.contains('collapsed');
    $('btn-collapse').textContent = collapsed ? '+' : '−';
    try { localStorage.setItem('pulse.panel', collapsed ? 'collapsed' : 'open'); } catch (e) { /* ignore */ }
  });
  $('btn-reset').addEventListener('click', () => {
    Object.assign(state, DEFAULTS);
    state.seed = 1337;
    refreshAll();
    syncSegments();
    syncSwatches();
    setActivePreset(0);
  });

  window.addEventListener('keydown', (e) => {
    if (e.target instanceof Element && e.target.matches('input, textarea')) return;
    const tabBtn = e.target instanceof Element ? e.target.closest('#panel-tabs button') : null;
    if (tabBtn && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
      e.preventDefault();
      const btns = [...document.querySelectorAll('#panel-tabs button')];
      const i = btns.indexOf(tabBtn);
      const nxt = btns[(i + (e.key === 'ArrowRight' ? 1 : -1) + btns.length) % btns.length];
      nxt.click();
      nxt.focus();
      return;
    }
    if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
      e.preventDefault();
      exportPNG();
      return;
    }
    if (!welcome.hidden) {
      if (e.key === 'Tab') { trapTab(welcome, e); return; }
      if (e.key === 'Escape' || e.key === 'Enter') { e.preventDefault(); dismissWelcome(); }
      return;
    }
    if (!help.hidden) {
      if (e.key === 'Tab') { trapTab(help, e); return; }
      if (e.key === 'Escape' || e.key === '?') closeHelp();
      return;
    }
    if (e.key === '?') { e.preventDefault(); openHelp(); return; }
    if (e.ctrlKey || e.metaKey) {
      const key = e.key.toLowerCase();
      if (key === 'z') { e.preventDefault(); if (e.shiftKey) redo(); else undo(); return; }
      if (key === 'y') { e.preventDefault(); redo(); return; }
    }
    if (!lightbox.hidden) {
      if (e.key === 'Tab') { trapTab(lightbox, e); return; }
      if (e.key === 'Escape') closeLightbox();
      if (e.key === 'ArrowLeft') { e.preventDefault(); stepLightbox(-1); }
      if (e.key === 'ArrowRight') { e.preventDefault(); stepLightbox(1); }
      return;
    }
    if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
    if (e.key === 'r' || e.key === 'R') reseed();
    if (e.key === 'p') cyclePalette(1);
    if (e.key === 'P') cyclePalette(-1);
    if (e.key === 'm' || e.key === 'M') cycleSegmented('symmetry-mode', 'symmetry');
    if (e.key === 'v' || e.key === 'V') cycleSegmented('color-mode', 'colorMode');
    if (e.key === 'ArrowDown') { e.preventDefault(); cyclePreset(1); }
    if (e.key === 'ArrowUp') { e.preventDefault(); cyclePreset(-1); }
    if (e.key === 'Escape' && !exportMenu.hidden) { closeExportMenu(); return; }
    if (e.key === '[') stepSeed(-1);
    if (e.key === ']') stepSeed(1);
    if (e.key === 'x' || e.key === 'X') shuffle();
    if (e.key === 'a' || e.key === 'A') toggleAuto();
    if (e.key === 'c' || e.key === 'C') captureStill();
    if (e.key === 'd' || e.key === 'D') saveLook();
    if (e.key === 'f' || e.key === 'F') toggleFullscreen();
    if (e.key === 'g' || e.key === 'G') togglePresent();
    if (e.key === 's' && !e.shiftKey) exportPNG();
    if (e.key === 'S') {
      exportMenu.hidden = false;
      exportBtn.setAttribute('aria-expanded', 'true');
    }
    if (e.key === '/') { e.preventDefault(); seedInput.focus(); }
    if (e.key === 'h' || e.key === 'H') document.body.classList.toggle('ui-hidden');
  });

  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  window.addEventListener('blur', () => { pointer.active = false; });

  /* Paste a share link anywhere to load that look. */
  window.addEventListener('paste', (e) => {
    if (e.target instanceof Element && e.target.matches('input, textarea')) return;
    const text = ((e.clipboardData && e.clipboardData.getData('text')) || '').trim();
    const hashIdx = text.indexOf('#');
    if (hashIdx < 0) return;
    const frag = text.slice(hashIdx + 1);
    let obj = null;
    try { obj = JSON.parse(frag); } catch (err) {
      try { obj = JSON.parse(decodeURIComponent(frag)); } catch (err2) { obj = null; }
    }
    if (!obj || typeof obj !== 'object' || typeof obj.seed !== 'number') return;
    applyConfig(obj);
    refreshAll();
    toast('Loaded shared look');
  });

  /* Drag a studio backup JSON onto the page to restore it. */
  window.addEventListener('dragover', (e) => e.preventDefault());
  window.addEventListener('drop', (e) => {
    const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
    if (!file) return;
    e.preventDefault();
    if (/\.json$/i.test(file.name)) restoreBackup(file);
  });

  window.addEventListener('pagehide', () => { clearTimeout(hashTimer); syncHash(); });
  document.addEventListener('visibilitychange', () => { if (document.hidden) syncHash(); });
  canvas.addEventListener('pointermove', (e) => {
    pointer.x = e.clientX; pointer.y = e.clientY; pointer.active = true;
  });
  canvas.addEventListener('pointerleave', () => { pointer.active = false; });
  canvas.addEventListener('pointerdown', (e) => { pointer.active = true; pointer.x = e.clientX; pointer.y = e.clientY; });
  canvas.addEventListener('pointerup', (e) => { if (e.pointerType !== 'mouse') pointer.active = false; });
  canvas.addEventListener('pointercancel', () => { pointer.active = false; });

  let resizeT = null;
  window.addEventListener('resize', () => {
    clearTimeout(resizeT);
    resizeT = setTimeout(resize, 120);
  });

  /* --------------------------------- launch --------------------------------- */
  const linkedState = readHash();
  const sessionState = linkedState ? false : readSession();
  if (!linkedState && !sessionState) state.seed = (Math.random() * 900000) | 0;
  noise = makeNoise(state.seed);
  loadLooks();
  hydrateGallery();
  loadStars();
  buildPresets();
  if (!Object.keys(DEFAULTS).every((k) => state[k] === DEFAULTS[k])) clearPresetSelection();
  buildPalettes();
  bindAllSliders();
  bindColorModes();
  bindTabs();
  syncSegments();
  syncSwatches();
  try {
    if (localStorage.getItem('pulse.panel') === 'collapsed') {
      $('panel').classList.add('collapsed');
      $('btn-collapse').textContent = '+';
    }
    const savedTab = localStorage.getItem('pulse.tab');
    const tabBtn = savedTab && document.querySelector(`#panel-tabs button[data-tab="${savedTab}"]`);
    if (tabBtn) tabBtn.click();
  } catch (e) { /* storage unavailable */ }
  updateSeedLabel();
  renderStars();
  $('sig-state').textContent = signatureOn ? 'On' : 'Off';
  $('help-version').textContent = `PULSE v${APP_VERSION} · zero dependencies`;
  recordHistory();
  resize();
  if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
    togglePlay();
  }
  if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
    navigator.serviceWorker.register('sw.js').catch(() => {});
  }
  try {
    if (localStorage.getItem('pulse.welcomed') !== '1') {
      welcome.hidden = false;
      $('welcome-start').focus();
    }
  } catch (e) { /* storage unavailable */ }
  requestAnimationFrame(frame);
})();
