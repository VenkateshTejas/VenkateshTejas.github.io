/* ════════════════════════════════════════════════════════════════
   3D layer — one WebGL canvas, several scissored "views":
     · hero  — the four face-button shapes floating behind the player
     · items — one inspectable object in each mode header
               (cricket ball, football, brass round, shuttlecock, pickleball, X & O)
   Each view draws into the on-screen rect of its DOM placeholder, so the
   page stays plain HTML and the canvas only ever paints behind it.

   What keeps it light:
     · The canvas is only as big as what is moving. Every pane of glass over it
       has to be blurred again whenever it changes, so a ball turning in its case
       must not repaint the whole screen.
     · It is attached to the page, not the window, so on a phone the objects
       travel with the content instead of trailing behind it.
     · An athlete standing still is a picture, drawn once.
     · Only the title is built at the start. The rest is built, compiled and
       rehearsed in the gaps between frames, ahead of the reader.

   Patterns on the balls are computed per-pixel in the shader from the
   object-space position, so they stay crisp at any size.
   The face-button shapes are solid glass: they bend the same wallpaper that
   glass.js paints behind the page.
   ════════════════════════════════════════════════════════════════ */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { wall, WALL_GLSL } from 'glass';

const root = document.documentElement;
const canvas = document.getElementById('gl');
const coarse = matchMedia('(pointer: coarse)').matches;
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;

const context = canvas?.getContext('webgl2', { alpha: true, antialias: true, powerPreference: 'high-performance' });

if (context) {
  try {
    start();
  } catch (err) {
    console.warn('3D layer disabled:', err);
    root.classList.add('no-webgl');
  }
} else {
  root.classList.add('no-webgl');
}

function start() {
  const renderer = new THREE.WebGLRenderer({ canvas, context });
  const PR = Math.min(window.devicePixelRatio || 1, 1.75);
  renderer.setPixelRatio(PR);
  renderer.debug.checkShaderErrors = false; // asking makes the page wait for the graphics driver
  renderer.setClearColor(0x000000, 0);
  renderer.autoClear = false;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;

  // Studio light for the sport objects. The title's glass is lit in its own shader, so this can wait.
  let env = null;
  async function studio() {
    const room = new RoomEnvironment();
    const maker = new THREE.PMREMGenerator(renderer);
    // Left to itself the maker compiles its shaders on the spot, with the page waiting. Asked for
    // beforehand, they compile in the background: the room, the box around it, and the blur.
    const around = new THREE.Mesh(new THREE.BoxGeometry(), new THREE.MeshBasicMaterial({ side: THREE.BackSide, depthWrite: false, depthTest: false }));
    const parts = [room, around];
    if (maker._allocateTargets) { // three keeps the blur to itself
      maker._setSize(256);
      maker._allocateTargets();
      parts.push(new THREE.Mesh(maker._lodPlanes[0], maker._blurMaterial));
    }
    const target = new THREE.WebGLRenderTarget(1, 1), eye = new THREE.PerspectiveCamera();
    renderer.setRenderTarget(target); // a shader that draws into a texture is not the one that draws on screen
    const compiled = parts.map((part) => renderer.compileAsync(part, eye));
    renderer.setRenderTarget(null);
    await Promise.all(compiled);
    await gap();
    if (!gone && !lost) env = maker.fromScene(room, 0.04).texture;
    [target, around.geometry, around.material, maker, room].forEach((d) => d.dispose());
  }

  const REHEARSAL = 1; // a layer of its own, for showing one thing to the driver at a time
  const disposables = new Set();
  const track = (obj) => { disposables.add(obj); return obj; };

  const COLOR = {
    tri: 0x2fd3a8,
    cir: 0xff5468,
    crs: 0x7aa8ff,
    sqr: 0xf38bd0,
  };

  /* ── Shared helpers ─────────────────────────────────────────── */
  // The rim light takes the mode's highlight, so each object belongs to its room
  function addLights(scene, envIntensity = 0.85, mode = 'title') {
    scene.environment = env;
    scene.environmentIntensity = envIntensity;
    const key = new THREE.DirectionalLight(0xffffff, 2.2);
    key.position.set(3, 4, 6);
    const [r, g, b] = wall.palettes[mode][3];
    const rim = new THREE.DirectionalLight(new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace), 3);
    rim.position.set(-5, 2, -4);
    const fill = new THREE.HemisphereLight(0xbcd2ff, 0x090b16, 0.45);
    [key, rim, fill].forEach((l) => l.layers.enable(REHEARSAL));
    scene.add(key, rim, fill);
  }

  const easeOutCubic = (t) => 1 - Math.pow(1 - t, 3);
  const easeOutBack = (t) => {
    const c1 = 1.5, c3 = c1 + 1;
    return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
  };
  const clamp01 = (v) => Math.min(1, Math.max(0, v));
  const damp = (a, b, lambda, dt) => a + (b - a) * (1 - Math.exp(-lambda * dt));

  /* ── Face-button geometry: one continuous rounded rod each ──── */
  const ROD = 0.17;

  // A polygon with soft corners, swept into a rod
  function rodLoop(sides, radius, rotation, corner) {
    const pts = [...Array(sides)].map((_, i) => {
      const a = rotation + (i / sides) * Math.PI * 2;
      return new THREE.Vector3(Math.cos(a) * radius, Math.sin(a) * radius, 0);
    });
    const toward = (from, to) => to.clone().sub(from).setLength(corner).add(from);
    const path = new THREE.CurvePath();
    pts.forEach((p, i) => {
      const prev = pts[(i + sides - 1) % sides], next = pts[(i + 1) % sides];
      path.add(new THREE.QuadraticBezierCurve3(toward(p, prev), p, toward(p, next)));
      path.add(new THREE.LineCurve3(toward(p, next), toward(next, p)));
    });
    return track(new THREE.TubeGeometry(path, 160, ROD, 28, true));
  }

  // Joins corners that share a spot, so light runs smoothly across them (the stock
  // mergeVertices writes a string for every corner and takes many times as long)
  function weld(g) {
    const from = g.getAttribute('position').array, seen = new Map(), at = [], index = [];
    const cell = (v) => Math.trunc(v * 1e4 + 0.5) + 32768;
    for (let i = 0; i < from.length; i += 3) {
      const key = (cell(from[i]) * 65536 + cell(from[i + 1])) * 65536 + cell(from[i + 2]);
      let n = seen.get(key);
      if (n === undefined) {
        seen.set(key, n = at.length / 3);
        at.push(from[i], from[i + 1], from[i + 2]);
      }
      index.push(n);
    }
    const out = new THREE.BufferGeometry();
    out.setAttribute('position', new THREE.Float32BufferAttribute(at, 3));
    out.setIndex(index);
    g.dispose();
    return out;
  }

  // Two rods that melt into each other where they cross
  function rodCross(arm = 0.78, fillet = 0.1) {
    const h = ROD, e = arm - h, k = h + fillet, H = Math.PI / 2;
    const o = new THREE.Shape();
    o.moveTo(k, h); o.lineTo(e, h); o.absarc(e, 0, h, H, -H, true);
    o.lineTo(k, -h); o.quadraticCurveTo(h, -h, h, -k);
    o.lineTo(h, -e); o.absarc(0, -e, h, 0, -Math.PI, true);
    o.lineTo(-h, -k); o.quadraticCurveTo(-h, -h, -k, -h);
    o.lineTo(-e, -h); o.absarc(-e, 0, h, -H, -3 * H, true);
    o.lineTo(-k, h); o.quadraticCurveTo(-h, h, -h, k);
    o.lineTo(-h, e); o.absarc(0, e, h, Math.PI, 0, true);
    o.lineTo(h, k); o.quadraticCurveTo(h, h, k, h);
    const round = h * 0.985;
    let g = new THREE.ExtrudeGeometry(o, {
      depth: 0.002, bevelEnabled: true, bevelThickness: round, bevelSize: round, bevelOffset: -round,
      bevelSegments: 10, curveSegments: 14,
    });
    g = weld(g);
    g.computeVertexNormals();
    g.rotateZ(Math.PI / 4);
    g.center();
    return track(g);
  }

  const GEO = {
    tri: rodLoop(3, 0.86, Math.PI / 2, 0.3),
    sqr: rodLoop(4, 0.82, Math.PI / 4, 0.26),
    crs: rodCross(),
    cir: track(new THREE.TorusGeometry(0.62, ROD, 32, 112)),
  };

  /* ── Liquid glass ─────────────────────────────────────────────
     The wallpaper behind the page, seen through the shape: bent by Snell's law
     with a touch of dispersion, tinted where the glass is thick, and lit by
     two softboxes that slide across the surface as it turns. Works in display
     colour throughout, like the wallpaper itself.                          */
  const buffer = { value: new THREE.Vector2(1, 1) }; // the wallpaper, in canvas pixels
  const origin = { value: new THREE.Vector2(0, 0) }; // the canvas's lower left corner on it

  const glass = (hex) => track(new THREE.ShaderMaterial({
    uniforms: { ...wall.uniforms, uBuffer: buffer, uOrigin: origin, uTint: { value: new THREE.Color().setHex(hex, THREE.LinearSRGBColorSpace) } },
    vertexShader: `
      varying vec3 vN;
      varying vec3 vP;
      void main() {
        vec4 mv = modelViewMatrix * vec4(position, 1.0);
        vN = normalMatrix * normal;
        vP = mv.xyz;
        gl_Position = projectionMatrix * mv;
      }`,
    fragmentShader: `
      uniform vec2 uBuffer, uOrigin;
      uniform vec3 uTint;
      varying vec3 vN;
      varying vec3 vP;
      ${WALL_GLSL}

      // A rectangular studio light: facing d, long side along u
      float softbox(vec3 r, vec3 d, vec3 u, vec2 size, float soft) {
        float z = dot(r, d);
        if (z <= 0.0) return 0.0;
        vec2 p = vec2(dot(r, u), dot(r, cross(d, u))) / z;
        vec2 q = smoothstep(size + soft, size - soft, abs(p));
        return q.x * q.y;
      }

      void main() {
        vec3 n = normalize(vN), v = normalize(-vP);
        float facing = clamp(dot(n, v), 0.0, 1.0), edge = 1.0 - facing;

        vec2 uv = (gl_FragCoord.xy + uOrigin) / uBuffer;
        vec2 bend = refract(-v, n, 1.0 / 1.5).xy * vec2(1.0 / uWAspect, 1.0) * 0.62;
        vec3 c = vec3(wallpaper(uv + bend * 0.94).r, wallpaper(uv + bend).g, wallpaper(uv + bend * 1.07).b);

        // Coloured glass: deeper toward the rim, where you look through more of it
        float depth = smoothstep(0.0, 0.95, edge);
        c = mix(c * 1.1 + uTint * 0.1, uTint * (0.3 + 1.1 * dot(c, vec3(0.3, 0.5, 0.2))) + c * 0.34, 0.4 + 0.5 * depth);

        // Light that went in at the top and gathers at the far side
        float gather = pow(clamp(dot(n, normalize(vec3(0.42, -0.72, 0.42))), 0.0, 1.0), 5.0);
        c += uTint * gather * 0.62 + vec3(gather * gather * 0.16);

        vec3 r = reflect(-v, n);
        float fresnel = 0.05 + 0.95 * pow(edge, 4.0);
        float key = softbox(r, normalize(vec3(-0.45, 0.72, 0.52)), normalize(vec3(0.8, 0.5, 0.0)), vec2(0.62, 0.2), 0.05);
        float fill = softbox(r, normalize(vec3(0.86, 0.12, 0.42)), vec3(0.0, 1.0, 0.0), vec2(0.8, 0.14), 0.12);
        c += vec3(0.9, 0.95, 1.0) * (key * (0.5 + 0.5 * fresnel) + fill * 0.26);
        c += mix(uTint, vec3(1.0), 0.55) * fresnel * (0.42 + 0.3 * n.y);

        gl_FragColor = vec4(min(c, 1.0), 1.0);
      }`,
  }));
  const MAT = { tri: glass(COLOR.tri), cir: glass(COLOR.cir), crs: glass(COLOR.crs), sqr: glass(COLOR.sqr) };

  /* ── Ball patterns (shader injection) ───────────────────────── */
  const GLSL_HELPERS = `
    vec3 s2l(vec3 c) { return pow(c, vec3(2.2)); }
    float hash3(vec3 p) {
      p = fract(p * 0.3183099 + 0.1);
      p *= 17.0;
      return fract(p.x * p.y * p.z * (p.x + p.y + p.z));
    }
    float vnoise(vec3 x) {
      vec3 i = floor(x), f = fract(x);
      f = f * f * (3.0 - 2.0 * f);
      return mix(
        mix(mix(hash3(i), hash3(i + vec3(1, 0, 0)), f.x), mix(hash3(i + vec3(0, 1, 0)), hash3(i + vec3(1, 1, 0)), f.x), f.y),
        mix(mix(hash3(i + vec3(0, 0, 1)), hash3(i + vec3(1, 0, 1)), f.x), mix(hash3(i + vec3(0, 1, 1)), hash3(i + vec3(1, 1, 1)), f.x), f.y),
        f.z);
    }
    // Screen-space bump from a procedural height (raised stitches, grooves)
    vec3 patBump(vec3 surfPos, vec3 surfNorm, float h, float scale) {
      vec3 dpx = dFdx(surfPos), dpy = dFdy(surfPos);
      vec3 r1 = cross(dpy, surfNorm), r2 = cross(surfNorm, dpx);
      float det = dot(dpx, r1);
      vec2 dh = vec2(dFdx(h), dFdy(h)) * scale;
      vec3 grad = sign(det) * (dh.x * r1 + dh.y * r2);
      return normalize(abs(det) * surfNorm - grad);
    }
  `;

  function withPattern(material, key, uniforms, head, body, { bump = null } = {}) {
    if (bump) uniforms.uBump = bump;
    material.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, uniforms);
      shader.vertexShader = shader.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vObj;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
      let frag = shader.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vObj;\n' + GLSL_HELPERS + (bump ? 'uniform float uBump;\n' : '') + head)
        .replace('vec4 diffuseColor = vec4( diffuse, opacity );', body)
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, patRough, patRoughMix);');
      if (bump) {
        frag = frag.replace('#include <normal_fragment_maps>', '#include <normal_fragment_maps>\nnormal = patBump(-vViewPosition, normal, patH, uBump);');
      }
      shader.fragmentShader = frag;
    };
    material.customProgramCacheKey = () => key;
    return material;
  }

  const SPHERE = track(new THREE.SphereGeometry(1, 96, 64));

  // Sphere with a physically raised primary seam (silhouette reads when edge-on). The rings
  // crowd around the edge of the seam, the only place where the surface does anything a
  // plain sphere doesn't; every stitch and scuff is drawn by the shader.
  function seamedSphere() {
    const COLS = 128, H = 0.022, IN = 0.11, OUT = 0.15; // the seam's height, and the latitudes it falls away between
    const lats = [0, 0.055];
    for (let i = 0; i <= 10; i++) lats.push(IN + (OUT - IN) * (i / 10));
    for (let i = 1; i <= 24; i++) lats.push(OUT + (Math.PI / 2 - OUT) * (i / 24));
    const rows = [...lats.slice(1).reverse().map((l) => -l), ...lats];
    const pos = [], nor = [], index = [];
    rows.forEach((lat, i) => {
      const t = clamp01((Math.abs(lat) - IN) / (OUT - IN));
      const r = 1 + H * (1 - t * t * (3 - 2 * t));
      const dr = -Math.sign(lat) * H * 6 * t * (1 - t) / (OUT - IN);
      const cos = Math.cos(lat), sin = Math.sin(lat), k = 1 / Math.hypot(r, dr);
      const nOut = (r * cos + dr * sin) * k, nUp = (r * sin - dr * cos) * k;
      for (let j = 0; j <= COLS; j++) {
        const lon = (j / COLS) * Math.PI * 2, x = Math.cos(lon), z = Math.sin(lon);
        pos.push(r * cos * x, r * sin, r * cos * z);
        nor.push(nOut * x, nUp, nOut * z);
        if (i && j) {
          const d = i * (COLS + 1) + j, c = d - 1, b = d - COLS - 1, a = b - 1;
          index.push(a, c, b, c, d, b);
        }
      }
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
    g.setIndex(index);
    return track(g);
  }

  // Red leather match ball: raised primary seam with six rows of stitching
  // around a centre join, two quarter seams, one polished hemisphere.
  function cricketBall() {
    const bump = { value: 0.01 };
    const mat = withPattern(track(new THREE.MeshPhysicalMaterial({
      color: 0xffffff, roughness: 0.42, clearcoat: 0.28, clearcoatRoughness: 0.35,
    })), 'cricket-v3', {}, '', `
      vec3 p = normalize(vObj);
      float lat = asin(clamp(p.y, -1.0, 1.0));
      float aLat = abs(lat);
      float side = lat >= 0.0 ? 1.0 : -1.0;
      float lon = atan(p.z, p.x);

      float n1 = vnoise(p * 5.0), n2 = vnoise(p * 24.0), n3 = vnoise(p * 95.0);
      vec3 leather = s2l(vec3(0.5, 0.045, 0.06)) * (0.88 + 0.14 * n1 + 0.06 * n2);

      // Primary seam: raised band, three rows of slanted stitches on each side of the join
      float band = 1.0 - smoothstep(0.122, 0.134, aLat);
      float rows = 0.0, rowsH = 0.0;
      for (int k = 0; k < 3; k++) {
        float c = 0.03 + float(k) * 0.033;
        float across = 1.0 - smoothstep(0.008, 0.0135, abs(aLat - c));
        float slant = (k == 1 ? -1.0 : 1.0) * side;
        float u = lon * (62.0 / 6.2831853) + (aLat - c) * 48.0 * slant + float(k) * 0.37;
        float along = abs(fract(u) - 0.5) * 2.0;
        float st = across * (1.0 - smoothstep(0.55, 0.85, along));
        rows = max(rows, st);
        rowsH = max(rowsH, across * (1.0 - along * along));
      }
      float join = 1.0 - smoothstep(0.004, 0.009, aLat);

      // Quarter seams: a fine groove on the x = 0 great circle with tiny stitch marks either side
      float qd = abs(p.x);
      float outside = 1.0 - band;
      float quarter = (1.0 - smoothstep(0.0022, 0.0055, qd)) * outside;
      float qa = atan(p.y, p.z);
      float qdots = (1.0 - smoothstep(0.003, 0.0055, abs(qd - 0.0125)))
                  * (1.0 - smoothstep(0.3, 0.62, abs(fract(qa * (120.0 / 6.2831853)) - 0.5) * 2.0)) * outside;

      vec3 thread = s2l(vec3(0.95, 0.92, 0.84)) * (0.9 + 0.1 * vnoise(p * 160.0));
      vec3 col = leather;
      col = mix(col, leather * 0.7, band);
      col = mix(col, thread, rows);
      col = mix(col, leather * 0.3, join * band);
      col = mix(col, leather * 0.45, quarter);
      col = mix(col, leather * 0.78, qdots);

      // One side polished, the other scuffed
      float shiny = smoothstep(-0.2, 0.25, p.y);
      float patRough = mix(0.55, 0.3, shiny) + n2 * 0.06;
      patRough = mix(patRough, 0.85, rows);
      float patRoughMix = 1.0;

      float patH = band * 0.3 + rowsH * 0.75 - join * 0.55 - quarter * 0.45 + qdots * 0.2 + (n3 - 0.5) * 0.03;
      vec4 diffuseColor = vec4(col, opacity);
    `, { bump });
    const mesh = new THREE.Mesh(seamedSphere(), mat);
    mesh.rotation.set(1.1, 0, 0.4);
    mesh.userData.bump = bump;
    return mesh;
  }

  function football() {
    // Truncated icosahedron: pentagons centred on the 12 icosahedron vertices,
    // hexagons centred on its 20 faces.
    const ico = new THREE.IcosahedronGeometry(1, 0);
    const pos = ico.getAttribute('position');
    const verts = [];
    for (let i = 0; i < pos.count; i++) {
      const v = new THREE.Vector3().fromBufferAttribute(pos, i).normalize();
      if (!verts.some((w) => w.distanceTo(v) < 1e-4)) verts.push(v);
    }
    const hexes = [];
    for (let i = 0; i < pos.count; i += 3) {
      const a = new THREE.Vector3().fromBufferAttribute(pos, i);
      const b = new THREE.Vector3().fromBufferAttribute(pos, i + 1);
      const c = new THREE.Vector3().fromBufferAttribute(pos, i + 2);
      hexes.push(a.add(b).add(c).normalize());
    }
    ico.dispose();
    const neighbours = (c) => verts.filter((v) => v !== c && Math.abs(v.dot(c) - 1 / Math.sqrt(5)) < 1e-3);
    const refs = verts.map((c) => neighbours(c)[0]);

    // Inradius of a pentagon in the gnomonic (tangent-plane) projection
    const c0 = verts[0];
    const n = neighbours(c0);
    const n1 = n[0];
    const n2 = n.find((v) => v !== n1 && Math.abs(v.dot(n1) - 1 / Math.sqrt(5)) < 1e-3);
    const project = (q) => q.clone().divideScalar(q.dot(c0)).sub(c0);
    const q1 = c0.clone().lerp(n1, 1 / 3);
    const q2 = c0.clone().lerp(n2, 1 / 3);
    const rIn = project(q1).add(project(q2)).multiplyScalar(0.5).length();

    const mat = withPattern(track(new THREE.MeshPhysicalMaterial({
      color: 0xffffff, roughness: 0.42, clearcoat: 0.55, clearcoatRoughness: 0.3,
    })), 'football', {
      uPent: { value: verts },
      uPentRef: { value: refs },
      uHex: { value: hexes },
      uRin: { value: rIn },
    }, `
      uniform vec3 uPent[12];
      uniform vec3 uPentRef[12];
      uniform vec3 uHex[20];
      uniform float uRin;
    `, `
      vec3 p = normalize(vObj);
      float best = -2.0; vec3 c = vec3(0.0); vec3 r = vec3(0.0);
      for (int i = 0; i < 12; i++) {
        float d = dot(p, uPent[i]);
        if (d > best) { best = d; c = uPent[i]; r = uPentRef[i]; }
      }
      vec3 ax = normalize(r - c * dot(r, c));
      vec3 ay = cross(c, ax);
      vec3 t = p - c * dot(p, c);
      float rad = length(t) / max(dot(p, c), 1e-3);
      float ang = atan(dot(t, ay), dot(t, ax));
      float seg = 6.2831853 / 5.0;
      float a = mod(ang, seg) - seg * 0.5;
      float edge = uRin / cos(a);
      float pent = 1.0 - smoothstep(edge - 0.008, edge + 0.002, rad);
      float b1 = -2.0, b2 = -2.0;
      for (int i = 0; i < 20; i++) {
        float d = dot(p, uHex[i]);
        if (d > b1) { b2 = b1; b1 = d; } else if (d > b2) { b2 = d; }
      }
      float seam = 1.0 - smoothstep(0.006, 0.013, b1 - b2);
      float ring = (1.0 - smoothstep(0.0, 0.014, abs(rad - edge))) * (1.0 - pent);
      vec3 col = s2l(vec3(0.95, 0.95, 0.96));
      col = mix(col, s2l(vec3(0.62, 0.64, 0.7)), max(seam, ring));
      col = mix(col, s2l(vec3(0.05, 0.055, 0.07)), pent);
      float patRough = 0.6;
      float patRoughMix = max(seam, ring) * 0.8;
      vec4 diffuseColor = vec4(col, opacity);
    `);
    const mesh = new THREE.Mesh(SPHERE, mat);
    mesh.rotation.set(0.4, 0.2, 0.1);
    return mesh;
  }

  function pickleball() {
    // 40 holes spread evenly (Fibonacci sphere)
    const holes = [];
    const N = 40, golden = Math.PI * (3 - Math.sqrt(5));
    for (let i = 0; i < N; i++) {
      const y = 1 - (i / (N - 1)) * 2;
      const rr = Math.sqrt(1 - y * y);
      const th = golden * i;
      holes.push(new THREE.Vector3(Math.cos(th) * rr, y, Math.sin(th) * rr));
    }
    const mat = withPattern(track(new THREE.MeshPhysicalMaterial({
      color: 0xffffff, roughness: 0.5, clearcoat: 0.3, clearcoatRoughness: 0.4, side: THREE.DoubleSide,
    })), 'pickle', { uHoles: { value: holes } }, `
      uniform vec3 uHoles[40];
    `, `
      vec3 p = normalize(vObj);
      float h = -1.0;
      for (int i = 0; i < 40; i++) h = max(h, dot(p, uHoles[i]));
      if (h > 0.9925) discard;
      float rim = smoothstep(0.986, 0.9925, h);
      vec3 col = s2l(vec3(0.86, 0.95, 0.27));
      col *= mix(1.0, 0.7, rim);
      if (!gl_FrontFacing) col *= 0.32;
      float patRough = 0.7;
      float patRoughMix = rim;
      vec4 diffuseColor = vec4(col, opacity);
    `);
    return new THREE.Mesh(SPHERE, mat);
  }

  // Feather shuttlecock, cork at -y: a rounded cork with a pink band, then a
  // flared skirt of 16 feathers. Low down only the quills show, bound by two
  // threads; higher up the vanes overlap and end in rounded tips.
  function shuttlecock() {
    const R = 0.3, yNose = -1.05, yC = yNose + R;
    const corkPts = [];
    for (let i = 0; i <= 16; i++) {
      const a = (i / 16) * (Math.PI / 2);
      corkPts.push(new THREE.Vector2(Math.sin(a) * R, yC - Math.cos(a) * R));
    }
    corkPts.push(new THREE.Vector2(R, yC + 0.2), new THREE.Vector2(R * 0.9, yC + 0.24), new THREE.Vector2(0, yC + 0.24));
    const corkMat = withPattern(track(new THREE.MeshPhysicalMaterial({
      color: 0xffffff, roughness: 0.55, clearcoat: 0.25, clearcoatRoughness: 0.5,
    })), 'shuttle-cork', {}, '', `
      float n = vnoise(vObj * 18.0);
      vec3 col = s2l(vec3(0.95, 0.93, 0.89)) * (0.94 + 0.08 * n);
      float band = smoothstep(-0.71, -0.695, vObj.y) * (1.0 - smoothstep(-0.6, -0.585, vObj.y));
      col = mix(col, s2l(vec3(0.953, 0.545, 0.816)), band);
      float patRough = 0.45;
      float patRoughMix = band * 0.6;
      vec4 diffuseColor = vec4(col, opacity);
    `);

    const y0 = -0.56, y1 = 0.85;
    const skirtPts = [];
    for (let i = 0; i <= 24; i++) {
      const t = i / 24;
      skirtPts.push(new THREE.Vector2(0.27 + 0.51 * t + 0.03 * Math.sin(Math.PI * t), y0 + (y1 - y0) * t));
    }
    const skirtMat = withPattern(track(new THREE.MeshPhysicalMaterial({
      color: 0xffffff, roughness: 0.8, side: THREE.DoubleSide,
    })), 'shuttle-skirt', {}, '', `
      float t = clamp((vObj.y - (${y0.toFixed(2)})) / ${(y1 - y0).toFixed(2)}, 0.0, 1.0);
      float f = fract(atan(vObj.z, vObj.x) * (16.0 / 6.2831853) + 0.5);
      float d = abs(f - 0.5) * 2.0;                       // 0 on a quill, 1 where feathers overlap
      float tip = 1.0 - 0.12 * (1.0 - sqrt(max(0.0, 1.0 - d * d)));
      if (t > tip) discard;                              // rounded feather tips
      float w = mix(0.12, 0.04, t);
      float quill = 1.0 - smoothstep(w * 0.55, w, d);
      float ring = max(1.0 - smoothstep(0.012, 0.024, abs(t - 0.17)), 1.0 - smoothstep(0.012, 0.024, abs(t - 0.31)));
      float vaneStart = 0.38 + 0.05 * d;
      if (t < vaneStart && quill < 0.5 && ring < 0.5) discard; // bare quills near the cork
      float barb = 0.5 + 0.5 * sin(t * 150.0 + d * 26.0);
      vec3 col = s2l(vec3(0.97, 0.97, 0.96)) * (0.93 + 0.07 * barb);
      col *= mix(1.0, 0.8, smoothstep(0.72, 1.0, d) * step(vaneStart, t));
      col = mix(col, s2l(vec3(0.88, 0.86, 0.8)), quill * 0.8);
      col = mix(col, s2l(vec3(0.953, 0.545, 0.816)), ring * step(t, 0.36));
      if (!gl_FrontFacing) col *= 0.55;
      float patRough = 0.5;
      float patRoughMix = ring * 0.6;
      vec4 diffuseColor = vec4(col, opacity);
    `);

    const g = new THREE.Group();
    g.add(
      new THREE.Mesh(track(new THREE.LatheGeometry(corkPts, 64)), corkMat),
      new THREE.Mesh(track(new THREE.LatheGeometry(skirtPts, 128)), skirtMat),
    );
    g.children.forEach((m) => { m.position.y = 0.12; }); // centre the cork-to-tips length in the frame
    g.rotation.set(0.38, 0, -0.55);
    g.scale.setScalar(0.84); // keeps the feather tips clear of the glass case's rim, where things bend
    return g;
  }

  function brassRound() {
    const toPts = (list) => list.map(([r, y]) => new THREE.Vector2(r, y));
    const casing = track(new THREE.LatheGeometry(toPts([
      [0, -1.1], [0.285, -1.1], [0.3, -1.08], [0.3, -1.0], [0.252, -0.97], [0.252, -0.9],
      [0.29, -0.86], [0.29, 0.28], [0.268, 0.37], [0.25, 0.44], [0.25, 0.52], [0, 0.52],
    ]), 96));
    const tip = track(new THREE.LatheGeometry(toPts([
      [0, 0.45], [0.247, 0.45], [0.247, 0.62], [0.24, 0.72], [0.222, 0.84], [0.186, 0.95],
      [0.142, 1.04], [0.088, 1.1], [0.034, 1.132], [0, 1.136],
    ]), 96));
    const brass = track(new THREE.MeshPhysicalMaterial({ color: 0xd9a845, metalness: 1, roughness: 0.27, clearcoat: 0.4 }));
    const copper = track(new THREE.MeshPhysicalMaterial({ color: 0xc36f40, metalness: 1, roughness: 0.3 }));
    const g = new THREE.Group();
    g.add(new THREE.Mesh(casing, brass), new THREE.Mesh(tip, copper));
    g.rotation.set(0.25, 0, -0.62);
    g.scale.setScalar(0.98);
    return g;
  }

  function xAndO() {
    const g = new THREE.Group();
    const o = new THREE.Mesh(GEO.cir, MAT.cir);
    const x = new THREE.Mesh(GEO.crs, MAT.crs);
    o.position.set(-0.46, 0.22, 0);
    x.position.set(0.46, -0.24, 0);
    o.scale.setScalar(0.8);
    x.scale.setScalar(0.86);
    o.userData.spin = new THREE.Vector3(0.5, 0.8, 0);
    x.userData.spin = new THREE.Vector3(-0.4, 0.6, 0.2);
    o.userData.baseY = o.position.y;
    x.userData.baseY = x.position.y;
    g.add(o, x);
    return g;
  }

  const BUILD = { cricket: cricketBall, football, round: brassRound, shuttle: shuttlecock, pickleball, xo: xAndO };

  /* ── Hero view: face-button shapes behind the player ────────── */
  // [shape, wide x, wide y, z, scale,  tall x, tall y, tall scale] — x/y are -1..1 across the stage
  const HERO_LAYOUT = [
    ['cir',  0.95,  0.5,  -1.6, 1.25,   0.78,  0.78, 0.9],
    ['tri',  0.26,  0.78, -3.0, 1.0,   -0.76,  0.86, 0.85],
    ['sqr',  0.88, -0.36, -2.6, 0.9,    0.74,  0.42, 0.7],
    ['crs',  0.14,  0.05, -4.5, 0.8,   -0.8,   0.5,  0.65],
    ['crs', -0.5,   0.84, -10,  0.6,    0.3,   0.98, 0.7],
    ['tri',  0.57,  0.93, -10,  0.95,   0,     0,    0],
    ['cir', -0.76, -0.66, -6.0, 0.8,    0,     0,    0],
    ['sqr',  0.9,  -0.74, -3.4, 0.7,    0,     0,    0],
  ];

  function heroView(el) {
    const scene = new THREE.Scene();
    const camZ = 16;
    const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 60);
    camera.position.set(0, 0, camZ);

    const shapes = HERO_LAYOUT.map((row, i) => {
      const [type] = row;
      const mesh = new THREE.Mesh(GEO[type], MAT[type]);
      mesh.rotation.set(Math.random() * Math.PI, Math.random() * Math.PI, Math.random() * Math.PI);
      scene.add(mesh);
      return {
        mesh, row, i,
        base: new THREE.Vector3(),
        scale: 1,
        spin: new THREE.Vector3((Math.random() - 0.5) * 0.5, (Math.random() - 0.5) * 0.7, (Math.random() - 0.5) * 0.3),
        phase: Math.random() * Math.PI * 2,
      };
    });

    let aspect = 0;
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    function layout() {
      const tall = aspect < 0.78;
      const k = Math.pow(Math.min(1, aspect / 1.27), 0.8);
      shapes.forEach((s) => {
        const [, wx, wy, z, ws, tx, ty, ts] = s.row;
        const nx = tall ? tx : wx, ny = tall ? ty : wy;
        const halfH = tanHalf * (camZ - z);
        s.base.set(nx * halfH * aspect, ny * halfH, z);
        s.scale = (tall ? ts : ws) * k;
        s.mesh.visible = s.scale > 0;
      });
    }

    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const onMove = (e) => {
      if (e.pointerType !== 'mouse') return;
      pointer.tx = (e.clientX / window.innerWidth) * 2 - 1;
      pointer.ty = -((e.clientY / window.innerHeight) * 2 - 1);
    };
    const onLeave = () => { pointer.tx = 0; pointer.ty = 0; };
    window.addEventListener('pointermove', onMove, { passive: true });
    window.addEventListener('blur', onLeave);
    document.addEventListener('mouseleave', onLeave);

    let born = -1;

    return {
      el,
      scene,
      camera,
      inView: true,
      ready: false,
      busy: true,
      update(dt, t, rect) {
        const a = rect.width / rect.height;
        if (Math.abs(a - aspect) > 1e-3) {
          aspect = a;
          camera.aspect = a;
          camera.updateProjectionMatrix();
          layout();
        }
        if (born < 0) born = t;

        const heroH = rect.height / 1.26;
        const leave = reduceMotion ? 0 : clamp01(-rect.top / heroH);

        if (!reduceMotion) {
          pointer.x = damp(pointer.x, pointer.tx, 3, dt);
          pointer.y = damp(pointer.y, pointer.ty, 3, dt);
          camera.position.x = pointer.x * 0.7;
          camera.position.y = pointer.y * 0.45;
          camera.lookAt(0, 0, 0);
        }

        shapes.forEach((s) => {
          const appear = reduceMotion ? 1 : clamp01((t - born - 0.15 - s.i * 0.07) / 1.3);
          const depth = 1 + (-s.base.z) * 0.12;
          const sc = s.scale * (reduceMotion ? 1 : easeOutBack(appear));
          s.mesh.scale.setScalar(Math.max(sc, 1e-4));
          s.mesh.position.set(
            s.base.x,
            s.base.y + (reduceMotion ? 0 : Math.sin(t * 0.6 + s.phase) * 0.14 + leave * 3.2 / depth),
            s.base.z - (1 - easeOutCubic(appear)) * 7,
          );
          if (!reduceMotion) {
            const boost = 1 + leave * 2.5 + (1 - appear) * 4;
            s.mesh.rotation.x += s.spin.x * dt * boost;
            s.mesh.rotation.y += s.spin.y * dt * boost;
            s.mesh.rotation.z += s.spin.z * dt * boost;
          }
        });
        return rect;
      },
      dispose() {
        window.removeEventListener('pointermove', onMove);
        window.removeEventListener('blur', onLeave);
        document.removeEventListener('mouseleave', onLeave);
      },
    };
  }

  /* ── Props for the section moments ──────────────────────────── */
  const AXIS_X = new THREE.Vector3(1, 0, 0);
  const AXIS_Y = new THREE.Vector3(0, 1, 0);
  const AXIS_Z = new THREE.Vector3(0, 0, 1);

  // Cricket bat (held by the batsman), pivot at the top of the handle; the blade hangs down -y
  function buildBat(mat) {
    const w = 0.5, L = 5.4, r = 0.34;
    const shape = new THREE.Shape();
    shape.moveTo(-w + r, 0);
    shape.lineTo(w - r, 0);
    shape.quadraticCurveTo(w, 0, w, r);
    shape.lineTo(w, L - 0.55);
    shape.quadraticCurveTo(w, L - 0.05, 0.2, L + 0.15);
    shape.lineTo(-0.2, L + 0.15);
    shape.quadraticCurveTo(-w, L - 0.05, -w, L - 0.55);
    shape.lineTo(-w, r);
    shape.quadraticCurveTo(-w, 0, -w + r, 0);
    const blade = new THREE.ExtrudeGeometry(shape, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.13, bevelSize: 0.07, bevelSegments: 5, curveSegments: 20 });
    blade.translate(0, 0, -0.1);
    const handleLen = 2.9;
    const top = L + 0.1 + handleLen;
    const handle = new THREE.CylinderGeometry(0.15, 0.17, handleLen, 40);
    handle.translate(0, L + 0.1 + handleLen / 2, 0);
    const band = new THREE.CylinderGeometry(0.178, 0.178, 0.3, 40);
    band.translate(0, top - 0.55, 0);
    const cap = new THREE.SphereGeometry(0.16, 24, 12);
    cap.translate(0, top, 0);
    [blade, handle, band, cap].forEach((g) => { g.translate(0, -top, 0); track(g); });

    const g = new THREE.Group();
    [blade, handle, band, cap].forEach((geo) => g.add(new THREE.Mesh(geo, mat)));
    g.userData.sweet = top - L * 0.32; // distance from the hands to the sweet spot
    return g;
  }

  // Pickleball paddle (held by the player), pivot at the butt of the handle; the face points up +y
  function buildPaddle(mat) {
    const W = 0.78, H1 = 1.75;
    const shape = new THREE.Shape();
    shape.moveTo(-0.22, 0);
    shape.lineTo(0.22, 0);
    shape.bezierCurveTo(0.5, 0.05, W, 0.22, W, 0.55);
    shape.lineTo(W, 1.3);
    shape.quadraticCurveTo(W, H1, W - 0.42, H1);
    shape.lineTo(-W + 0.42, H1);
    shape.quadraticCurveTo(-W, H1, -W, 1.3);
    shape.lineTo(-W, 0.55);
    shape.bezierCurveTo(-W, 0.22, -0.5, 0.05, -0.22, 0);
    const face = new THREE.ExtrudeGeometry(shape, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.03, bevelSegments: 3, curveSegments: 24 });
    face.translate(0, 0, -0.035);
    const handleLen = 1.05;
    const handle = new THREE.CylinderGeometry(0.13, 0.15, handleLen, 32);
    handle.translate(0, -handleLen / 2 + 0.05, 0);
    const cap = new THREE.CylinderGeometry(0.16, 0.16, 0.08, 32);
    cap.translate(0, -handleLen + 0.05, 0);
    const base = handleLen - 0.05;
    [face, handle, cap].forEach((g) => { g.translate(0, base, 0); track(g); });

    const g = new THREE.Group();
    [face, handle, cap].forEach((geo) => g.add(new THREE.Mesh(geo, mat)));
    g.userData.faceCenter = new THREE.Vector3(0, base + 1.05, 0.16);
    return g;
  }

  // Badminton racket (held by the player), pivot at the butt of the handle; the head points up +y.
  // Handle, shaft, oval frame and a sparse string bed, merged into one mesh.
  class OvalCurve extends THREE.Curve {
    constructor(a, b, cy) { super(); this.a = a; this.b = b; this.cy = cy; }
    getPoint(t, out = new THREE.Vector3()) {
      const ang = t * Math.PI * 2;
      return out.set(Math.cos(ang) * this.a, this.cy + Math.sin(ang) * this.b, 0);
    }
  }
  function buildRacket(mat) {
    const a = 1.08, b = 1.38, cy = 4.15 + b;
    const parts = [];
    const add = (geo, x, y) => { geo.translate(x, y, 0); parts.push(geo.toNonIndexed()); geo.dispose(); };
    add(new THREE.CylinderGeometry(0.17, 0.17, 0.1, 24), 0, 0.05);           // butt cap
    add(new THREE.CylinderGeometry(0.13, 0.15, 1.9, 24), 0, 0.95);           // grip
    add(new THREE.CylinderGeometry(0.045, 0.055, 2.35, 12), 0, 1.9 + 1.175); // shaft
    add(new THREE.CylinderGeometry(0.07, 0.05, 0.3, 12), 0, 4.08);           // throat
    add(new THREE.TubeGeometry(new OvalCurve(a, b, cy), 120, 0.075, 8, true), 0, 0);
    for (const x of [-0.78, -0.39, 0, 0.39, 0.78]) {
      const h = 2 * b * Math.sqrt(1 - (x / a) ** 2);
      add(new THREE.BoxGeometry(0.03, h, 0.02), x, cy);
    }
    for (const y of [-1.0, -0.6, -0.2, 0.2, 0.6, 1.0]) {
      const w = 2 * a * Math.sqrt(1 - (y / b) ** 2);
      add(new THREE.BoxGeometry(w, 0.03, 0.02), 0, cy + y);
    }
    parts.forEach((geo) => geo.deleteAttribute('uv'));
    const geo = track(mergeGeometries(parts));
    parts.forEach((g) => g.dispose());
    const g = new THREE.Group();
    g.add(new THREE.Mesh(geo, mat));
    g.userData.headCenter = new THREE.Vector3(0, cy, 0);
    return g;
  }

  const glowMat = (color) => track(new THREE.MeshBasicMaterial({
    color, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  }));

  // Short radial streaks for a hit
  function buildSparks(color, n = 11) {
    const mat = glowMat(color);
    const geo = track(new THREE.BoxGeometry(1, 0.09, 0.02));
    geo.translate(0.5, 0, 0);
    const g = new THREE.Group();
    for (let i = 0; i < n; i++) {
      const m = new THREE.Mesh(geo, mat);
      m.rotation.z = (i / n) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      m.userData.speed = 0.7 + Math.random() * 0.6;
      g.add(m);
    }
    g.visible = false;
    g.userData.mat = mat;
    return g;
  }
  function animateSparks(g, u, size) {
    g.visible = u > 0 && u < 1;
    if (!g.visible) return;
    const e = easeOutQuad(u);
    g.children.forEach((m) => {
      const d = size * (0.55 + 1.7 * e * m.userData.speed);
      const a = m.rotation.z;
      m.position.set(Math.cos(a) * d, Math.sin(a) * d, 0);
      m.scale.set(Math.max(0.001, size * 0.8 * (1 - e)), size, 1);
    });
    g.userData.mat.opacity = (1 - u) * 0.95;
  }

  // Lock-on reticle: ring with four ticks
  function buildReticle(color) {
    const mat = glowMat(color);
    const g = new THREE.Group();
    g.add(new THREE.Mesh(track(new THREE.TorusGeometry(1, 0.025, 8, 96)), mat));
    const tick = track(new THREE.BoxGeometry(0.3, 0.05, 0.02));
    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2;
      const m = new THREE.Mesh(tick, mat);
      m.position.set(Math.cos(a) * 1.2, Math.sin(a) * 1.2, 0);
      m.rotation.z = a;
      g.add(m);
    }
    g.visible = false;
    g.userData.mat = mat;
    return g;
  }

  // Streak behind a fast-moving object; colour is display sRGB
  function buildTrail(rgb) {
    const mat = track(new THREE.ShaderMaterial({
      uniforms: { uColor: { value: new THREE.Vector3(...rgb) }, uOpacity: { value: 0 } },
      vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: 'uniform vec3 uColor; uniform float uOpacity; varying vec2 vUv; void main() { float a = pow(vUv.x, 2.5) * (1.0 - pow(abs(vUv.y - 0.5) * 2.0, 2.0)) * uOpacity; gl_FragColor = vec4(uColor * a, a); }',
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    }));
    const m = new THREE.Mesh(track(new THREE.PlaneGeometry(1, 1)), mat);
    m.visible = false;
    return m;
  }

  function buildShadow() {
    const m = new THREE.Mesh(
      track(new THREE.CircleGeometry(1, 48)),
      track(new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0, depthWrite: false })),
    );
    m.visible = false;
    return m;
  }


  /* ── Athletes: huge rim-lit silhouettes standing behind each sport section ──
     A jointed figure in metres (ground y = 0, facing +z, left side +x).
     Torso and head are posed with keyframes; arms and legs either use
     keyframed joint angles or two-bone IK onto a target (hands on the bat,
     feet planted). The shader fades the figure out near the edges of its
     stage so nothing ever looks cropped.                                   */
  const hexRGB = (hex) => [((hex >> 16) & 255) / 255, ((hex >> 8) & 255) / 255, (hex & 255) / 255];

  // Solid dark body + a soft glow shell (back faces, inflated) that only shows
  // outside the body's outline — the figure reads as backlit, not segmented.
  function silhouetteMaterials(rimHex, mode) {
    const deep = wall.palettes[mode][0].map((v) => (v / 255) * 0.8);
    const u = {
      uBase: { value: new THREE.Vector3(...deep) },
      uRim: { value: new THREE.Vector3(...hexRGB(rimHex)) },
      uRect: { value: new THREE.Vector4(0, 0, 1, 1) },
      uIntensity: { value: 1 },
      uThick: { value: 0.06 },
    };
    const FADE = `
      float stageFade() {
        vec2 f = (gl_FragCoord.xy - uRect.xy) / uRect.zw;
        return smoothstep(0.0, 0.26, f.y) * (1.0 - smoothstep(0.88, 1.0, f.y))
             * smoothstep(0.0, 0.08, f.x) * (1.0 - smoothstep(0.92, 1.0, f.x));
      }`;
    const solid = track(new THREE.ShaderMaterial({
      uniforms: u,
      vertexShader: `
        varying vec3 vN;
        varying vec3 vV;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position, 1.0);
          vN = normalize(normalMatrix * normal);
          vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform vec3 uBase, uRim;
        uniform vec4 uRect;
        uniform float uIntensity;
        varying vec3 vN;
        varying vec3 vV;
        ${FADE}
        void main() {
          vec3 n = normalize(vN);
          float fres = pow(1.0 - clamp(dot(n, normalize(vV)), 0.0, 1.0), 3.0);
          vec3 col = uBase * (0.9 + 0.12 * max(n.y, 0.0)) + uRim * fres * 0.035;
          float a = stageFade() * uIntensity;
          gl_FragColor = vec4(col * a, a); // premultiplied, so the wallpaper shows through
        }`,
    }));
    const glow = track(new THREE.ShaderMaterial({
      uniforms: u,
      side: THREE.BackSide,
      transparent: true,
      depthWrite: false,
      blending: THREE.CustomBlending,
      blendSrc: THREE.OneFactor,
      blendDst: THREE.OneFactor,
      blendSrcAlpha: THREE.OneFactor,
      blendDstAlpha: THREE.OneFactor,
      vertexShader: `
        uniform float uThick;
        varying vec3 vN;
        varying vec3 vV;
        void main() {
          vec4 mv = modelViewMatrix * vec4(position + normal * uThick, 1.0);
          vN = normalize(normalMatrix * normal);
          vV = normalize(-mv.xyz);
          gl_Position = projectionMatrix * mv;
        }`,
      fragmentShader: `
        uniform vec3 uRim;
        uniform vec4 uRect;
        uniform float uIntensity;
        varying vec3 vN;
        varying vec3 vV;
        ${FADE}
        void main() {
          float d = clamp(-dot(normalize(vN), normalize(vV)), 0.0, 1.0);
          float a = pow(smoothstep(0.0, 0.9, d), 1.7) * 0.7 * stageFade() * uIntensity;
          gl_FragColor = vec4(uRim * a, a);
        }`,
    }));
    return { solid, glow, u };
  }

  function addGlow(root, glow) {
    const meshes = [];
    root.traverse((o) => { if (o.isMesh) meshes.push(o); });
    meshes.forEach((m) => {
      const g = new THREE.Mesh(m.geometry, glow);
      g.renderOrder = -1;
      m.add(g);
    });
  }

  function buildFigure(mat) {
    const fig = new THREE.Group();
    const J = {};
    const joint = (name, parent, x, y, z) => {
      const g = new THREE.Group();
      g.position.set(x, y, z);
      g.rotation.order = 'YXZ';
      parent.add(g);
      J[name] = g;
      return g;
    };
    const caps = (r, len) => track(new THREE.CapsuleGeometry(r, Math.max(0.001, len - 2 * r), 6, 14));
    const ball = (r) => track(new THREE.SphereGeometry(r, 16, 12));
    const part = (parent, geo, o = {}) => {
      const m = new THREE.Mesh(geo, mat);
      m.position.set(o.x || 0, o.y || 0, o.z || 0);
      m.rotation.set(o.rx || 0, 0, o.rz || 0);
      m.scale.set(o.sx || 1, o.sy || 1, o.sz || 1);
      parent.add(m);
      return m;
    };
    const limb = (j, len, r) => part(j, caps(r, len + r * 0.7), { y: -len / 2 });

    joint('hips', fig, 0, 0.97, 0);
    part(J.hips, caps(0.125, 0.38), { rz: Math.PI / 2, sz: 0.85 });
    joint('spine', J.hips, 0, 0.07, 0);
    part(J.spine, caps(0.118, 0.3), { y: 0.11, sx: 1.05, sz: 0.85 });
    joint('chest', J.spine, 0, 0.2, 0);
    part(J.chest, caps(0.15, 0.36), { y: 0.13, sx: 1.32, sz: 0.82 });
    joint('neck', J.chest, 0, 0.3, 0);
    part(J.neck, caps(0.05, 0.12), { y: 0.04 });
    joint('head', J.neck, 0, 0.09, 0);
    part(J.head, ball(0.105), { y: 0.1, sx: 0.92, sy: 1.12, sz: 1.02 });
    for (const [side, k] of [['l', 1], ['r', -1]]) {
      const S = (n) => side + n;
      joint(S('Shoulder'), J.chest, 0.19 * k, 0.25, -0.01);
      part(J[S('Shoulder')], ball(0.064));
      limb(J[S('Shoulder')], 0.29, 0.052);
      joint(S('Elbow'), J[S('Shoulder')], 0, -0.29, 0);
      limb(J[S('Elbow')], 0.26, 0.042);
      joint(S('Hand'), J[S('Elbow')], 0, -0.26, 0);
      part(J[S('Hand')], ball(0.048), { y: -0.045, sx: 0.75, sy: 1.25, sz: 0.55 });
      joint(S('Hip'), J.hips, 0.1 * k, -0.04, 0);
      limb(J[S('Hip')], 0.46, 0.078);
      joint(S('Knee'), J[S('Hip')], 0, -0.46, 0);
      limb(J[S('Knee')], 0.45, 0.056);
      joint(S('Ankle'), J[S('Knee')], 0, -0.45, 0);
      part(J[S('Ankle')], caps(0.046, 0.25), { y: -0.04, z: 0.06, rx: Math.PI / 2 });
    }
    return { fig, J, len: { upper: 0.29, fore: 0.26, thigh: 0.46, shin: 0.45 } };
  }

  // Hermite interpolation through keyframes (Catmull-Rom tangents, eased ends)
  function sampleKeys(times, vals, t, out) {
    const n = times.length;
    if (t <= times[0]) { for (let k = 0; k < vals[0].length; k++) out[k] = vals[0][k]; return out; }
    if (t >= times[n - 1]) { for (let k = 0; k < vals[0].length; k++) out[k] = vals[n - 1][k]; return out; }
    let i = 0;
    while (t > times[i + 1]) i++;
    const t0 = times[i], t1 = times[i + 1], d = t1 - t0, u = (t - t0) / d;
    const u2 = u * u, u3 = u2 * u;
    const h00 = 2 * u3 - 3 * u2 + 1, h10 = u3 - 2 * u2 + u, h01 = -2 * u3 + 3 * u2, h11 = u3 - u2;
    for (let k = 0; k < vals[i].length; k++) {
      const p0 = vals[i][k], p1 = vals[i + 1][k];
      const m0 = i > 0 ? (p1 - vals[i - 1][k]) / (t1 - times[i - 1]) : 0;
      const m1 = i + 2 < n ? (vals[i + 2][k] - p0) / (times[i + 2] - t0) : 0;
      out[k] = h00 * p0 + h10 * d * m0 + h01 * p1 + h11 * d * m1;
    }
    return out;
  }

  const DOWN = new THREE.Vector3(0, -1, 0);
  const _q = new THREE.Quaternion();
  const _v1 = new THREE.Vector3(), _v2 = new THREE.Vector3(), _v3 = new THREE.Vector3(), _v4 = new THREE.Vector3();
  const _m = new THREE.Matrix4();

  // Point a bone's -y axis along a world direction
  function aim(bone, dirWorld) {
    bone.parent.getWorldQuaternion(_q).invert();
    _v1.copy(dirWorld).applyQuaternion(_q).normalize();
    bone.quaternion.setFromUnitVectors(DOWN, _v1);
    bone.updateMatrixWorld(true);
  }

  // Analytic two-bone IK in world space; pole picks the bend direction
  function ik2(root, mid, target, pole, a, b) {
    const rp = root.getWorldPosition(_v2);
    const d = _v3.copy(target).sub(rp);
    const L = Math.min(Math.max(d.length(), 1e-4), (a + b) * 0.999);
    d.normalize();
    const x = (a * a - b * b + L * L) / (2 * L);
    const h = Math.sqrt(Math.max(0, a * a - x * x));
    const p = _v4.copy(pole).sub(rp);
    p.addScaledVector(d, -p.dot(d)).normalize();
    const elbow = new THREE.Vector3().copy(rp).addScaledVector(d, x).addScaledVector(p, h);
    aim(root, _v1.copy(elbow).sub(rp));
    const end = new THREE.Vector3().copy(rp).addScaledVector(d, L);
    aim(mid, end.sub(elbow));
  }

  // Orient an object so local -y follows dir and local +z leans toward faceHint
  function orientAlong(obj, dir, faceHint) {
    const y = _v1.copy(dir).negate().normalize();
    const z = _v2.copy(faceHint).addScaledVector(y, -faceHint.dot(y)).normalize();
    const x = _v3.crossVectors(y, z);
    _m.makeBasis(x, y, z);
    obj.quaternion.setFromRotationMatrix(_m);
  }

  // Apply keyframed channels: hips = [x,y,z, rx,ry,rz], others = [rx,ry,rz]
  const POSE_SKIP = new Set(['t', 'bat', 'face', 'rifle', 'lFoot', 'rFoot']);
  function applyChannels(F, anim, t, tmp) {
    for (const name in anim) {
      if (POSE_SKIP.has(name)) continue;
      const v = sampleKeys(anim.t, anim[name], t, tmp);
      const j = F.J[name];
      if (name === 'hips') { j.position.set(v[0], v[1], v[2]); j.rotation.set(v[3], v[4], v[5]); }
      else j.rotation.set(v[0], v[1], v[2]);
    }
  }

  // Keep feet flat and pointing forward in figure space
  function flatFeet(F) {
    const figQ = F.fig.getWorldQuaternion(new THREE.Quaternion());
    for (const s of ['l', 'r']) {
      const a = F.J[s + 'Ankle'];
      a.parent.getWorldQuaternion(_q).invert();
      a.quaternion.copy(_q).multiply(figQ);
    }
  }

  // Size the figure so its whole action (extent, in metres) fills the stage height
  function placeFigure(fig, c, { anchorX, z, yaw, extent, fill = 1.32, groundK = 0.42 }) {
    const k = (c.camZ - z) / c.camZ;
    const stageH = 2 * c.hh;
    const scale = (fill * stageH * k) / extent;
    fig.scale.setScalar(scale);
    fig.position.set(anchorX * c.hw * k, (-c.hh - groundK * stageH) * k, z);
    fig.rotation.set(0, yaw, 0);
    fig.updateMatrixWorld(true);
    return scale;
  }

  // Batsman: guard → back and across, high backlift → horizontal pull at chest
  // height → rolls through to finish with the bat over the left shoulder.
  // Figure space: bowler at +x, off side +z (the way he faces), leg side -z.
  const PULL = {
    t:      [0, 0.3, 0.55, 0.82, 1.3, 2.6],
    hips:   [[0, 0.9, 0, 0.12, 0, 0], [-0.1, 0.92, 0.08, 0.08, -0.2, 0], [-0.06, 0.9, 0.06, 0.05, 0.35, 0],
             [-0.04, 0.9, 0.02, 0, 0.85, 0], [-0.04, 0.9, 0.02, 0.02, 0.8, 0], [-0.04, 0.9, 0.02, 0.02, 0.8, 0]],
    spine:  [[0.1, 0, 0], [0.05, -0.15, 0], [0.02, 0.25, 0], [-0.02, 0.4, 0], [0, 0.38, 0], [0, 0.38, 0]],
    chest:  [[0.1, 0, 0], [0, -0.3, 0.04], [-0.05, 0.35, 0], [-0.08, 0.55, 0], [-0.04, 0.5, 0], [-0.04, 0.5, 0]],
    head:   [[0.05, 1.25, 0], [0.05, 1.4, 0], [0.15, 0.85, 0], [-0.15, 0.5, 0], [-0.2, 0.55, 0], [-0.2, 0.55, 0]],
    // hands (top of the handle) and the blade direction
    bat:    [[0.02, 0.92, 0.3, -0.15, -1, 0.08], [-0.15, 1.42, 0.12, -0.35, 0.9, -0.25], [0.08, 1.2, 0.22, 0.7, -0.06, 0.7],
             [0.22, 1.45, -0.05, -0.5, 0.45, -0.75], [0.2, 1.42, -0.05, -0.55, 0.5, -0.68], [0.2, 1.42, -0.05, -0.55, 0.5, -0.68]],
    // which way the face of the blade points (toward midwicket at contact)
    face:   [[1, 0, 0], [1, 0, 0.2], [0.7, 0, -0.7], [0.8, 0, -0.55], [0.8, 0, -0.6], [0.8, 0, -0.6]],
    lFoot:  [[0.22, 0, 0.02], [0.2, 0.04, 0.02], [0.2, 0, 0], [0.08, 0.06, -0.18], [0.08, 0.03, -0.2], [0.08, 0.03, -0.2]],
    rFoot:  [[-0.2, 0, -0.02], [-0.32, 0, 0.16], [-0.32, 0, 0.16], [-0.3, 0.04, 0.14], [-0.3, 0.02, 0.14], [-0.3, 0.02, 0.14]],
  };

  function makeBatsman(mat) {
    const F = buildFigure(mat);
    const bat = buildBat(mat);
    bat.scale.setScalar(0.114); // 8.4 model units → 0.96 m
    F.fig.add(bat);
    const tmp = [], H = new THREE.Vector3(), D = new THREE.Vector3(), face = new THREE.Vector3();
    const W = (v) => F.fig.localToWorld(v.clone());
    const poleL = new THREE.Vector3(0.55, 0.75, -0.6), poleR = new THREE.Vector3(-0.35, 0.65, -0.6);

    function batAt(t) {
      sampleKeys(PULL.t, PULL.bat, t, tmp);
      H.set(tmp[0], tmp[1], tmp[2]);
      D.set(tmp[3], tmp[4], tmp[5]).normalize();
      sampleKeys(PULL.t, PULL.face, t, tmp);
      face.set(tmp[0], tmp[1], tmp[2]).normalize();
    }
    function pose(t) {
      applyChannels(F, PULL, t, tmp);
      F.fig.updateMatrixWorld(true);
      batAt(t);
      bat.position.copy(H);
      orientAlong(bat, D, face);
      bat.updateMatrixWorld(true);
      const s = F.fig.scale.x;
      ik2(F.J.lShoulder, F.J.lElbow, W(H.clone().addScaledVector(D, 0.02)), W(poleL), F.len.upper * s, F.len.fore * s);
      ik2(F.J.rShoulder, F.J.rElbow, W(H.clone().addScaledVector(D, 0.13)), W(poleR), F.len.upper * s, F.len.fore * s);
      for (const side of ['l', 'r']) {
        const foot = sampleKeys(PULL.t, PULL[side + 'Foot'], t, []);
        const target = W(new THREE.Vector3(foot[0], foot[1] + 0.09, foot[2]));
        const pole = W(new THREE.Vector3(foot[0] * 0.6, 0.6, 0.9));
        ik2(F.J[side + 'Hip'], F.J[side + 'Knee'], target, pole, F.len.thigh * s, F.len.shin * s);
      }
      flatFeet(F);
    }
    // Sweet spot of the blade in figure space at time t
    function contactLocal(t) { batAt(t); return H.clone().addScaledVector(D, 0.76); }
    return { F, pose, contactLocal };
  }

  // Striker: rises for a high cross, bicycle kick over his head, lands on his back
  const BICYCLE = {
    t:         [0, 0.22, 0.46, 0.72, 1.1, 2.6],
    hips:      [[0, 0.95, 0, 0.15, 0, 0], [0, 1.2, 0, -0.55, 0, 0], [0, 1.55, 0, -1.45, 0, 0],
                [0, 1.2, 0, -1.9, 0, 0], [0, 0.3, 0, -1.55, 0, 0], [0, 0.3, 0, -1.55, 0, 0]],
    spine:     [[0.05, 0, 0], [-0.1, 0, 0], [0.15, 0, 0], [0.1, 0, 0], [0, 0, 0], [0, 0, 0]],
    chest:     [[0.05, 0, 0], [-0.1, 0, 0], [0.2, 0, 0], [0.1, 0, 0], [0, 0, 0], [0, 0, 0]],
    head:      [[-0.5, 0, 0], [-0.7, 0, 0], [0.7, 0, 0], [0.4, 0, 0], [0.2, 0, 0], [0.2, 0, 0]],
    lShoulder: [[-0.3, 0, 0.35], [0.2, 0, 1.2], [0.6, 0, 1.5], [-2.4, 0, 0.6], [-2.0, 0, 1.0], [-2.0, 0, 1.0]],
    rShoulder: [[0.4, 0, -0.35], [0.2, 0, -1.2], [0.6, 0, -1.5], [-2.4, 0, -0.6], [-2.0, 0, -1.0], [-2.0, 0, -1.0]],
    lElbow:    [[-0.6, 0, 0], [-0.4, 0, 0], [-0.3, 0, 0], [-0.2, 0, 0], [-0.3, 0, 0], [-0.3, 0, 0]],
    rElbow:    [[-0.6, 0, 0], [-0.4, 0, 0], [-0.3, 0, 0], [-0.2, 0, 0], [-0.3, 0, 0], [-0.3, 0, 0]],
    lHip:      [[-0.25, 0, 0], [-1.7, 0, 0], [-0.3, 0, 0], [-1.2, 0, 0], [-1.4, 0, 0], [-1.4, 0, 0]],
    lKnee:     [[0.5, 0, 0], [1.1, 0, 0], [0.5, 0, 0], [0.8, 0, 0], [1.2, 0, 0], [1.2, 0, 0]],
    rHip:      [[0.3, 0, 0], [0.1, 0, 0], [-2.7, 0, 0], [-1.6, 0, 0], [-1.0, 0, 0], [-1.0, 0, 0]],
    rKnee:     [[0.6, 0, 0], [0.25, 0, 0], [0.05, 0, 0], [0.4, 0, 0], [0.6, 0, 0], [0.6, 0, 0]],
  };

  function makeStriker(mat) {
    const F = buildFigure(mat);
    const tmp = [];
    function pose(t) { applyChannels(F, BICYCLE, t, tmp); F.fig.updateMatrixWorld(true); }
    function contactLocal(t) {
      pose(t);
      const p = F.J.rAnkle.localToWorld(new THREE.Vector3(0, -0.04, 0.12));
      return F.fig.worldToLocal(p);
    }
    return { F, pose, contactLocal };
  }

  // A paddle or racket in the right hand, continuing the line of the forearm
  function makeRacketPlayer(mat, anim, prop, propScale, sweetSpot) {
    const F = buildFigure(mat);
    prop.scale.setScalar(propScale);
    prop.position.set(0, -0.05, 0);
    prop.rotation.set(Math.PI, 0, 0);
    F.J.rHand.add(prop);
    const tmp = [];
    function pose(t) { applyChannels(F, anim, t, tmp); F.fig.updateMatrixWorld(true); }
    function contactLocal(t) {
      pose(t);
      return F.fig.worldToLocal(prop.localToWorld(prop.userData[sweetSpot].clone()));
    }
    return { F, pose, contactLocal };
  }

  // Pickleball serve: ball held out in the left hand, paddle drawn back low,
  // the ball is dropped and struck below the waist, swinging low to high
  // into a follow-through across the body.
  const SERVE = {
    t:         [0, 0.28, 0.5, 0.72, 1.2, 2.6],
    hips:      [[0, 0.92, 0, 0.12, -0.15, 0], [0, 0.91, -0.03, 0.14, -0.32, 0], [0, 0.9, 0.05, 0.16, 0.1, 0],
                [0, 0.92, 0.1, 0.05, 0.35, 0], [0, 0.92, 0.08, 0.1, 0.25, 0], [0, 0.92, 0.08, 0.1, 0.25, 0]],
    spine:     [[0.06, 0, 0], [0.08, -0.1, 0], [0.1, 0.05, 0], [-0.02, 0.15, 0], [0.04, 0.1, 0], [0.04, 0.1, 0]],
    chest:     [[0.08, -0.05, 0], [0.1, -0.25, 0], [0.12, 0.1, 0], [-0.05, 0.3, 0], [0.05, 0.2, 0], [0.05, 0.2, 0]],
    head:      [[0.3, 0.1, 0], [0.35, 0.2, 0], [0.3, 0, 0], [0.05, -0.15, 0], [0.05, -0.1, 0], [0.05, -0.1, 0]],
    lShoulder: [[-1.0, 0, 0.15], [-1.05, 0, 0.15], [-0.55, 0, 0.35], [-0.35, 0, 0.45], [-0.45, 0, 0.35], [-0.45, 0, 0.35]],
    lElbow:    [[-0.55, 0, 0], [-0.45, 0, 0], [-0.9, 0, 0], [-1.1, 0, 0], [-1.0, 0, 0], [-1.0, 0, 0]],
    rShoulder: [[0.35, 0, -0.18], [0.85, 0, -0.22], [-0.4, 0, 0.02], [-1.85, 0, 0.45], [-1.35, 0, 0.3], [-1.35, 0, 0.3]],
    rElbow:    [[-0.25, 0, 0], [-0.2, 0, 0], [-0.3, 0, 0], [-0.8, 0, 0], [-1.1, 0, 0], [-1.1, 0, 0]],
    lHip:      [[-0.3, 0, 0.06], [-0.32, 0, 0.06], [-0.42, 0, 0.06], [-0.38, 0, 0.06], [-0.3, 0, 0.06], [-0.3, 0, 0.06]],
    lKnee:     [[0.45, 0, 0], [0.5, 0, 0], [0.55, 0, 0], [0.45, 0, 0], [0.4, 0, 0], [0.4, 0, 0]],
    rHip:      [[0.1, 0, -0.06], [0.15, 0, -0.06], [0.25, 0, -0.06], [0.05, 0, -0.06], [-0.05, 0, -0.06], [-0.05, 0, -0.06]],
    rKnee:     [[0.35, 0, 0], [0.4, 0, 0], [0.5, 0, 0], [0.6, 0, 0], [0.4, 0, 0], [0.4, 0, 0]],
  };

  function makeServer(mat) {
    const A = makeRacketPlayer(mat, SERVE, buildPaddle(mat), 0.145, 'faceCenter');
    A.ballInHand = (out) => A.F.J.lHand.localToWorld(out.set(0, -0.11, 0.035));
    return A;
  }

  // Badminton jump smash: side-on under a high clear with the free arm pointing
  // at the shuttle, racket dropped behind the back, a scissor-kick jump, contact
  // at full stretch, then the racket whips down across the body into the landing.
  const JUMP_SMASH = {
    t:         [0, 0.3, 0.48, 0.6, 0.78, 1.05, 1.5, 2.6],
    hips:      [[0, 0.9, 0, 0.18, 0, 0], [0, 0.86, -0.05, 0.08, -0.7, 0], [0, 1.15, -0.05, -0.15, -0.55, 0], [0, 1.28, 0, -0.02, 0.05, 0],
                [0, 1.1, 0.08, 0.3, 0.45, 0], [0, 0.84, 0.12, 0.32, 0.5, 0], [0, 0.9, 0.1, 0.2, 0.35, 0], [0, 0.9, 0.1, 0.2, 0.35, 0]],
    spine:     [[0.05, 0, 0], [0, -0.1, 0], [-0.2, -0.15, 0], [0.05, 0.1, 0], [0.25, 0.15, 0], [0.2, 0.1, 0], [0.1, 0.05, 0], [0.1, 0.05, 0]],
    chest:     [[0.05, 0, 0], [-0.05, -0.3, 0.05], [-0.3, -0.3, 0.08], [0.1, 0.3, 0], [0.4, 0.35, 0], [0.3, 0.2, 0], [0.15, 0.15, 0], [0.15, 0.15, 0]],
    head:      [[-0.1, 0, 0], [-0.45, 0.8, 0], [-0.55, 0.6, 0], [-0.35, 0, 0], [0.1, -0.3, 0], [0.1, -0.4, 0], [0, -0.3, 0], [0, -0.3, 0]],
    lShoulder: [[-0.6, 0, 0.25], [-2.6, 0, 0.2], [-2.4, 0, 0.35], [-0.9, 0, 0.55], [-0.5, 0, 0.5], [-0.6, 0, 0.4], [-0.6, 0, 0.3], [-0.6, 0, 0.3]],
    lElbow:    [[-1.1, 0, 0], [-0.15, 0, 0], [-0.3, 0, 0], [-1.3, 0, 0], [-1.2, 0, 0], [-1.0, 0, 0], [-1.0, 0, 0], [-1.0, 0, 0]],
    rShoulder: [[-0.7, 0, -0.3], [-1.9, 0, -0.85], [-2.4, 0, -0.55], [-2.95, 0, -0.12], [-1.2, 0, 0.45], [-0.6, 0, 0.4], [-0.8, 0, 0.15], [-0.8, 0, 0.15]],
    rElbow:    [[-1.5, 0, 0], [-2.2, 0, 0], [-2.6, 0, 0], [-0.1, 0, 0], [-0.45, 0, 0], [-0.8, 0, 0], [-1.2, 0, 0], [-1.2, 0, 0]],
    rHand:     [[0, 0, 0], [0.5, 0, 0], [0.6, 0, 0], [-0.35, 0, 0], [-0.6, 0, 0], [-0.3, 0, 0], [0, 0, 0], [0, 0, 0]],
    lHip:      [[-0.4, 0, 0.1], [-0.55, 0, 0.1], [-1.0, 0, 0.08], [-0.2, 0, 0.06], [0.25, 0, 0.06], [-0.2, 0, 0.08], [-0.35, 0, 0.08], [-0.35, 0, 0.08]],
    lKnee:     [[0.7, 0, 0], [0.9, 0, 0], [1.3, 0, 0], [0.8, 0, 0], [0.5, 0, 0], [0.9, 0, 0], [0.6, 0, 0], [0.6, 0, 0]],
    rHip:      [[-0.4, 0, -0.1], [-0.35, 0, -0.12], [0.35, 0, -0.08], [-0.5, 0, -0.06], [-0.9, 0, -0.06], [-0.7, 0, -0.08], [-0.4, 0, -0.08], [-0.4, 0, -0.08]],
    rKnee:     [[0.7, 0, 0], [0.8, 0, 0], [1.5, 0, 0], [0.9, 0, 0], [0.8, 0, 0], [1.2, 0, 0], [0.7, 0, 0], [0.7, 0, 0]],
  };

  const makeShuttler = (mat) => makeRacketPlayer(mat, JUMP_SMASH, buildRacket(mat), 0.096, 'headCenter');

  // Bolt-action rifle, origin at the pistol grip, barrel along +z
  function buildRifle(mat) {
    const g = new THREE.Group();
    const box = (w, h, d, x, y, z, rx = 0) => {
      const m = new THREE.Mesh(track(new THREE.BoxGeometry(w, h, d)), mat);
      m.position.set(x, y, z);
      m.rotation.x = rx;
      g.add(m);
    };
    const cyl = (r, len, x, y, z) => {
      const geo = track(new THREE.CylinderGeometry(r, r, len, 16));
      geo.rotateX(Math.PI / 2);
      const m = new THREE.Mesh(geo, mat);
      m.position.set(x, y, z);
      g.add(m);
    };
    box(0.07, 0.1, 0.44, 0, 0.03, 0.06);          // receiver
    box(0.06, 0.07, 0.3, 0, 0.025, 0.42);         // handguard
    cyl(0.014, 0.62, 0, 0.045, 0.82);             // barrel
    cyl(0.024, 0.08, 0, 0.045, 1.15);             // muzzle brake
    cyl(0.03, 0.34, 0, 0.14, 0.08);               // scope
    box(0.014, 0.05, 0.03, 0, 0.095, -0.02);      // scope rings
    box(0.014, 0.05, 0.03, 0, 0.095, 0.18);
    box(0.05, 0.13, 0.34, 0, -0.01, -0.31, 0.08); // stock
    box(0.055, 0.17, 0.04, 0, -0.03, -0.49);      // butt pad
    box(0.04, 0.12, 0.05, 0, -0.08, 0.0, 0.35);   // pistol grip
    box(0.045, 0.13, 0.08, 0, -0.07, 0.17);       // magazine
    g.userData.muzzle = new THREE.Vector3(0, 0.045, 1.2);
    g.userData.grip = new THREE.Vector3(0, -0.1, -0.01);
    g.userData.support = new THREE.Vector3(0, -0.01, 0.3);
    return g;
  }

  // Sniper: low ready → shoulders the rifle → aims → fires (recoil) → holds the aim
  const SNIPE = {
    t:      [0, 0.35, 0.68, 0.78, 1.15, 2.6],
    hips:   [[0, 0.93, 0, 0.05, 0, 0], [0, 0.92, 0, 0.08, 0.15, 0], [0, 0.92, 0, 0.08, 0.15, 0],
             [0, 0.93, -0.02, 0.03, 0.15, 0], [0, 0.92, 0, 0.08, 0.15, 0], [0, 0.92, 0, 0.08, 0.15, 0]],
    spine:  [[0.05, 0, 0], [0.06, 0.1, 0], [0.06, 0.1, 0], [0.0, 0.1, 0], [0.06, 0.1, 0], [0.06, 0.1, 0]],
    chest:  [[0.05, 0, 0], [0.1, 0.22, 0.04], [0.1, 0.22, 0.04], [0.0, 0.22, 0.04], [0.1, 0.22, 0.04], [0.1, 0.22, 0.04]],
    head:   [[0.1, 0, 0], [0.28, -0.25, 0.25], [0.28, -0.25, 0.25], [0.18, -0.25, 0.25], [0.28, -0.25, 0.25], [0.28, -0.25, 0.25]],
    rifle:  [[-0.1, 1.05, 0.3, 0.75, 0.1, 0], [-0.15, 1.4, 0.4, 0, 0.05, 0], [-0.15, 1.4, 0.4, 0, 0.05, 0],
             [-0.15, 1.43, 0.33, -0.16, 0.05, 0], [-0.15, 1.4, 0.4, 0, 0.05, 0], [-0.15, 1.4, 0.4, 0, 0.05, 0]],
    lHip:   [[-0.12, 0, 0.12], [-0.15, 0, 0.12], [-0.15, 0, 0.12], [-0.15, 0, 0.12], [-0.15, 0, 0.12], [-0.15, 0, 0.12]],
    lKnee:  [[0.2, 0, 0], [0.25, 0, 0], [0.25, 0, 0], [0.25, 0, 0], [0.25, 0, 0], [0.25, 0, 0]],
    rHip:   [[0.1, 0, -0.12], [0.12, 0, -0.14], [0.12, 0, -0.14], [0.12, 0, -0.14], [0.12, 0, -0.14], [0.12, 0, -0.14]],
    rKnee:  [[0.18, 0, 0], [0.2, 0, 0], [0.2, 0, 0], [0.2, 0, 0], [0.2, 0, 0], [0.2, 0, 0]],
  };

  function makeSniper(mat) {
    const F = buildFigure(mat);
    const rifle = buildRifle(mat);
    F.fig.add(rifle);
    const tmp = [];
    const W = (v) => F.fig.localToWorld(v.clone());
    const poleR = new THREE.Vector3(-0.7, 1.1, 0.1), poleL = new THREE.Vector3(0.45, 0.8, 0.3);
    function rifleAt(t) {
      const v = sampleKeys(SNIPE.t, SNIPE.rifle, t, tmp);
      rifle.position.set(v[0], v[1], v[2]);
      rifle.rotation.set(v[3], v[4], v[5]);
      rifle.updateMatrixWorld(true);
    }
    function pose(t) {
      applyChannels(F, SNIPE, t, tmp);
      F.fig.updateMatrixWorld(true);
      rifleAt(t);
      const s = F.fig.scale.x;
      const grip = rifle.localToWorld(rifle.userData.grip.clone());
      const support = rifle.localToWorld(rifle.userData.support.clone());
      ik2(F.J.rShoulder, F.J.rElbow, grip, W(poleR), F.len.upper * s, F.len.fore * s);
      ik2(F.J.lShoulder, F.J.lElbow, support, W(poleL), F.len.upper * s, F.len.fore * s);
      flatFeet(F);
    }
    function contactLocal(t) {
      F.fig.updateMatrixWorld(true);
      rifleAt(t);
      return F.fig.worldToLocal(rifle.localToWorld(rifle.userData.muzzle.clone()));
    }
    return { F, pose, contactLocal, props: [rifle] };
  }

  /* ── Section moments ────────────────────────────────────────────
     Each one delivers the section's item into its inspect frame.
     ctx: rest (slot centre, world), size (item radius), hw/hh (stage
     half extents).                                                  */
  const seg = (t, a, b) => clamp01((t - a) / (b - a));
  const lerp = (a, b, t) => a + (b - a) * t;
  const easeInOut = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const easeOutQuad = (t) => 1 - (1 - t) * (1 - t);
  const easeOutExpo = (t) => (t >= 1 ? 1 : 1 - Math.pow(2, -10 * t));
  const easeOutBounce = (t) => {
    const n = 7.5625, d = 2.75;
    if (t < 1 / d) return n * t * t;
    if (t < 2 / d) return n * (t -= 1.5 / d) * t + 0.75;
    if (t < 2.5 / d) return n * (t -= 2.25 / d) * t + 0.9375;
    return n * (t -= 2.625 / d) * t + 0.984375;
  };
  const bezier = (out, a, b, c, t) => out.set(
    (1 - t) * (1 - t) * a.x + 2 * (1 - t) * t * b.x + t * t * c.x,
    (1 - t) * (1 - t) * a.y + 2 * (1 - t) * t * b.y + t * t * c.y,
    (1 - t) * (1 - t) * a.z + 2 * (1 - t) * t * b.z + t * t * c.z,
  );
  const settle = (u) => 1 + Math.sin(u * Math.PI) * 0.09 * (1 - u);

  // Screen-plane helpers: (x, y) as seen at z = 0, pushed to depth z
  const atDepth = (out, x, y, z, camZ) => out.set((x * (camZ - z)) / camZ, (y * (camZ - z)) / camZ, z);
  const screenAt = (p, camZ) => new THREE.Vector3((p.x * camZ) / (camZ - p.z), (p.y * camZ) / (camZ - p.z), 0);
  const easeInQuad = (t) => t * t;

  // Head-on: from the contact point the object rushes at the viewer, then drops into its frame
  function headOn(c, from, out, u, { split = 0.55, nearZ = 5, lift = 0.38, rush = (v) => v } = {}) {
    const fs = screenAt(from, c.camZ);
    const near = atDepth(new THREE.Vector3(), lerp(fs.x, c.rest.x, 0.62), c.rest.y + c.hh * lift, nearZ, c.camZ);
    if (u < split) {
      out.lerpVectors(from, near, rush(u / split));
    } else {
      const v = (u - split) / (1 - split);
      const e = easeOutCubic(v);
      out.set(lerp(near.x, c.rest.x, e), lerp(near.y, c.rest.y, easeInQuad(v)), lerp(near.z, 0, e));
    }
  }

  // The athlete acts, the object leaves their world at the contact point and comes at you
  function athleteMoment(scene, cfg) {
    const mats = silhouetteMaterials(cfg.rim, cfg.mode);
    const A = cfg.make(mats.solid);
    addGlow(A.F.fig, mats.glow);
    const sparks = buildSparks(cfg.spark, 10);
    scene.add(A.F.fig, sparks);
    const extras = cfg.extras ? cfg.extras(scene) : null;
    const contact = new THREE.Vector3();
    let contactL = null;
    const DIM = 0.55;
    return {
      duration: cfg.duration,
      arrive: cfg.tArrive,
      figure: A.F.fig,
      stageRect: mats.u.uRect,
      crossfade: cfg.crossfade,
      reset() { contactL = null; sparks.visible = false; extras?.reset(); },
      // Not playing: the opening pose before the moment, the held pose (dimmed) afterwards
      stand(c, after) {
        placeFigure(A.F.fig, c, cfg.place);
        A.pose(after ? cfg.holdT : 0);
        mats.u.uIntensity.value = after ? DIM : 1;
      },
      apply(t, c, holder, pivot, dt, obj) {
        const scale = placeFigure(A.F.fig, c, cfg.place);
        if (!contactL) contactL = A.contactLocal(cfg.tContact);
        A.pose(t);
        mats.u.uIntensity.value = cfg.crossfade
          ? 1 - seg(t, cfg.duration - 0.5, cfg.duration)
          : lerp(1, DIM, seg(t, cfg.tArrive + 0.2, cfg.duration));
        contact.copy(contactL);
        A.F.fig.localToWorld(contact);
        const rBall = cfg.ballR * scale;
        let phase = 2, u = 1;
        if (t < cfg.tContact) {
          phase = 0;
          u = seg(t, 0, cfg.tContact);
          if (cfg.approach) cfg.approach(c, A, contact, holder.position, u);
          holder.scale.setScalar(cfg.approach ? rBall : 1e-4);
        } else if (t < cfg.tArrive) {
          phase = 1;
          u = seg(t, cfg.tContact, cfg.tArrive);
          cfg.flight(c, A, contact, holder.position, u);
          holder.scale.setScalar(lerp(rBall, c.size, easeOutCubic(Math.min(1, u * 1.6))));
        } else {
          holder.position.copy(c.rest);
          holder.scale.setScalar(c.size * settle(seg(t, cfg.tArrive, cfg.tArrive + 0.45)));
        }
        cfg.spin(pivot, dt, phase, u, holder, obj, c);
        extras?.update(t, c, holder, contact, phase, u, rBall);
        sparks.position.copy(contact);
        const depthK = (c.camZ - contact.z) / c.camZ;
        animateSparks(sparks, seg(t, cfg.tContact, cfg.tContact + 0.4), c.size * depthK * (cfg.sparkK || 0.75));
      },
    };
  }

  const MOMENTS = {
    // A sniper fires; the round comes at you in bullet time and settles into the frame
    round(scene) {
      const tipRest = new THREE.Vector3(), dir = new THREE.Vector3(), qFly = new THREE.Quaternion(), qRest = new THREE.Quaternion(), qRoll = new THREE.Quaternion();
      let roll = 0;
      return athleteMoment(scene, {
        mode: 'tactical', make: makeSniper, rim: 0xf2b544, spark: 0xffe2a0, sparkK: 1.0,
        place: { anchorX: -0.2, z: -20, yaw: 0.55, extent: 1.95, fill: 1.4, groundK: 0.55 },
        tContact: 0.74, tArrive: 1.75, holdT: 1.2, duration: 2.6, ballR: 0.045,
        flight(c, A, from, out, u) {
          headOn(c, from, out, u, { split: 0.3, nearZ: 6, lift: 0.3 });
        },
        spin(pivot, dt, phase, u, holder, obj, c) {
          if (phase !== 1) { if (phase === 2) pivot.quaternion.slerp(qRest, Math.min(1, dt * 6)); return; }
          // tip-first toward the viewer while fast, then turn to the display tilt as it slows
          tipRest.set(0, 1, 0).applyQuaternion(obj.quaternion);
          dir.set(0, 0, c.camZ).sub(holder.position).normalize();
          qFly.setFromUnitVectors(tipRest, dir);
          roll += (u < 0.3 ? 40 : 8 * (1 - u)) * dt;
          qRoll.setFromAxisAngle(dir, roll);
          qFly.premultiply(qRoll);
          pivot.quaternion.slerpQuaternions(qFly, qRest, easeInOut(seg(u, 0.45, 1)));
        },
        extras(scene) {
          const trail = buildTrail([0.98, 0.74, 0.3]);
          const reticle = buildReticle(0xf2b544);
          scene.add(trail, reticle);
          const a = new THREE.Vector3(), b = new THREE.Vector3(), mid = new THREE.Vector3();
          return {
            reset() { trail.visible = false; reticle.visible = false; roll = 0; },
            update(t, c, holder, from, phase, u, rBall) {
              // streak from the muzzle to the round while it is fast
              const tu = phase === 1 ? seg(u, 0.22, 0.5) : (phase === 2 ? 1 : 0);
              trail.visible = phase === 1 && tu < 1;
              if (trail.visible) {
                a.copy(screenAt(from, c.camZ)); b.copy(screenAt(holder.position, c.camZ));
                mid.addVectors(a, b).multiplyScalar(0.5);
                trail.position.set(mid.x, mid.y, 0.5);
                trail.scale.set(Math.max(0.001, a.distanceTo(b)), c.size * 0.22, 1);
                trail.rotation.z = Math.atan2(b.y - a.y, b.x - a.x);
                trail.material.uniforms.uOpacity.value = 0.9 * (1 - tu);
              }
              const ru = phase >= 1 ? seg(t, 1.25, 2.05) : 0;
              reticle.visible = ru > 0 && ru < 1;
              reticle.position.set(c.rest.x, c.rest.y, 0.3);
              reticle.scale.setScalar(c.size * lerp(2.5, 1.35, easeOutQuad(Math.min(1, ru * 1.6))));
              reticle.rotation.z = -ru * 1.4;
              reticle.userData.mat.opacity = Math.sin(ru * Math.PI) * 0.95;
            },
          };
        },
      });
    },

    // From the bowler's end: a short ball, pulled off the chest, comes at you
    cricket(scene) {
      return athleteMoment(scene, {
        mode: 'cricket', make: makeBatsman, rim: 0xff5468, spark: 0xfff1d6,
        place: { anchorX: 0.12, z: -20, yaw: -1.27, extent: 2.35, fill: 1.5, groundK: 0.5 },
        tContact: 0.55, tArrive: 1.5, holdT: 1.3, duration: 2.6, ballR: 0.036,
        approach(c, A, contact, out, u) {
          const start = atDepth(new THREE.Vector3(), c.hw * 0.1, c.hh * 0.5, 7, c.camZ);
          const bounce = A.F.fig.localToWorld(new THREE.Vector3(3.4, 0.03, 0.5));
          if (u < 0.6) out.lerpVectors(start, bounce, u / 0.6);
          else out.lerpVectors(bounce, contact, (u - 0.6) / 0.4);
        },
        flight(c, A, from, out, u) { headOn(c, from, out, u); },
        spin(pivot, dt, phase, u) {
          if (phase === 0) pivot.rotateOnWorldAxis(AXIS_X, -10 * dt);
          else if (phase === 1) pivot.rotateOnWorldAxis(AXIS_X, -(1 - u) * 18 * dt);
        },
      });
    },

    // Goal-camera view: back to us, the striker meets the cross with a bicycle kick over his head
    football(scene) {
      return athleteMoment(scene, {
        mode: 'football', make: makeStriker, rim: 0x2fd3a8, spark: 0xd9fff3,
        place: { anchorX: -0.1, z: -20, yaw: -2.39, extent: 2.55, fill: 1.25, groundK: 0.33 },
        tContact: 0.46, tArrive: 1.45, holdT: 0.46, crossfade: true, duration: 2.6, ballR: 0.11,
        approach(c, A, contact, out, u) {
          const start = A.F.fig.localToWorld(new THREE.Vector3(-0.6, 3.2, 6.5));
          const ctl = A.F.fig.localToWorld(new THREE.Vector3(-0.3, 4.3, 3));
          bezier(out, start, ctl, contact, u);
        },
        flight(c, A, from, out, u) { headOn(c, from, out, u, { lift: 0.42 }); },
        spin(pivot, dt, phase, u) {
          if (phase === 0) pivot.rotateOnWorldAxis(AXIS_Z, 4 * dt);
          else if (phase === 1) pivot.rotateOnWorldAxis(AXIS_X, (1 - u) * 20 * dt);
        },
      });
    },

    // A jump smash: the shuttle drops from a high clear, is struck at full stretch and
    // comes down at you cork first, turns over and settles into the frame
    shuttle(scene) {
      const prev = new THREE.Vector3(), vel = new THREE.Vector3(), cork = new THREE.Vector3();
      const qFly = new THREE.Quaternion(), qRest = new THREE.Quaternion(), qRoll = new THREE.Quaternion();
      let tracking = false, roll = 0;
      return athleteMoment(scene, {
        mode: 'badminton', make: makeShuttler, rim: 0xf38bd0, spark: 0xffe3f4, sparkK: 0.9,
        place: { anchorX: -0.06, z: -20, yaw: 0.55, extent: 3.1, fill: 1.24, groundK: 0.24 },
        tContact: 0.6, tArrive: 1.45, holdT: 1.5, duration: 2.6, ballR: 0.045,
        approach(c, A, contact, out, u) {
          const start = A.F.fig.localToWorld(new THREE.Vector3(0.4, 5.0, -0.8));
          const ctl = A.F.fig.localToWorld(new THREE.Vector3(0.3, 4.2, -0.4));
          bezier(out, start, ctl, contact, u);
        },
        flight(c, A, from, out, u) {
          headOn(c, from, out, u, { split: 0.42, nearZ: 6, lift: 0.16, rush: easeOutQuad });
        },
        spin(pivot, dt, phase, u, holder, obj) {
          if (phase === 2) { tracking = false; pivot.quaternion.slerp(qRest, Math.min(1, dt * 6)); return; }
          // cork leads along the direction of travel; the turnover after the hit is quick, not instant
          vel.subVectors(holder.position, prev);
          prev.copy(holder.position);
          if (!tracking || vel.lengthSq() < 1e-10) { tracking = true; return; }
          vel.normalize();
          cork.set(0, -1, 0).applyQuaternion(obj.quaternion);
          qFly.setFromUnitVectors(cork, vel);
          roll += (phase === 0 ? 5 : 24 * (1 - u)) * dt;
          qRoll.setFromAxisAngle(vel, roll);
          qFly.premultiply(qRoll);
          pivot.quaternion.slerp(qFly, 1 - Math.exp(-dt * (phase === 0 ? 30 : 16)));
          if (phase === 1) pivot.quaternion.slerp(qRest, easeInOut(seg(u, 0.55, 1)));
        },
        extras(scene) {
          const trail = buildTrail([0.95, 0.55, 0.82]);
          scene.add(trail);
          const a = new THREE.Vector3(), b = new THREE.Vector3();
          return {
            reset() { trail.visible = false; tracking = false; roll = 0; },
            update(t, c, holder, from, phase, u) {
              const tu = phase === 1 ? seg(u, 0.1, 0.42) : 1;
              trail.visible = phase === 1 && tu < 1;
              if (!trail.visible) return;
              a.copy(screenAt(from, c.camZ));
              b.copy(screenAt(holder.position, c.camZ));
              trail.position.set((a.x + b.x) / 2, (a.y + b.y) / 2, 0.5);
              trail.scale.set(Math.max(0.001, a.distanceTo(b)), c.size * 0.3, 1);
              trail.rotation.z = Math.atan2(b.y - a.y, b.x - a.x);
              trail.material.uniforms.uOpacity.value = 0.75 * (1 - tu);
            },
          };
        },
      });
    },

    // An underhand serve: the ball drops from the left hand, is struck below the waist,
    // loops over, bounces once and kicks up into the frame
    pickleball(scene) {
      const T_DROP = 0.24, T_HIT = 0.5;
      let dropFrom = null;
      const bounce = new THREE.Vector3(), peak = new THREE.Vector3();
      return athleteMoment(scene, {
        mode: 'pickleball', make: makeServer, rim: 0xd7f24a, spark: 0xf4ffc2,
        place: { anchorX: 0.0, z: -20, yaw: 0.75, extent: 2.45 },
        tContact: T_HIT, tArrive: 1.6, holdT: 1.2, duration: 2.6, ballR: 0.037,
        approach(c, A, contact, out, u) {
          const t = u * T_HIT;
          if (t < T_DROP || !dropFrom) {
            dropFrom = A.ballInHand(dropFrom || new THREE.Vector3());
            if (t < T_DROP) { out.copy(dropFrom); return; }
          }
          const s = seg(t, T_DROP, T_HIT);
          out.lerpVectors(dropFrom, contact, s * s);
        },
        flight(c, A, from, out, u) {
          const fs = screenAt(from, c.camZ);
          atDepth(bounce, lerp(fs.x, c.rest.x, 0.5), c.rest.y - c.hh * 0.45, 1, c.camZ);
          atDepth(peak, lerp(fs.x, c.rest.x, 0.2), Math.max(fs.y, c.rest.y) + c.hh * 0.8, -8, c.camZ);
          if (u < 0.38) bezier(out, from, peak, bounce, u / 0.38);
          else headOn(c, bounce, out, (u - 0.38) / 0.62, { split: 0.5, lift: 0.38 });
        },
        spin(pivot, dt, phase, u) {
          if (phase < 2) pivot.rotateOnWorldAxis(AXIS_X, (phase === 0 ? 2 : (1 - u) * 12) * dt);
        },
        extras() {
          return { reset() { dropFrom = null; }, update() {} };
        },
      });
    },

    // O then X drop into the frame and bounce
    xo() {
      return {
        duration: 1.75,
        arrive: 1.0,
        reset() {},
        apply(t, c, holder, pivot, dt, obj) {
          holder.position.copy(c.rest);
          holder.scale.setScalar(c.size);
          obj.children.forEach((m, i) => {
            const u = seg(t, 0.05 + i * 0.22, 0.9 + i * 0.22);
            m.position.y = m.userData.baseY + (1 - easeOutBounce(u)) * 4.4;
            m.rotation.z += (1 - u) * 9 * dt;
          });
        },
      };
    },
  };

  /* ── Section view: a full-width stage behind each mode header ──
     Three states. Waiting: the athlete's opening pose, a picture. Playing: the moment, drawn
     on the whole stage. At rest: the picture again, and only the object in its case moves. */
  function sectionView(section) {
    const slot = section.querySelector('[data-gl-item]');
    const stage = section.querySelector('.mode-stage');
    const kind = slot && slot.dataset.glItem;
    if (!slot || !stage || !BUILD[kind]) return null;

    const scene = new THREE.Scene();
    const fov = 22, camZ = 14;
    const camera = new THREE.PerspectiveCamera(fov, 1, 0.1, 140);
    camera.position.set(0, 0, camZ);
    const tanHalf = Math.tan(THREE.MathUtils.degToRad(fov / 2));

    const holder = new THREE.Group();
    const pivot = new THREE.Group();
    holder.add(pivot);
    scene.add(holder);
    let obj = null, moment = null;

    const ctx = { rest: new THREE.Vector3(), size: 1, hw: 1, hh: 1, camZ };
    const autoSpin = reduceMotion ? 0 : 0.45;
    const vel = { yaw: autoSpin, pitch: 0 };
    const around = { left: 0, top: 0, right: 0, bottom: 0 }; // the case, in the window
    let dragging = false, moved = 0, lastX = 0, lastY = 0, lastT = 0;
    let hover = 0, hoverTarget = 0;
    let started = false, eventT = -1, arrived = false;

    // Where things are on the stage right now
    function measure(rect) {
      const a = rect.width / rect.height;
      if (Math.abs(a - camera.aspect) > 1e-3) {
        camera.aspect = a;
        camera.updateProjectionMatrix();
      }
      const hh = tanHalf * camZ, wpp = (2 * hh) / rect.height;
      const s = slot.getBoundingClientRect();
      const cx = rect.left + rect.width / 2, cy = rect.top + rect.height / 2;
      ctx.rest.set((s.left + s.width / 2 - cx) * wpp, -(s.top + s.height / 2 - cy) * wpp, 0);
      ctx.size = (s.height / 2 / 1.346) * wpp;
      ctx.hh = hh;
      ctx.hw = hh * camera.aspect;
      return s;
    }

    function play() {
      if (!moment || reduceMotion) return;
      moment.reset();
      eventT = 0;
      arrived = false;
      started = true;
      view.busy = true;
      if (moment.figure) scene.add(moment.figure);
    }
    function flash() {
      slot.classList.remove('is-hit');
      void slot.offsetWidth;
      slot.classList.add('is-hit');
    }

    const down = (e) => {
      stir();
      dragging = true;
      moved = 0;
      lastX = e.clientX; lastY = e.clientY; lastT = performance.now();
      slot.classList.add('is-dragging');
      slot.setPointerCapture?.(e.pointerId);
    };
    const move = (e) => {
      if (!dragging) return;
      stir();
      const now = performance.now();
      const dx = e.clientX - lastX, dy = e.clientY - lastY;
      moved += Math.abs(dx) + Math.abs(dy);
      if (eventT >= 0) { lastX = e.clientX; lastY = e.clientY; return; }
      const dts = Math.max(0.008, (now - lastT) / 1000);
      const yaw = dx * 0.012, pitch = e.pointerType === 'touch' ? 0 : dy * 0.012;
      pivot.rotateOnWorldAxis(AXIS_Y, yaw);
      pivot.rotateOnWorldAxis(AXIS_X, pitch);
      vel.yaw = damp(vel.yaw, yaw / dts, 18, dts);
      vel.pitch = damp(vel.pitch, pitch / dts, 18, dts);
      lastX = e.clientX; lastY = e.clientY; lastT = now;
    };
    const end = (replay) => {
      if (dragging && replay && moved < 6 && eventT < 0) play(); // a tap replays the moment
      dragging = false;
      slot.classList.remove('is-dragging');
    };
    const up = () => end(true);
    const cancel = () => end(false);
    const enter = () => { hoverTarget = 1; stir(); };
    const leave = () => { hoverTarget = 0; end(false); stir(); };
    slot.addEventListener('pointerdown', down);
    slot.addEventListener('pointermove', move);
    slot.addEventListener('pointerup', up);
    slot.addEventListener('pointercancel', cancel);
    slot.addEventListener('pointerenter', enter);
    slot.addEventListener('pointerleave', leave);

    const view = {
      el: stage,
      scene,
      camera,
      inView: false,
      ready: false,
      busy: false,   // the whole stage is moving
      still: null,   // the athlete's picture

      build() {
        addLights(scene, kind === 'round' ? 1.3 : 0.85, section.dataset.mode);
        obj = BUILD[kind]();
        pivot.add(obj);
        moment = MOMENTS[kind](scene);
        started = reduceMotion;
        if (moment.figure) view.still = stillFor(stage);
      },
      get figure() { return moment && moment.figure; },
      get stageRect() { return moment && moment.stageRect; },
      get crossfade() { return moment && moment.crossfade; },
      get after() { return started; },
      // Everything but the athlete steps aside while their picture is taken
      strike(rect) { measure(rect); moment.stand(ctx, started); scene.add(moment.figure); holder.visible = false; },
      relax() { moment.figure.removeFromParent(); holder.visible = true; },

      // Moves on by one frame. Returns the part of the window that has to be drawn, if any.
      update(dt, t, rect) {
        const s = measure(rect);
        if (obj.userData.bump) obj.userData.bump.value = 0.011 * ctx.size;

        if (!started && s.top < window.innerHeight * 0.78 && s.bottom > 0) play();

        if (eventT >= 0) {
          eventT += dt;
          moment.apply(eventT, ctx, holder, pivot, dt, obj);
          if (!arrived && eventT >= moment.arrive) { arrived = true; flash(); }
          if (eventT >= moment.duration) {
            eventT = -1;
            moment.reset();
            vel.yaw = autoSpin;
            view.ending = true;
          }
          return rect;
        }
        if (!started) return null;

        holder.position.copy(ctx.rest);
        hover = damp(hover, hoverTarget, 8, dt);
        holder.scale.setScalar(ctx.size * (1 + hover * 0.06));
        if (!dragging) {
          vel.yaw = damp(vel.yaw, autoSpin, 1.6, dt);
          vel.pitch = damp(vel.pitch, 0, 2.2, dt);
          pivot.rotateOnWorldAxis(AXIS_Y, vel.yaw * dt);
          pivot.rotateOnWorldAxis(AXIS_X, vel.pitch * dt);
        }
        if (kind === 'xo' && !reduceMotion) {
          obj.children.forEach((m) => {
            m.rotation.x += m.userData.spin.x * dt;
            m.rotation.y += m.userData.spin.y * dt;
            m.rotation.z += m.userData.spin.z * dt;
          });
        }
        // Its size on the page, not the one it has mid-bounce, so the canvas doesn't change size with it
        const reach = slot.offsetWidth * 0.62, x = s.left + s.width / 2, y = s.top + s.height / 2;
        around.left = x - reach; around.right = x + reach;
        around.top = y - reach; around.bottom = y + reach;
        return around;
      },
      dispose() {
        slot.removeEventListener('pointerdown', down);
        slot.removeEventListener('pointermove', move);
        slot.removeEventListener('pointerup', up);
        slot.removeEventListener('pointercancel', cancel);
        slot.removeEventListener('pointerenter', enter);
        slot.removeEventListener('pointerleave', leave);
      },
    };
    return view;
  }

  /* ── Views ──────────────────────────────────────────────────── */
  const views = [];
  const heroEl = document.querySelector('[data-gl-view="hero"]');
  if (heroEl) views.push(heroView(heroEl));
  document.querySelectorAll('section.mode').forEach((section) => {
    const v = sectionView(section);
    if (v) views.push(v);
  });

  const byEl = new Map(views.map((v) => [v.el, v]));
  const io = new IntersectionObserver((entries) => {
    entries.forEach((e) => {
      const v = byEl.get(e.target);
      if (v) v.inView = e.isIntersecting;
    });
  }, { rootMargin: '120px 0px' });
  views.forEach((v) => io.observe(v.el));

  /* ── The canvas ─────────────────────────────────────────────────
     It covers one part of the window and lives in <main>, so from there the page
     carries it. All its edges sit on whole canvas pixels, counted from the corner
     of <main>: an object keeps its place on the page whatever size the canvas is. */
  const home = document.getElementById('main');
  const wallEl = document.querySelector('.wallpaper');
  let wallW = 0, wallH = 0;
  let boxY = 0, left = 0, bottom = 0; // its top edge on the page (canvas px); its corner in the window (CSS px)
  let shown = false, transform = '';

  const sizeUp = () => {
    wallW = wallEl.clientWidth;
    wallH = wallEl.clientHeight;
    buffer.value.set(wallW * PR, wallH * PR);
  };
  const wallSize = new ResizeObserver(sizeUp);
  wallSize.observe(wallEl);
  sizeUp();

  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
  const setSize = (w, h) => renderer.setSize((w + 0.01) / PR, (h + 0.01) / PR, false); // three rounds down

  // keep: something is in full swing, so the canvas may grow for it but not shrink
  function cover(area, keep) {
    const page = home.getBoundingClientRect();
    const l = Math.max(area.left, 0), r = Math.min(area.right, wallW);
    // Under a finger the page moves before the next frame is drawn: have some spare above and below
    const most = wallH * (coarse ? 1.42 : 1);
    let w = Math.ceil((r - l) * PR) + 2, h = Math.ceil(Math.min(area.bottom - area.top, most) * PR) + 2;
    if (keep) { w = Math.max(w, canvas.width); h = Math.max(h, canvas.height); }
    if (w !== canvas.width || h !== canvas.height) setSize(w, h);

    const px = (y) => (y - page.top) * PR;
    const x = Math.floor((l - page.left) * PR);
    const top = Math.floor(px(area.top)), end = Math.ceil(px(area.bottom));
    if (end - top <= h) boxY = top;
    else { // more than it can hold: stay with the part in the window, and move no more often than needed
      const from = Math.floor(px(Math.max(area.top, 0))), to = Math.ceil(px(Math.min(area.bottom, wallH)));
      if (boxY > from || boxY + h < to) boxY = clamp(Math.round((from + to - h) / 2), top, end - h);
    }
    boxY = Math.min(boxY, Math.floor(page.height * PR) - h); // never makes the page longer

    left = page.left + x / PR;
    bottom = page.top + (boxY + h) / PR;
    origin.value.set(left * PR, (wallH - bottom) * PR);
    const next = `width:${w / PR}px;height:${h / PR}px;transform:translate3d(${x / PR}px,${boxY / PR}px,0);visibility:visible`;
    if (next !== transform) canvas.style.cssText = transform = next;
    shown = true;
  }
  function uncover() {
    if (shown) canvas.style.visibility = 'hidden';
    shown = false;
    transform = '';
  }

  /* ── Pictures of athletes standing still ────────────────────────
     Drawn once by the same scene, at the same resolution, and left to the page, which
     scrolls them for nothing. Cut to the part of the stage the athlete takes up.     */
  function stillFor(stage) {
    const el = document.createElement('canvas');
    el.className = 'mode-still';
    stage.append(el);
    return { el, after: null, w: 0, h: 0, shown: false };
  }

  const bounds = new THREE.Box3(), corner = new THREE.Vector3();
  function drawStill(v, r) {
    const page = home.getBoundingClientRect();
    const W = Math.round(r.width * PR), H = Math.round(r.height * PR);
    v.strike(r);
    v.camera.updateMatrixWorld();
    bounds.setFromObject(v.figure).expandByScalar(0.09 * v.figure.scale.x); // room for the glow
    let x0 = W, x1 = 0, y0 = H, y1 = 0;
    for (let i = 0; i < 8; i++) {
      corner.set(i & 1 ? bounds.max.x : bounds.min.x, i & 2 ? bounds.max.y : bounds.min.y, i & 4 ? bounds.max.z : bounds.min.z).project(v.camera);
      const x = (corner.x * 0.5 + 0.5) * W, y = (corner.y * 0.5 + 0.5) * H;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    x0 = clamp(Math.floor(x0), 0, W); x1 = clamp(Math.ceil(x1), 0, W);
    y0 = clamp(Math.floor(y0), 0, H); y1 = clamp(Math.ceil(y1), 0, H);
    const w = Math.max(1, x1 - x0), h = Math.max(1, y1 - y0);

    if (canvas.width < w || canvas.height < h) setSize(Math.max(w, canvas.width), Math.max(h, canvas.height));
    renderer.setScissorTest(true);
    renderer.setViewport(-x0 / PR, -y0 / PR, r.width, r.height);
    renderer.setScissor(0, 0, w / PR, h / PR);
    renderer.clear();
    v.stageRect.value.set(-x0, -y0, r.width * PR, r.height * PR);
    renderer.render(v.scene, v.camera);
    v.relax();

    const { el } = v.still;
    el.width = w;
    el.height = h;
    el.getContext('2d').drawImage(canvas, 0, canvas.height - h, w, h, 0, 0, w, h);
    // On the same pixels the live canvas would use
    const x = page.left + (Math.round((r.left - page.left) * PR) + x0) / PR - r.left;
    const y = page.top - (Math.round((page.top - r.bottom) * PR) + y1) / PR - r.top;
    el.style.cssText = `width:${w / PR}px;height:${h / PR}px;left:${x}px;top:${y}px`;
    Object.assign(v.still, { after: v.after, w: r.width, h: r.height, shown: true });
  }

  /* ── Render loop ────────────────────────────────────────────── */
  let last = performance.now();
  let elapsed = 0;
  let lost = false, gone = false;
  let awake = 0, drawn = ''; // reduced motion only
  const live = [], soon = [];
  const area = { left: 0, top: 0, right: 0, bottom: 0 };
  function stir() { awake = performance.now() + 1000; }

  // Reduced motion: nothing moves by itself, so there is nothing to draw until something changes
  function unchanged(now) {
    const u = wall.uniforms;
    const mark = [window.scrollY, wallW, wallH, home.offsetHeight, views.filter((v) => v.ready && v.inView).length, u.uWDim.value, ...u.uWDeep.value, ...u.uWA.value].join();
    const same = mark === drawn && now > awake;
    drawn = mark;
    return same;
  }

  function frame() {
    const now = performance.now();
    const dt = Math.min(0.05, (now - last) / 1000);
    last = now;
    if (lost || document.hidden) return;
    elapsed += dt;
    if (reduceMotion && !soon.length && unchanged(now)) return;

    // Whoever is up next has their picture taken before they are on screen
    const next = soon.shift();
    if (next && !next.busy && next.still.after === null) drawStill(next, next.el.getBoundingClientRect());

    live.length = 0;
    let keep = false;
    area.left = area.top = Infinity;
    area.right = area.bottom = -Infinity;
    for (const v of views) {
      if (!v.inView || !v.ready) continue;
      const r = v.el.getBoundingClientRect();
      if (r.bottom <= 0 || r.top >= wallH || r.width < 2 || r.height < 2) continue;
      const need = v.update(dt, elapsed, r);

      const { still } = v;
      if (still && v.busy) {
        if (still.shown) { still.el.style.visibility = 'hidden'; still.shown = false; }
      } else if (still) {
        if (still.after !== v.after || still.w !== r.width || still.h !== r.height) drawStill(v, r);
        else if (!still.shown) { still.el.style.visibility = ''; still.shown = true; }
      }
      if (!need || need.bottom <= 0 || need.top >= wallH) continue;
      live.push({ v, r, need });
      keep = keep || v.busy;
      area.left = Math.min(area.left, need.left); area.right = Math.max(area.right, need.right);
      area.top = Math.min(area.top, need.top); area.bottom = Math.max(area.bottom, need.bottom);
    }
    if (!live.length) { uncover(); return; }

    cover(area, keep);
    renderer.setScissorTest(false);
    renderer.clear();
    renderer.setScissorTest(true);
    for (const { v, r, need } of live) {
      renderer.setViewport(r.left - left, bottom - r.bottom, r.width, r.height);
      renderer.setScissor(need.left - left, bottom - need.bottom, need.right - need.left, need.bottom - need.top);
      if (v.stageRect) v.stageRect.value.set((r.left - left) * PR, (bottom - r.bottom) * PR, r.width * PR, r.height * PR);
      renderer.render(v.scene, v.camera);
      if (v.ending) rest(v);
    }
  }

  // The moment is over: from the next frame on, the picture stands in for the athlete
  function rest(v) {
    v.ending = v.busy = false;
    v.figure?.removeFromParent();
    if (v.crossfade) v.still.el.animate([{ opacity: 0 }, { opacity: 1 }], 800);
  }

  // Run after Lenis on the same GSAP tick so the canvas never lags the page
  const useTicker = typeof window.gsap !== 'undefined';
  let rafId = 0;
  if (useTicker) {
    gsap.ticker.add(frame);
  } else {
    const loop = () => { frame(); rafId = requestAnimationFrame(loop); };
    rafId = requestAnimationFrame(loop);
  }

  document.addEventListener('visibilitychange', () => { last = performance.now(); });

  /* ── Ahead of the reader ────────────────────────────────────────
     First the title. Then, once its entrance is over or the reader sets off, each section in
     turn, nearest first: built, its shaders compiled in the background, and everything in it
     shown to the driver once. All in the gaps between frames, one small piece at a time.  */
  let scrolled = -1e4;
  const onScroll = () => { scrolled = performance.now(); };
  window.addEventListener('scroll', onScroll, { passive: true });
  const pause = (ms) => new Promise((done) => setTimeout(done, ms));
  const gap = () => new Promise((done) => {
    if (window.requestIdleCallback) requestIdleCallback(done, { timeout: 160 });
    else setTimeout(done, 24);
  });
  const screensAway = (v) => {
    const r = v.el.getBoundingClientRect();
    return Math.max(0, r.top - wallH, -r.bottom) / wallH;
  };

  // Draws one mesh into a single pixel nobody sees. A driver finishes a shader the first time it
  // is used; this is where that wait belongs, not halfway through a scroll.
  function rehearse(v, mesh) {
    const hidden = [];
    for (let o = mesh; o; o = o.parent) if (!o.visible) { o.visible = true; hidden.push(o); }
    mesh.frustumCulled = false;
    mesh.layers.set(REHEARSAL);
    v.camera.layers.set(REHEARSAL);
    renderer.setScissorTest(true);
    renderer.setViewport(0, 0, 1, 1);
    renderer.setScissor(0, 0, 1, 1);
    renderer.render(v.scene, v.camera);
    v.camera.layers.set(0);
    mesh.layers.set(0);
    mesh.frustumCulled = true;
    hidden.forEach((o) => { o.visible = false; });
  }

  async function prepare() {
    const todo = views.slice();
    if (heroEl) {
      const hero = todo.shift();
      await renderer.compileAsync(hero.scene, hero.camera);
      hero.ready = true;
      for (let t = 0; t < 2600 && scrolled < 0 && !root.classList.contains('intro-done') && !todo.some((v) => screensAway(v) === 0); t += 100) await pause(100);
    }
    await gap();
    if (!gone) await studio();
    while (todo.length && !gone && !lost) {
      todo.sort((a, b) => screensAway(a) - screensAway(b));
      // Mid-scroll, only what is about to be seen is worth a slice of the frame
      if (screensAway(todo[0]) > 1.5 && performance.now() - scrolled < 200) { await pause(150); continue; }
      const v = todo.shift();
      await gap();
      if (gone) return;
      v.build();
      await renderer.compileAsync(v.scene, v.camera);
      const looks = new Map();
      v.scene.traverse((o) => { if (o.isMesh && !looks.has(o.material)) looks.set(o.material, o); });
      for (const mesh of looks.values()) {
        await gap();
        if (gone || lost) return;
        rehearse(v, mesh);
      }
      v.ready = true;
      if (v.still) soon.push(v);
    }
  }
  prepare().catch((err) => console.warn('3D objects not ready:', err));

  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    lost = true;
    root.classList.add('no-webgl');
  });

  function dispose() {
    gone = true;
    window.removeEventListener('scroll', onScroll);
    wallSize.disconnect();
    if (useTicker) gsap.ticker.remove(frame); else cancelAnimationFrame(rafId);
    io.disconnect();
    views.forEach((v) => {
      v.dispose?.();
      v.scene.traverse((o) => { if (o.isLight) o.dispose?.(); });
    });
    disposables.forEach((d) => d.dispose());
    env?.dispose();
    renderer.dispose();
  }
  window.addEventListener('pagehide', (e) => { if (!e.persisted) dispose(); });

  root.classList.add('has-webgl');
}
