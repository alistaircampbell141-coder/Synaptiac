/* Scene 4: the cortex receives the signal and bursts into a web of connected ideas.
   Brain geometry: BodyParts3D (c) DBCLS, CC BY 4.0, via open-anatomy-3d (CC BY 4.0); trimmed and recentred by Synaptera. */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { V, clamp, smooth, expo, eout, rnd, lerp, dotTex } from "./util.js";

const C0 = V(0, 1.626, -.021), S = 1 / .085;

function cortexMat(color, U) {
  const m = new THREE.MeshPhysicalMaterial({ color, roughness: .5, clearcoat: .45, clearcoatRoughness: .35, sheen: .25, sheenColor: new THREE.Color(0xffd6d0), sheenRoughness: .5, envMapIntensity: .55 });
  m.onBeforeCompile = sh => {
    Object.assign(sh.uniforms, U);
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vObj;").replace("#include <begin_vertex>", "#include <begin_vertex>\nvObj=position;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vObj;uniform vec3 uWC;uniform float uWR;uniform float uWA;uniform float uGlow;uniform vec3 uRimC;")
      .replace("#include <color_fragment>", "#include <color_fragment>\n{float n=fract(sin(dot(floor(vObj*140.0),vec3(12.9898,78.233,37.719)))*43758.5453);diffuseColor.rgb*=0.95+0.07*n;}")
      .replace("#include <emissivemap_fragment>", "#include <emissivemap_fragment>\n{float d=distance(vObj,uWC);float ring=exp(-pow((d-uWR)/0.07,2.0));float core=1.0-smoothstep(0.0,0.18+uWR*0.25,d);totalEmissiveRadiance+=vec3(1.0,0.5,0.16)*uWA*(ring*0.9+core*0.22);totalEmissiveRadiance+=uRimC*uGlow*pow(1.0-abs(dot(normal,normalize(vViewPosition))),2.4);}");
  };
  m.customProgramCacheKey = () => "cortex";
  return m;
}

export function loadBrain(url, opts = {}) {
  return new Promise((resolve, reject) => new GLTFLoader().load(url, gl => { try { resolve(build(gl, opts)); } catch (e) { reject(e); } }, undefined, reject));
}

function build(gl, opts) {
  const lite = !!opts.lite;
  const group = new THREE.Group(), brain = new THREE.Group(); group.add(brain);
  const U = { uWC: { value: V() }, uWR: { value: 0 }, uWA: { value: 0 }, uGlow: { value: .25 }, uRimC: { value: new THREE.Color(0x9fb8ff) } };
  const COL = { brain: 0x93625c, cerebellum: 0x7f5552, brainstem: 0x8c645c };
  let cortex = null;
  gl.scene.traverse(o => {
    if (!o.isMesh || !COL[o.name]) return;
    const g = o.geometry.clone(); g.translate(-C0.x, -C0.y, -C0.z); g.scale(S, S, S); g.computeVertexNormals();
    const m = new THREE.Mesh(g, cortexMat(COL[o.name], U)); m.name = o.name; brain.add(m);
    if (o.name === "brain") cortex = m;
  });
  /* where touch from the right hand lands: the left postcentral gyrus */
  const rc = new THREE.Raycaster(); rc.set(V(0, 0, 0), V(.42, .88, -.2).normalize());
  const hit = cortex ? rc.intersectObject(cortex)[0] : null;
  const A = hit ? hit.point.clone() : V(.38, .8, -.18), An = hit ? hit.face.normal.clone() : A.clone().normalize();
  if (An.dot(A) < 0) An.negate();
  U.uWC.value.copy(A);

  /* idea web */
  const M = lite ? 110 : 190, nodes = [], pa = cortex.geometry.attributes.position, tmp = V();
  for (let i = 0; i < M; i++) {
    const inside = i < M * .3;
    let F, Sp;
    if (inside) { tmp.fromBufferAttribute(pa, Math.floor(rnd(i + 11) * pa.count)); F = tmp.clone().multiplyScalar(.55 + rnd(i + 21) * .35); Sp = F.clone(); }
    else {
      const y = rnd(i + 31) * 2 - 1, th = rnd(i + 41) * 6.283, rr = Math.sqrt(1 - y * y), d = V(rr * Math.cos(th), y * .8, rr * Math.sin(th)).normalize();
      F = d.clone().multiplyScalar(1.3 + Math.pow(rnd(i + 51), .9) * 2.4); F.y *= .8; Sp = d.clone().multiplyScalar(.85);
    }
    const big = !inside && rnd(i + 61) < .09;
    nodes.push({ F, S: Sp, p: Sp.clone(), delay: (inside ? .05 : .12) + Sp.distanceTo(A) * .16 + rnd(i + 71) * .18, dur: inside ? .5 : .9 + rnd(i + 81) * .7, inside, big, k: 0, ph: rnd(i + 91) * 6.28 });
  }
  const edges = [], seen = new Set();
  nodes.forEach((n, i) => {
    const near = nodes.map((m, j) => [j, m.F.distanceToSquared(n.F)]).filter(x => x[0] !== i).sort((a, b) => a[1] - b[1]).slice(0, n.big ? 6 : 3);
    near.forEach(([j]) => { const key = i < j ? i + "_" + j : j + "_" + i; if (!seen.has(key)) { seen.add(key); edges.push([i, j]); } });
  });
  for (let e = 0; e < (lite ? 20 : 40); e++) { const i = Math.floor(rnd(e + 5000) * M), j = Math.floor(rnd(e + 5100) * M); if (i !== j) edges.push([i, j]); }
  const lp = new Float32Array(edges.length * 6), lc = new Float32Array(edges.length * 8);
  const lg = new THREE.BufferGeometry(); lg.setAttribute("position", new THREE.BufferAttribute(lp, 3)); lg.setAttribute("color", new THREE.BufferAttribute(lc, 4));
  const lineM = new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const lines = new THREE.LineSegments(lg, lineM); lines.frustumCulled = false; group.add(lines);

  const ptM = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    uniforms: { uTex: { value: dotTex() }, uPx: { value: 1 } },
    vertexShader: "attribute float aSize;attribute vec4 aCol;varying vec4 vCol;uniform float uPx;void main(){vCol=aCol;vec4 mv=modelViewMatrix*vec4(position,1.0);gl_PointSize=aSize*uPx*(9.0/-mv.z);gl_Position=projectionMatrix*mv;}",
    fragmentShader: "uniform sampler2D uTex;varying vec4 vCol;void main(){vec4 t=texture2D(uTex,gl_PointCoord);gl_FragColor=vec4(vCol.rgb,vCol.a*t.a);}"
  });
  const NP = M + (lite ? 50 : 90) + (lite ? 260 : 520);
  const pp = new Float32Array(NP * 3), ps = new Float32Array(NP), pc = new Float32Array(NP * 4);
  const pg = new THREE.BufferGeometry(); pg.setAttribute("position", new THREE.BufferAttribute(pp, 3)); pg.setAttribute("aSize", new THREE.BufferAttribute(ps, 1)); pg.setAttribute("aCol", new THREE.BufferAttribute(pc, 4));
  const pts = new THREE.Points(pg, ptM); pts.frustumCulled = false; group.add(pts);
  const pulses = []; for (let i = 0; i < (lite ? 50 : 90); i++) pulses.push({ e: Math.floor(rnd(i + 7000) * edges.length), sp: .35 + rnd(i + 7100) * .6, o: rnd(i + 7200) });
  const sparks = []; for (let i = 0; i < (lite ? 260 : 520); i++) { const d = V(rnd(i + 8000) - .5, rnd(i + 8100) - .5, rnd(i + 8200) - .5).normalize(); sparks.push({ d, v: 2 + rnd(i + 8300) * 6, o: A.clone().add(V(rnd(i + 8400) - .5, rnd(i + 8500) - .5, rnd(i + 8600) - .5).multiplyScalar(.3)) }); }

  const shock = new THREE.Mesh(new THREE.SphereGeometry(1, 64, 32), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { uA: { value: 0 } },
    vertexShader: "varying vec3 vN;varying vec3 vV;void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}",
    fragmentShader: "uniform float uA;varying vec3 vN;varying vec3 vV;void main(){float f=pow(1.0-abs(dot(vN,vV)),3.0);gl_FragColor=vec4(vec3(1.0,0.7,0.38)*f*uA,1.0);}"
  }));
  shock.visible = false; group.add(shock);
  const flashS = new THREE.Sprite(new THREE.SpriteMaterial({ map: dotTex(), color: 0xffc27a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  flashS.position.copy(A); group.add(flashS);

  let dark = true;
  const api = { group, brain, A, An, U, nodes, edges };
  api.setTheme = d => {
    dark = d;
    const b = d ? THREE.AdditiveBlending : THREE.NormalBlending;
    lineM.blending = b; ptM.blending = b; lineM.needsUpdate = ptM.needsUpdate = true;
  };
  api.setPx = px => { ptM.uniforms.uPx.value = px; };
  /* tb: seconds since the burst (negative = before). wave: 0..1 activation wave across the cortex. */
  api.update = (tb, time, wave = 1, webOn = 1) => {
    U.uWR.value = lerp(0, 2.2, wave); U.uWA.value = (wave > 0 && wave < 1 ? 1 : 0) * (1 - smooth(.6, 1, wave)) + (tb > -.2 ? .6 * (1 - smooth(0, 1.2, tb)) : 0);
    U.uGlow.value = .1 + (dark ? .16 : 0) * smooth(0, 1.5, tb);
    const lineC = dark ? [.62, .7, .86] : [.11, .31, .57], nodeC = dark ? [1, .93, .84] : [.11, .27, .5], hot = dark ? [1, .72, .4] : [.85, .45, .15];
    const la = dark ? .32 : .26;
    let n = 0;
    nodes.forEach((nd, i) => {
      const k = expo((tb - nd.delay) / nd.dur); nd.k = k * webOn;
      nd.p.copy(nd.S).lerp(nd.F, k);
      nd.p.x += Math.sin(time * .5 + nd.ph) * .03 * k; nd.p.y += Math.cos(time * .4 + nd.ph) * .03 * k;
      pp.set([nd.p.x, nd.p.y, nd.p.z], n * 3);
      const pop = smooth(nd.delay - .02, nd.delay + .15, tb), fl = 1 - smooth(nd.delay + .15, nd.delay + .8, tb);
      ps[n] = (nd.big ? 34 : nd.inside ? 11 : 16) * (1 + fl * .8) * webOn * pop;
      const c = nd.big ? hot : nodeC; pc.set([lerp(c[0], hot[0], fl), lerp(c[1], hot[1], fl), lerp(c[2], hot[2], fl), (nd.inside ? .7 : .9) * pop * webOn], n * 4); n++;
    });
    edges.forEach(([i, j], e) => {
      const a = nodes[i], b = nodes[j]; lp.set([a.p.x, a.p.y, a.p.z, b.p.x, b.p.y, b.p.z], e * 6);
      const al = Math.min(a.k, b.k), v = smooth(.35, .9, al) * la * webOn;
      lc.set([lineC[0], lineC[1], lineC[2], v, lineC[0], lineC[1], lineC[2], v], e * 8);
    });
    pulses.forEach(p => {
      const [i, j] = edges[p.e], a = nodes[i], b = nodes[j], f = (time * p.sp + p.o) % 1, al = Math.min(a.k, b.k);
      pp.set([lerp(a.p.x, b.p.x, f), lerp(a.p.y, b.p.y, f), lerp(a.p.z, b.p.z, f)], n * 3);
      ps[n] = 12 * webOn; pc.set([hot[0], hot[1], hot[2], smooth(.8, 1, al) * Math.sin(Math.PI * f) * (dark ? .9 : .7) * webOn], n * 4); n++;
    });
    sparks.forEach(s => {
      const e = tb / 1.4, live = e > 0 && e < 1, d = s.v * (1 - Math.pow(1 - Math.min(1, e), 3)) * .55;
      pp.set([s.o.x + s.d.x * d, s.o.y + s.d.y * d, s.o.z + s.d.z * d], n * 3);
      ps[n] = live ? 7 * (1 - e) : 0; pc.set([1, .8, .55, live ? (1 - e) : 0], n * 4); n++;
    });
    lg.attributes.position.needsUpdate = lg.attributes.color.needsUpdate = true;
    pg.attributes.position.needsUpdate = pg.attributes.aSize.needsUpdate = pg.attributes.aCol.needsUpdate = true;
    const se = tb / 1.1; shock.visible = se > 0 && se < 1; if (shock.visible) { shock.scale.setScalar(.9 + 3.6 * eout(se)); shock.material.uniforms.uA.value = 1.6 * (1 - se); }
    const fa = smooth(-.25, 0, tb) * (1 - smooth(0, .7, tb)); flashS.material.opacity = fa; flashS.scale.setScalar(.6 + 3 * fa);
  };
  api.update(-1, 0, 0, 0);
  return api;
}
