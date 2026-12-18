// @ts-check
// Live ordered-dither (Bayer 4×4) field shared by every ChainSnitch screen.
// Expects a <canvas class="raster"> in the page. Add data-mode="ambient" for
// work screens: dimmer, slower, no cursor glow, but still pulses on events.

const CELL = 5; // CSS pixels per raster cell
const BAYER = [0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5].map(v => (v + 0.5) / 16);
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");

const canvas = /** @type {HTMLCanvasElement} */ (document.querySelector(".raster"));
const ctx = /** @type {CanvasRenderingContext2D} */ (canvas.getContext("2d", { alpha: false }));
const ambient = canvas.dataset.mode === "ambient";
const FRAME_MS = ambient ? 80 : 22; // ~12 fps is enough for a background that should not pull the eye
const SPEED = ambient ? 0.45 : 1;

/** @type {ImageData} */ let image;
let cols = 0, rows = 0, aspect = 1;

const pointer = { x: 0.5, y: 0.5, tx: 0.5, ty: 0.5, boost: 0, tboost: 0 };
/** @type {{x:number, y:number, t0:number}[]} */
const pulses = [];
const start = performance.now();

function resize() {
  cols = Math.ceil(innerWidth / CELL);
  rows = Math.ceil(innerHeight / CELL);
  aspect = cols / rows;
  canvas.width = cols;
  canvas.height = rows;
  canvas.style.width = cols * CELL + "px";
  canvas.style.height = rows * CELL + "px";
  image = ctx.createImageData(cols, rows);
}

const smooth = (/** @type {number} */ a, /** @type {number} */ b, /** @type {number} */ x) => {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
};

function hash(/** @type {number} */ x, /** @type {number} */ y, /** @type {number} */ s) {
  const h = Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453;
  return h - Math.floor(h);
}

function draw(/** @type {number} */ now) {
  const real = (now - start) / 1000;
  const t = real * SPEED;
  pointer.x += (pointer.tx - pointer.x) * 0.08;
  pointer.y += (pointer.ty - pointer.y) * 0.08;
  pointer.boost += (pointer.tboost - pointer.boost) * 0.06;

  // Left-to-right scan on first load.
  const reveal = reducedMotion.matches ? 2 : real / 1.4;
  const grain = Math.floor(t * 6);
  const px = pointer.x * aspect, py = pointer.y;
  const glowR = 0.05 + pointer.boost * 0.05;
  const glowA = ambient ? 0 : 0.42 + pointer.boost * 0.35;

  for (let i = pulses.length - 1; i >= 0; i--) if (real - pulses[i].t0 > 2.4) pulses.splice(i, 1);

  const data = image.data;
  let o = 0;
  for (let y = 0; y < rows; y++) {
    const v = y / rows;
    for (let x = 0; x < cols; x++, o += 4) {
      const u = x / cols;

      // Base density rises toward the right, so the field breathes there.
      let f = 0.16 + 0.5 * smooth(0.05, 1.05, u) + 0.1 * smooth(0.6, 1, Math.abs(v - 0.5) * 2);
      f += 0.13 * Math.sin(u * 5.5 + t * 0.35 + Math.sin(v * 3.2 - t * 0.25) * 1.6);
      f += 0.08 * Math.sin(v * 8.0 - t * 0.42 + u * 2.6);
      f += 0.05 * Math.sin(x * 0.55 + t * 0.2); // faint vertical banding
      f += (hash(x, y, grain) - 0.5) * 0.08;

      const dx = u * aspect - px, dy = v - py;
      const d2 = dx * dx + dy * dy;
      f += glowA * Math.exp(-d2 / glowR);

      for (const p of pulses) {
        const age = real - p.t0;
        const pdx = u * aspect - p.x * aspect, pdy = v - p.y;
        const ring = Math.sqrt(pdx * pdx + pdy * pdy) - age * 0.9;
        f += 0.55 * Math.exp(-(ring * ring) / 0.004) * Math.max(0, 1 - age / 2.4);
      }

      f *= smooth(-0.15, 0.05, reveal - u);
      if (ambient) f = f * 0.62 - 0.06;

      const on = f > BAYER[((y & 3) << 2) | (x & 3)];
      if (on) {
        const k = Math.min(1, Math.max(0, (f - 0.35) * 1.4));
        if (ambient) {
          data[o] = 24 + k * 40;
          data[o + 1] = 34 + k * 52;
          data[o + 2] = 70 + k * 90;
        } else {
          data[o] = 52 + k * 130;
          data[o + 1] = 86 + k * 118;
          data[o + 2] = 196 + k * 59;
        }
      } else {
        const k = Math.min(1, f * 0.6);
        data[o] = 10 + k * 6;
        data[o + 1] = 11 + k * 9;
        data[o + 2] = 16 + k * 22;
      }
      data[o + 3] = 255;
    }
  }
  ctx.putImageData(image, 0, 0);

}

let last = 0;
function loop(/** @type {number} */ now) {
  // Throttled: a dither field needs few frames, and it spares the battery.
  if (now - last > FRAME_MS) {
    last = now;
    draw(now);
  }
  if (!reducedMotion.matches) requestAnimationFrame(loop);
}

resize();
addEventListener("resize", () => {
  resize();
  if (reducedMotion.matches) draw(performance.now());
});
addEventListener("pointermove", e => {
  pointer.tx = e.clientX / innerWidth;
  pointer.ty = e.clientY / innerHeight;
  if (reducedMotion.matches) draw(performance.now());
}, { passive: true });
requestAnimationFrame(loop);

/** Send a ring through the raster from an element's centre. */
export function pulseFrom(/** @type {Element} */ el) {
  const r = el.getBoundingClientRect();
  pulses.push({ x: (r.left + r.width / 2) / innerWidth, y: (r.top + r.height / 2) / innerHeight, t0: (performance.now() - start) / 1000 });
}

/** Brighten the glow under the cursor, e.g. while a link is hovered. */
export function setBoost(/** @type {number} */ value) {
  pointer.tboost = value;
}

/** Wire an element so hovering or focusing it lights up the raster. */
export function boostOn(/** @type {HTMLElement} */ el, value = 1) {
  el.addEventListener("pointerenter", () => setBoost(value));
  el.addEventListener("pointerleave", () => setBoost(0));
  el.addEventListener("focus", () => setBoost(value));
  el.addEventListener("blur", () => setBoost(0));
}
