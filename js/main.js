import * as THREE from "three";
import { EffectComposer } from "three/addons/postprocessing/EffectComposer.js";
import { RenderPass } from "three/addons/postprocessing/RenderPass.js";
import { UnrealBloomPass } from "three/addons/postprocessing/UnrealBloomPass.js";
import { ShaderPass } from "three/addons/postprocessing/ShaderPass.js";
import { OutputPass } from "three/addons/postprocessing/OutputPass.js";
import { V, clamp, smooth, ease, eio, eout, expo, lerp } from "./util.js";
import { loadPerson, PT } from "./person.js";
import { buildNerve } from "./nerve.js";
import { loadBrain } from "./brain.js";
import { buildHeroModels } from "./hero.js";

/* ============ EDIT HERE ============
   Set `url` for BioOlympian and Anatomle to where each site is hosted.
   For the other pages, edit `blurb`, `pts` and `body`. */
const PAGES = [
  { name: "BioOlympian", icon: "award", featured: true, blurb: "An anatomy and physiology study site built for Science Olympiad, with a 3D atlas, step-by-step processes and focused study guides.", pts: ["Interactive 3D organ atlas", "Physiology processes explained step by step", "Study guides organized by topic"], url: "https://alistaircampbell141-coder.github.io/bioolympian/" },
  { name: "Anatomle", icon: "heart", featured: true, blurb: "A daily anatomy guessing game where players hunt for a hidden organ on a rotating 3D body, guided by distance feedback.", pts: ["Heat-map style feedback", "Daily and practice modes", "Real 3D organ models"], url: "https://alistaircampbell141-coder.github.io/anatomle/" },
  { name: "About us", icon: "info", blurb: "Our mission, our story and the people building the bridge between biology ideas and the classroom.", pts: ["Mission and vision", "Our story", "The team"], body: "Tell visitors about Synaptiac’s mission, story and team here." },
  { name: "Programs", icon: "book", blurb: "Courses, clubs and training tracks that help students of every level go deeper into biology.", pts: ["Courses and workshops", "Club and team training", "Competition preparation"], body: "List your programs and how students can join." },
  { name: "Resources", icon: "library", blurb: "A growing library of study guides, reading lists and links curated for biology learners.", pts: ["Study guides", "Reading lists", "Downloads"], body: "Add study guides, reading lists and helpful links here." },
  { name: "Community", icon: "users", blurb: "Student teams, mentors and partner schools learning from one another.", pts: ["Student stories", "Mentors", "Partner schools"], body: "Highlight your community, partner schools and success stories." },
  { name: "Events", icon: "calendar", blurb: "Competitions, workshops and meetups that bring the community together throughout the year.", pts: ["Upcoming dates", "Workshops", "Competitions"], body: "Post your upcoming events and dates here." },
  { name: "Contact", icon: "mail", blurb: "Questions, partnerships or feedback: reach the Synaptiac team.", pts: ["Email", "Social links", "Partnerships"], body: "Add an email address, social links or a contact form here." }
];
/* =================================== */
const ICONS = {
  award: '<path d="m15.477 12.89 1.515 8.526a.5.5 0 0 1-.81.47l-3.58-2.687a1 1 0 0 0-1.197 0l-3.586 2.686a.5.5 0 0 1-.81-.469l1.514-8.526"/><circle cx="12" cy="8" r="6"/>',
  heart: '<path d="M2 9.5a5.5 5.5 0 0 1 9.591-3.676.56.56 0 0 0 .818 0A5.49 5.49 0 0 1 22 9.5c0 2.29-1.5 4-3 5.5l-5.492 5.313a2 2 0 0 1-3 .019L5 15c-1.5-1.5-3-3.2-3-5.5"/><path d="M3.22 13H9.5l.5-1 2 4.5 2-7 1.5 3.5h5.27"/>',
  info: '<circle cx="12" cy="12" r="10"/><path d="M12 16v-4"/><path d="M12 8h.01"/>',
  book: '<path d="M12 5v16"/><path d="M20.001 19A2 2 0 0 0 22 17V5a2 2 0 0 0-1.999-2L16 3.002A5 5 0 0 0 12 5a5 5 0 0 0-4-2H4a2 2 0 0 0-2 2v12a2 2 0 0 0 1.999 2H8a5 5 0 0 1 4 2 5 5 0 0 1 4-2z"/>',
  library: '<path d="m16 6 4 14"/><path d="M12 6v14"/><path d="M8 8v12"/><path d="M4 4v16"/>',
  users: '<path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2"/><path d="M16 3.128a4 4 0 0 1 0 7.744"/><path d="M22 21v-2a4 4 0 0 0-3-3.87"/><circle cx="9" cy="7" r="4"/>',
  calendar: '<path d="M8 2v3"/><path d="M16 2v3"/><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18"/>',
  mail: '<path d="m22 7-8.991 5.727a2 2 0 0 1-2.009 0L2 7"/><rect x="2" y="4" width="20" height="16" rx="2"/>',
  left: '<path d="m15 18-6-6 6-6"/>', right: '<path d="m9 18 6-6-6-6"/>', arrow: '<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>'
};
function icon(n, s = 20) { return '<svg width="' + s + '" height="' + s + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + ICONS[n] + "</svg>"; }

window.__synOK = true;
const $ = s => document.querySelector(s);
const Q = new URLSearchParams(location.search), DEBUG_T = Q.has("t") ? parseFloat(Q.get("t")) : null;
const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches && DEBUG_T === null;
const mobileQ = matchMedia("(max-width:760px), (max-aspect-ratio:4/5)");
const lite = mobileQ.matches || (navigator.hardwareConcurrency || 8) <= 4;
const html = document.documentElement;
try { if (localStorage.getItem("syn-theme") === "light") document.documentElement.setAttribute("data-theme", "light"); } catch (e) { }
function isDark() { const a = html.getAttribute("data-theme"); return a !== "light"; }
const N = PAGES.length, NB = 6, HW = .5 / NB;
const intro = $("#intro"), car = $("#carousel"), beats = [...document.querySelectorAll(".beat")], cue = $("#cue");
let vh = innerHeight, per = vh * .7, introTop = 0, introH = 0, carTop = 0, carH = 0;

/* ================= smooth scrolling ================= */
const lenis = (!reduce && window.Lenis) ? new window.Lenis({ lerp: .085, wheelMultiplier: .9, smoothWheel: true, syncTouch: false }) : null;
function scrollToY(y, o = {}) { if (lenis) lenis.scrollTo(y, Object.assign({ duration: 1.1, easing: t => 1 - Math.pow(1 - t, 4) }, o)); else window.scrollTo({ top: y, behavior: reduce || o.immediate ? "auto" : "smooth" }); }

function layout() {
  vh = innerHeight; per = vh * .62;
  document.querySelectorAll(".sticky").forEach(s => { s.style.height = vh + "px"; });
  intro.style.height = (vh * (1 + NB * 1.1)) + "px";
  car.style.height = (vh + (N + 1.5) * per) + "px"; /* one full turn plus room to keep going: the ring wraps at the end */
  const sy = scrollY;
  introTop = intro.getBoundingClientRect().top + sy; introH = intro.offsetHeight;
  carTop = car.getBoundingClientRect().top + sy; carH = car.offsetHeight;
  if (lenis) lenis.resize();
}

/* ================= renderer and homepage scene ================= */
let renderer = null, scene, camera, composer, rpass, bloom, fx, models = [], P = null, NV = null, BR = null, mx = 0, my = 0;
const off = { x: 1.7, y: 0, s: 1, k: 1 }, drag = { on: false, x: 0, y: 0, rx: 0, ry: 0, vx: 0, vy: 0 };
const FX = {
  uniforms: { tDiffuse: { value: null }, uBlur: { value: 0 }, uChroma: { value: 0 }, uVig: { value: .35 }, uGrain: { value: .016 }, uTime: { value: 0 }, uFlash: { value: 0 }, uFlashC: { value: new THREE.Color(1, .93, .82) }, uC: { value: new THREE.Vector2(.5, .5) } },
  vertexShader: "varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.0);}",
  fragmentShader: `uniform sampler2D tDiffuse;uniform float uBlur,uChroma,uVig,uGrain,uTime,uFlash;uniform vec3 uFlashC;uniform vec2 uC;varying vec2 vUv;
  float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233))+uTime*61.0)*43758.5453);}
  void main(){vec2 d=vUv-uC;vec4 acc=vec4(0.0);float w=0.0;
    for(int i=0;i<12;i++){float k=float(i)/11.0;float s=1.0-uBlur*0.14*k;vec2 uv=uC+d*s;
      vec3 c=vec3(texture2D(tDiffuse,uC+d*(s+uChroma*0.012)).r,texture2D(tDiffuse,uv).g,texture2D(tDiffuse,uC+d*(s-uChroma*0.012)).b);
      float wt=1.0-k*0.6;acc+=vec4(c,1.0)*wt;w+=wt;}
    vec3 col=acc.rgb/w;float v=smoothstep(0.95,0.25,length(d*vec2(1.15,1.0)));col*=mix(1.0,v,uVig);
    col+=(h(vUv*vec2(1920.0,1080.0))-0.5)*uGrain;col=mix(col,uFlashC*2.2,uFlash);gl_FragColor=vec4(col,1.0);}`
};
function initGL() {
  try { renderer = new THREE.WebGLRenderer({ canvas: $("#gl"), antialias: true, alpha: true, powerPreference: "high-performance" }); } catch (e) { renderer = null; return; }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, lite ? 1.5 : 2));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = isDark() ? 1.1 : .95;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  scene = new THREE.Scene(); camera = new THREE.PerspectiveCamera(45, 1, .02, 200); camera.position.set(0, 0, 6.5); scene.add(camera);
  try {
    const pm = new THREE.PMREMGenerator(renderer), es = new THREE.Scene();
    es.add(new THREE.Mesh(new THREE.BoxGeometry(24, 24, 24), new THREE.MeshBasicMaterial({ color: 0x5f6f88, side: THREE.BackSide })));
    const pl = (c, k, w, h, x, y, z) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ color: new THREE.Color(c).multiplyScalar(k), side: THREE.DoubleSide })); m.position.set(x, y, z); m.lookAt(0, 0, 0); es.add(m); };
    pl(0xffffff, 9, 10, 3, 0, 9, 4); pl(0xdbeaff, 6, 3, 9, -9, 1, 2); pl(0xfff1e0, 5, 3, 7, 9, -1, -2); pl(0xcfe9e6, 5, 10, 3, 0, -9, -4); pl(0xffffff, 4, 4, 4, 2, 2, -10);
    scene.environment = pm.fromScene(es, .02).texture;
  } catch (e2) { }
  const PI = Math.PI;
  scene.add(new THREE.AmbientLight(0xffffff, .16 * PI));
  const d = new THREE.DirectionalLight(0xfff6ec, 1.0 * PI); d.position.set(3, 4, 5); scene.add(d);
  const p1 = new THREE.PointLight(0x7fb6ff, .7 * PI, 0, 0); p1.position.set(-4, -2, 3); scene.add(p1);
  const p2 = new THREE.PointLight(0xffd7b0, .6 * PI, 0, 0); p2.position.set(4, 2, -2); scene.add(p2);
  const rimL = new THREE.DirectionalLight(0x9db9ff, .55 * PI); rimL.position.set(-3, 2, -5); scene.add(rimL);
  scene.add(new THREE.HemisphereLight(0xdfe8ff, 0x2a1c18, .22 * PI));
  /* models[0] (the brain and its web) is attached once it loads */
  models = [{ g: new THREE.Group(), base: .56, tilt: .1, sway: true, brain: true }].concat(buildHeroModels(lite));
  models.forEach(m => scene.add(m.g));
  /* the film renders through a composer: bloom for light sources, then a lens pass for motion */
  composer = new EffectComposer(renderer);
  rpass = new RenderPass(scene, camera); composer.addPass(rpass);
  bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), .8, .55, .72); composer.addPass(bloom);
  fx = new ShaderPass(FX); composer.addPass(fx);
  composer.addPass(new OutputPass());
}
function themeGL() { if (!renderer) return; renderer.toneMappingExposure = isDark() ? 1.1 : .95; if (BR) BR.setTheme(isDark() || film.on); }
function resizeGL() {
  if (!renderer) return;
  const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  composer.setSize(w, h); composer.setPixelRatio(renderer.getPixelRatio());
  if (BR) BR.setPx(renderer.getPixelRatio() * h / 900);
  const m = mobileQ.matches; off.x = m ? 0 : 1.7; off.y = m ? .95 : 0; off.s = m ? .62 : 1; off.k = m ? .6 : 1;
}
addEventListener("pointermove", e => {
  mx = e.clientX / innerWidth * 2 - 1; my = e.clientY / innerHeight * 2 - 1;
  if (drag.on) { const dx = (e.clientX - drag.x) * .006, dy = (e.clientY - drag.y) * .004; drag.x = e.clientX; drag.y = e.clientY; drag.ry += dx; drag.rx = clamp(drag.rx + dy, -.6, .6); drag.vy = dx; drag.vx = dy * .5; }
});
{
  const cv = $("#gl");
  cv.addEventListener("pointerdown", e => { if (e.pointerType === "touch" || film.on || !renderer) return; drag.on = true; drag.x = e.clientX; drag.y = e.clientY; drag.vx = drag.vy = 0; html.classList.add("grabbing"); try { cv.setPointerCapture(e.pointerId); } catch (_) { } });
  ["pointerup", "pointercancel", "lostpointercapture"].forEach(n => cv.addEventListener(n, () => { if (!drag.on) return; drag.on = false; html.classList.remove("grabbing"); if (reduce) drag.vx = drag.vy = 0; }));
}
const C = i => (i + .5) / NB;
const SPAN = [[C(0), C(0)], [C(1), C(1)], [C(2), C(2)], [C(3), C(3)], [C(4), C(4)]], ORB = [[0, .95], [-1.0, -.55], [1.55, -.6], [.2, -1.45], [0, 0]], CLUSTER = [.7, 1, 1, 1, 0];
function heroPose(t) { return { x: off.x, y: off.y + Math.sin(t * .8) * .07, ry: Math.sin(t * .35) * .4, rx: models[0].tilt + Math.sin(t * .4) * .1, s: models[0].base * off.s }; }
function frameGL(p, t) {
  const b = smooth(C(5) - 1.1 * HW, C(5) - .2 * HW, p);
  models.forEach((m, i) => {
    const s0 = SPAN[i][0], s1 = SPAN[i][1], d = p < s0 ? (i === 0 ? 0 : s0 - p) : (p > s1 ? p - s1 : 0), w = 1 - smooth(.55 * HW, HW, d);
    const s = Math.max(w, b * CLUSTER[i]) * (1 - .58 * b) * m.base * off.s;
    m.g.visible = s > .01; if (!m.g.visible) return;
    m.g.scale.setScalar(s);
    m.g.position.set(off.x + ORB[i][0] * b * off.k, off.y + ORB[i][1] * b * off.k + Math.sin(t * .8 + i) * .07, 0);
    m.g.rotation.y = (m.sway ? Math.sin(t * .35) * .4 + p * 1.4 : t * .3 + p * (i % 2 ? -6 : 6)) + drag.ry;
    m.g.rotation.x = m.tilt + Math.sin(t * .4 + i) * .1 + drag.rx;
    if (m.upd) m.upd(t);
  });
  if (BR && models[0].g.visible) BR.update(60, t, 1, 1);
  if (!drag.on) { drag.ry += drag.vy; drag.rx += drag.vx; drag.vy *= .94; drag.vx *= .94; drag.rx *= .96; }
  camera.position.x += (mx * .4 - camera.position.x) * .04; camera.position.y += (-my * .28 - camera.position.y) * .04; camera.position.z = 6.5; camera.lookAt(0, 0, 0);
  renderer.render(scene, camera);
}

/* ================= Film =================
   One continuous camera move, about 8.6 seconds:
   0–1.0 a hand comes in and a fingertip touches the pencil · 1.0–1.45 the camera keeps going, into the fingertip
   1.45–2.9 along the nerve with the impulse · 2.9–4.95 past the synapse as it fires · 4.95–8.6 into the cortex,
   the burst, and out to the homepage. Every camera path is a time-keyed spline, so it never comes to rest mid-shot. */
const T = { touch: PT.touch, dive: 1.45, slow: 2.9, arrive: 3.55, post: 4.95, burst: 5.75, wide: 7.6, end: 8.6 };
const film = { on: false, t: 0, skipReq: false, loaded: false, done: false };
const progEl = $("#prog");
/* Hermite spline through time-keyed values; tangents come from the neighbouring keys (zero only at a key marked "rest") */
function keyed(keys, t, out) {
  const n = keys.length;
  if (t <= keys[0][0]) return out.copy(keys[0][1]);
  if (t >= keys[n - 1][0]) return out.copy(keys[n - 1][1]);
  let i = 0; while (i < n - 2 && t > keys[i + 1][0]) i++;
  const k0 = keys[i], k1 = keys[i + 1], h = k1[0] - k0[0], u = (t - k0[0]) / h;
  const tan = j => { const k = keys[j]; if (k[2] === "rest") return V(); const a = keys[Math.max(0, j - 1)], b = keys[Math.min(n - 1, j + 1)]; return b[1].clone().sub(a[1]).divideScalar(b[0] - a[0]); };
  const m0 = tan(i).multiplyScalar(h), m1 = tan(i + 1).multiplyScalar(h);
  const u2 = u * u, u3 = u2 * u;
  return out.copy(k0[1]).multiplyScalar(2 * u3 - 3 * u2 + 1).addScaledVector(m0, u3 - 2 * u2 + u).addScaledVector(k1[1], -2 * u3 + 3 * u2).addScaledVector(m1, u3 - u2);
}
const kf = (t, x) => [t, V(x, 0, 0)];
/* nerve timing: the impulse ramps up, races, then eases (never stops) into the terminal */
let sTab = null;
function buildSTab() {
  const a = T.dive, b = T.arrive, n = 600, F = [0];
  const v = t => (.4 + .6 * smooth(a, a + .3, t)) * (1 - .6 * smooth(2.75, 3.4, t));
  for (let i = 1; i <= n; i++) { const t = a + (b - a) * i / n; F.push(F[i - 1] + v(t)); }
  sTab = { a, b, n, F, tot: F[n] };
}
function sAt(t) { if (t <= sTab.a) return 0; if (t >= sTab.b) return 1; const x = (t - sTab.a) / (sTab.b - sTab.a) * sTab.n, i = Math.floor(x); return lerp(sTab.F[i], sTab.F[Math.min(sTab.n, i + 1)], x - i) / sTab.tot; }

const _p = V(), _l = V(), _f = V();
function nerveCam(t, out) {
  const s = sAt(t), Nn = NV.nodes.length + 3, sNode = s * Nn;
  const uAPlin = Math.min(.999, NV.apU(sNode)), lag = 2.4 / NV.L, uc = Math.max(0, uAPlin - lag), kc = Math.round(uc * NV.ft.n);
  NV.curve.getPointAt(uc, out.p).addScaledVector(NV.ft.N[kc], 1.1).addScaledVector(NV.ft.B[kc], .4);
  NV.curve.getPointAt(Math.min(1, uc + 6 / NV.L), out.l).addScaledVector(NV.ft.N[kc], .35);
}
/* camera keys are built once the scenes have loaded */
let K = null;
function buildKeys() {
  const ft = P.touchTip, hand = P.touchHand, C0 = ft.clone().lerp(hand, .35);
  const dir = V(.11, .19, .36).normalize();
  K = {};
  K.handP = [[0, ft.clone().add(V(.2, .26, .5))], [.55, ft.clone().add(V(.11, .19, .36))], [T.touch, ft.clone().addScaledVector(dir, .2)], [1.3, ft.clone().addScaledVector(dir, .035)], [T.dive, ft.clone().addScaledVector(dir, .004)]];
  K.handL = [[0, C0.clone()], [.55, C0.clone().lerp(ft, .4)], [T.touch, ft.clone()], [T.dive, ft.clone()]];
  K.handF = [kf(0, 30), kf(T.touch, 24), kf(T.dive, 14)];
  /* from the chase into a sweep past the synapse; two samples of the chase camera seed the tangent */
  const a = { p: V(), l: V() }, b = { p: V(), l: V() };
  nerveCam(T.slow - .2, a); nerveCam(T.slow, b);
  K.synP = [[T.slow - .2, a.p.clone()], [T.slow, b.p.clone()], [3.45, V(-1.15, 1.0, 2.9)], [3.95, V(.5, .45, 2.2)], [4.45, V(.95, .2, 1.4)], [T.post, V(1.95, -.02, .55)], [T.post + .3, V(2.5, -.08, .25)]];
  K.synL = [[T.slow - .2, a.l.clone()], [T.slow, b.l.clone()], [3.45, V(.2, 0, 0)], [3.95, V(.93, 0, 0)], [4.45, V(1.02, 0, 0)], [T.post, V(2.7, -.1, 0)], [T.post + .3, V(3.2, -.12, 0)]];
  K.synF = [kf(T.slow - .2, 48), kf(T.slow, 48), kf(3.45, 42), kf(3.95, 38), kf(4.45, 36), kf(T.post, 52), kf(T.post + .3, 58)];
  /* cortex: in close, the burst, then one long pull-out that settles exactly on the homepage view */
  const A = BR.A, An = BR.An, side = V(0, 1, 0).cross(An).normalize();
  const c0 = A.clone().addScaledVector(An, 2.7).addScaledVector(side, 1.15), c1 = A.clone().addScaledVector(An, 2.0).addScaledVector(side, .75);
  const W = V(2.5, 1.7, 7.4), Lm = A.clone().lerp(V(), .35);
  K.brP = [[T.post, c0], [T.burst, c1], [T.burst + .8, c1.clone().lerp(W, .45)], [T.wide, W], [T.end, V(0, 0, 6.5), "rest"]];
  K.brL = [[T.post, Lm.clone()], [T.burst, Lm.clone()], [T.burst + .8, A.clone().lerp(V(), .7)], [T.wide, V()], [T.end, V(), "rest"]];
  K.brF = [kf(T.post, 40), kf(T.wide, 40), [T.end, V(45, 0, 0), "rest"]];
}
function filmShot(t) {
  const o = { p: V(), l: V(), fov: 34, scene: "person", blur: 0, chroma: 0, flash: 0, s: 0, ts: -1, wave: 0, tb: -1 };
  if (t < T.dive) {
    keyed(K.handP, t, o.p); keyed(K.handL, t, o.l); o.fov = keyed(K.handF, t, _f).x;
    const z = smooth(T.touch + .05, T.dive, t);
    o.blur = z * 1.1; o.chroma = smooth(.3, 1, z); o.flash = smooth(.6, 1, z);
    return o;
  }
  if (t < T.post) {
    o.scene = "nerve";
    if (t < T.slow) { const c = { p: o.p, l: o.l }; nerveCam(t, c); o.fov = 48; }
    else { keyed(K.synP, t, o.p); keyed(K.synL, t, o.l); o.fov = keyed(K.synF, t, _f).x; }
    o.s = sAt(Math.min(t, T.arrive)) * (NV.nodes.length + 3);
    o.ts = t - T.arrive;
    const sp = smooth(T.dive, T.dive + .25, t) * (1 - smooth(T.slow - .3, T.slow + .2, t)), inn = 1 - smooth(T.dive, T.dive + .3, t);
    o.blur = inn * 1.1 + sp * .45 + smooth(T.post - .3, T.post, t) * 1.2; o.chroma = sp * .6 + inn * .8;
    o.flash = inn + smooth(T.post - .25, T.post, t);
    return o;
  }
  o.scene = "brain"; o.wave = smooth(T.post + .05, T.burst + .1, t); o.tb = t - T.burst;
  keyed(K.brP, t, o.p); keyed(K.brL, t, o.l); o.fov = keyed(K.brF, t, _f).x;
  const sh = (1 - smooth(0, .35, t - T.burst)) * smooth(-.05, 0, t - T.burst) * .02; o.p.x += Math.sin(t * 70) * sh; o.p.y += Math.cos(t * 63) * sh;
  o.flash = (1 - smooth(T.post, T.post + .3, t)) * .9;
  o.blur = (1 - smooth(T.post, T.post + .3, t)) + smooth(0, .12, t - T.burst) * (1 - smooth(.12, .8, t - T.burst)) * .8;
  o.chroma = o.blur * .7;
  return o;
}
let lastScene = "";
function setScene(sc) {
  if (sc === lastScene) return; lastScene = sc;
  if (sc === "person") { rpass.scene = P.scene; bloom.threshold = 1.4; bloom.strength = .12; }
  else if (sc === "nerve") { rpass.scene = NV.scene; bloom.threshold = .85; bloom.strength = .6; bloom.radius = .5; }
  else { rpass.scene = scene; scene.background = new THREE.Color(0x07090e); bloom.threshold = .8; bloom.strength = .7; models.forEach((m, i) => { m.g.visible = i === 0; }); BR.setTheme(true); }
  renderer.toneMappingExposure = sc === "person" ? 1.0 : sc === "nerve" ? .85 : .9;
}
function startFilm() {
  film.on = true; film.t = 0; film.done = false; lastScene = ""; html.classList.add("film"); window.scrollTo(0, 0);
  if (lenis) { lenis.scrollTo(0, { immediate: true }); lenis.stop(); }
  const g = models[0].g; g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.scale.setScalar(1);
}
function finishFilm() {
  film.on = false; film.done = true; drag.rx = drag.ry = drag.vx = drag.vy = 0; html.classList.remove("film");
  scene.background = null; rpass.scene = scene; lastScene = "";
  camera.fov = 45; camera.near = .02; camera.updateProjectionMatrix(); camera.position.set(0, 0, 6.5); camera.lookAt(0, 0, 0);
  models.forEach(m => { m.g.visible = true; }); themeGL();
  if (lenis) lenis.start();
}
function filmFrame(dt, tt) {
  film.t = DEBUG_T !== null ? DEBUG_T : Math.min(T.end, film.t + dt);
  const t = film.t, o = filmShot(t);
  setScene(o.scene);
  progEl.style.transform = "scaleX(" + (t / T.end).toFixed(4) + ")";
  fx.uniforms.uBlur.value = o.blur; fx.uniforms.uChroma.value = o.chroma; fx.uniforms.uFlash.value = clamp(o.flash, 0, 1); fx.uniforms.uTime.value = tt;
  if (o.scene === "person") { P.update(t); }
  else if (o.scene === "nerve") { NV.update(o.s, o.ts, tt, 1); }
  else {
    const g = models[0].g;
    if (t > T.wide) {
      /* hand the frame over to the homepage: same camera and model pose the hero uses */
      const e = ease((t - T.wide) / (T.end - T.wide)), hp = heroPose(tt);
      g.position.set(hp.x * e, hp.y * e, 0); g.rotation.set(hp.rx * e, hp.ry * e, 0); g.scale.setScalar(lerp(1, hp.s, e));
      fx.uniforms.uVig.value = .35 * (1 - e);
    } else fx.uniforms.uVig.value = .35;
    BR.update(o.tb, tt, o.wave, 1);
  }
  camera.position.copy(o.p); camera.fov = o.fov; camera.updateProjectionMatrix(); camera.lookAt(o.l);
  composer.render(dt);
  if (DEBUG_T === null && t >= T.end) finishFilm();
}
$("#skip").addEventListener("click", () => { if (film.on) finishFilm(); film.skipReq = true; film.done = true; html.classList.remove("film"); });
addEventListener("keydown", e => { if (e.key === "Escape" && film.on) $("#skip").click(); });
$("#replay").addEventListener("click", () => { if (renderer && film.loaded && !reduce) startFilm(); });

/* ================= Carousel ================= */
const ring = $("#ring"), dots = $("#dots"), label = $("#label"), STEP = 360 / N, panels = [];
let active = -1, R = 700, H = 400, W = 520, pressed = false;
PAGES.forEach((pg, i) => {
  const el = document.createElement("div"); el.className = "panel" + (pg.featured ? " feat" : "");
  el.innerHTML = '<div class="ph"><div class="ico">' + icon(pg.icon, 22) + "</div><div>" + (pg.featured ? '<p class="tag">Featured</p>' : "") + "<h3>" + pg.name + '</h3></div></div><p class="desc">' + pg.blurb + '</p><ul class="pts">' + pg.pts.map(x => "<li>" + x + "</li>").join("") + '</ul><span class="open">Open page ' + icon("arrow", 16) + "</span>";
  el.addEventListener("click", e => { if (i === active) openPage(pg, e); else goPanel(i); });
  ring.appendChild(el); panels.push(el);
  const d = document.createElement("button"); d.type = "button"; d.setAttribute("aria-label", pg.name); d.addEventListener("click", () => goPanel(i)); dots.appendChild(d);
});
$("#prev").innerHTML = icon("left", 18); $("#next").innerHTML = icon("right", 18);
function sizeCar() {
  const m = mobileQ.matches;
  W = Math.min(m ? 460 : 560, innerWidth * .86); H = clamp(innerHeight * .42, m ? 250 : 290, 400);
  R = (W / 2) / Math.tan(Math.PI / N) + 70;
  html.style.setProperty("--w", W + "px"); html.style.setProperty("--h", H + "px");
}
function curF() { return ((lenis ? lenis.animatedScroll : scrollY) - carTop) / per; }
function toF(f) { scrollToY(carTop + clamp(f, 0, N) * per); }
/* The ring is endless: one full turn past the last page is the first page again, so the scroll position
   is moved back by exactly one turn, mid-motion, and the cylinder keeps turning without a seam. */
function shiftScroll(d) {
  if (lenis) {
    lenis.animatedScroll += d; lenis.targetScroll += d;
    const a = lenis.animate; if (a.isRunning) { a.from += d; a.to += d; a.value += d; }
    lenis.preventNextNativeScrollEvent(); lenis.setScroll(lenis.animatedScroll);
  } else window.scrollTo(0, scrollY + d);
}
function wrapCar() {
  if (film.on || ov.classList.contains("open")) return;
  if (curF() >= N - .001) shiftScroll(-N * per);
}
function goStep(d) {
  let r = Math.round(curF());
  if (r + d < 0) { shiftScroll(N * per); r += N; }
  toF(r + d);
}
function goPanel(i) {
  const r = Math.round(curF()), cur = ((r % N) + N) % N;
  let d = i - cur; if (d > N / 2) d -= N; if (d < -N / 2) d += N;
  goStep(d);
}
function frameCar(sy) {
  const f = clamp((sy - carTop) / per, 0, N + 1.5), rot = -f * STEP, idx = ((Math.round(f) % N) + N) % N;
  ring.style.transform = "translateZ(" + (-R) + "px) rotateX(-8deg) rotateY(" + rot + "deg)";
  for (let i = 0; i < N; i++) {
    const a = (((i * STEP + rot) % 360) + 540) % 360 - 180, c = Math.cos(a * Math.PI / 180), k = (c + 1) / 2, el = panels[i];
    el.style.transform = "rotateY(" + (i * STEP) + "deg) translateZ(" + R + "px) scale(" + (.92 + .08 * Math.pow(k, 2)).toFixed(4) + ")";
    el.style.opacity = (.2 + .8 * Math.pow(k, 1.4)).toFixed(3);
    el.style.pointerEvents = Math.abs(a) < 100 ? "auto" : "none";
  }
  if (idx !== active) {
    active = idx;
    panels.forEach((p, i) => p.classList.toggle("act", i === idx));
    [...dots.children].forEach((d, i) => d.classList.toggle("on", i === idx));
    if (label.textContent && !reduce) { label.classList.add("swap"); setTimeout(() => { label.textContent = PAGES[active].name; label.classList.remove("swap"); }, 160); } else label.textContent = PAGES[idx].name;
  }
}
/* gentle snap to the nearest page once scrolling settles */
let snapT = null;
function snap() {
  if (ov.classList.contains("open") || reduce || pressed || film.on) return;
  if (lenis && lenis.isScrolling) { snapT = setTimeout(snap, 120); return; }
  const f = curF(); if (f < -.3) return;
  const r = clamp(Math.round(f), 0, N); if (Math.abs(f - r) < .01) return;
  scrollToY(carTop + r * per, { duration: .7 });
}
function onScrollIdle() { clearTimeout(snapT); snapT = setTimeout(snap, 160); }
if (lenis) lenis.on("scroll", onScrollIdle); else addEventListener("scroll", onScrollIdle, { passive: true });
["pointerdown", "touchstart"].forEach(n => addEventListener(n, () => { pressed = true; }, { passive: true }));
["pointerup", "pointercancel", "touchend", "touchcancel"].forEach(n => addEventListener(n, () => { pressed = false; onScrollIdle(); }, { passive: true }));
$("#prev").addEventListener("click", () => goStep(-1));
$("#next").addEventListener("click", () => goStep(1));
$("#cta").addEventListener("click", () => scrollToY(carTop));
$("#cta2").addEventListener("click", () => scrollToY(carTop));
document.querySelectorAll("[data-go]").forEach(a => a.addEventListener("click", e => { e.preventDefault(); scrollToY(a.dataset.go === "intro" ? introTop : carTop); }));
$("#skiplink").addEventListener("click", e => { e.preventDefault(); scrollToY(carTop, { immediate: true }); });
$("#logo").addEventListener("click", e => { e.preventDefault(); scrollToY(0); });

/* ================= Overlay ================= */
const ov = $("#overlay"), obody = $("#obody"), oext = $("#oext");
function openPage(pg, e) {
  const ox = e && e.clientX ? e.clientX : innerWidth / 2, oy = e && e.clientY ? e.clientY : innerHeight / 2; ov.style.setProperty("--ox", ox + "px"); ov.style.setProperty("--oy", oy + "px");
  $("#otitle").textContent = pg.name; obody.innerHTML = ""; oext.style.display = "none";
  const chip = '<div class="ico">' + icon(pg.icon, 28) + "</div>";
  if (pg.url) { const sp = document.createElement("div"); sp.className = "spin"; sp.setAttribute("aria-hidden", "true"); obody.appendChild(sp); const fr = document.createElement("iframe"); fr.src = pg.url; fr.title = pg.name; fr.addEventListener("load", () => { fr.classList.add("ld"); sp.remove(); }); obody.appendChild(fr); oext.href = pg.url; oext.style.display = ""; }
  else if (pg.featured) { obody.innerHTML = '<div class="page">' + chip + "<h1>" + pg.name + "</h1><p>" + pg.blurb + '</p><div class="note">This page is ready for the ' + pg.name + " website. In <code>js/main.js</code>, find <code>PAGES</code> near the top and set <code>url</code> for “" + pg.name + "” to where the site is hosted. It will then load right here.</div></div>"; }
  else { obody.innerHTML = '<div class="page">' + chip + "<h1>" + pg.name + "</h1><p>" + pg.blurb + "</p><ul>" + pg.pts.map(x => "<li>" + x + "</li>").join("") + "</ul><p>" + pg.body + "</p></div>"; }
  ov.classList.add("open"); ov.setAttribute("aria-hidden", "false"); if (lenis) lenis.stop();
}
function closePage() { ov.classList.remove("open"); ov.setAttribute("aria-hidden", "true"); if (lenis && !film.on) lenis.start(); setTimeout(() => { if (!ov.classList.contains("open")) obody.innerHTML = ""; }, 320); }
$("#oclose").addEventListener("click", closePage);
addEventListener("keydown", e => {
  if (ov.classList.contains("open")) { if (e.key === "Escape") closePage(); return; }
  if (film.on) return;
  const sy = scrollY; if (sy < carTop - vh * .5 || sy > carTop + carH) return;
  if (e.key === "ArrowRight") { e.preventDefault(); goStep(1); }
  else if (e.key === "ArrowLeft") { e.preventDefault(); goStep(-1); }
  else if (e.key === "Enter" && document.activeElement === document.body) openPage(PAGES[active]);
});
const themeBtn = $("#theme");
const SUN = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" aria-hidden="true"><circle cx="12" cy="12" r="4"/><path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/></svg>',
  MOON = '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.985 12.486a9 9 0 1 1-9.473-9.472c.405-.022.617.46.402.803a6 6 0 0 0 8.268 8.268c.344-.215.825-.004.803.401"/></svg>';
function themeLabel() { themeBtn.innerHTML = (isDark() ? SUN + "Light" : MOON + "Dark"); }
function flipTheme() { const n = isDark() ? "light" : "dark"; html.setAttribute("data-theme", n); try { localStorage.setItem("syn-theme", n); } catch (e) { } themeLabel(); themeGL(); }
themeBtn.addEventListener("click", () => {
  if (reduce || !document.startViewTransition) { flipTheme(); return; }
  const r = themeBtn.getBoundingClientRect(), x = r.left + r.width / 2, y = r.top + r.height / 2, rad = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  document.startViewTransition(flipTheme).ready.then(() => {
    html.animate({ clipPath: ["circle(0px at " + x + "px " + y + "px)", "circle(" + rad + "px at " + x + "px " + y + "px)"] }, { duration: 650, easing: "cubic-bezier(.16,1,.3,1)", pseudoElement: "::view-transition-new(root)" });
  });
});
themeLabel();
matchMedia("(prefers-color-scheme: dark)").addEventListener("change", () => { themeLabel(); themeGL(); });

/* ================= Main loop ================= */
/* ================= section colour =================
   Each intro section takes its accent and a faint background tint from the model it shows:
   brain, synapse, cell, DNA, protein, then the house blue for the overview and the carousel. */
const PAL = [
  { d: "#e39a8c", l: "#a4483a", t: "#b0645a" },
  { d: "#efb366", l: "#93560f", t: "#c98f45" },
  { d: "#5cc6c4", l: "#13706f", t: "#2f9ea3" },
  { d: "#7cc79a", l: "#24764a", t: "#4caf7a" },
  { d: "#86acf0", l: "#2a5fae", t: "#3d73c9" },
  { d: "#8db3ee", l: "#1d4f91", t: null }
];
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);
const BASE = { d: rgb("#161513"), l: rgb("#f7f4ee") };
let lastTint = "";
const hexOf = c => "#" + c.map(v => Math.round(v).toString(16).padStart(2, "0")).join("");
function frameTint(p) {
  const dark = isDark(), k = dark ? "d" : "l", q = clamp(p * NB - .5, 0, PAL.length - 1), i = Math.min(PAL.length - 2, Math.floor(q)), f = eio(smooth(.3, .7, q - i));
  const base = BASE[k], amt = dark ? .07 : .06, tint = c => c.t ? mix(base, rgb(c.t), amt) : base;
  const acc = mix(rgb(PAL[i][k]), rgb(PAL[i + 1][k]), f), bg = mix(tint(PAL[i]), tint(PAL[i + 1]), f);
  const key = hexOf(acc) + hexOf(bg);
  if (key === lastTint) return; lastTint = key;
  const st = html.style; st.setProperty("--accent", hexOf(acc)); st.setProperty("--bg", hexOf(bg));
  st.setProperty("--nav", "rgba(" + bg.map(Math.round).join(",") + ",.86)");
}
function frameBeats(p) {
  beats.forEach((b, i) => {
    const c = C(i), q = i === 0 ? Math.max(p, c) : (i === NB - 1 ? Math.min(p, c) : p), o = 1 - smooth(.5 * HW, HW, Math.abs(q - c));
    if (o < .004) { if (b.style.visibility !== "hidden") { b.style.visibility = "hidden"; b.style.pointerEvents = "none"; } return; }
    b.style.visibility = "visible"; b.style.pointerEvents = (o > .6 && !film.on) ? "auto" : "none";
    b.style.transform = "translate3d(0," + ((c - p) * 120).toFixed(1) + "px,0)";
    for (let k = 0; k < b.children.length; k++) {
      const ch = b.children[k], kk = Math.min(k, 4), ok = smooth(.1 * kk, .1 * kk + .6, o);
      ch.style.opacity = ok.toFixed(3);
      /* lines rise out of a soft blur, so each beat reads as one authored moment */
      ch.style.transform = "translate3d(0," + ((1 - ok) * (c > p ? 18 : -18)).toFixed(1) + "px,0)";
      ch.style.filter = ok > .995 ? "" : "blur(" + ((1 - ok) * 6).toFixed(2) + "px)";
    }
  });
  cue.style.opacity = film.on ? "0" : (1 - smooth(0, .03, p)).toFixed(3);
}
const bar = $("#bar");
let last = 0;
function loop(now) {
  const t = now / 1000, dt = Math.min(.05, t - last || .016); last = t;
  if (lenis && !film.on) lenis.raf(now);
  const sy = film.on ? 0 : scrollY;
  const p = clamp((sy - introTop) / Math.max(1, introH - vh), 0, 1);
  frameBeats(p); frameTint(film.on ? 1 : p);
  if (renderer) { if (film.on) filmFrame(dt, t); else if (sy < introTop + introH + vh * .2) frameGL(p, t); }
  wrapCar(); frameCar(film.on ? 0 : scrollY);
  bar.style.transform = "scaleX(" + clamp(sy / Math.max(1, carTop), 0, 1).toFixed(4) + ")";
  requestAnimationFrame(loop);
}
function onResize() { layout(); sizeCar(); resizeGL(); }
initGL(); layout(); sizeCar(); resizeGL();
addEventListener("resize", onResize); addEventListener("load", layout);
if (document.fonts && document.fonts.ready) document.fonts.ready.then(layout);

/* start: the film overlay stays up while the scenes load */
function attachBrain(b) {
  BR = b; models[0].g.add(b.group); b.setTheme(isDark()); b.setPx(renderer.getPixelRatio() * innerHeight / 900);
}
if (!renderer) { html.classList.remove("film"); $("#replay").style.display = "none"; }
else if (reduce || Q.has("nofilm")) {
  html.classList.remove("film"); $("#replay").style.display = reduce ? "none" : "";
  loadBrain("assets/brain.glb", { lite }).then(attachBrain).catch(() => { });
} else {
  html.classList.add("film");
  Promise.all([loadPerson(renderer), loadBrain("assets/brain.glb", { lite })]).then(([p, b]) => {
    P = p; attachBrain(b);
    NV = buildNerve({ lite }); buildSTab(); buildKeys();
    /* compile every scene once so the first frames of each shot don't stall */
    try { renderer.compile(P.scene, camera); renderer.compile(NV.scene, camera); renderer.compile(scene, camera); } catch (e) { }
    film.loaded = true;
    if (film.skipReq) finishFilm(); else startFilm();
  }).catch(err => { console.error(err); film.loaded = false; finishFilm(); $("#replay").style.display = "none"; });
}
requestAnimationFrame(loop);
window.__syn = { film, T, get t() { return film.t; } };
