/* The WebGL layer: background light, the crystal from the logo, and the project spiral. */
import { $$, clamp, mix, sstep, damp, mod, mqReduce, isNight } from './lib.js';
import { loadArt } from './art.js';
import { GEM } from './gem.js';

const BG_FRAG = /* glsl */`
precision highp float;
uniform vec2 uRes, uCore; uniform vec3 uAccent; uniform float uS, uTravel, uOpen, uLight, uSeed, uHalo;
const vec3 DARK = vec3(20., 24., 27.) / 255., LIGHT = vec3(211., 216., 217.) / 255.;
float hash(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
void main(){
  vec2 p = (gl_FragCoord.xy - uCore) / uRes.y, uv = gl_FragCoord.xy / uRes;
  float r = length(p), a = atan(p.y, p.x);
  float vig = 1. - smoothstep(.15, 1.3, length((uv - .5) * vec2(uRes.x / uRes.y, 1.)));
  float rays = (.5 + .5 * sin(9. * a + 2. * uS)) * (.5 + .5 * sin(23. * a - 3. * uS + 1.7));
  rays = rays * rays * rays * exp(-2.4 * r) * smoothstep(0., .14, r) * uHalo;
  float rings = pow(clamp(1. - abs(fract(log(r + .001) * 2.4 - uTravel) - .5) * 2., 0., 1.), 22.) * smoothstep(.06, .35, r) * exp(-1.1 * r) * uHalo;
  float halo = exp(-4.2 * r) * uHalo, core = exp(-26. * r * r) * uHalo;
  vec3 tint = mix(vec3(.9, .96, 1.), uAccent, .35);
  vec3 d = DARK * mix(.6, 1., vig) + tint * (halo * .34 + rays * .13) + rings * .05 + core * .2;
  d *= 1. - uOpen * .5;
  vec3 l = LIGHT * mix(.93, 1.015, vig);
  l = mix(l, vec3(1.), clamp(halo * .75 + core * .35, 0., 1.)) + rays * .06 - .05 * rings;
  l = mix(l, vec3(.87, .885, .888), uOpen * .7);
  vec3 col = mix(d, l, uLight);
  col += (hash(gl_FragCoord.xy + uSeed) - .5) * mix(.035, .022, uLight);
  gl_FragColor = vec4(col, 1.);
}`;
const CARD_VERT = /* glsl */`
varying vec2 vUv; varying vec3 vN, vW;
void main(){
  vUv = uv; vN = mat3(modelMatrix) * normal;
  vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const CARD_FRAG = /* glsl */`
precision highp float;
uniform sampler2D uMap; uniform vec3 uColor, uStage, uLit, uCore;
uniform float uLoaded, uAlpha, uFog, uHover, uGlint;
varying vec2 vUv; varying vec3 vN, vW;
void main(){
  vec2 h = vec2(1.25, .78125), q = abs((vUv - .5) * h * 2.) - h + .05;
  float d = length(max(q, 0.)) + min(max(q.x, q.y), 0.) - .05;
  float aa = fwidth(d) * 1.2, cov = 1. - smoothstep(-aa, 0., d);
  if (cov < .002) discard;
  vec3 tex = texture2D(uMap, vUv).rgb;
  vec3 N = normalize(vN); if (!gl_FrontFacing) N = -N;
  vec3 V = normalize(cameraPosition - vW), L = normalize(uCore - vW);
  vec3 col = gl_FrontFacing ? mix(uColor, tex, uLoaded) : uColor * .58;
  float facing = clamp(dot(N, V), 0., 1.);
  float fres = pow(1. - facing, 3.), edge = smoothstep(-.03, 0., d);
  col *= .86 + .14 * facing;
  col += uLit * (edge * .22 + fres * .2) * (.35 + max(dot(N, L), 0.));
  if (uGlint > -.4 && uGlint < 1.6) { float g = vUv.x * .85 + vUv.y * .4 - uGlint; col += uLit * .2 * exp(-60. * g * g); }
  col += .03 * uHover;
  col = mix(col, uStage, uFog);
  gl_FragColor = vec4(col, cov * uAlpha);
}`;
const LINE_VERT = /* glsl */`
uniform vec3 uCenter; uniform float uSize; varying float vF;
void main(){
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.);
  vF = (w.z - uCenter.z) / (uSize * .25);
  gl_Position = projectionMatrix * viewMatrix * w;
}`;
const LINE_FRAG = /* glsl */`
precision highp float; uniform vec3 uInk; uniform float uAlpha, uBase; varying float vF;
void main(){ gl_FragColor = vec4(uInk, uAlpha * mix(uBase * .22, uBase, smoothstep(-.5, .25, vF))); }`;
const FACET_VERT = /* glsl */`
varying vec3 vW;
void main(){ vec4 w = modelMatrix * vec4(position, 1.); vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`;
const FACET_FRAG = /* glsl */`
precision highp float; uniform float uAlpha, uLight; varying vec3 vW;
void main(){
  vec3 N = normalize(cross(dFdx(vW), dFdy(vW))), V = normalize(cameraPosition - vW);
  if (dot(N, V) < 0.) N = -N;
  vec3 L = normalize(vec3(-.45, .75, .55));
  float spec = pow(max(dot(reflect(-L, N), V), 0.), 9.), fres = pow(1. - dot(N, V), 2.), dif = max(dot(N, L), 0.);
  vec3 day = mix(vec3(.50, .56, .59), vec3(1.), clamp(dif * .75 + spec, 0., 1.));
  vec3 night = vec3(.72, .83, .9) * (.25 + dif * .5) + spec;
  float a = mix(.07 + dif * .12 + fres * .12 + spec * .45, .2 + spec * .5 + fres * .15, uLight);
  gl_FragColor = vec4(mix(night, day, uLight), a * uAlpha);
}`;

// Two framings, picked by aspect ratio
const WIDE = { ax: 1.6, ay: -.62, r: 2.72, step: .8, dz: 1.35, z0: -5.4, tilt: .86, th: 2.75, fov: 50, gem: 3.3, gemIntro: 5.2, shift: .75, lift: 0 };
const TALL = { ax: .5, ay: .1, r: 2.35, step: .82, dz: 1.4, z0: -6.7, tilt: .95, th: 1.95, fov: 64, gem: 3.3, gemIntro: 3.8, shift: .2, lift: 1 };
const DEPTH = 11.5; // how far away the crystal sits

export async function initScene({ S, C, cards, host, slotRect }) {
  const THREE = await import('../vendor/three.module.min.js');
  THREE.ColorManagement.enabled = false;
  const canvas = document.createElement('canvas');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: false, powerPreference: 'high-performance' });
  host.prepend(canvas);
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, .05, 120);
  const N = C.length, LAST = N - 1;
  let rig = WIDE, W = 1, H = 1, tan = 1, still = 0;

  const color = (...a) => new THREE.Color(...a);
  const DARK = color('#14181b'), LIGHT = color('#d3d8d9'), stageCol = DARK.clone();
  const inkDay = color('#15191b'), inkNight = color('#edf1f1'), ink = inkDay.clone();
  const litDark = color(.94, .98, 1), litLight = color(1, 1, 1), lit = litDark.clone();
  const colors = C.map(c => color(c.color)), accent = color('#9fb0b6'), calm = accent.clone();
  const core = new THREE.Vector3(0, 0, -DEPTH), ndcCore = new THREE.Vector3();

  /* ---------- background ---------- */
  const bgGeo = new THREE.BufferGeometry();
  bgGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 3, -1, 0, -1, 3, 0]), 3));
  const bgU = {
    uRes: { value: new THREE.Vector2() }, uCore: { value: new THREE.Vector2() }, uAccent: { value: accent }, uS: { value: 0 }, uTravel: { value: 0 },
    uOpen: { value: 0 }, uLight: { value: S.light }, uSeed: { value: 0 }, uHalo: { value: 0 },
  };
  const bg = new THREE.Mesh(bgGeo, new THREE.ShaderMaterial({ uniforms: bgU, vertexShader: 'void main(){ gl_Position = vec4(position.xy, 1., 1.); }', fragmentShader: BG_FRAG, depthTest: false, depthWrite: false }));
  bg.frustumCulled = false; bg.renderOrder = -10;
  scene.add(bg);

  /* ---------- crystal: the logo's lines in front, mirrored behind, glass facets between ---------- */
  const gem = new THREE.Group();
  const gemU = { uInk: { value: ink }, uAlpha: { value: 0 }, uLight: bgU.uLight, uCenter: { value: core }, uSize: { value: 1 } };
  {
    const front = GEM.p.map(p => new THREE.Vector3(...p)), back = front.map(p => new THREE.Vector3(p.x, p.y, -p.z));
    const addEdges = (pairs, radius, base, sides) => {
      const mat = new THREE.ShaderMaterial({ uniforms: { ...gemU, uBase: { value: base } }, vertexShader: LINE_VERT, fragmentShader: LINE_FRAG, transparent: true });
      const all = sides.flatMap(s => pairs.map(([a, b]) => [s[a], s[b]]));
      const mesh = new THREE.InstancedMesh(new THREE.CylinderGeometry(1, 1, 1, 8, 1), mat, all.length);
      const m = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
      const dir = new THREE.Vector3(), mid = new THREE.Vector3(), sc = new THREE.Vector3();
      all.forEach(([a, b], i) => {
        dir.subVectors(b, a);
        const len = dir.length();
        q.setFromUnitVectors(up, dir.divideScalar(len));
        mesh.setMatrixAt(i, m.compose(mid.addVectors(a, b).multiplyScalar(.5), q, sc.set(radius, len + radius * 1.2, radius)));
      });
      mesh.frustumCulled = false; mesh.renderOrder = -1;
      gem.add(mesh);
    };
    addEdges(GEM.thin, .0034, .72, [front, back]);
    addEdges(GEM.bold, .0034, .72, [back]);
    addEdges(GEM.bold, .0085, 1, [front]);
    const tri = [];
    for (const side of [front, back]) for (const f of GEM.f) for (const i of f) tri.push(side[i].x, side[i].y, side[i].z);
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tri), 3));
    const glass = new THREE.Mesh(geo, new THREE.ShaderMaterial({ uniforms: gemU, vertexShader: FACET_VERT, fragmentShader: FACET_FRAG, transparent: true, depthWrite: false, side: THREE.DoubleSide, forceSinglePass: true }));
    glass.frustumCulled = false; glass.renderOrder = -2;
    gem.add(glass);
  }
  scene.add(gem);
  const slots = $$('.gem-slot');
  const G = { x: 0, y: 0, h: 0, a: 0, live: false }; // the crystal in screen pixels

  /* ---------- cards ---------- */
  const blank = new THREE.DataTexture(new Uint8Array([0, 0, 0, 255]), 1, 1); blank.needsUpdate = true;
  const CW = 2.5, CH = 1.5625, aniso = Math.min(8, renderer.capabilities.getMaxAnisotropy()), ready = [];
  const meshes = C.map((c, i) => {
    const geo = new THREE.PlaneGeometry(CW, CH, 40, 1);
    geo.userData.x = Float32Array.from({ length: geo.attributes.position.count }, (_, k) => geo.attributes.position.getX(k));
    geo.userData.k = 0;
    geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 2);
    const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({
      uniforms: {
        uMap: { value: blank }, uColor: { value: colors[i] }, uStage: { value: stageCol }, uLit: { value: lit }, uCore: { value: core },
        uLoaded: { value: 0 }, uAlpha: { value: 0 }, uFog: { value: 0 }, uHover: { value: 0 }, uGlint: { value: 9 },
      },
      vertexShader: CARD_VERT, fragmentShader: CARD_FRAG, transparent: true, side: THREE.DoubleSide, forceSinglePass: true,
    }));
    m.frustumCulled = false; m.visible = false; m.userData.i = i;
    scene.add(m);
    loadArt(c).then(cv => ready.push([m, cv])).catch(() => {}); // a missing photo leaves the solid colour
    return m;
  });
  function bend(geo, k) { // curve the plane around a vertical axis
    if (Math.abs(k - geo.userData.k) < 1e-4) return;
    geo.userData.k = k;
    const P = geo.attributes.position, Nn = geo.attributes.normal, X = geo.userData.x;
    for (let i = 0; i < X.length; i++) {
      const x = X[i];
      if (k < 1e-4) { P.setX(i, x); P.setZ(i, 0); Nn.setXYZ(i, 0, 0, 1); continue; }
      const s = Math.sin(x * k), c = Math.cos(x * k);
      P.setX(i, s / k); P.setZ(i, (1 - c) / k); Nn.setXYZ(i, -s, 0, c);
    }
    P.needsUpdate = Nn.needsUpdate = true;
  }

  function resize() {
    W = host.clientWidth || 1; H = host.clientHeight || 1;
    rig = W / H < .85 ? TALL : WIDE;
    renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); renderer.setSize(W, H, false);
    camera.fov = rig.fov; camera.aspect = W / H; camera.updateProjectionMatrix();
    tan = Math.tan(rig.fov * Math.PI / 360);
    renderer.getDrawingBufferSize(bgU.uRes.value);
    still = 0;
  }
  resize();

  const n = new THREE.Vector3(), up = new THREE.Vector3(), right = new THREE.Vector3(), fwd = new THREE.Vector3();
  const pos = new THREE.Vector3(), tgt = new THREE.Vector3(), basis = new THREE.Matrix4();
  const q = new THREE.Quaternion(), qt = new THREE.Quaternion(), qr = new THREE.Quaternion(), eul = new THREE.Euler();
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();

  function pick(x, y) {
    if (S.exit > .2) return -1;
    const b = host.getBoundingClientRect();
    ndc.set((x - b.left) / b.width * 2 - 1, 1 - (y - b.top) / b.height * 2);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(meshes.filter((m, i) => m.visible && cards[i].alpha > .35), false)[0];
    return hit ? hit.object.userData.i : -1;
  }

  /* The crystal wants to be on the spiral's axis, or in whichever slot is most in view. */
  function moveGem(dt, ax, ay, opening, reduce) {
    const px = H / (2 * tan * DEPTH); // pixels per world unit at the crystal's depth
    let x, y, h, a = 0;
    if (S.exit < .4) {
      x = W / 2 + ax * px; y = H / 2 - ay * px; h = mix(rig.gem, rig.gemIntro, opening) * px; a = 1;
    } else {
      let best = 0;
      for (const s of slots) {
        const r = s.getBoundingClientRect();
        if (!r.height) continue;
        const seen = (Math.min(r.bottom, innerHeight) - Math.max(r.top, 0)) / r.height;
        if (seen > best) { best = seen; x = r.left + r.width / 2; y = r.top + r.height / 2; h = Math.min(r.height, r.width * 1.5) * .94; }
      }
      a = sstep(.05, .4, best);
    }
    if (h !== undefined) {
      if (!G.live || (G.a < .02 && S.exit >= .4)) { G.x = x; G.y = y; G.h = h * (G.live ? .7 : .25); G.live = true; }
      const k = reduce ? 1 : damp(7, dt);
      G.x = mix(G.x, x, k); G.y = mix(G.y, y, k); G.h = mix(G.h, h, reduce ? 1 : damp(4, dt));
    }
    G.a = mix(G.a, a, damp(a > G.a ? 5 : 8, dt));
    const size = G.h / px;
    core.set((G.x - W / 2) / px, (H / 2 - G.y) / px, -DEPTH);
    gem.position.copy(core); gem.scale.setScalar(Math.max(.001, size));
    if (reduce) gem.rotation.set(0, 0, 0);
    else gem.rotation.set(Math.sin(S.time * .31) * .1, S.time * .28 + S.scroll * .0022, 0);
    gem.visible = G.a > .003;
    gemU.uAlpha.value = G.a * (1 - S.openAmt * .75); gemU.uSize.value = size;
  }

  function render(dt) {
    const reduce = mqReduce.matches;
    const opening = 1 - sstep(-1, -.1, S.disp), ax = rig.ax + rig.shift * opening, ay = rig.ay + rig.lift * opening;
    moveGem(dt, ax, ay, opening, reduce);
    // nothing on the canvas is visible or changing: skip the work
    const settled = S.exit >= 1 && G.a < .003 && Math.abs(S.light - (isNight() ? 0 : 1)) < .002;
    if (settled) { if (++still > 3) return; } else still = 0;

    if (ready.length) { // at most one texture upload per frame
      const [m, cv] = ready.shift(), t = new THREE.CanvasTexture(cv);
      t.anisotropy = aniso; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true;
      m.material.uniforms.uMap.value = t; m.userData.loaded = true;
    }
    stageCol.copy(DARK).lerp(LIGHT, S.light); lit.copy(litDark).lerp(litLight, S.light); ink.copy(inkNight).lerp(inkDay, S.light);
    renderer.setClearColor(stageCol, 1);
    const quiet = S.exit > .4 || (S.open < 0 && S.disp < -.5);
    accent.lerp(quiet ? calm : colors[S.open >= 0 ? S.open : clamp(Math.round(S.disp), 0, LAST)], damp(3, dt));

    const sway = 1 - S.exit * .85; // further down the page the crystal has to stay centred in its slot
    camera.rotation.set(S.lookY * .035 * sway, -S.lookX * .05 * sway, 0);
    camera.updateMatrixWorld();
    ndcCore.copy(core).project(camera);
    bgU.uCore.value.set((ndcCore.x * .5 + .5) * bgU.uRes.value.x, (ndcCore.y * .5 + .5) * bgU.uRes.value.y);
    bgU.uS.value = S.spin * 2 + S.disp * .15;
    bgU.uTravel.value = S.disp * .5 + S.scroll * .0006 + (reduce ? 0 : S.time * .04);
    bgU.uOpen.value = S.openAmt; bgU.uLight.value = S.light; bgU.uHalo.value = G.a;
    bgU.uSeed.value = reduce ? 0 : (S.time * 613) % 971;

    if (cards.some(c => c.p > 0)) { // the point in front of the camera that maps a card onto the slot
      const { F, cx, cy } = slotRect(), D = CW * H / (2 * F * tan);
      tgt.set((cx / W * 2 - 1) * tan * (W / H) * D, (1 - cy / H * 2) * tan * D, -D).applyMatrix4(camera.matrixWorld);
      qt.copy(camera.quaternion).multiply(qr.setFromEuler(eul.set(S.lookY * .1, -S.lookX * .14, 0)));
      fwd.set(0, 0, 1).applyQuaternion(camera.quaternion);
    }
    // a slow sway: the spiral is always turning, but the front card never drifts over the title
    const turn = .12 * Math.sin(S.spin / .12);

    meshes.forEach((m, j) => {
      const c = cards[j], u = m.material.uniforms, p = c.p, hv = c.hover;
      let X = j - S.disp;
      if (S.disp >= 0) { X = mod(X, N); if (X > N - 1.4) X -= N; } // during the opening no card is in front yet
      X -= S.exit * 1.6;
      const back = sstep(1.2, 8.6, X);
      const front = sstep(-.95, -.25, X) * (1 - back * .75) * (1 - sstep(7, 8.5, X)) * (1 - sstep(0, .8, S.exit));
      let a = (front + (1 - front) * p) * (1 - S.openAmt * (1 - p) * .72);
      if (reduce && p > 0 && p < 1) a *= Math.abs(1 - 2 * p); // cross-fade instead of a flight
      c.alpha = a;
      m.visible = a >= .002;
      u.uLoaded.value = mix(u.uLoaded.value, m.userData.loaded ? 1 : 0, damp(9, dt));
      if (!m.visible) return;

      const U = rig.th - X * rig.step * (1 - S.warp * .06) + turn, cs = Math.cos(U), sn = Math.sin(U), r = rig.r - hv * .32;
      pos.set(ax + r * cs, ay + r * sn, rig.z0 - X * rig.dz * (1 + S.warp * .2) + hv * .3);
      const behind = pos.z < -DEPTH;
      n.set(-cs, -sn, rig.tilt * (1 + hv * .35)).normalize();
      up.set(0, 1, 0).addScaledVector(n, -n.y).normalize();
      right.crossVectors(up, n);
      q.setFromRotationMatrix(basis.makeBasis(right, up, n));
      if (p > 0) {
        const t = reduce ? (p < .5 ? 0 : 1) : p, arc = reduce ? 0 : Math.sin(Math.PI * p);
        pos.lerp(tgt, t).addScaledVector(fwd, arc * .7);
        q.slerp(qt, t);
        if (arc) q.premultiply(qr.setFromAxisAngle(fwd, arc * .22 * c.roll));
      }
      m.position.copy(pos); m.quaternion.copy(q); m.scale.setScalar(1 + hv * .035);
      bend(m.geometry, .42 * (1 + S.warp * .9) * (1 - hv * .25) * (1 - sstep(.12, .85, p)));
      m.material.depthTest = p <= .02;
      m.renderOrder = p > .02 ? (c.to ? 11 : 10) : behind ? -5 : 0; // far cards are seen through the crystal
      u.uAlpha.value = a;
      u.uFog.value = Math.min(1, back * .45 * (1 - p) + S.openAmt * (1 - p) * .6);
      u.uHover.value = hv;
      u.uGlint.value = reduce ? 9 : c.glint;
    });
    renderer.render(scene, camera);
  }
  return { render, resize, pick };
}
