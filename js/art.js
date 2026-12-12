/* Draws one project card into a canvas. All measurements are in a 1024 × 640 space. */
const FAMILY = '"Encode Sans Variable", system-ui, sans-serif';
const loadImg = async src => { const i = new Image(); i.src = src; await i.decode(); return i; };
const fontsReady = Promise.all(['800 64px', '700 30px'].map(f => document.fonts.load(`${f} "Encode Sans Variable"`))).catch(() => {});
const markReady = loadImg('assets/mark-mask.png').catch(() => null);

function drawArt(c, img, mark) {
  const cv = document.createElement('canvas'), Q = 1.5, W = 1024, H = 640, M = 30;
  cv.width = W * Q; cv.height = H * Q;
  const x = cv.getContext('2d');
  x.scale(Q, Q); x.imageSmoothingQuality = 'high';
  const place = c.place.split(',')[0];

  const font = (w, size, ls) => {
    x.font = `${w} ${size}px ${FAMILY}`;
    if ('fontStretch' in x) x.fontStretch = 'semi-condensed';
    if ('letterSpacing' in x) x.letterSpacing = `${(size * ls).toFixed(2)}px`;
  };
  const fit = (lines, w, size, ls, max) => {
    font(w, size, ls);
    while (size > 12 && lines.some(l => x.measureText(l).width > max)) font(w, size -= 2, ls);
    return size;
  };
  const clip = (l, t, r, b, rad) => { x.beginPath(); x.roundRect(l, t, r - l, b - t, rad); x.clip(); };
  const picture = (l, t, r, b, rad) => {
    const w = r - l, h = b - t, s = Math.max(w / img.naturalWidth, h / img.naturalHeight) * 1.012;
    const iw = img.naturalWidth * s, ih = img.naturalHeight * s;
    x.save(); clip(l, t, r, b, rad);
    x.drawImage(img, l + (w - iw) / 2, t + (h - ih) * c.fy, iw, ih);
    x.restore();
  };
  const crystal = (cx, cy, h, color) => { // the logo mark, tinted
    if (!mark) return;
    const t = document.createElement('canvas'), w = h * 196 / 324;
    t.width = Math.round(w * 3); t.height = Math.round(h * 3);
    const g = t.getContext('2d');
    g.imageSmoothingQuality = 'high'; g.drawImage(mark, 0, 0, t.width, t.height);
    g.globalCompositeOperation = 'source-in'; g.fillStyle = color; g.fillRect(0, 0, t.width, t.height);
    x.drawImage(t, cx - w / 2, cy - h / 2, w, h);
  };
  const label = (right, y, size, ink) => { // crystal + place, right-aligned
    font(700, size, -.015);
    const w = x.measureText(place).width;
    x.fillStyle = ink; x.fillText(place, right - w, y + size * .35);
    crystal(right - w - size * .78, y, size * 1.5, ink);
  };
  const tab = () => {
    font(700, 28, -.015);
    const w = x.measureText(place).width + 82;
    x.fillStyle = c.color; x.beginPath(); x.roundRect(W - 46 - w, 46, w, 54, 27); x.fill();
    label(W - 46 - 24, 73, 28, c.ink);
  };

  x.fillStyle = c.color; x.fillRect(0, 0, W, H);
  if (c.layout === 'band') {
    picture(M, 168, W - M, H - M, 14);
    const s = fit(c.head, 800, 64, -.035, 680), lh = s * .98;
    x.fillStyle = c.ink;
    c.head.forEach((l, i) => x.fillText(l, 38, 88 + (i - (c.head.length - 1) / 2) * lh + s * .34));
    label(W - 40, 62, 32, c.ink);
  } else if (c.layout === 'side') {
    picture(230, M, W - M, H - M, 14);
    x.save(); x.translate(34, 608); x.rotate(-Math.PI / 2);
    const s = fit(c.head, 800, 96, -.04, 574);
    x.fillStyle = c.ink;
    c.head.forEach((l, i) => x.fillText(l, 0, s * .8 + i * s * .96));
    x.restore();
    tab();
  } else if (c.layout === 'tall') {
    picture(594, M, W - M, H - M, 14);
    const s = fit(c.head, 800, 118, -.04, 530);
    x.fillStyle = c.ink;
    c.head.forEach((l, i) => x.fillText(l, 40, H - 58 - (c.head.length - 1 - i) * s * .96));
    font(700, 32, -.015);
    crystal(62, 76, 54, c.ink); x.fillStyle = c.ink; x.fillText(place, 94, 87);
  } else { // full
    picture(18, 18, W - 18, H - 18, 16);
    const g = x.createLinearGradient(0, H * .4, 0, H);
    g.addColorStop(0, 'rgba(10,14,16,0)'); g.addColorStop(1, 'rgba(10,14,16,.72)');
    x.save(); clip(18, 18, W - 18, H - 18, 16); x.fillStyle = g; x.fillRect(0, 0, W, H); x.restore();
    const s = fit(c.head, 800, 78, -.04, W - 116);
    x.fillStyle = '#fff';
    c.head.forEach((l, i) => x.fillText(l, 54, H - 62 - (c.head.length - 1 - i) * s * .96));
    tab();
  }
  return cv;
}

export async function loadArt(c) {
  const [img, mark] = await Promise.all([loadImg(c.src), markReady, fontsReady]);
  return drawArt(c, img, mark);
}
