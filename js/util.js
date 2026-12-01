import * as THREE from "three";

export const V = (x, y, z) => new THREE.Vector3(x, y, z);
export const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const ease = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
export const eio = x => { x = clamp(x, 0, 1); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
export const eout = x => 1 - Math.pow(1 - clamp(x, 0, 1), 3);
export const expo = x => { x = clamp(x, 0, 1); return x >= 1 ? 1 : 1 - Math.pow(2, -10 * x); };
export function rnd(s) { const x = Math.sin(s * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x); }
export const lerp = (a, b, k) => a + (b - a) * k;

/* soft round sprite, shared */
let _dot = null;
export function dotTex() {
  if (_dot) return _dot;
  const c = document.createElement("canvas"); c.width = c.height = 64; const x = c.getContext("2d"), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, "rgba(255,255,255,1)"); g.addColorStop(.22, "rgba(255,255,255,.6)"); g.addColorStop(.5, "rgba(255,255,255,.14)"); g.addColorStop(1, "rgba(255,255,255,0)");
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); _dot = new THREE.CanvasTexture(c); return _dot;
}
export function glowSprite(color, opacity, size) {
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex(), color, transparent: true, opacity, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  s.scale.set(size, size, 1); return s;
}

/* Tube with a radius that varies along the curve. uv.x is the curve parameter (0..1 over the whole curve),
   so shaders can light up a travelling signal; uv.y wraps around the tube. */
export function frameTable(curve, n) {
  const f = curve.computeFrenetFrames(n, false);
  return { n, T: f.tangents, N: f.normals, B: f.binormals };
}
export function varTube(curve, ft, u0, u1, segs, radial, rfun) {
  const pos = [], nor = [], uv = [], idx = [], p = new THREE.Vector3();
  for (let i = 0; i <= segs; i++) {
    const s = i / segs, u = u0 + (u1 - u0) * s, k = Math.min(ft.n, Math.round(u * ft.n));
    curve.getPointAt(Math.min(1, Math.max(0, u)), p);
    const N = ft.N[k], B = ft.B[k], r = rfun(s, u);
    for (let j = 0; j <= radial; j++) {
      const a = j / radial * Math.PI * 2, c = Math.cos(a), sn = Math.sin(a);
      const nx = N.x * c + B.x * sn, ny = N.y * c + B.y * sn, nz = N.z * c + B.z * sn;
      pos.push(p.x + nx * r, p.y + ny * r, p.z + nz * r); nor.push(nx, ny, nz); uv.push(u, j / radial);
    }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) {
    const a = i * (radial + 1) + j, b = a + radial + 1; idx.push(a, a + 1, b, b, a + 1, b + 1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute("position", new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute("normal", new THREE.Float32BufferAttribute(nor, 3));
  g.setAttribute("uv", new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx); g.computeVertexNormals(); return g;
}

/* organic low-frequency displacement for membranes */
export function wobble(geo, amp, freq, seed) {
  const pa = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < pa.count; i++) {
    v.fromBufferAttribute(pa, i);
    const n = Math.sin(v.x * freq + seed) * Math.sin(v.y * freq * 1.3 + seed * 2) * Math.sin(v.z * freq * .9 + seed * 3)
      + .5 * Math.sin(v.x * freq * 2.1 + seed * 5) * Math.sin(v.z * freq * 1.7 + seed);
    v.multiplyScalar(1 + amp * n); pa.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals(); return geo;
}

/* Fresnel rim added to any lit material: membranes catch light at their silhouette like thin film. */
export function rim(m, color, str, pow) {
  m.userData.rimStr = { value: str };
  const col = new THREE.Color(color);
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    sh.uniforms.uRimC = { value: col }; sh.uniforms.uRimS = m.userData.rimStr;
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nuniform vec3 uRimC;uniform float uRimS;")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\ntotalEmissiveRadiance+=uRimC*uRimS*pow(1.0-abs(dot(normal,normalize(vViewPosition)))," + pow.toFixed(2) + ");");
  };
  const key = m.customProgramCacheKey ? m.customProgramCacheKey() : "";
  m.customProgramCacheKey = () => key + "rim" + pow;
  return m;
}

/* round points with size attenuation */
export function pointsMat(color, size, opacity, additive = true) {
  return new THREE.PointsMaterial({ map: dotTex(), color, size, sizeAttenuation: true, transparent: true, opacity, depthWrite: false, blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending, toneMapped: false });
}
