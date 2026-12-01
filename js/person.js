/* Scene 1: a close-up of a hand picking up a pencil in a writing grip over a blank sheet of lined paper.
   Character: Microsoft Rocketbox "Male_Adult_01" (MIT licence, https://github.com/microsoft/Microsoft-Rocketbox).
   The arm is solved with two-bone IK every frame and the tripod grip is solved once with constrained CCD against the pencil, so the timeline can be scrubbed. */
import * as THREE from "three";
import { FBXLoader } from "three/addons/loaders/FBXLoader.js";

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, k) => a + (b - a) * k;
const ease = x => { x = clamp(x, 0, 1); return x * x * (3 - 2 * x); };
const eio = x => { x = clamp(x, 0, 1); return x < .5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2; };
const eout = x => 1 - Math.pow(1 - clamp(x, 0, 1), 3);

/* timeline (seconds): the hand comes in, closes on the pencil, lifts it into a writing grip and sets the tip on the paper */
export const PT = { reach: .05, grasp: .95, lift: 1.05, write: 1.72, touch: 1.85 };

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
  /* a blank sheet of wide-ruled paper: faint blue rules, a red margin, nothing written yet */
  const W = 1024, H = 1325, c = document.createElement("canvas"); c.width = W; c.height = H; const x = c.getContext("2d");
  x.fillStyle = "#eeebe3"; x.fillRect(0, 0, W, H);
  for (let i = 0; i < 2600; i++) { x.fillStyle = `rgba(120,110,90,${Math.random() * .025})`; x.fillRect(Math.random() * W, Math.random() * H, 2, 2); }
  const rule = H / 279 * 8.7;
  x.strokeStyle = "rgba(80,130,200,.7)"; x.lineWidth = 2.6;
  for (let y = H / 279 * 38; y < H - 20; y += rule) { x.beginPath(); x.moveTo(0, y); x.lineTo(W, y); x.stroke(); }
  x.strokeStyle = "rgba(214,96,104,.75)"; x.lineWidth = 2.6; x.beginPath(); x.moveTo(W / 216 * 32, 0); x.lineTo(W / 216 * 32, H); x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; return t;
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

/* The shot is a close-up of the right hand, so everything but the right arm is cut away in the shader:
   the torso, head and left arm never intrude at the edge of the frame. */
function handOnly(m) {
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP;")
      .replace("#include <project_vertex>", "#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;");
    sh.fragmentShader = sh.fragmentShader.replace("#include <common>", "#include <common>\nvarying vec3 vWP;")
      .replace("void main() {", "void main() {\n  if (vWP.x > -0.12 || vWP.z < 0.1 || (vWP.x > -0.165 && vWP.z < 0.16)) discard;");
  };
  m.customProgramCacheKey = () => "handOnly";
}
const GRIP_THUMB_STRETCH = 1.45;
function buildPersonScene(fbx, tex) {
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0b0c10);
  scene.fog = new THREE.Fog(0x0b0c10, 1.2, 3.2);

  scene.add(new THREE.HemisphereLight(0xf2ece2, 0x2a2018, .45));
  /* a desk lamp up and to the left, so the hand throws a soft shadow onto the page */
  const key = new THREE.SpotLight(0xfff1df, 17, 4, .6, .75, 2);
  key.position.set(.35, 1.75, .75); key.target.position.set(-.2, .86, .36);
  key.castShadow = true; key.shadow.mapSize.set(2048, 2048); key.shadow.bias = -.0002; key.shadow.normalBias = .01; key.shadow.radius = 5;
  key.shadow.camera.near = .3; key.shadow.camera.far = 3;
  scene.add(key, key.target);
  const rim = new THREE.DirectionalLight(0xa9bcff, 1.4); rim.position.set(-1.2, 1.6, -.4); scene.add(rim);
  const fill = new THREE.PointLight(0xffd9b8, .9, 2.5, 2); fill.position.set(-.7, 1.15, .9); scene.add(fill);

  /* person: only the hand and forearm are ever in frame */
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
        return new THREE.MeshPhysicalMaterial({ map: tex("m002_body_color.jpg", true), normalMap: tex("m002_body_normal.jpg"), roughness: .6, sheen: .35, sheenColor: new THREE.Color(0xffc4a8), sheenRoughness: .55 });
      });
      mats.forEach(handOnly);
      o.material = mats.length === 1 ? mats[0] : mats;
    }
  });
  scene.add(fbx);
  fbx.updateMatrixWorld(true);
  /* the rig's thumb metacarpal is short for a precision grip; lengthen it slightly so the thumb can oppose the index */
  if (B.Bip01_R_Finger01) B.Bip01_R_Finger01.position.multiplyScalar(GRIP_THUMB_STRETCH);
  fbx.updateMatrixWorld(true);
  Object.values(B).forEach(b => { b.userData.rq = b.quaternion.clone(); });

  /* desk and a blank sheet of lined paper */
  const deskY = 1.0; /* a standing desk: the shot only ever shows the page and the hand */
  const wt = woodTexture(); wt.repeat.set(1.4, 1);
  const deskM = new THREE.MeshPhysicalMaterial({ map: wt, roughness: .55, clearcoat: .35, clearcoatRoughness: .4 });
  const desk = new THREE.Mesh(new THREE.BoxGeometry(1.5, .035, .72), deskM);
  desk.position.set(-.1, deskY - .0175, .56); desk.receiveShadow = true; scene.add(desk);
  const paper = new THREE.Mesh(new THREE.PlaneGeometry(.216, .279), new THREE.MeshStandardMaterial({ map: paperTexture(), roughness: .92 }));
  paper.rotation.x = -Math.PI / 2; paper.rotation.z = .1; paper.position.set(-.2, deskY + .0004, .36); paper.receiveShadow = true; scene.add(paper);

  const pencil = buildPencil(); scene.add(pencil); pencil.matrixAutoUpdate = false;
  const pencilR = .0038;

  const api = { scene, B, pencil, deskY, fingertip: V(), handPos: V(), penTip: V(), grip: V() };
  const _q = new THREE.Quaternion(), _v = V(), _m = new THREE.Matrix4();
  function wq(b) { b.updateWorldMatrix(true, false); return b.getWorldQuaternion(new THREE.Quaternion()); }
  function wp(b) { b.updateWorldMatrix(true, false); return b.getWorldPosition(new THREE.Vector3()); }
  function xAxis(b) { return V(1, 0, 0).applyQuaternion(wq(b)).normalize(); }
  function rotW(b, qw) { const pq = wq(b.parent), bw = pq.clone().multiply(b.quaternion); bw.premultiply(qw); b.quaternion.copy(pq.invert().multiply(bw)); }
  function aim(b, dir) { rotW(b, new THREE.Quaternion().setFromUnitVectors(xAxis(b), dir.clone().normalize())); }
  function setWorldQ(b, qw) { const pq = wq(b.parent); b.quaternion.copy(pq.invert().multiply(qw)); }
  const AX = { x: V(1, 0, 0), y: V(0, 1, 0), z: V(0, 0, 1) };

  const hnd = B.Bip01_R_Hand, upper = B.Bip01_R_UpperArm, fore = B.Bip01_R_Forearm;
  const F = n => B["Bip01_R_Finger" + n];
  const FINGER_BONES = ["0", "01", "02", "1", "11", "12", "2", "21", "22", "3", "31", "32", "4", "41", "42"].map(F);
  function reset() { Object.values(B).forEach(b => b.quaternion.copy(b.userData.rq)); }

  /* ---------- grips, solved once in hand space with constrained CCD ----------
     Hand frame (cm): x runs along the fingers, +y is the palm side, +z is the thumb side. */
  const S = 100; /* hand-frame cm -> metres */
  function handFrame() { return new THREE.Matrix4().compose(wp(hnd), wq(hnd), V(1, 1, 1)); }
  function ccd(chain, eff, effLocal, target, iters) {
    const E = V(), P = V(), a = V(), e = V(), tt = V();
    for (let it = 0; it < iters; it++) {
      for (let j = chain.length - 1; j >= 0; j--) {
        const c = chain[j], b = c.b;
        for (const ax of c.ax) {
          b.updateMatrixWorld(true);
          E.copy(effLocal).applyMatrix4(eff.matrixWorld); b.getWorldPosition(P);
          a.copy(AX[ax[0]]).applyQuaternion(wq(b));
          e.subVectors(E, P); tt.subVectors(target, P);
          e.addScaledVector(a, -e.dot(a)); tt.addScaledVector(a, -tt.dot(a));
          if (e.lengthSq() < 1e-12 || tt.lengthSq() < 1e-12) continue;
          let ang = Math.atan2(a.dot(_v.crossVectors(e, tt)), e.dot(tt)) * .7;
          const acc = c.acc[ax[0]] || 0, nv = clamp(acc + ang, ax[1], ax[2]); ang = nv - acc; c.acc[ax[0]] = nv;
          b.quaternion.multiply(_q.setFromAxisAngle(AX[ax[0]], ang));
        }
      }
    }
    b0(chain).updateMatrixWorld(true);
    return E.copy(effLocal).applyMatrix4(eff.matrixWorld).distanceTo(target);
  }
  const b0 = ch => ch[0].b;
  function curlTo(names, ang) { names.forEach((n, i) => { F(n).quaternion.copy(F(n).userData.rq).multiply(_q.setFromAxisAngle(AX.z, ang[i])); }); }

  reset(); fbx.updateMatrixWorld(true);
  const H0 = handFrame(), Hinv0 = H0.clone().invert(), toW = v => v.clone().multiplyScalar(1 / S).applyMatrix4(H0), dirW = v => v.clone().normalize().transformDirection(H0);
  const lim = (b, ax) => ({ b, ax, acc: {} });
  const perp = (v, d) => { const o = dirW(v); return o.addScaledVector(d, -o.dot(d)).normalize(); };
  const thumbPad = V(1.7, 1.1, 0), TH = [F("0"), F("01"), F("02")];
  const thumbChain = () => [lim(F("0"), [["y", -1.1, 1.1], ["z", -.6, 1.0], ["x", -.6, .6]]), lim(F("01"), [["z", -.3, 1.1]]), lim(F("02"), [["z", -.3, 1.2]])];
  const fingerChain = (n, mcp, pip, dip, ab) => [lim(F(n), [["z", -.1, mcp], ["y", -ab, ab]]), lim(F(n + "1"), [["z", 0, pip]]), lim(F(n + "2"), [["z", -.2, dip]])];
  /* Solve one grip. `tip`/`dir` place the pencil in the hand frame; the thumb slides along the shaft from s0
     until it can reach. Returns the finger rotations and the pencil line in hand space. */
  function solveGrip(spec) {
    reset(); fbx.updateMatrixWorld(true);
    const tipW = toW(spec.tip), d = dirW(spec.dir);
    const on = (s, n) => tipW.clone().addScaledVector(d, s).addScaledVector(n, pencilR);
    const dorsal = perp(V(0, -1, 0), d), radial = perp(V(0, 0, 1), d), fwd = perp(V(1, 0, 0), d);
    const N = { dorsal, radial, fwd };
    const dirOf = w => { const o = V(); for (const k in w) o.addScaledVector(N[k.replace("-", "")], k[0] === "-" ? -w[k] : w[k]); return o.normalize(); };
    if (spec.curl) spec.curl.forEach(([f, ang]) => curlTo(f, ang));
    fbx.updateMatrixWorld(true);
    const res = {};
    for (const c of spec.fingers) res[c.n] = ccd(fingerChain(c.n, c.mcp || 1.35, c.pip || 1.6, c.dip || 1.0, c.ab || .3), F(c.n + "2"), c.pad, on(c.s, dirOf(c.dir)), 40);
    let sT = spec.thumb.s;
    for (; sT < spec.thumb.s + .06; sT += .003) {
      TH.forEach(b => b.quaternion.copy(b.userData.rq)); fbx.updateMatrixWorld(true);
      res.thumb = ccd(thumbChain(), F("02"), thumbPad, on(sT, dirOf(spec.thumb.dir)), 60);
      if (res.thumb < .0012) break;
    }
    res.thumbS = sT;
    return { Q: FINGER_BONES.map(b => b.quaternion.clone()), tip: tipW.clone().applyMatrix4(Hinv0), dir: d.clone().transformDirection(Hinv0), res };
  }
  /* writing grip (dynamic tripod): index pad on top, thumb pad on the side, middle finger underneath,
     ring and little finger folded under; the shaft lies back across the web between thumb and index */
  const TRI = solveGrip({
    tip: V(12.5, 7.4, 2.5), dir: V(-.58, -.74, .34),
    curl: [[["3", "31", "32"], [.95, 1.15, .55]], [["4", "41", "42"], [1.05, 1.15, .5]]],
    fingers: [{ n: "1", s: .031, pad: V(1.25, .62, 0), dir: { dorsal: 1 } }, { n: "2", s: .022, pad: V(1.0, .25, .55), dir: { "-radial": 1, "-dorsal": .6 } }],
    thumb: { s: .03, dir: { radial: 1, dorsal: .25 } }
  });
  /* picking up: a fingertip pinch across the middle of the pencil, palm over the page */
  const PIN = solveGrip({
    tip: V(9.5, 5, 9.5), dir: V(0, 0, -1),
    curl: [[["3", "31", "32"], [.55, .8, .4]], [["4", "41", "42"], [.6, .85, .4]]],
    fingers: [{ n: "1", s: .073, pad: V(1.25, .62, 0), dir: { fwd: 1, dorsal: .5 } }, { n: "2", s: .097, pad: V(1.25, .62, 0), dir: { fwd: 1, dorsal: .7 } }],
    thumb: { s: .06, dir: { "-fwd": 1, dorsal: .3 } }
  });
  api.solveErr = { tri: TRI.res, pin: PIN.res };
  const GRIPQ = TRI.Q, PINQ = PIN.Q;
  const WORLD = { pinUp: V(.1, -1, .35), writeDir: V(-.52, .66, -.54), writeHandUp: V(0, .35, -1), writeUp: V(-.25, -1, .15) };


  /* relaxed and open hand poses (relative curls on the bind pose) */
  function fingerPose(open) {
    const relax = 1 - open, Q = [];
    reset();
    [["1", "11", "12"], ["2", "21", "22"], ["3", "31", "32"], ["4", "41", "42"]].forEach((f, i) => curlTo(f, [(.16 + i * .07) * relax, (.3 + i * .06) * relax + .05, (.18 + i * .03) * relax + .03]));
    F("0").quaternion.copy(F("0").userData.rq).multiply(_q.setFromAxisAngle(AX.y, .2 * relax - .15 * open));
    return FINGER_BONES.map(b => b.quaternion.clone());
  }
  const RELAXQ = fingerPose(0), OPENQ = fingerPose(.85);
  reset();

  /* ---------- world placement ----------
     A hand pose is fixed by where the pencil is (tip + axis) and a roll about that axis. */
  function handFor(G, tipW, dirW, upHand, upWorld) {
    const q = new THREE.Quaternion().setFromUnitVectors(G.dir, dirW);
    /* roll about the pencil axis so the chosen hand direction points as close as possible to upWorld */
    const a = upHand.clone().applyQuaternion(q), w = upWorld.clone().normalize();
    a.addScaledVector(dirW, -a.dot(dirW)).normalize(); w.addScaledVector(dirW, -w.dot(dirW)).normalize();
    const ang = Math.atan2(dirW.dot(_v.crossVectors(a, w)), a.dot(w));
    q.premultiply(new THREE.Quaternion().setFromAxisAngle(dirW, ang));
    return { pos: tipW.clone().sub(G.tip.clone().multiplyScalar(1).applyQuaternion(q)), q };
  }
  /* the pencil lies on the page; once picked up, its tip comes down on a ruled line, about to write */
  const restTip = V(-.245, deskY + pencilR * .87, .335), restDir = V(-.86, 0, -.51).normalize();
  const restM = new THREE.Matrix4();
  { const q = new THREE.Quaternion().setFromUnitVectors(V(0, 1, 0), restDir).multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 1, 0), Math.PI / 6));
    restM.compose(restTip, q, V(1, 1, 1)); }
  const HP = handFor(PIN, restTip, restDir, V(0, 1, 0), WORLD.pinUp);
  const writeTip = V(-.215, deskY + .0002, .3), writeDir = WORLD.writeDir.clone().normalize();
  const HW = handFor(TRI, writeTip, writeDir, WORLD.writeHandUp, WORLD.writeUp);
  /* the pencil in hand space while pinched, and after the fingers walk it into the writing grip */
  const Lpin = new THREE.Matrix4().compose(HP.pos, HP.q, V(1, 1, 1)).invert().multiply(restM);
  const qPin = new THREE.Quaternion().setFromRotationMatrix(Lpin);
  const qTri = new THREE.Quaternion().setFromUnitVectors(PIN.dir, TRI.dir).multiply(qPin);
  /* keep the shaft running through the point the fingers hold while it slides and pivots into place */
  const sPin = .07, sTri = .033, cPin = PIN.tip.clone().addScaledVector(PIN.dir, sPin), cTri = TRI.tip.clone().addScaledVector(TRI.dir, sTri);
  function pencilLocalAt(k) {
    const q = qPin.clone().slerp(qTri, k), d = V(0, 1, 0).applyQuaternion(q);
    const tip = cPin.clone().lerp(cTri, k).addScaledVector(d, -lerp(sPin, sTri, k));
    return new THREE.Matrix4().compose(tip, q, V(1, 1, 1));
  }

  /* body: sits square to the desk, shoulder slightly forward */
  function body(t) {
    if (B.Bip01_Spine1) rotW(B.Bip01_Spine1, _q.setFromAxisAngle(V(1, 0, 0), .2));
    if (B.Bip01_Spine2) rotW(B.Bip01_Spine2, _q.setFromAxisAngle(V(1, 0, 0), .12));
    if (B.Bip01_R_Clavicle) rotW(B.Bip01_R_Clavicle, _q.setFromAxisAngle(V(1, 0, 0), .12));
    const lu = B.Bip01_L_UpperArm, lf = B.Bip01_L_Forearm;
    if (lu) { aim(lu, V(.16, -1, .06)); aim(lf, V(.12, -1, .32)); }
  }
  const la = wp(fore).distanceTo(wp(upper)), lb = wp(hnd).distanceTo(wp(fore));
  function solveArm(W) {
    const Sx = wp(upper), d0 = W.clone().sub(Sx), d = clamp(d0.length(), .05, la + lb - 1e-4), dir = d0.normalize();
    const cosA = clamp((la * la + d * d - lb * lb) / (2 * la * d), -1, 1), sinA = Math.sqrt(1 - cosA * cosA);
    const pole = V(-.8, -.45, -.4).normalize(); const pp = pole.sub(dir.clone().multiplyScalar(pole.dot(dir))).normalize();
    const E = Sx.clone().addScaledVector(dir, la * cosA).addScaledVector(pp, la * sinA);
    aim(upper, E.clone().sub(Sx)); aim(fore, W.clone().sub(E));
  }

  /* hand path */
  const IN = { pos: HP.pos.clone().add(V(-.11, .08, -.05)), q: HP.q.clone().multiply(new THREE.Quaternion().setFromAxisAngle(V(0, 0, 1), -.35)) };
  const HOV = { pos: HP.pos.clone().add(V(-.012, .045, -.02)), q: HP.q.clone() };
  function blend(a, b, k) { return { pos: a.pos.clone().lerp(b.pos, k), q: a.q.clone().slerp(b.q, k) }; }
  function handAt(t) {
    if (t < PT.reach) return IN;
    if (t < PT.grasp - .3) return blend(IN, HOV, eio((t - PT.reach) / (PT.grasp - .3 - PT.reach)));
    if (t < PT.grasp) return blend(HOV, HP, eout((t - PT.grasp + .3) / .3));
    if (t < PT.lift) return HP;
    const k = eio((t - PT.lift) / (PT.write - PT.lift)), h = blend(HP, HW, k);
    h.pos.y += Math.sin(Math.PI * k) * .05;
    return h;
  }
  /* fingers: open on the way in, pinch the pencil, then walk it into the writing grip while lifting */
  const regrip = t => eio((t - PT.lift) / (PT.write - PT.lift - .08));
  function fingersAt(t) {
    const o = ease((t - PT.reach) / .45), g = ease((t - PT.grasp + .26) / .26), r = regrip(t);
    FINGER_BONES.forEach((b, i) => { b.quaternion.copy(RELAXQ[i]).slerp(OPENQ[i], o * (1 - g)).slerp(PINQ[i], g).slerp(GRIPQ[i], r); });
  }

  function pose(t) {
    reset(); body(t);
    const h = handAt(t);
    solveArm(h.pos);
    setWorldQ(hnd, h.q);
    fingersAt(t);
    fbx.updateMatrixWorld(true);
    return h;
  }
  const padL = V(1.25, .62, 0);
  api.update = t => {
    const h = pose(t); api.regrip = regrip(t);
    if (t < PT.grasp) pencil.matrix.copy(restM);
    else pencil.matrix.copy(new THREE.Matrix4().compose(wp(hnd), wq(hnd), V(1, 1, 1)).multiply(pencilLocalAt(regrip(t))));
    pencil.matrixWorldNeedsUpdate = true;
    api.fingertip.copy(padL).applyMatrix4(F("12").matrixWorld);
    api.handPos.copy(wp(hnd));
    api.penTip.setFromMatrixPosition(pencil.matrix);
    api.wristErr = wp(hnd).distanceTo(h.pos);
  };
  api.update(0);
  return api;
}
