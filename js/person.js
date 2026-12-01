/* Scene 1: a person at a desk reaches for a pencil.
   Character: Microsoft Rocketbox "Male_Adult_01" (MIT licence, https://github.com/microsoft/Microsoft-Rocketbox).
   The pose is solved procedurally every frame (two-bone arm IK + finger curls), so the timeline can be scrubbed. */
import * as THREE from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const ease = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const eio = x => { x = clamp(x, 0, 1); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const eout = x => 1 - Math.pow(1 - clamp(x, 0, 1), 3);

export const PT = { reach: .15, hover: 1.45, touch: 1.85, lift: 2.05 };

function woodTexture() {
  const c = document.createElement("canvas"); c.width = 1024; c.height = 256; const x = c.getContext("2d");
  x.fillStyle = "#5a3d29"; x.fillRect(0, 0, 1024, 256);
  for (let i = 0; i < 140; i++) {
    const y = Math.random() * 256, a = .04 + Math.random() * .08, w = .5 + Math.random() * 2.2;
    x.strokeStyle = Math.random() < .5 ? `rgba(40,24,14,${a})` : `rgba(160,118,80,${a})`; x.lineWidth = w; x.beginPath();
    for (let k = 0; k <= 1024; k += 16) x.lineTo(k, y + Math.sin(k * .006 + i) * 6 + Math.sin(k * .021 + i * 3) * 2);
    x.stroke();
  }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8; return t;
}
function paperTexture() {
  const c = document.createElement("canvas"); c.width = 512; c.height = 512; const x = c.getContext("2d");
  x.fillStyle = "#f1ede4"; x.fillRect(0, 0, 512, 512);
  x.strokeStyle = "rgba(70,110,170,.28)"; x.lineWidth = 1.2;
  for (let y = 60; y < 512; y += 22) { x.beginPath(); x.moveTo(0, y); x.lineTo(512, y); x.stroke(); }
  x.strokeStyle = "rgba(190,80,80,.35)"; x.beginPath(); x.moveTo(70, 0); x.lineTo(70, 512); x.stroke();
  /* a few pencil marks: notes in progress */
  x.strokeStyle = "rgba(50,50,56,.55)"; x.lineWidth = 1.6;
  for (let r = 0; r < 6; r++) { x.beginPath(); let px = 84, py = 78 + r * 22; x.moveTo(px, py);
    const len = 180 + ((r * 97) % 200); for (let k = 0; k < len; k += 6) x.lineTo(px + k, py - 3 + Math.sin(k * .35 + r) * 3 + Math.sin(k * .9) * 1.4); x.stroke(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/* A hexagonal pencil, modelled in metres: graphite tip, sharpened cone, lacquer, ferrule, eraser */
export function buildPencil() {
  const g = new THREE.Group();
  const lacquer = new THREE.MeshPhysicalMaterial({ color: 0xe9b520, roughness: .32, clearcoat: 1, clearcoatRoughness: .18 });
  const wood = new THREE.MeshStandardMaterial({ color: 0xd9b083, roughness: .75 });
  const lead = new THREE.MeshStandardMaterial({ color: 0x2c2e33, roughness: .35, metalness: .4 });
  const fer = new THREE.MeshStandardMaterial({ color: 0xc8c3b6, roughness: .28, metalness: 1 });
  const er = new THREE.MeshStandardMaterial({ color: 0xd98c8f, roughness: .85 });
  const r = .0038, L = .15;
  const add = (geo, m, y) => { const o = new THREE.Mesh(geo, m); o.position.y = y; o.castShadow = true; g.add(o); return o; };
  add(new THREE.ConeGeometry(.0011, .0045, 16), lead, .00225).rotation.x = Math.PI;
  add(new THREE.CylinderGeometry(r * .98, .0011, .021, 6, 1), wood, .0045 + .0105);
  add(new THREE.CylinderGeometry(r, r, L, 6, 1), lacquer, .0255 + L / 2);
  const fy = .0255 + L;
  for (let i = 0; i < 4; i++) add(new THREE.CylinderGeometry(r * 1.08, r * 1.08, .0022, 24), fer, fy + .0012 + i * .0026);
  add(new THREE.CylinderGeometry(r * 1.04, r * 1.04, .0105, 24), fer, fy + .0052);
  add(new THREE.CylinderGeometry(r * .97, r * .97, .009, 24), er, fy + .0105 + .0045);
  g.userData.len = fy + .0195;
  return g;
}

export function loadPerson(renderer) {
  return new Promise((resolve, reject) => {
    const mgr = new THREE.LoadingManager();
    /* the FBX references the original .tga files; we swap in compressed copies below */
    mgr.setURLModifier(u => /\.tga$/i.test(u) ? "data:image/gif;base64,R0lGODlhAQABAAAAACw=" : u);
    const tm = new THREE.LoadingManager(), tl = new THREE.TextureLoader(tm), base = "assets/person/";
    let built = null, texDone = false;
    tm.onLoad = () => { texDone = true; if (built) resolve(built); };
    const tex = (n, srgb) => { const t = tl.load(base + n); if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy()); return t; };
    new FBXLoader(mgr).load(base + "person.fbx", fbx => {
      try { built = buildPersonScene(fbx, tex); if (texDone) resolve(built); } catch (e) { reject(e); }
    }, undefined, reject);
  });
}

function buildPersonScene(fbx, tex) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0c11);
  scene.fog = new THREE.Fog(0x0a0c11, 3.5, 9);

  /* studio backdrop: a soft pool of light behind the subject */
  const bd = new THREE.Mesh(new THREE.SphereGeometry(8, 48, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { c1: { value: new THREE.Color(0x1f2633) }, c0: { value: new THREE.Color(0x07080c) } },
    vertexShader: "varying vec3 vP;void main(){vP=normalize(position);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
    fragmentShader: "uniform vec3 c1;uniform vec3 c0;varying vec3 vP;void main(){float k=smoothstep(0.85,-0.2,distance(vP,normalize(vec3(0.15,0.1,-1.0))));gl_FragColor=vec4(mix(c0,c1,k*k),1.0);}"
  }));
  scene.add(bd);

  scene.add(new THREE.HemisphereLight(0xeee8e0, 0x2a2018, .35));
  const key = new THREE.SpotLight(0xfff0de, 42, 9, .55, .7, 2);
  key.position.set(-1.6, 2.9, 2.2); key.target.position.set(-.15, 1.0, .3);
  key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0004; key.shadow.normalBias = .02; key.shadow.radius = 4;
  key.shadow.camera.near = .8; key.shadow.camera.far = 7;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0x9fb7ff, 2.2); rim.position.set(1.8, 2.2, -2.4); scene.add(rim);
  const fill = new THREE.PointLight(0xffd6b0, 1.6, 4, 2); fill.position.set(.9, 1.1, 1.4); scene.add(fill);
  const desk_l = new THREE.PointLight(0xffe2bf, .5, 1.6, 2); desk_l.position.set(-.35, 1.25, .55); scene.add(desk_l);

  /* person */
  fbx.scale.setScalar(.01);
  const B = {};
  fbx.traverse(o => {
    if (o.isBone) B[o.name] = o;
    if (o.isMesh) {
      o.castShadow = true; o.receiveShadow = true; o.frustumCulled = false;
      const mats = [].concat(o.material).map(m => {
        const n = (m.name || "").toLowerCase();
        if (n.includes("opacity")) return new THREE.MeshStandardMaterial({ map: tex("m002_opacity_color.png", true), alphaTest: .5, side: THREE.DoubleSide, roughness: .75 });
        if (n.includes("head")) return new THREE.MeshPhysicalMaterial({ map: tex("m002_head_color.jpg", true), normalMap: tex("m002_head_normal.jpg"), normalScale: new THREE.Vector2(.8, .8), roughness: .58, sheen: .35, sheenColor: new THREE.Color(0xffc9b0), sheenRoughness: .5 });
        return new THREE.MeshPhysicalMaterial({ map: tex("m002_body_color.jpg", true), normalMap: tex("m002_body_normal.jpg"), roughness: .62, sheen: .3, sheenColor: new THREE.Color(0xffc9b0), sheenRoughness: .6 });
      });
      o.material = mats.length === 1 ? mats[0] : mats;
    }
  });
  scene.add(fbx);
  fbx.updateMatrixWorld(true);
  Object.values(B).forEach(b => { b.userData.rq = b.quaternion.clone(); });

  /* desk, notebook, pencil */
  const deskY = .86;
  const wt = woodTexture(); wt.repeat.set(1.4, 1);
  const deskM = new THREE.MeshPhysicalMaterial({ map: wt, roughness: .55, clearcoat: .35, clearcoatRoughness: .4 });
  const desk = new THREE.Mesh(new THREE.BoxGeometry(1.5, .035, .72), deskM);
  desk.position.set(-.1, deskY - .0175, .46); desk.receiveShadow = true; desk.castShadow = true; scene.add(desk);
  const legM = new THREE.MeshStandardMaterial({ color: 0x1d1f24, roughness: .45, metalness: .6 });
  [[-.8, .16], [.6, .16], [-.8, .78], [.6, .78]].forEach(p => { const l = new THREE.Mesh(new THREE.CylinderGeometry(.016, .016, deskY - .035, 12), legM); l.position.set(p[0], (deskY - .035) / 2, p[1]); scene.add(l); });
  const nb = new THREE.Mesh(new THREE.BoxGeometry(.21, .006, .29), [legM, legM, new THREE.MeshStandardMaterial({ map: paperTexture(), roughness: .9, color: 0xb9b4aa }), legM, legM, legM]);
  nb.position.set(.06, deskY + .003, .40); nb.rotation.y = -.18; nb.receiveShadow = true; nb.castShadow = true; scene.add(nb);
  const nbCover = new THREE.Mesh(new THREE.BoxGeometry(.215, .004, .295), new THREE.MeshStandardMaterial({ color: 0x2f4a6b, roughness: .7 }));
  nbCover.position.set(0, -.004, 0); nb.add(nbCover);

  const pencil = buildPencil(); scene.add(pencil); pencil.matrixAutoUpdate = false;
  const pencilR = .0038;
  /* resting on the desk, rolled so a flat faces down */
  const restDir = V(.93, 0, -.37).normalize();
  const pencilRest = new THREE.Matrix4();
  { const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), restDir), roll = new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI / 6);
    q.multiply(roll); const tip = V(-.33, deskY + pencilR * .87, .30);
    pencilRest.compose(tip, q, V(1, 1, 1)); }
  const gripRest = V(0, 1, 0).applyQuaternion(new THREE.Quaternion().setFromRotationMatrix(pencilRest)).multiplyScalar(.042).add(V().setFromMatrixPosition(pencilRest));

  const api = { scene, B, pencil, deskY, gripRest, fingertip: V(), handPos: V(), pencilLocal: null, pinchLocal: null };
  const _q = new THREE.Quaternion(), _q2 = new THREE.Quaternion(), _v = V(), _v2 = V(), _m = new THREE.Matrix4();

  function wq(b) { b.updateWorldMatrix(true, false); return b.getWorldQuaternion(new THREE.Quaternion()); }
  function wp(b) { b.updateWorldMatrix(true, false); return b.getWorldPosition(new THREE.Vector3()); }
  function xAxis(b) { b.updateWorldMatrix(true, false); return V(1, 0, 0).applyQuaternion(b.getWorldQuaternion(_q2)).normalize(); }
  /* rotate a bone by a world-space rotation */
  function rotW(b, qw) {
    const pq = wq(b.parent), bw = pq.clone().multiply(b.quaternion);
    bw.premultiply(qw); b.quaternion.copy(pq.invert().multiply(bw));
  }
  function aim(b, dir) { rotW(b, new THREE.Quaternion().setFromUnitVectors(xAxis(b), dir.clone().normalize())); }
  function setWorldQ(b, qw) { const pq = wq(b.parent); b.quaternion.copy(pq.invert().multiply(qw)); }
  function curl(names, ang) { names.forEach((n, i) => { const b = B[n]; if (b) b.quaternion.multiply(_q.setFromAxisAngle(V(0, 0, 1), ang[i] || ang[ang.length - 1])); }); }

  const FINGERS = [["Bip01_R_Finger1", "Bip01_R_Finger11", "Bip01_R_Finger12"], ["Bip01_R_Finger2", "Bip01_R_Finger21", "Bip01_R_Finger22"], ["Bip01_R_Finger3", "Bip01_R_Finger31", "Bip01_R_Finger32"], ["Bip01_R_Finger4", "Bip01_R_Finger41", "Bip01_R_Finger42"]];
  /* open: 0, relaxed: 1, pinch: 2 */
  function hand(open, pinch) {
    const relax = 1 - open;
    /* index and thumb pinch; the other fingers fold progressively, like a real precision grip */
    const P = [[.32, .48, .3], [.3, .45, .3], [.36, .5, .32], [.42, .56, .36]];
    FINGERS.forEach((f, i) => {
      curl(f, [(.14 + i * .06) * relax + pinch * P[i][0], (.28 + i * .05) * relax + pinch * P[i][1], .18 * relax + pinch * P[i][2]]);
    });
    const th = [B.Bip01_R_Finger0, B.Bip01_R_Finger01, B.Bip01_R_Finger02];
    if (th[0]) { th[0].quaternion.multiply(_q.setFromAxisAngle(V(0, 1, 0), .25 * relax + .5 * pinch)); th[0].quaternion.multiply(_q.setFromAxisAngle(V(0, 0, 1), .15 * relax + .25 * pinch)); }
    if (th[1]) th[1].quaternion.multiply(_q.setFromAxisAngle(V(0, 0, 1), .15 * relax + .3 * pinch));
    if (th[2]) th[2].quaternion.multiply(_q.setFromAxisAngle(V(0, 0, 1), .1 * relax + .3 * pinch));
  }
  function tipOf(n, len) { const b = B[n]; return wp(b).add(xAxis(b).multiplyScalar(len)); }

  const upper = B.Bip01_R_UpperArm, fore = B.Bip01_R_Forearm, hnd = B.Bip01_R_Hand;
  const la = wp(fore).distanceTo(wp(upper)), lb = wp(hnd).distanceTo(wp(fore));

  function reset() { Object.values(B).forEach(b => b.quaternion.copy(b.userData.rq)); }
  function body(t) {
    /* lean in toward the desk and look down at the pencil */
    const lean = ease((t - PT.reach + .1) / 1.3) * .3 - ease((t - PT.lift) / 1.2) * .06;
    if (B.Bip01_Spine1) rotW(B.Bip01_Spine1, _q.setFromAxisAngle(V(1, 0, 0), lean * .6));
    if (B.Bip01_Spine2) rotW(B.Bip01_Spine2, _q.setFromAxisAngle(V(1, 0, 0), lean * .4));
    if (B.Bip01_Spine) rotW(B.Bip01_Spine, _q.setFromAxisAngle(V(0, 1, 0), -.12 * ease(t / 1.4)));
    if (B.Bip01_Neck) rotW(B.Bip01_Neck, _q.setFromAxisAngle(V(1, 0, 0), .18 + .1 * ease(t / 1.2)));
    if (B.Bip01_Head) { rotW(B.Bip01_Head, _q.setFromAxisAngle(V(1, 0, 0), .22 + .12 * ease((t - .1) / 1.2))); rotW(B.Bip01_Head, _q.setFromAxisAngle(V(0, 1, 0), -.2 * ease(t / 1.2))); }
    /* left arm rests by the side */
    const lu = B.Bip01_L_UpperArm, lf = B.Bip01_L_Forearm;
    if (lu) { aim(lu, V(.16, -1, .06)); aim(lf, V(.12, -1, .32)); }
    if (B.Bip01_R_Clavicle) rotW(B.Bip01_R_Clavicle, _q.setFromAxisAngle(V(1, 0, 0), .1 * ease((t - .2) / 1.4)));
  }
  /* hand orientation: fingers point forward and down, palm faces the desk */
  function handQ(t) {
    const k = ease((t - PT.reach) / (PT.hover - PT.reach));
    const fwd = V(.25, -.55, .8).lerp(V(.12, -.9, .42), k).normalize();
    const palm = V(.35, -.2, -.1).lerp(V(.1, -.25, -.95), k);
    const X = fwd, Y = palm.sub(X.clone().multiplyScalar(X.dot(palm))).normalize(), Z = X.clone().cross(Y);
    return new THREE.Quaternion().setFromRotationMatrix(_m.makeBasis(X, Y, Z));
  }
  function solveArm(W) {
    const S = wp(upper), d0 = W.clone().sub(S), d = clamp(d0.length(), .05, la + lb - 1e-4), dir = d0.normalize();
    const cosA = clamp((la * la + d * d - lb * lb) / (2 * la * d), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
    const pole = V(-.85, -.35, -.4).normalize(); const pp = pole.sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
    const E = S.clone().addScaledVector(dir, la * cosA).addScaledVector(pp, la * sinA);
    aim(upper, E.clone().sub(S)); aim(fore, W.clone().sub(E));
  }
  function wristTarget(t, Qh) {
    const rest = V(-.27, .86, .12);
    const grip = api.gripRest.clone().add(V(0, .006, 0));
    const hover = grip.clone().add(V(-.01, .07, -.03));
    let p;
    if (t < PT.reach) p = rest;
    else if (t < PT.hover) { const k = eio((t - PT.reach) / (PT.hover - PT.reach)); p = rest.clone().lerp(hover, k); p.y += Math.sin(Math.PI * k) * .06; }
    else if (t < PT.touch) p = hover.clone().lerp(grip, eout((t - PT.hover) / (PT.touch - PT.hover)));
    else p = grip.clone().add(V(0, .045 * eio((t - PT.lift) / .9), -.01 * eio((t - PT.lift) / .9)));
    /* the pinch point (between thumb and index) lands on the grip point */
    return p.sub(api.pinchLocal.clone().applyQuaternion(Qh));
  }
  function pinchAmt(t) { return ease((t - PT.hover + .15) / (PT.touch - PT.hover + .1)); }
  function openAmt(t) { return ease((t - PT.reach) / .6) * (1 - ease((t - PT.hover) / .4)) * .9; }

  function pose(t) {
    reset(); body(t);
    hand(openAmt(t), pinchAmt(t));
    const Qh = handQ(t);
    solveArm(wristTarget(t, Qh));
    setWorldQ(hnd, Qh);
    fbx.updateMatrixWorld(true);
  }

  /* calibrate the pinch offset in hand space */
  reset(); hand(0, 1); fbx.updateMatrixWorld(true);
  { const hp = wp(hnd), mid = tipOf("Bip01_R_Finger12", .021).add(tipOf("Bip01_R_Finger02", .024)).multiplyScalar(.5);
    api.pinchLocal = mid.sub(hp).applyQuaternion(wq(hnd).invert()); }
  /* where the pencil sits in hand space at the moment of contact */
  pose(PT.touch);
  { const hm = hnd.matrixWorld.clone(); hm.extractRotation(hm); const hp = wp(hnd), hq = wq(hnd);
    const H = new THREE.Matrix4().compose(hp, hq, V(1, 1, 1));
    api.pencilLocal = H.invert().multiply(pencilRest); }

  api.update = t => {
    pose(t);
    if (t < PT.touch) pencil.matrix.copy(pencilRest);
    else { const H = new THREE.Matrix4().compose(wp(hnd), wq(hnd), V(1, 1, 1)); pencil.matrix.copy(H.multiply(api.pencilLocal)); }
    pencil.matrixWorldNeedsUpdate = true;
    api.fingertip.copy(tipOf("Bip01_R_Finger12", .018));
    api.handPos.copy(wp(hnd));
  };
  api.update(0);
  return api;
}
