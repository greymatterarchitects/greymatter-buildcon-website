/* Small shared helpers */
export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];
export const pad = n => String(n).padStart(2, '0');
export const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
export const mix = (a, b, t) => a + (b - a) * t;
export const sstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const damp = (rate, dt) => 1 - Math.exp(-rate * dt); // frame-rate independent easing
export const mod = (a, n) => ((a % n) + n) % n;
export const inOutCubic = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
export const outQuart = t => 1 - Math.pow(1 - t, 4);
export const outCubic = t => 1 - Math.pow(1 - t, 3);
export const mqReduce = matchMedia('(prefers-reduced-motion: reduce)');
export const mqMobile = matchMedia('(max-width: 760px)');
export const isNight = () => document.documentElement.dataset.theme === 'night';
export const smooth = () => mqReduce.matches ? 'instant' : 'smooth';
