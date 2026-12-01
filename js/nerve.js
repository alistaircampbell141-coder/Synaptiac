/* Scenes 2 and 3: inside a sensory nerve, then the synapse where it hands the message on.
   Everything here is built in code: no free model of a chemical synapse was accurate enough to use. */
import * as THREE from "three";
import { mergeGeometries } from "three/addons/utils/BufferGeometryUtils.js";
import { V, clamp, smooth, ease, eio, eout, rnd, lerp, varTube, frameTable, wobble, rim, pointsMat, glowSprite, dotTex } from "./util.js";

const AMBER = new THREE.Color(0xffb357), AMBER_HOT = new THREE.Color(0xffe2b0);

/* travelling-signal glow for any material whose geometry carries the curve parameter in uv.x */
function signalMat(m, opts) {
  const U = { uAP: { value: -1 }, uAPi: { value: 0 }, uW: { value: opts.w }, uTrail: { value: opts.trail }, uCol: { value: new THREE.Color(opts.color || AMBER) } };
  m.userData.sig = U;
  const prev = m.onBeforeCompile;
  m.onBeforeCompile = (sh, r) => {
    if (prev) prev(sh, r);
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying float vSigU;varying float vSigV;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvSigU=uv.x;vSigV=uv.y;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying float vSigU;varying float vSigV;uniform float uAP;uniform float uAPi;uniform float uW;uniform float uTrail;uniform vec3 uCol;")
      .replace("#include <color_fragment>", "#include <color_fragment>\n" + (opts.lamellae ? "diffuseColor.rgb*=0.93+0.07*sin(vSigV*6.2832*3.0+vSigU*" + opts.lamellae.toFixed(1) + ");\n" : ""))
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n{float d=vSigU-uAP;float g=exp(-d*d/(uW*uW));float tr=d<0.0?exp(d/uTrail)*0.45:0.0;totalEmissiveRadiance+=uCol*uAPi*(g+tr);}");
  };
  const key = m.customProgramCacheKey ? m.customProgramCacheKey() : "";
  m.customProgramCacheKey = () => key + "sig" + (opts.lamellae || 0);
  return m;
}

function membrane(color, rimColor, opacity) {
  const outer = rim(new THREE.MeshPhysicalMaterial({ color, roughness: .28, clearcoat: 1, clearcoatRoughness: .18, transparent: true, opacity, depthWrite: false, side: THREE.FrontSide, sheen: .6, sheenColor: new THREE.Color(rimColor), sheenRoughness: .4 }), rimColor, .5, 2.6);
  const inner = new THREE.MeshStandardMaterial({ color: new THREE.Color(color).multiplyScalar(.45), roughness: .6, transparent: true, opacity: opacity * .55, depthWrite: false, side: THREE.BackSide });
  return [outer, inner];
}
function shell(geo, mats, pos, parent) {
  const a = new THREE.Mesh(geo, mats[1]), b = new THREE.Mesh(geo, mats[0]);
  a.renderOrder = 2; b.renderOrder = 3;
  if (pos) { a.position.copy(pos); b.position.copy(pos); }
  parent.add(a, b); return [a, b];
}
/* a receptor: five subunits in a ring around a pore, like a ligand-gated ion channel */
function receptorGeo() {
  const parts = [];
  for (let i = 0; i < 5; i++) {
    const a = i / 5 * Math.PI * 2, c = new THREE.CapsuleGeometry(.016, .07, 4, 10);
    c.translate(Math.cos(a) * .026, 0, Math.sin(a) * .026); parts.push(c);
  }
  const g = mergeGeometries(parts); g.rotateZ(Math.PI / 2); return g; /* axis along x */
}

/* ---------- the synapse itself (used by the film and by the homepage) ---------- */
export function buildSynapse(opts = {}) {
  const compact = !!opts.compact, lite = !!opts.lite;
  const g = new THREE.Group();
  const BC = V(-.15, 0, 0), SC = V(1.67, -.04, 0);
  const memPre = membrane(0x8ea3c2, 0xcfe0ff, .34), memPost = membrane(0xb28e9c, 0xffdbe6, .36);

  /* presynaptic bouton, flattened at the active zone */
  const bg = new THREE.SphereGeometry(1, lite ? 64 : 112, lite ? 48 : 80), bp = bg.attributes.position;
  for (let i = 0; i < bp.count; i++) { let x = bp.getX(i) * 1.15, y = bp.getY(i) * .95, z = bp.getZ(i) * .95; if (x > .82) x = .82 + (x - .82) * .3; bp.setXYZ(i, x, y, z); }
  wobble(bg, .025, 2.3, 1.7);
  shell(bg, memPre, BC, g);
  /* postsynaptic spine head, flattened toward the cleft */
  const sg = new THREE.SphereGeometry(.82, lite ? 64 : 112, lite ? 48 : 80), sp = sg.attributes.position;
  for (let i = 0; i < sp.count; i++) { let x = sp.getX(i), y = sp.getY(i) * .95, z = sp.getZ(i) * .95; if (x < -.7) x = -.7 + (x + .7) * .3; sp.setXYZ(i, x, y, z); }
  wobble(sg, .025, 2.6, 4.1);
  shell(sg, memPost, SC, g);
  /* spine neck and dendrite shaft */
  const neck = new THREE.CatmullRomCurve3([V(2.3, -.06, 0), V(2.75, -.12, .02), V(3.1, -.18, .0)]);
  const nft = frameTable(neck, 40);
  shell(varTube(neck, nft, 0, 1, 40, 32, s => .34 - .16 * Math.sin(Math.PI * Math.min(1, s * 1.1)) + .12 * s * s), memPost, null, g);
  const SH = compact ? 2.4 : 9, shaft = new THREE.CatmullRomCurve3([V(3.55, -SH, -.4), V(3.4, -SH / 3, -.1), V(3.42, 0, -.1), V(3.36, SH / 3, -.25), V(3.6, SH, -.5)]);
  const shft = frameTable(shaft, 200);
  shell(varTube(shaft, shft, 0, 1, 200, 40, (s, u) => (.62 + .05 * Math.sin(u * 40)) * (compact ? Math.min(1, Math.sin(Math.PI * s) * 4) : 1)), memPost, null, g);
  /* a few neighbouring spines on the shaft */
  (compact ? [[.75, 2.0, 4.2]] : [[.62, 2.2, .3], [.3, 1.8, 2.4], [.75, 2.4, 4.2], [.42, 2.0, 5.3], [.2, 2.1, 1.0]]).forEach((s, i) => {
    const p = shaft.getPointAt(s[0]), dir = V(Math.cos(s[2]), 0, Math.sin(s[2]));
    const nc = new THREE.CatmullRomCurve3([p, p.clone().addScaledVector(dir, .7 + s[1] * .2), p.clone().addScaledVector(dir, 1.1 + s[1] * .3)]);
    shell(varTube(nc, frameTable(nc, 20), 0, 1, 20, 20, k => .22 - .12 * Math.sin(Math.PI * k * .9)), memPost, null, g);
    const h = new THREE.SphereGeometry(.34, 40, 28); wobble(h, .04, 3, i);
    shell(h, memPost, p.clone().addScaledVector(dir, 1.35 + s[1] * .3), g);
  });

  /* postsynaptic density: a dense protein mat under the receptors */
  const psd = new THREE.Mesh(wobble(new THREE.CylinderGeometry(.5, .52, .025, 48, 2), .06, 9, 2), new THREE.MeshStandardMaterial({ color: 0x5b3a4c, roughness: .7 }));
  psd.rotation.z = Math.PI / 2; psd.position.set(.985, -.02, 0); g.add(psd);
  /* active zone dense projections on the presynaptic side */
  const azm = new THREE.MeshStandardMaterial({ color: 0x4a5b75, roughness: .6 });
  for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2, r = i ? .36 : 0, c = new THREE.Mesh(new THREE.ConeGeometry(.022, .05, 8), azm); c.rotation.z = Math.PI / 2; c.position.set(.74, Math.cos(a) * r, Math.sin(a) * r); g.add(c); }

  /* mitochondria with cristae */
  const mito = new THREE.MeshPhysicalMaterial({ color: 0xc0856a, roughness: .45, clearcoat: .6, transparent: true, opacity: .9 });
  const cris = new THREE.MeshStandardMaterial({ color: 0xe8b79c, roughness: .6, side: THREE.DoubleSide });
  [[V(-.62, .3, -.18), .5, .2], [V(-.42, -.36, .26), -.7, -.3]].forEach(m => {
    const c = new THREE.Group(); c.position.copy(m[0]); c.rotation.set(m[2], .3, m[1]);
    c.add(new THREE.Mesh(new THREE.CapsuleGeometry(.13, .44, 10, 20), mito));
    for (let k = 0; k < 6; k++) { const p = new THREE.Mesh(new THREE.CircleGeometry(.105, 20), cris); p.rotation.x = Math.PI / 2; p.position.y = -.24 + k * .095; p.rotation.z = k * .6; c.add(p); }
    g.add(c);
  });

  /* synaptic vesicles: lipid shell with neurotransmitter inside */
  const VN = lite ? 60 : 95, vShellM = new THREE.MeshPhysicalMaterial({ color: 0xcfcabe, roughness: .3, clearcoat: .6, transparent: true, opacity: .45, depthWrite: false });
  const vCoreM = new THREE.MeshStandardMaterial({ color: 0xc9a27a, roughness: .5, emissive: 0x3a2410 });
  const vShell = new THREE.InstancedMesh(new THREE.SphereGeometry(.052, 20, 14), vShellM, VN + 7), vCore = new THREE.InstancedMesh(new THREE.SphereGeometry(.03, 12, 10), vCoreM, VN + 7);
  vShell.renderOrder = 1;
  const ves = [];
  for (let i = 0, s = 0; ves.length < VN && s < 5000; s++) {
    const x = rnd(s * 3 + 1) * 2 - 1, y = rnd(s * 3 + 2) * 2 - 1, z = rnd(s * 3 + 3) * 2 - 1;
    if (x * x / .7 + y * y / .6 + z * z / .6 > 1) continue;
    if (rnd(s + 77) > .3 + .7 * (x + 1) / 2) continue;
    const p = V(x * .95, y * .78, z * .78).add(BC);
    if (p.x > .58) continue;
    if (p.distanceTo(V(-.62, .3, -.18)) < .33 || p.distanceTo(V(-.42, -.36, .26)) < .33) continue;
    ves.push({ p, ph: rnd(s + 9) * 6.28 });
  }
  /* docked vesicles at the active zone */
  const docked = [];
  for (let k = 0; k < 7; k++) { const a = k / 6 * Math.PI * 2, r = k ? .27 : 0; docked.push({ p: V(.64, Math.cos(a) * r, Math.sin(a) * r), f: .3 + (k === 0 ? 0 : (k * 37 % 7) * .07) }); }
  g.add(vShell, vCore);
  const pores = docked.map(d => { const t = new THREE.Mesh(new THREE.TorusGeometry(.05, .012, 8, 24), new THREE.MeshBasicMaterial({ color: AMBER_HOT, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); t.rotation.y = Math.PI / 2; t.position.set(.77, d.p.y, d.p.z); g.add(t); return t; });

  /* receptors across the cleft */
  const RN = 34, recM = new THREE.MeshStandardMaterial({ color: 0x9a6f82, roughness: .45, metalness: .1 });
  const rec = new THREE.InstancedMesh(receptorGeo(), recM, RN), recs = [];
  const recGlow = new THREE.InstancedMesh(new THREE.SphereGeometry(.03, 10, 8), new THREE.MeshBasicMaterial({ color: AMBER_HOT, toneMapped: false, transparent: true, opacity: .95 }), RN);
  const mtx = new THREE.Matrix4(), q0 = new THREE.Quaternion();
  for (let j = 0; j < RN; j++) {
    const a = rnd(j + 400) * 6.283, r = Math.sqrt(rnd(j + 430)) * .46, p = V(.935, Math.cos(a) * r - .02, Math.sin(a) * r);
    recs.push({ p, act: 9 }); mtx.compose(p, q0, V(1, 1, 1)); rec.setMatrixAt(j, mtx);
  }
  g.add(rec, recGlow);
  /* adhesion molecules bridging the cleft */
  const ad = [];
  for (let i = 0; i < 40; i++) { const a = rnd(i + 600) * 6.283, r = .5 + rnd(i + 650) * .25, y = Math.cos(a) * r, z = Math.sin(a) * r; ad.push(.76, y, z, .935, y + (rnd(i + 700) - .5) * .05, z); }
  const adg = new THREE.BufferGeometry(); adg.setAttribute("position", new THREE.Float32BufferAttribute(ad, 3));
  g.add(new THREE.LineSegments(adg, new THREE.LineBasicMaterial({ color: 0x9fb0c8, transparent: true, opacity: .14 })));

  /* neurotransmitter molecules: each leaves a fusing vesicle and diffuses to a receptor */
  const NN = lite ? 220 : 420, nt = [], ntMesh = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(.014, 1), new THREE.MeshBasicMaterial({ color: 0xffd394, toneMapped: false }), NN);
  for (let i = 0; i < NN; i++) {
    const k = i % 7, j = Math.floor(rnd(i + 900) * RN), d = docked[k];
    const rel = d.f + .1 + rnd(i + 950) * .16, dur = .45 + rnd(i + 990) * .5, bind = rnd(i + 1030) < .55;
    const tgt = bind ? recs[j].p.clone().add(V(-.035, 0, 0)) : V(.86, d.p.y + (rnd(i + 1070) - .5) * 1.0, d.p.z + (rnd(i + 1110) - .5) * 1.0);
    nt.push({ k, j, rel, dur, bind, tgt, s1: rnd(i + 1150) * 6.28, s2: rnd(i + 1190) * 6.28 });
    if (bind) recs[j].act = Math.min(recs[j].act, rel + dur);
  }
  g.add(ntMesh);
  /* ions rushing into the spine through open channels */
  const IN = lite ? 120 : 260, ions = new THREE.InstancedMesh(new THREE.SphereGeometry(.011, 8, 6), new THREE.MeshBasicMaterial({ color: 0xdfeaff, toneMapped: false }), IN), ion = [];
  for (let i = 0; i < IN; i++) ion.push({ j: Math.floor(rnd(i + 1300) * RN), o: rnd(i + 1340), sp: .7 + rnd(i + 1380) * .6, a: rnd(i + 1420) * 6.28 });
  g.add(ions);
  /* calcium entering at the active zone when the impulse arrives */
  const CN = 90, ca = new THREE.InstancedMesh(new THREE.SphereGeometry(.012, 8, 6), new THREE.MeshBasicMaterial({ color: 0xbfe3ff, toneMapped: false }), CN), cas = [];
  for (let i = 0; i < CN; i++) cas.push({ a: rnd(i + 1500) * 6.28, r: .15 + rnd(i + 1530) * .4, o: rnd(i + 1560) * .25 });
  g.add(ca);

  const preGlow = glowSprite(0xffb357, 0, 1.4); preGlow.position.set(.2, 0, 0); g.add(preGlow);
  const postGlow = glowSprite(0xffb357, 0, 2.4); postGlow.position.copy(SC).add(V(.2, 0, 0)); g.add(postGlow);
  const postLight = new THREE.PointLight(0xffb36b, 0, 4, 2); postLight.position.copy(SC); g.add(postLight);
  const preLight = new THREE.PointLight(0xffb36b, 0, 3.5, 2); preLight.position.set(.3, 0, 0); g.add(preLight);
  const zero = new THREE.Matrix4().makeScale(0, 0, 0), sc = V(), pp = V();

  /* ts: seconds since the impulse reached the terminal. Fully deterministic, so the film can be scrubbed. */
  function update(ts, time) {
    /* resting vesicles drift */
    ves.forEach((v, i) => {
      pp.copy(v.p).add(V(Math.sin(time * .7 + v.ph) * .012, Math.cos(time * .6 + v.ph * 1.3) * .012, Math.sin(time * .5 + v.ph * .7) * .012));
      mtx.compose(pp, q0, sc.set(1, 1, 1)); vShell.setMatrixAt(i, mtx); vCore.setMatrixAt(i, mtx);
    });
    docked.forEach((d, k) => {
      const f = smooth(d.f, d.f + .22, ts), x = lerp(d.p.x, .76, f), s = 1 - smooth(d.f + .1, d.f + .26, ts);
      pp.set(x, d.p.y, d.p.z); mtx.compose(pp, q0, sc.set(s, s, s));
      vShell.setMatrixAt(VN + k, s > .01 ? mtx : zero); vCore.setMatrixAt(VN + k, s > .01 ? mtx : zero);
      const po = smooth(d.f + .12, d.f + .2, ts) * (1 - smooth(d.f + .3, d.f + .7, ts));
      pores[k].material.opacity = po; pores[k].scale.setScalar(.6 + po * .8);
    });
    vShell.instanceMatrix.needsUpdate = vCore.instanceMatrix.needsUpdate = true;
    /* neurotransmitter */
    nt.forEach((n, i) => {
      const e = (ts - n.rel) / n.dur;
      if (e < 0 || e > 2.2) { ntMesh.setMatrixAt(i, zero); return; }
      const d = docked[n.k], k = eout(Math.min(1, e)), w = Math.sin(Math.PI * Math.min(1, e)) * .06;
      pp.set(lerp(.78, n.tgt.x, k), lerp(d.p.y, n.tgt.y, k) + Math.sin(ts * 9 + n.s1) * w, lerp(d.p.z, n.tgt.z, k) + Math.cos(ts * 8 + n.s2) * w);
      if (e > 1 && !n.bind) pp.y += (e - 1) * .1 * Math.sin(n.s1);
      const fade = n.bind ? 1 - smooth(1.5, 2.2, e) : 1 - smooth(1.1, 2, e);
      mtx.compose(pp, q0, sc.setScalar(Math.max(.001, fade))); ntMesh.setMatrixAt(i, mtx);
    });
    ntMesh.instanceMatrix.needsUpdate = true;
    /* receptors open as transmitter binds */
    recs.forEach((r, j) => {
      const a = smooth(r.act, r.act + .12, ts) * (1 - smooth(r.act + 1.1, r.act + 1.8, ts));
      mtx.compose(V(r.p.x + .02, r.p.y, r.p.z), q0, sc.setScalar(a > .01 ? .6 + a * .7 : 0)); recGlow.setMatrixAt(j, mtx);
    });
    recGlow.instanceMatrix.needsUpdate = true;
    ion.forEach((o, i) => {
      const r = recs[o.j], e = ((ts - r.act - .05) * o.sp + o.o) % 1, live = ts > r.act + .05 && ts < r.act + 1.6;
      if (!live || e < 0) { ions.setMatrixAt(i, zero); return; }
      pp.set(r.p.x + .02 + e * .55, r.p.y + Math.cos(o.a) * e * .25, r.p.z + Math.sin(o.a) * e * .25);
      mtx.compose(pp, q0, sc.setScalar(1 - e)); ions.setMatrixAt(i, mtx);
    });
    ions.instanceMatrix.needsUpdate = true;
    cas.forEach((c, i) => {
      const e = (ts - c.o) / .35, live = e > 0 && e < 1;
      if (!live) { ca.setMatrixAt(i, zero); return; }
      pp.set(.8 - e * .2, Math.cos(c.a) * c.r, Math.sin(c.a) * c.r); mtx.compose(pp, q0, sc.setScalar(1 - e * .6)); ca.setMatrixAt(i, mtx);
    });
    ca.instanceMatrix.needsUpdate = true;
    const pre = smooth(-.15, .1, ts) * (1 - smooth(.5, 1.2, ts)), post = smooth(.75, 1.4, ts);
    preGlow.material.opacity = .22 * pre; preLight.intensity = 1.6 * pre;
    postGlow.material.opacity = .5 * post; postLight.intensity = 3.5 * post;
    
  }
  update(-1, 0);
  return { g, update, cleftCenter: V(.86, 0, 0), postCenter: SC.clone(), bouton: BC.clone() };
}

/* ---------- the nerve: a fascicle of myelinated fibres leading into the synapse ---------- */
export function buildNerve(opts = {}) {
  const lite = !!opts.lite;
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x05070c);
  scene.fog = new THREE.FogExp2(0x05070c, .045);
  scene.add(new THREE.HemisphereLight(0xc9d3ea, 0x2a1e16, .8));
  const key = new THREE.DirectionalLight(0xfff1e0, 1.5); key.position.set(-2, 4, 3); scene.add(key);
  const back = new THREE.DirectionalLight(0x8aa2e8, .7); back.position.set(3, -1, -4); scene.add(back);

  const PATH = [V(-64, 7, -9), V(-50, 3.5, -4), V(-36, -1.2, 2.5), V(-24, 1.6, 1.2), V(-14, .4, -.8), V(-7.5, .15, -.2), V(-3.6, .05, 0), V(-1.6, 0, 0), V(-.7, 0, 0)];
  const curve = new THREE.CatmullRomCurve3(PATH, false, "centripetal");
  const L = curve.getLength(), ft = frameTable(curve, 1600);
  const uAt = x => { let lo = 0, hi = 1; for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; if (curve.getPointAt(m).x < x) lo = m; else hi = m; } return (lo + hi) / 2; };
  const uMyEnd = uAt(-5.2), uBare = uAt(-2.0);

  /* the followed axon: bare core, myelin internodes, and sodium channels at each node of Ranvier */
  const coreM = signalMat(new THREE.MeshStandardMaterial({ color: 0x8796ad, roughness: .4 }), { w: .004, trail: .02 });
  const uCoreEnd = uAt(-1.05), core = new THREE.Mesh(varTube(curve, ft, 0, uCoreEnd, lite ? 900 : 1600, 18, (s, u) => (.16 + .08 * smooth(uBare, uCoreEnd, u)) * Math.sqrt(Math.max(0, 1 - Math.pow(smooth(.985, 1, s), 2)))), coreM);
  scene.add(core);
  const myM = rim(signalMat(new THREE.MeshPhysicalMaterial({ color: 0xcfc3ad, roughness: .38, clearcoat: .55, clearcoatRoughness: .3, sheen: .5, sheenColor: new THREE.Color(0xfff4e0) }), { w: .012, trail: .03, lamellae: 3000 }), 0xbcd0ff, .22, 2.6);
  const inter = 2.7 / L, gap = .2 / L, nodes = [], parts = [];
  for (let u = .004; u + inter < uMyEnd; u += inter + gap) {
    parts.push(varTube(curve, ft, u, u + inter, 42, lite ? 20 : 30, s => .42 * (.52 + .48 * smooth(0, .13, s) * smooth(1, .87, s))));
    nodes.push(u + inter + gap / 2);
  }
  scene.add(new THREE.Mesh(mergeGeometries(parts), myM));
  const chM = new THREE.MeshStandardMaterial({ color: 0x6f8aa6, roughness: .4, emissive: 0x000000 });
  const CH = 14, chan = new THREE.InstancedMesh(new THREE.SphereGeometry(.03, 8, 6), chM, nodes.length * CH);
  chan.instanceColor = new THREE.InstancedBufferAttribute(new Float32Array(nodes.length * CH * 3).fill(1), 3);
  const m4 = new THREE.Matrix4(), q0 = new THREE.Quaternion(), p = V();
  nodes.forEach((u, n) => { curve.getPointAt(u, p); const k = Math.round(u * ft.n), N = ft.N[k], B = ft.B[k];
    for (let i = 0; i < CH; i++) { const a = i / CH * 6.283; m4.compose(p.clone().addScaledVector(N, Math.cos(a) * .17).addScaledVector(B, Math.sin(a) * .17), q0, V(1, 1, 1)); chan.setMatrixAt(n * CH + i, m4); } });
  scene.add(chan);
  const nodeFlash = new THREE.Mesh(new THREE.TorusGeometry(.2, .05, 10, 32), new THREE.MeshBasicMaterial({ color: AMBER_HOT, transparent: true, opacity: 0, toneMapped: false, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(nodeFlash);
  const ap = new THREE.Group(); ap.add(glowSprite(0xffd7a0, .9, .7), glowSprite(0xff9f43, .35, 2.2));
  const apLight = new THREE.PointLight(0xffb062, 6, 7, 2); ap.add(apLight); scene.add(ap);

  /* neighbouring fibres in the same fascicle, each firing on its own */
  const neigh = [];
  const NB = lite ? 6 : 10;
  for (let j = 0; j < NB; j++) {
    const a0 = j / NB * 6.283 + rnd(j + 5) * .4, r0 = 1.9 + rnd(j + 15) * 1.6 + (j % 3 === 0 ? 1.2 : 0), tw = (rnd(j + 25) - .5) * 4;
    const pts = [];
    for (let i = 0; i <= 26; i++) {
      const u = i / 26 * .985, k = Math.round(u * ft.n), N = ft.N[k], B = ft.B[k], r = r0 + 5 * Math.pow(smooth(.84, 1, u), 1.5), a = a0 + tw * u;
      pts.push(curve.getPointAt(u).addScaledVector(N, Math.cos(a) * r).addScaledVector(B, Math.sin(a) * r));
    }
    const c = new THREE.CatmullRomCurve3(pts), cft = frameTable(c, 600), cl = c.getLength();
    const m = rim(signalMat(new THREE.MeshPhysicalMaterial({ color: 0xb9b0a0, roughness: .4, clearcoat: .4, sheen: .4, sheenColor: new THREE.Color(0xfff0dc) }), { w: .01, trail: .03, lamellae: 3000 }), 0xbcd0ff, .18, 2.6);
    const ci = (2.2 + rnd(j + 35)) / cl, cg = .18 / cl, gp = [];
    for (let u = rnd(j + 45) * ci; u + ci < 1; u += ci + cg) gp.push(varTube(c, cft, u, u + ci, 30, lite ? 14 : 22, s => (.3 + rnd(j + 55) * .14) * (.55 + .45 * smooth(0, .14, s) * smooth(1, .86, s))));
    const cm = signalMat(new THREE.MeshStandardMaterial({ color: 0x7f8ea5, roughness: .45 }), { w: .006, trail: .02 });
    const mesh = new THREE.Mesh(mergeGeometries(gp), m), cmesh = new THREE.Mesh(varTube(c, cft, 0, 1, 500, 10, () => .12), cm);
    scene.add(mesh, cmesh);
    neigh.push({ m, cm, sp: .22 + rnd(j + 65) * .3, ph: rnd(j + 75), on: rnd(j + 85) < .7 });
  }
  /* fine collagen fibrils of the endoneurium */
  const fib = [];
  for (let j = 0; j < (lite ? 40 : 90); j++) {
    const u0 = rnd(j + 200) * .9, a = rnd(j + 220) * 6.283, r = .6 + rnd(j + 240) * 4;
    for (let i = 0; i < 12; i++) {
      const ua = Math.min(.99, u0 + i * .006), ub = Math.min(.99, ua + .006), ka = Math.round(ua * ft.n), kb = Math.round(ub * ft.n);
      const pa = curve.getPointAt(ua).addScaledVector(ft.N[ka], Math.cos(a + i * .2) * r).addScaledVector(ft.B[ka], Math.sin(a + i * .2) * r);
      const pb = curve.getPointAt(ub).addScaledVector(ft.N[kb], Math.cos(a + i * .2 + .2) * r).addScaledVector(ft.B[kb], Math.sin(a + i * .2 + .2) * r);
      fib.push(pa.x, pa.y, pa.z, pb.x, pb.y, pb.z);
    }
  }
  const fg = new THREE.BufferGeometry(); fg.setAttribute("position", new THREE.Float32BufferAttribute(fib, 3));
  scene.add(new THREE.LineSegments(fg, new THREE.LineBasicMaterial({ color: 0x51627c, transparent: true, opacity: .45 })));
  /* suspended particles give depth and a sense of speed */
  const DN = lite ? 1400 : 3000, dp = new Float32Array(DN * 3);
  for (let i = 0; i < DN; i++) {
    const u = rnd(i + 3000), k = Math.round(u * ft.n), a = rnd(i + 3100) * 6.283, r = .5 + Math.pow(rnd(i + 3200), .7) * 7;
    const q = curve.getPointAt(u).addScaledVector(ft.N[k], Math.cos(a) * r).addScaledVector(ft.B[k], Math.sin(a) * r);
    dp.set([q.x, q.y, q.z], i * 3);
  }
  const dg = new THREE.BufferGeometry(); dg.setAttribute("position", new THREE.BufferAttribute(dp, 3));
  scene.add(new THREE.Points(dg, pointsMat(0x9fb4d8, .05, .55)));

  const syn = buildSynapse({ lite });
  scene.add(syn.g);

  /* the impulse leaps from node to node (saltatory conduction) */
  function apU(s) {
    if (s <= 0) return 0;
    const n = Math.floor(s), f = s - n, a = n === 0 ? 0 : nodes[Math.min(n - 1, nodes.length - 1)], b = nodes[Math.min(n, nodes.length - 1)];
    if (n >= nodes.length) return lerp(nodes[nodes.length - 1], 1, Math.min(1, (s - nodes.length) / 3));
    return lerp(a, b, smooth(.35, 1, f));
  }
  const api = { scene, curve, ft, nodes, syn, uMyEnd, L, ap };
  api.uAt = uAt;
  /* s: node index progress of the impulse (float). ts: synapse time. */
  api.update = (s, ts, time, intensity) => {
    const u = apU(s);
    coreM.userData.sig.uAP.value = u; coreM.userData.sig.uAPi.value = 3 * intensity * (1 - .55 * smooth(.9, 1, u));
    myM.userData.sig.uAP.value = u; myM.userData.sig.uAPi.value = .35 * intensity;
    curve.getPointAt(Math.min(1, u), p); ap.position.copy(p); ap.visible = intensity > .01 && u < .999;
    apLight.intensity = 6 * intensity;
    const n = Math.floor(s), f = s - n;
    if (n >= 1 && n <= nodes.length) {
      const k = Math.round(nodes[n - 1] * ft.n); curve.getPointAt(nodes[n - 1], nodeFlash.position); nodeFlash.lookAt(nodeFlash.position.clone().add(ft.T[k]));
      nodeFlash.material.opacity = (1 - smooth(0, .5, f)) * intensity; nodeFlash.scale.setScalar(1 + f * 1.4);
    } else nodeFlash.material.opacity = 0;
    /* sodium channels glow just after the impulse passes */
    const c = new THREE.Color();
    nodes.forEach((nu, i) => { const d = (s - (i + 1)); const k = d > 0 ? Math.exp(-d * 1.2) : 0; c.setRGB(1 + 4 * k, 1 + 2.6 * k, 1 + .8 * k); for (let j = 0; j < CH; j++) chan.setColorAt(i * CH + j, c); });
    chan.instanceColor.needsUpdate = true;
    neigh.forEach((nb, j) => { const uu = nb.on ? ((time * nb.sp + nb.ph) % 1.4) : -1; nb.m.userData.sig.uAP.value = uu; nb.cm.userData.sig.uAP.value = uu; nb.m.userData.sig.uAPi.value = .2; nb.cm.userData.sig.uAPi.value = 1.2; });
    syn.update(ts, time);
  };
  api.apU = apU;
  return api;
}
