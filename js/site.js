/* Greymatter Buildcon LLP
   One WebGL canvas sits behind the whole page. It holds the project spiral and the crystal
   from the logo; the crystal then travels to every .gem-slot further down the page. */
import { $, $$, pad, clamp, mix, sstep, damp, mod, inOutCubic, outQuart, outCubic, mqReduce, mqMobile, isNight, smooth } from './lib.js';
import { loadArt } from './art.js';
import { initScene } from './scene.js';

const root = document.documentElement;
const EMAIL = 'greymatterarchitects@gmail.com';

/* ============================================================ projects (read from the page) */
const list = $('#index ol');
const C = $$('li', list).map(li => {
  const k = n => $(`[data-k=${n}]`, li).textContent, d = li.dataset;
  return {
    src: 'assets/' + d.img, layout: d.layout, color: d.color, ink: d.ink, fy: +d.fy, head: d.head.split('/'), text: d.text,
    name: $('b', li).textContent, type: k('type'), place: k('place'), status: k('status'), year: +$('small', li).textContent,
  };
});
const N = C.length, LAST = N - 1;

const work = $('.work'), pin = $('.pin'), stage = $('.stage'), host = $('.gl'), topBar = $('.top');
const cap = $('.cap'), meter = $('.meter'), barFill = $('.bar i'), intro = $('.intro');
const follow = $('.follow'), layer = $('.case'), slot = $('.slot'), panel = $('.panel');
const index = $('#index'), menu = $('#menu'), btnIndex = $('#btn-index'), btnMenu = $('#btn-menu'), btnTheme = $('.theme');

// Positions run from −1 (the opening statement) through 0…LAST (one per project).
const S = {
  target: -1, disp: -1, v: 0, warp: 0, spin: 0, time: 0, openAmt: 0, exit: 0, scroll: 0, light: isNight() ? 0 : 1,
  px: 0, py: 0, lookX: 0, lookY: 0, cx: 0, cy: 0, fx: 0, fy: 0,
  overStage: false, down: false, hover: -1, open: -1, current: null, settled: -1, indexOpen: false,
};
const cards = C.map(() => ({ p: 0, from: 0, to: 0, t: 1, dur: 1, roll: 1, hover: 0, glint: 9, alpha: 0 }));
let gl = null, glFailed = false;

/* ============================================================ project interface */
const roll = $('.roll > div'), metaStack = $('.meta'), nameStack = $('.names'), ticks = $('.ticks');
C.forEach((c, i) => {
  roll.insertAdjacentHTML('beforeend', `<span>${pad(i + 1)}</span>`);
  metaStack.insertAdjacentHTML('beforeend', `<p>${c.type} · ${c.status} · ${c.year}</p>`);
  nameStack.insertAdjacentHTML('beforeend', `<h2 style="--c:${c.color}"><i></i>${c.name}</h2>`);
  ticks.insertAdjacentHTML('beforeend', `<button class="tick" type="button" style="--c:${c.color}" aria-label="${c.name}"><span aria-hidden="true">${c.name}</span></button>`);
  const li = list.children[i];
  li.style.setProperty('--i', i);
  li.innerHTML = `<button class="row" type="button" style="--c:${c.color}"><i></i><b>${c.name}</b><span>${c.type}</span><small>${c.year}</small></button>`;
});
const rows = $$('.row', list), tickEls = [...ticks.children];
const setStack = (el, i) => [...el.children].forEach((k, j) => {
  k.classList.toggle('is-on', j === i); k.classList.toggle('is-before', j < i); k.setAttribute('aria-hidden', j !== i);
});
const setAria = (els, i) => els.forEach((el, j) => el.setAttribute('aria-current', j === i));

function setCurrent(i) {
  if (i === S.current) return;
  S.current = i;
  const opening = i < 0, k = Math.max(0, i);
  pin.classList.toggle('is-intro', opening);
  intro.inert = !opening; meter.inert = opening;
  roll.style.transform = `translateY(${-k * 1.3}em)`;
  setStack(metaStack, k); setStack(nameStack, k);
  setAria(tickEls, i); setAria(rows, i);
  clearTimeout(setCurrent.t);
  setCurrent.t = setTimeout(() => { $('#now').textContent = opening ? '' : `${C[i].name}, ${i + 1} of ${N}`; }, 400);
}

/* ============================================================ scrolling the spiral */
const runway = () => work.offsetHeight - pin.offsetHeight;
const progress = () => clamp(-work.getBoundingClientRect().top / runway(), 0, 1) * N - 1;
function goTo(i, instant) {
  i = clamp(i, -1, LAST);
  S.settled = i;
  window.scrollTo({ top: work.offsetTop + (i + 1) / N * runway(), behavior: instant ? 'instant' : smooth() });
}
let snapT;
const queueSnap = () => { clearTimeout(snapT); snapT = setTimeout(snap, 170); };
function snap() {
  if (S.down || S.open >= 0 || S.indexOpen) return;
  const r = work.getBoundingClientRect();
  if (r.top > 1 || r.bottom < pin.offsetHeight - 1) return;
  const p = progress();
  let i = Math.round(p);
  if (Math.abs(p - i) <= .01) { S.settled = i; return; }
  // one wheel notch covers less than half a card: carry it on in the direction of travel
  if (i === S.settled && Math.abs(p - i) > .04) i = clamp(i + Math.sign(p - i), -1, LAST);
  goTo(i);
}
function onScroll() {
  S.target = progress();
  const past = -work.getBoundingClientRect().top - runway();
  S.exit = clamp(past / (innerHeight * .75), 0, 1);
  topBar.classList.toggle('is-past', past > innerHeight * .8);
  queueSnap();
}
addEventListener('scroll', onScroll, { passive: true });

const scrollsInside = e => {
  const box = e.target.closest?.('.panel, #index ol');
  return box && box.scrollHeight > box.clientHeight + 1;
};
const block = e => { if ((S.open >= 0 || S.indexOpen) && !e.ctrlKey && e.cancelable && !scrollsInside(e)) e.preventDefault(); };
addEventListener('wheel', block, { passive: false });
addEventListener('touchmove', block, { passive: false });

/* ============================================================ day / night */
const labelTheme = () => btnTheme.setAttribute('aria-label', `Switch to ${isNight() ? 'day' : 'night'} view`);
labelTheme();
btnTheme.addEventListener('click', () => {
  root.dataset.theme = isNight() ? 'day' : 'night';
  $('meta[name=theme-color]').content = isNight() ? '#14181b' : '#d3d8d9';
  try { localStorage.setItem('gm-theme', root.dataset.theme); } catch {}
  labelTheme();
});

/* ============================================================ project index + menu */
function setMenu(on) {
  menu.classList.toggle('is-open', on);
  btnMenu.setAttribute('aria-expanded', on);
  if (on) setIndex(false);
}
function setIndex(on) {
  if (S.indexOpen === on) return;
  S.indexOpen = on;
  index.classList.toggle('is-open', on);
  root.classList.toggle('has-index', on);
  btnIndex.setAttribute('aria-expanded', on);
  if (!on) return queueSnap();
  setMenu(false);
  if (work.getBoundingClientRect().bottom < pin.offsetHeight - 1) goTo(Math.max(0, S.settled), true); // opened from further down the page
  rows[Math.max(0, S.settled)].focus({ preventScroll: true });
}
btnIndex.addEventListener('click', () => setIndex(!S.indexOpen));
btnMenu.addEventListener('click', () => setMenu(!menu.classList.contains('is-open')));
menu.addEventListener('click', e => { if (e.target.closest('a')) setMenu(false); });
document.addEventListener('pointerdown', e => {
  if (!e.target.closest('#menu, #btn-menu')) setMenu(false);
  if (!e.target.closest('#index ol, .nav')) setIndex(false);
});
$$('a[href^="#"]').forEach(a => a.addEventListener('click', () => setIndex(false)));
rows.forEach((r, i) => {
  r.addEventListener('pointerenter', e => { if (S.indexOpen && e.pointerType === 'mouse') goTo(i); });
  r.addEventListener('focus', () => { if (S.indexOpen && i !== S.settled) goTo(i); });
  r.addEventListener('click', () => { setIndex(false); openCase(i); });
});
tickEls.forEach((t, i) => t.addEventListener('click', () => goTo(i)));
$('#see').addEventListener('click', () => { goTo(0); stage.focus({ preventScroll: true }); });

const copyBtn = $('.copy');
copyBtn.addEventListener('click', async () => {
  try { await navigator.clipboard.writeText(EMAIL); } catch { return; }
  copyBtn.classList.add('is-done'); $('#copied').textContent = 'Email copied';
  clearTimeout(copyBtn.t);
  copyBtn.t = setTimeout(() => { copyBtn.classList.remove('is-done'); $('#copied').textContent = ''; }, 1800);
});

/* ============================================================ opening a project */
function count(el, from, to, suffix = '', delay = 0) {
  const run = el.run = (el.run || 0) + 1, draw = v => { el.textContent = Math.round(v) + suffix; };
  if (mqReduce.matches) return draw(to);
  draw(from);
  const t0 = performance.now() + delay;
  (function step() {
    if (run !== el.run) return;
    const t = clamp((performance.now() - t0) / 900, 0, 1);
    draw(mix(from, to, outCubic(t)));
    if (t < 1) requestAnimationFrame(step);
  })();
}
function fly(i, to) {
  const c = cards[i];
  if (c.to === to) return;
  c.from = c.p; c.to = to; c.t = 0;
  c.dur = mqReduce.matches ? .32 : to ? .95 : .85;
  c.roll = Math.random() < .5 ? -1 : 1;
}
const behind = [stage, topBar, intro, cap, meter];
function openCase(i) {
  if (S.open === i) return;
  const first = S.open < 0, c = C[i];
  if (!first) fly(S.open, 0);
  S.open = i;
  setMenu(false); setIndex(false);
  goTo(i, true);
  fly(i, 1);

  panel.style.setProperty('--c', c.color);
  $('.eyebrow span', panel).textContent = `Project ${i + 1} of ${N}`;
  $('h2', panel).textContent = c.name;
  $('h3', panel).textContent = c.place;
  $('p', panel).textContent = c.text;
  const [year, status] = $$('.stats b', panel), [type, place] = $$('dd', panel);
  count(year, 2016, c.year, '', 420);
  status.textContent = c.status; type.textContent = c.type; place.textContent = c.place;
  panel.scrollTop = 0;
  panel.classList.remove('is-in'); void panel.offsetWidth; panel.classList.add('is-in');
  if (glFailed) slot.style.backgroundImage = `url("${c.src}")`;

  layer.classList.add('is-open'); layer.inert = false; root.classList.add('has-case');
  if (first) { $('.close').focus({ preventScroll: true }); behind.forEach(el => { el.inert = true; }); }
}
function closeCase() {
  if (S.open < 0) return;
  fly(S.open, 0);
  S.open = -1;
  behind.forEach(el => { el.inert = false; });
  intro.inert = S.current >= 0;
  layer.classList.remove('is-open'); root.classList.remove('has-case');
  slot.style.backgroundImage = '';
  stage.focus({ preventScroll: true });
  layer.inert = true;
  queueSnap();
}
const stepCase = d => openCase(mod(S.open + d, N));
$('.close').addEventListener('click', closeCase);
$('#prev').addEventListener('click', () => stepCase(-1));
$('#next').addEventListener('click', () => stepCase(1));
function slotRect() {
  const r = slot.getBoundingClientRect(), b = host.getBoundingClientRect();
  return { F: Math.max(40, Math.min(r.width, r.height * 1.6)), cx: r.left - b.left + r.width / 2, cy: r.top - b.top + r.height / 2 };
}
layer.addEventListener('click', e => {
  if (e.target !== layer) return;
  const { F, cx, cy } = slotRect();
  if (Math.abs(e.clientX - cx) < F / 2 && Math.abs(e.clientY - cy) < F / 3.2) return; // on the card itself
  closeCase();
});

/* ============================================================ enquiry form */
const form = $('#enquiry'), field = form.elements, done = $('.done', form);
let autofill = '';
function enquire({ type, message }) {
  if (type) field.type.value = type;
  if (message && (!field.message.value.trim() || field.message.value === autofill)) field.message.value = autofill = message;
  $('#contact').scrollIntoView({ behavior: smooth() });
  field.name.focus({ preventScroll: true });
}
$('#ask').addEventListener('click', () => {
  const c = C[S.open];
  closeCase(); clearTimeout(snapT);
  enquire({ message: `I saw ${c.name} (${c.place}) and would like to discuss a similar project.` });
});
const rules = {
  name: v => v ? '' : 'Please add your name.',
  email: v => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v) ? '' : 'Please add an email address we can reply to.',
  message: v => v ? '' : 'Please tell us a little about the project.',
};
function check(k) {
  const msg = rules[k](field[k].value.trim());
  $(`#e-${k}`).textContent = msg;
  if (msg) field[k].setAttribute('aria-invalid', 'true'); else field[k].removeAttribute('aria-invalid');
  return !msg;
}
Object.keys(rules).forEach(k => field[k].addEventListener('input', () => { if (field[k].hasAttribute('aria-invalid')) check(k); }));
form.addEventListener('submit', e => {
  e.preventDefault();
  const bad = Object.keys(rules).filter(k => !check(k));
  if (bad.length) { done.hidden = true; field[bad[0]].focus(); return; }
  const v = k => field[k].value.trim();
  const body = [`Name: ${v('name')}`, `Email: ${v('email')}`];
  if (v('company')) body.push(`Company: ${v('company')}`);
  body.push(`Project type: ${v('type') || 'Not sure yet'}`, '', v('message'));
  const url = `mailto:${EMAIL}?subject=${encodeURIComponent(`Project enquiry from ${v('name')}`)}&body=${encodeURIComponent(body.join('\n'))}`;
  $('a', done).href = url; done.hidden = false;
  location.href = url;
});

/* ============================================================ services prism */
const runs = [];
function makeRun(el, n, apply) {
  const go = i => window.scrollTo({ top: el.offsetTop + i / (n - 1) * (el.offsetHeight - innerHeight), behavior: smooth() });
  runs.push({ el, n, pos: 0, active: 0, apply });
  return go;
}
function stepRuns(dt) {
  for (const r of runs) {
    const b = r.el.getBoundingClientRect();
    if (b.bottom < -50 || b.top > innerHeight + 50) continue;
    const t = clamp(-b.top / (b.height - innerHeight), 0, 1) * (r.n - 1), f = Math.floor(t);
    const goal = f + sstep(.22, .78, t - f); // rest on each face, turn in between
    r.pos = mqReduce.matches ? Math.round(goal) : mix(r.pos, goal, damp(9, dt));
    const now = clamp(Math.round(r.pos), 0, r.n - 1);
    r.apply(r.pos, now !== r.active ? (r.active = now) : -1);
  }
}
{ // services: a six-sided drum
  const el = $('.svc'), prism = $('.prism'), faces = $$('.face', prism), ul = $('.svc-list');
  const go = makeRun(el, faces.length, (pos, change) => {
    prism.style.transform = `translateZ(calc(var(--w) * -.866)) rotateY(${(-pos * 60).toFixed(3)}deg)`;
    if (change >= 0) { setAria($$('button', ul), change); faces.forEach((f, i) => { f.inert = i !== change; }); }
  });
  faces.forEach((f, i) => {
    f.style.transform = `rotateY(${i * 60}deg) translateZ(calc(var(--w) * .866))`;
    const name = $('h3', f).textContent;
    f.insertAdjacentHTML('beforeend', '<button type="button">Discuss this service</button>');
    $('button', f).addEventListener('click', () => enquire({ type: name }));
    ul.insertAdjacentHTML('beforeend', '<li><button type="button"></button></li>');
    const b = ul.lastElementChild.firstElementChild;
    b.textContent = name; b.addEventListener('click', () => go(i));
  });
}
{ // journey dial
  const el = $('.jny'), wheel = $('.wheel'), eras = $('.eras');
  const slides = [...eras.children], step = 360 / slides.length;
  let lines = '', base = 0;
  for (let i = 0; i < 72; i++) {
    const angle = i * Math.PI / 36, major = i % 12 === 0, radius = major ? 452 : 478;
    const x = Math.cos(angle), y = Math.sin(angle);
    lines += `<line x1="${500 + x * radius}" y1="${500 + y * radius}" x2="${500 + x * 498}" y2="${500 + y * 498}" stroke-width="${major ? 2 : 1}" opacity="${major ? 1 : .5}"/>`;
  }
  wheel.innerHTML = `<svg viewBox="0 0 1000 1000" fill="none" stroke="currentColor" aria-hidden="true">${lines}<circle cx="500" cy="500" r="318" stroke-width="1.5" opacity=".35"/></svg>`;
  const go = makeRun(el, slides.length, (pos, change) => {
    wheel.style.transform = `rotate(${(base - pos * step).toFixed(3)}deg)`;
    if (change >= 0) {
      setAria($$('button', wheel), change);
      setStack(eras, change);
      slides.forEach((slide, index) => { slide.inert = index !== change; });
    }
  });
  slides.forEach((slide, index) => {
    const year = $('b', slide).textContent;
    wheel.insertAdjacentHTML('beforeend', `<button type="button" style="--a:${index * step}deg">${year}</button>`);
    wheel.lastElementChild.addEventListener('click', () => go(index));
  });
  const measure = () => { base = parseFloat(getComputedStyle(wheel).getPropertyValue('--up')) ? 90 : 0; };
  measure();
  addEventListener('resize', measure);
}
runs.forEach(r => r.apply(0, 0));

/* ============================================================ arrivals */
const seen = new IntersectionObserver(es => es.filter(e => e.isIntersecting).forEach((e, i) => {
  e.target.style.setProperty('--dl', `${i * 80}ms`);
  e.target.classList.add('in'); seen.unobserve(e.target);
  const dd = $('dd[data-n]', e.target);
  if (dd) { const [, v, suffix] = dd.dataset.n.match(/(\d+)(.*)/); count(dd, +v > 1000 ? +v - 40 : 0, +v, suffix, i * 80); }
}), { rootMargin: '0px 0px -10% 0px' });
$$('.rise').forEach(el => seen.observe(el));
// these start turned edge-on and have almost no area of their own, so their parent is watched instead
const group = (parent, sel, delay) => new IntersectionObserver(([e], o) => {
  if (!e.isIntersecting) return;
  $$(sel, parent).forEach((f, i) => { f.style.setProperty('--dl', `${i * delay}ms`); f.classList.add('in'); });
  o.disconnect();
}, { rootMargin: '0px 0px -18% 0px' }).observe(parent);
group($('.people'), '.swing', 110);
group($('.trio'), '.flip', 130);

/* ============================================================ keyboard */
addEventListener('keydown', e => {
  if (e.key === 'Escape') {
    const wasIndex = S.indexOpen, wasMenu = menu.classList.contains('is-open');
    setMenu(false); setIndex(false); closeCase();
    if (wasIndex) btnIndex.focus({ preventScroll: true }); else if (wasMenu) btnMenu.focus({ preventScroll: true });
    return;
  }
  if (e.altKey || e.ctrlKey || e.metaKey) return;
  if (S.open >= 0) {
    const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key];
    if (d) { e.preventDefault(); stepCase(d); }
    else if (['PageUp', 'PageDown', 'Home', 'End'].includes(e.key) || (e.key === ' ' && !e.target.closest('button, a'))) e.preventDefault();
    return;
  }
  if (e.target !== stage) return;
  switch (e.key) {
    case 'ArrowDown': case 'ArrowRight': case 'PageDown':
      if (S.settled === LAST) return; // let the page carry on to the studio
      goTo(S.settled + 1); break;
    case 'ArrowUp': case 'ArrowLeft': case 'PageUp': goTo(S.settled - 1); break;
    case 'Home': goTo(-1); break;
    case 'End': goTo(LAST); break;
    case 'Enter': case ' ': openCase(Math.max(0, S.settled)); break;
    default: return;
  }
  e.preventDefault();
});

/* ============================================================ pointer */
let dragged = false, downX = 0, downY = 0, lastX = 0, lastY = 0;
addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse') return;
  S.px = clamp(e.clientX / innerWidth * 2 - 1, -1, 1);
  S.py = clamp(1 - e.clientY / innerHeight * 2, -1, 1);
  if (S.hover < 0) { S.fx = e.clientX; S.fy = e.clientY; }
  S.cx = e.clientX; S.cy = e.clientY;
}, { passive: true });
root.addEventListener('pointerleave', () => { S.px = S.py = 0; });
stage.addEventListener('pointerenter', e => { S.overStage = e.pointerType === 'mouse'; });
stage.addEventListener('pointerleave', () => { S.overStage = false; });
stage.addEventListener('pointerdown', e => {
  dragged = false;
  if (e.pointerType !== 'mouse' || e.button !== 0 || glFailed) return;
  S.down = true; downX = lastX = e.clientX; downY = lastY = e.clientY;
  stage.classList.add('is-down');
});
stage.addEventListener('pointermove', e => {
  if (!S.down) return;
  if (!dragged && Math.hypot(e.clientX - downX, e.clientY - downY) > 5) { dragged = true; stage.setPointerCapture(e.pointerId); }
  if (dragged) window.scrollBy({ top: -((e.clientY - lastY) * 2.2 + (e.clientX - lastX) * 1.4), behavior: 'instant' });
  lastX = e.clientX; lastY = e.clientY;
});
const release = () => { if (!S.down) return; S.down = false; stage.classList.remove('is-down'); queueSnap(); };
addEventListener('pointerup', release);
addEventListener('pointercancel', release);
stage.addEventListener('click', e => {
  if (dragged || !gl) { dragged = false; return; }
  const i = gl.pick(e.clientX, e.clientY);
  if (i >= 0) openCase(i);
});

/* ============================================================ without WebGL: a plain row of cards */
function initFlat() {
  glFailed = true;
  host.replaceChildren();
  stage.classList.add('is-flat');
  const strip = document.createElement('div');
  strip.className = 'strip';
  C.forEach((c, i) => {
    const b = document.createElement('button');
    b.type = 'button'; b.setAttribute('aria-label', `Open ${c.name}`); b.style.background = c.color;
    b.addEventListener('click', () => openCase(i));
    loadArt(c).then(cv => b.append(cv)).catch(() => {});
    strip.append(b);
  });
  stage.append(strip);
}

/* ============================================================ frame loop */
let raf = 0, last = 0;
const followBox = follow.firstElementChild;
function frame(now) {
  raf = requestAnimationFrame(frame);
  const dt = clamp((now - last) / 1000, .0001, .05); last = now;
  const reduce = mqReduce.matches, was = S.disp;
  S.disp += (S.target - S.disp) * damp(reduce ? 40 : 6, dt);
  S.v = (S.disp - was) / dt;
  S.warp = reduce ? 0 : mix(S.warp, clamp(Math.abs(S.v) * .32, 0, 1.3), damp(5, dt));
  S.openAmt = mix(S.openAmt, S.open >= 0 ? 1 : 0, damp(5, dt));
  S.scroll = mix(S.scroll, scrollY, damp(5, dt));
  if (!reduce) S.spin += dt * .03 * (1 - S.openAmt * .7);
  S.time += dt;
  S.light = mix(S.light, isNight() ? 0 : 1, damp(12, dt));
  S.lookX = reduce ? 0 : mix(S.lookX, S.px, damp(3, dt));
  S.lookY = reduce ? 0 : mix(S.lookY, S.py, damp(3, dt));

  const h = gl && S.overStage && S.open < 0 && !S.down ? gl.pick(S.cx, S.cy) : -1;
  if (h !== S.hover) {
    S.hover = h;
    stage.classList.toggle('is-hover', h >= 0);
    follow.classList.toggle('is-on', h >= 0);
    if (h >= 0) {
      cards[h].glint = -.4;
      followBox.style.setProperty('--c', C[h].color);
      followBox.children[1].textContent = C[h].name;
    }
  }
  S.fx += (S.cx - S.fx) * .22; S.fy += (S.cy - S.fy) * .22;
  follow.style.transform = `translate3d(${S.fx.toFixed(1)}px,${S.fy.toFixed(1)}px,0)`;

  cards.forEach((c, i) => {
    c.hover = mix(c.hover, i === S.hover ? 1 : 0, damp(9, dt));
    if (c.glint < 1.6) c.glint += dt * 2.2;
    if (c.t < 1) {
      c.t = Math.min(1, c.t + dt / c.dur);
      c.p = c.t === 1 ? c.to : mix(c.from, c.to, (c.to ? inOutCubic : outQuart)(c.t));
    }
  });
  setCurrent(Math.round(clamp(S.disp, -1, LAST)));
  barFill.style.transform = `scale${mqMobile.matches ? 'X' : 'Y'}(${clamp(S.disp / LAST, 0, 1).toFixed(4)})`;
  stepRuns(dt);
  gl?.render(dt);
}
function sync() {
  if (!document.hidden && !raf) { last = performance.now(); raf = requestAnimationFrame(frame); }
  else if (document.hidden && raf) { cancelAnimationFrame(raf); raf = 0; }
}

onScroll();
S.settled = Math.round(S.target);
S.scroll = scrollY;
setCurrent(S.settled);

initScene({ S, C, cards, host, slotRect })
  .then(g => { gl = g; }, err => { console.warn('WebGL unavailable, showing the flat strip.', err); initFlat(); })
  .finally(() => {
    onScroll();
    S.settled = Math.round(S.target);
    S.disp = S.target - (gl && !mqReduce.matches && S.exit < 1 ? 6.5 : 0); // the projects fly out of the crystal
    let w = innerWidth, h = pin.offsetHeight;
    new ResizeObserver(() => {
      gl?.resize();
      const changed = w !== innerWidth || h !== pin.offsetHeight;
      w = innerWidth; h = pin.offsetHeight;
      // the runway is measured in svh: keep the same project in front when the window changes
      if (changed && S.exit === 0 && !S.down) goTo(S.settled, true);
      if (raf) gl?.render(.0001);
    }).observe(host);
    document.addEventListener('visibilitychange', sync);
    sync();
  });
