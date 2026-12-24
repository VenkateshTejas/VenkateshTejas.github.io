/* ════════════════════════════════════════════════════════════════
   Liquid Glass — shared behaviour for the portfolio and every case study.
   Pairs with glass.css, which draws the material itself.

     1 Wallpaper  a small WebGL shader: folds of light that take the colour of
                  the section you are in (or, in a case study, of the whole
                  page). Glass has no colour of its own, so this is what it
                  picks up. It flows while you scroll and then comes to rest,
                  so an idle page costs nothing.
     2 Light      the rim of each pane catches the pointer as it passes
     3 Lens       real refraction at the rim of floating controls (Chromium on
                  desktop; everywhere else keeps the frosted blur)
     4 Thumb      the liquid pill that slides between tabs and segments
     5 Press      controls light up from the point you touch

   gl.js imports the wallpaper so its glass shapes can bend the same image.
   No dependencies. Everything degrades to plain CSS if this file never runs.
   ════════════════════════════════════════════════════════════════ */

const root = document.documentElement;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const solidGlass = matchMedia('(prefers-reduced-transparency: reduce), (prefers-contrast: more), (forced-colors: active)').matches;
const finePointer = matchMedia('(hover: hover) and (pointer: fine)').matches;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const damp = (a, b, lambda, dt) => a + (b - a) * (1 - Math.exp(-lambda * dt));

/* ── 1 · Wallpaper ───────────────────────────────────────────────
   Four colours each: the dark the page sits on, two body colours and one
   highlight. Kept dark and saturated on purpose: white text has to read
   anywhere on it. The CSS fallback in glass.css lists the same names.    */
const PALETTES = {
  //            deep              body             second body      highlight
  title:      [[7, 11, 40],      [30, 86, 246],   [10, 142, 156],  [240, 84, 146]],
  cricket:    [[34, 6, 22],      [220, 28, 54],   [142, 22, 112],  [255, 124, 72]],
  football:   [[2, 22, 34],      [2, 150, 110],   [10, 104, 162],  [96, 240, 168]],
  tactical:   [[28, 14, 22],     [222, 134, 4],   [178, 52, 34],   [255, 214, 96]],
  badminton:  [[30, 8, 36],      [222, 42, 130],  [118, 44, 178],  [255, 156, 176]],
  pickleball: [[6, 24, 22],      [126, 158, 2],   [0, 124, 98],    [222, 244, 84]],
  versus:     [[8, 11, 44],      [38, 92, 250],   [214, 34, 74],   [130, 184, 255]],
  // Case studies whose accent is not one of the game modes
  ember:      [[36, 8, 8],       [226, 44, 10],   [150, 20, 70],   [255, 150, 84]],
  copper:     [[32, 14, 14],     [232, 94, 6],    [128, 40, 96],   [255, 196, 110]],
  grove:      [[5, 24, 16],      [44, 148, 36],   [0, 112, 98],    [214, 240, 110]],
  violet:     [[16, 10, 44],     [110, 76, 240],  [34, 92, 206],   [226, 160, 255]],
};

// A case study names its one wallpaper in the markup; the portfolio changes it section by section
const fixedPalette = root.dataset.wall;

export const wall = {
  // Shared by reference with the materials in gl.js
  uniforms: {
    uWAspect: { value: 1.6 },
    uWPhase: { value: 2.4 },
    uWScroll: { value: 0 },
    uWDim: { value: 1 },
    uWDeep: { value: [0, 0, 0] },
    uWA: { value: [0, 0, 0] },
    uWB: { value: [0, 0, 0] },
    uWC: { value: [0, 0, 0] },
  },
  palettes: PALETTES,
};

// Folds of light: each sheet has one crisp lit edge and falls away into the dark.
// Returns display (sRGB) colour; uv is 0..1 across the viewport, y up.
export const WALL_GLSL = `
  uniform float uWAspect, uWPhase, uWScroll, uWDim;
  uniform vec3 uWDeep, uWA, uWB, uWC;
  const float W_MAX = 0.16;

  vec3 wSheet(vec2 p, float ang, float period, float off, float amp, float f, float ph, vec3 c1, vec3 c2, float fall) {
    float ca = cos(ang), sa = sin(ang);
    vec2 q = vec2(ca * p.x + sa * p.y, ca * p.y - sa * p.x);
    float y = q.y - off - amp * (sin(q.x * f + ph) + 0.42 * sin(q.x * f * 2.17 - ph * 1.3));
    float k = fract(y / period) * period;
    float lit = smoothstep(0.0, 0.016, k) * (0.82 * exp(-k * fall) + 0.18 * exp(-k * fall * 0.35));
    float edge = smoothstep(0.034, 0.0, abs(k - 0.014));
    float hue = 0.5 + 0.5 * sin(q.x * 1.7 + ph * 0.7 + off * 5.0);
    return mix(c1, c2, hue) * lit + uWC * edge * 0.13 * (0.3 + 0.7 * hue);
  }

  vec3 wallpaper(vec2 uv) {
    vec2 p = (uv - 0.5) * vec2(uWAspect, 1.0);
    float side = smoothstep(-0.7, 0.6, p.x / max(uWAspect, 1.0) + p.y * 0.4);
    p *= mix(1.55, 1.0, smoothstep(0.5, 1.4, uWAspect));
    p.y -= uWScroll;
    float t = uWPhase;
    p += 0.13 * vec2(sin(p.y * 2.6 + t * 0.9), cos(p.x * 2.2 - t * 0.7));
    // One sheet per colour, so the two hues stay clean and only mix where sheets overlap
    vec3 c = wSheet(p, -0.46, 1.22, 0.16, 0.17, 1.55, t * 0.55, uWA, mix(uWA, uWB, 0.35), 2.1) * 0.7;
    c += wSheet(p, 0.38, 1.06, 0.52, 0.14, 2.1, 2.0 - t * 0.42, uWB, mix(uWB, uWA, 0.4), 2.7) * 0.5;
    c += wSheet(p, -1.02, 1.62, 0.92, 0.2, 1.3, 4.0 + t * 0.33, uWA, mix(uWA, uWC, 0.7), 3.6) * 0.36;
    c = uWDeep + c * mix(0.66, 1.0, side) * uWDim;
    // Soft luminance ceiling: however the sheets stack up, text keeps 4.5:1 on them
    float lum = dot(c * c, vec3(0.2126, 0.7152, 0.0722));
    return c * sqrt(W_MAX * (1.0 - exp(-lum / W_MAX)) / max(lum, 1e-5));
  }
`;

const norm = (list) => list.map((c) => c.map((v) => v / 255));

function paletteFor(name) {
  return norm(PALETTES[name] || PALETTES.title);
}

function setPalette(p) {
  const u = wall.uniforms;
  u.uWDeep.value = p[0].slice();
  u.uWA.value = p[1].slice();
  u.uWB.value = p[2].slice();
  u.uWC.value = p[3].slice();
}

function startWallpaper() {
  const host = document.querySelector('.wallpaper');
  if (!host) return;

  /* Which palette is under the reader's eye right now */
  const sections = [...document.querySelectorAll('section[data-mode]')];
  function paletteName() {
    if (fixedPalette) return fixedPalette;
    if (!sections.length) return 'title';
    const line = window.innerHeight * 0.55;
    let name = 'title';
    for (const s of sections) {
      const r = s.getBoundingClientRect();
      if (r.top <= line) name = r.bottom > line ? s.dataset.mode : 'title';
    }
    return name;
  }

  // glass.css and the browser's own toolbar take the palette's dark from here. Only what shows the
  // colour carries data-wall: on <html>, every change of section would restyle the whole page.
  const tinted = document.querySelectorAll('[data-wall]');
  const toolbar = document.querySelector('meta[name="theme-color"]');
  function announce(now) {
    if (!fixedPalette) tinted.forEach((el) => { el.dataset.wall = now; });
    if (toolbar) toolbar.content = `rgb(${(PALETTES[now] || PALETTES.title)[0].join(', ')})`;
  }

  let name = paletteName();
  let target = paletteFor(name);
  setPalette(target);
  announce(name);

  const canvas = document.createElement('canvas');
  const gl = canvas.getContext('webgl2', { alpha: false, antialias: false, depth: false, stencil: false, powerPreference: 'low-power' });
  if (!gl) return plain();

  const program = gl.createProgram();
  [[gl.VERTEX_SHADER, `#version 300 es
    void main() {
      vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
      gl_Position = vec4(p * 2.0 - 1.0, 0.0, 1.0);
    }`],
  [gl.FRAGMENT_SHADER, `#version 300 es
    precision highp float;
    uniform vec2 uRes;
    out vec4 outColor;
    ${WALL_GLSL}
    float hash(vec2 p) { return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
    void main() {
      vec3 c = wallpaper(gl_FragCoord.xy / uRes);
      // Dither: dark gradients band badly in 8 bits, and blur makes bands worse
      c += (hash(gl_FragCoord.xy) + hash(gl_FragCoord.xy + 17.3) - 1.0) / 255.0;
      outColor = vec4(c, 1.0);
    }`]].forEach(([type, src]) => {
    const s = gl.createShader(type);
    gl.shaderSource(s, src);
    gl.compileShader(s);
    gl.attachShader(program, s);
  });
  gl.linkProgram(program);
  const loc = {};
  let ready = false;

  // The driver works on the shader in the background. Asking for the result any sooner would hold
  // up the page; the gradient in glass.css is there until then.
  const background = gl.getExtension('KHR_parallel_shader_compile');
  function whenCompiled() {
    if (background && !gl.isContextLost() && !gl.getProgramParameter(program, background.COMPLETION_STATUS_KHR)) {
      requestAnimationFrame(whenCompiled);
      return;
    }
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) {
      console.warn('Wallpaper disabled:', gl.getProgramInfoLog(program));
      plain();
      return;
    }
    gl.useProgram(program);
    ['uRes', ...Object.keys(wall.uniforms)].forEach((n) => { loc[n] = gl.getUniformLocation(program, n); });
    ready = true;
    host.appendChild(canvas);
    draw();
    requestAnimationFrame(() => host.classList.add('is-live'));
  }

  let boxH = window.innerHeight; // the wallpaper's own height: steady on phones, where innerHeight is not
  function resize() {
    const w = host.clientWidth, h = host.clientHeight;
    if (!w || !h) return;
    boxH = h;
    const k = Math.min(1, 1600 / w); // soft image: CSS resolution is plenty, even on retina
    canvas.width = Math.max(2, Math.round(w * k));
    canvas.height = Math.max(2, Math.round(h * k));
    gl.viewport(0, 0, canvas.width, canvas.height);
    wall.uniforms.uWAspect.value = w / h;
  }

  function draw() {
    if (!ready) return;
    const u = wall.uniforms;
    gl.uniform2f(loc.uRes, canvas.width, canvas.height);
    gl.uniform1f(loc.uWAspect, u.uWAspect.value);
    gl.uniform1f(loc.uWPhase, u.uWPhase.value);
    gl.uniform1f(loc.uWScroll, u.uWScroll.value);
    gl.uniform1f(loc.uWDim, u.uWDim.value);
    gl.uniform3fv(loc.uWDeep, u.uWDeep.value);
    gl.uniform3fv(loc.uWA, u.uWA.value);
    gl.uniform3fv(loc.uWB, u.uWB.value);
    gl.uniform3fv(loc.uWC, u.uWC.value);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
  }

  /* Scrolling stirs it; left alone it settles and the loop goes to sleep */
  let flow = reduceMotion ? 0 : 0.5;
  let lastScroll = window.scrollY;
  let last = 0, raf = 0, lost = false;

  // Where the page is: the folds drift past, and in a case study they quieten
  // once you are through the opening and reading
  function place(y) {
    const screens = y / boxH;
    if (!reduceMotion) wall.uniforms.uWScroll.value = -screens * 0.16;
    if (fixedPalette) {
      const t = clamp((screens - 0.2) / 0.8, 0, 1);
      wall.uniforms.uWDim.value = 1 - 0.5 * t * t * (3 - 2 * t);
    }
  }

  function blend(cur, to, dt) {
    let diff = 0;
    for (let i = 0; i < 3; i++) {
      cur[i] = damp(cur[i], to[i], 2.6, dt);
      diff = Math.max(diff, Math.abs(cur[i] - to[i]));
    }
    return diff;
  }

  function frame(now) {
    raf = 0;
    if (lost) return;
    const dt = last ? Math.min(0.05, (now - last) / 1000) : 1 / 60;
    last = now;

    const y = window.scrollY;
    const moved = Math.abs(y - lastScroll);
    lastScroll = y;
    if (!reduceMotion) {
      flow = clamp(flow + moved * 0.0009, 0, 1.1);
      flow = damp(flow, 0, 1.1, dt);
      wall.uniforms.uWPhase.value += flow * dt;
    }
    place(y);

    const next = paletteName();
    if (next !== name) {
      name = next;
      target = paletteFor(name);
      announce(name);
    }
    const u = wall.uniforms;
    const diff = Math.max(
      blend(u.uWDeep.value, target[0], dt), blend(u.uWA.value, target[1], dt),
      blend(u.uWB.value, target[2], dt), blend(u.uWC.value, target[3], dt),
    );
    draw();
    if (flow > 0.012 || diff > 0.002 || moved > 0) wake();
    else last = 0;
  }
  function wake() { if (!raf && !document.hidden) raf = requestAnimationFrame(frame); }

  resize();
  setPalette(target);
  place(window.scrollY);
  whenCompiled();
  wake();

  window.addEventListener('scroll', wake, { passive: true });
  document.addEventListener('visibilitychange', () => { last = 0; wake(); });
  new ResizeObserver(() => { resize(); draw(); wake(); }).observe(host);
  canvas.addEventListener('webglcontextlost', () => { lost = true; host.classList.remove('is-live'); plain(); });

  // No shader: the gradient in glass.css stands in, and still takes each section's colour
  function plain() {
    root.classList.add('wall-css');
    const sync = () => { const now = paletteName(); if (now !== name) announce(name = now); };
    window.addEventListener('scroll', sync, { passive: true });
    sync();
  }
}

/* ── 2 · Light ───────────────────────────────────────────────────
   The pointer carries a small light. Each pane near it gets the pointer's
   position in its own coordinates, and glass.css draws the hot spot on the rim.
   Both properties are registered as non-inheriting, so nothing inside restyles. */
const LIGHT_REACH = 190; // px, the radius of the hot spot in glass.css
const LIGHT_MAX_AREA = 600000; // a very tall list costs more to repaint than the glint is worth

function startLight() {
  if (reduceMotion || solidGlass || !finePointer) return;
  const onScreen = new Set(), lit = new Set();
  const io = new IntersectionObserver((entries) => entries.forEach((e) => {
    const { width: w, height: h } = e.boundingClientRect;
    if (e.isIntersecting && w * h < LIGHT_MAX_AREA) onScreen.add(e.target);
    else { onScreen.delete(e.target); off(e.target); }
  }));
  document.querySelectorAll('.glass').forEach((el) => io.observe(el));

  function off(el) {
    if (!lit.delete(el)) return;
    el.style.removeProperty('--mx');
    el.style.removeProperty('--my');
  }

  let frame = 0, x = 0, y = 0;
  function apply() {
    frame = 0;
    const boxes = [...onScreen].map((el) => [el, el.getBoundingClientRect()]);
    boxes.forEach(([el, r]) => {
      const gap = Math.hypot(Math.max(r.left - x, 0, x - r.right), Math.max(r.top - y, 0, y - r.bottom));
      if (gap > LIGHT_REACH) return off(el);
      lit.add(el);
      el.style.setProperty('--mx', Math.round(x - r.left) + 'px');
      el.style.setProperty('--my', Math.round(y - r.top) + 'px');
    });
  }
  const queue = () => { if (!frame) frame = requestAnimationFrame(apply); };
  window.addEventListener('pointermove', (e) => {
    if (e.pointerType !== 'mouse') return;
    x = e.clientX; y = e.clientY;
    queue();
  }, { passive: true });
  window.addEventListener('scroll', () => { if (lit.size) queue(); }, { passive: true });
  root.addEventListener('mouseleave', () => [...lit].forEach(off));
}

/* ── 3 · Lens ────────────────────────────────────────────────────
   A displacement map of a pane with a rounded (squircle) bevel, traced with
   Snell's law, so what is behind bends at the rim and stays put in the middle. */
const canLens = finePointer && !solidGlass
  && !!navigator.userAgentData?.brands?.some((b) => b.brand === 'Chromium')
  && CSS.supports('backdrop-filter', 'url(#a)');

const SVGNS = 'http://www.w3.org/2000/svg';
let defs = null, lensId = 0;
const maps = new Map();

function profile(bezel, depth) {
  const N = 96, IOR = 1.5, out = new Float32Array(N + 1);
  let max = 0;
  for (let i = 0; i <= N; i++) {
    const t = Math.max(0.004, i / N), inv = 1 - t;
    const height = Math.pow(1 - Math.pow(inv, 4), 0.25);
    const slope = Math.pow(inv, 3) / Math.pow(1 - Math.pow(inv, 4), 0.75);
    const a1 = Math.atan(slope * (depth / bezel));
    const a2 = Math.asin(Math.sin(a1) / IOR);
    out[i] = (height * depth + depth * 0.6) * Math.tan(a1 - a2);
    max = Math.max(max, out[i]);
  }
  return { out, max, N };
}

function lensMap(w, h, r, bezel, depth) {
  const key = [w, h, r, bezel, depth].join();
  if (maps.has(key)) return maps.get(key);
  const { out, max, N } = profile(bezel, depth);
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const ctx = c.getContext('2d', { willReadFrequently: true }); // kept off the graphics card, which would be slow to give it back
  const img = ctx.createImageData(w, h), d = img.data;
  const hw = w / 2, hh = h / 2;
  for (let y = 0, i = 0; y < h; y++) {
    for (let x = 0; x < w; x++, i += 4) {
      const px = x + 0.5 - hw, py = y + 0.5 - hh;
      const qx = Math.abs(px) - (hw - r), qy = Math.abs(py) - (hh - r);
      let nx = 0, ny = 0, inside; // distance in from the edge, and the way out
      if (qx > 0 && qy > 0) {
        const l = Math.hypot(qx, qy) || 1;
        inside = r - l; nx = qx / l; ny = qy / l;
      } else if (qx > qy) { inside = r - qx; nx = 1; } else { inside = r - qy; ny = 1; }
      let m = 0;
      if (inside >= 0 && inside < bezel) m = out[Math.round((inside / bezel) * N)] / max;
      d[i] = 128 - Math.sign(px) * nx * m * 127;
      d[i + 1] = 128 - Math.sign(py) * ny * m * 127;
      d[i + 2] = 128;
      d[i + 3] = 255;
    }
  }
  ctx.putImageData(img, 0, 0);
  const map = { url: c.toDataURL(), scale: max * 2 };
  maps.set(key, map);
  return map;
}

function startLens() {
  if (!canLens) return;
  root.classList.add('has-lens');
  const svg = document.createElementNS(SVGNS, 'svg');
  svg.setAttribute('width', '0');
  svg.setAttribute('height', '0');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.position = 'absolute';
  defs = svg;
  document.body.appendChild(svg);

  const build = (el, st) => {
    const w = Math.round(el.offsetWidth), h = Math.round(el.offsetHeight);
    if (w < 8 || h < 8 || w * h > 420000) return;
    const small = Math.min(w, h);
    const radius = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, small / 2);
    const strength = parseFloat(el.dataset.lens) || 1;
    // Bars bend across a third of their height; a big square only at its rim, clear of what it holds
    const bezel = clamp(Math.round(Math.min(small * 0.34, Math.max(16, Math.max(w, h) * 0.137))), 8, 30);
    const map = lensMap(w, h, Math.round(radius), bezel, bezel * 0.95 * strength);
    if (!st.filter) {
      st.filter = document.createElementNS(SVGNS, 'filter');
      st.filter.id = 'lens-' + (++lensId);
      st.filter.setAttribute('filterUnits', 'userSpaceOnUse');
      st.filter.setAttribute('color-interpolation-filters', 'sRGB');
      st.image = document.createElementNS(SVGNS, 'feImage');
      st.image.setAttribute('result', 'map');
      st.image.setAttribute('preserveAspectRatio', 'none');
      st.disp = document.createElementNS(SVGNS, 'feDisplacementMap');
      st.disp.setAttribute('in', 'SourceGraphic');
      st.disp.setAttribute('in2', 'map');
      st.disp.setAttribute('xChannelSelector', 'R');
      st.disp.setAttribute('yChannelSelector', 'G');
      st.filter.append(st.image, st.disp);
      defs.appendChild(st.filter);
    }
    [st.filter, st.image].forEach((n) => {
      n.setAttribute('x', '0'); n.setAttribute('y', '0');
      n.setAttribute('width', w); n.setAttribute('height', h);
    });
    st.image.setAttribute('href', map.url);
    st.disp.setAttribute('scale', map.scale.toFixed(2));
    st.size = w + 'x' + h;
    el.style.setProperty('--lens', `url(#${st.filter.id})`);
  };

  const states = new WeakMap();
  const ro = new ResizeObserver((entries) => entries.forEach(({ target: el }) => {
    const st = states.get(el);
    const size = Math.round(el.offsetWidth) + 'x' + Math.round(el.offsetHeight);
    if (st.size === size) return;
    // A map only fits the size it was traced for: drop to plain blur while the pane changes shape
    el.style.removeProperty('--lens');
    st.size = '';
    clearTimeout(st.timer);
    st.timer = setTimeout(() => build(el, st), st.filter ? 140 : 0);
  }));
  document.querySelectorAll('[data-lens]').forEach((el) => {
    states.set(el, { size: '' });
    ro.observe(el);
  });
}

/* ── 4 · Thumb ───────────────────────────────────────────────────
   One pill per group follows whichever item is current. It is a spring, so it
   can be redirected mid-flight, and it stretches with its own speed.    */
const GROUPS = '.tabs-rail, .segmented, .seg, .depth';
const CURRENT = '[aria-current="true"], [aria-pressed="true"]';

function thumbFor(group) {
  // The top bar folds down to the current tab: its track reads these to know where to stop
  const host = group.closest('.tabs') || group;
  let thumb = group.querySelector(':scope > .thumb');
  if (!thumb) {
    thumb = document.createElement('span');
    thumb.className = 'thumb';
    thumb.setAttribute('aria-hidden', 'true');
    group.prepend(thumb);
  }
  group.classList.add('has-thumb');

  const pos = [0, 0, 0, 0], vel = [0, 0, 0, 0], goal = [0, 0, 0, 0]; // x, y, w, h
  let placed = false, raf = 0, last = 0;

  function paint() {
    const speed = Math.hypot(vel[0], vel[1]);
    const s = reduceMotion ? 0 : Math.min(0.14, speed / 9000);
    const flat = Math.abs(vel[0]) >= Math.abs(vel[1]);
    thumb.style.width = pos[2].toFixed(2) + 'px';
    thumb.style.height = pos[3].toFixed(2) + 'px';
    thumb.style.transform = `translate3d(${pos[0].toFixed(2)}px, ${pos[1].toFixed(2)}px, 0) scale(${(flat ? 1 + s : 1 - s * 0.6).toFixed(4)}, ${(flat ? 1 - s * 0.6 : 1 + s).toFixed(4)})`;
  }

  function step(now) {
    raf = 0;
    let dt = last ? Math.min(0.032, (now - last) / 1000) : 1 / 60;
    last = now;
    let busy = false;
    // Damping 0.82, response 0.38s: arrives with the slightest give
    const w = (2 * Math.PI) / 0.38, k = w * w, c = 2 * 0.82 * w, h = dt / 4;
    for (let n = 0; n < 4; n++) {
      for (let i = 0; i < 4; i++) {
        vel[i] += (k * (goal[i] - pos[i]) - c * vel[i]) * h;
        pos[i] += vel[i] * h;
      }
    }
    for (let i = 0; i < 4; i++) if (Math.abs(goal[i] - pos[i]) > 0.1 || Math.abs(vel[i]) > 4) busy = true;
    if (!busy) { pos.splice(0, 4, ...goal); vel.fill(0); last = 0; }
    paint();
    thumb.classList.toggle('is-moving', busy);
    if (busy) raf = requestAnimationFrame(step);
  }

  function follow(jump) {
    const item = group.querySelector(CURRENT);
    if (!item || !item.offsetParent) { thumb.style.opacity = '0'; placed = false; return; }
    let x = item.offsetLeft, y = item.offsetTop;
    for (let p = item.offsetParent; p && p !== group && group.contains(p); p = p.offsetParent) { x += p.offsetLeft; y += p.offsetTop; }
    goal[0] = x; goal[1] = y; goal[2] = item.offsetWidth; goal[3] = item.offsetHeight;
    host.style.setProperty('--thumb-x', x + 'px');
    host.style.setProperty('--thumb-w', item.offsetWidth + 'px');
    if (host !== group) {
      host.style.setProperty('--full-w', group.offsetWidth + 'px');
      // Transitions switch on only once the first measurement is in
      if (!host.classList.contains('is-ready')) requestAnimationFrame(() => requestAnimationFrame(() => host.classList.add('is-ready')));
    }
    thumb.style.opacity = '1';
    if (!placed || jump || reduceMotion) {
      placed = true;
      pos.splice(0, 4, ...goal);
      vel.fill(0);
      paint();
    } else if (!raf) raf = requestAnimationFrame(step);
  }

  new MutationObserver(() => follow()).observe(group, { subtree: true, attributes: true, attributeFilter: ['aria-current', 'aria-pressed'] });
  new ResizeObserver(() => follow(true)).observe(group);
  if (document.fonts) document.fonts.ready.then(() => follow(true));
  follow(true);
}

function startThumbs() {
  document.querySelectorAll(GROUPS).forEach(thumbFor);
}

/* ── 5 · Press ───────────────────────────────────────────────────
   Feedback on the way down, from the exact point touched.             */
function startPress() {
  document.addEventListener('pointerdown', (e) => {
    const el = e.target.closest?.('.press');
    if (!el) return;
    const r = el.getBoundingClientRect();
    el.style.setProperty('--px', ((e.clientX - r.left) / r.width * 100).toFixed(1) + '%');
    el.style.setProperty('--py', ((e.clientY - r.top) / r.height * 100).toFixed(1) + '%');
  }, { passive: true });
}

startWallpaper();
startLight();
startLens();
startThumbs();
startPress();
