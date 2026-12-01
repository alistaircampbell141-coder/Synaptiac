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
  { name: "About us", icon: "info", blurb: "Our mission, our story and the people building the bridge between biology ideas and the classroom.", pts: ["Mission and vision", "Our story", "The team"], body: "Tell visitors about Synaptera’s mission, story and team here." },
  { name: "Programs", icon: "book", blurb: "Courses, clubs and training tracks that help students of every level go deeper into biology.", pts: ["Courses and workshops", "Club and team training", "Competition preparation"], body: "List your programs and how students can join." },
  { name: "Resources", icon: "library", blurb: "A growing library of study guides, reading lists and links curated for biology learners.", pts: ["Study guides", "Reading lists", "Downloads"], body: "Add study guides, reading lists and helpful links here." },
  { name: "Community", icon: "users", blurb: "Student teams, mentors and partner schools learning from one another.", pts: ["Student stories", "Mentors", "Partner schools"], body: "Highlight your community, partner schools and success stories." },
  { name: "Events", icon: "calendar", blurb: "Competitions, workshops and meetups that bring the community together throughout the year.", pts: ["Upcoming dates", "Workshops", "Competitions"], body: "Post your upcoming events and dates here." },
  { name: "Contact", icon: "mail", blurb: "Questions, partnerships or feedback: reach the Synaptera team.", pts: ["Email", "Social links", "Partnerships"], body: "Add an email address, social links or a contact form here." }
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
   0–1.85 a hand picks up a pencil and sets it on the page · 1.85–2.55 snap zoom into the fingertip · 2.55–5.6 inside the nerve
   5.6–8.4 slow motion at the synapse · 8.4–9.5 the cortex lights up · 9.5–13.2 the burst becomes the homepage */
const T = { touch: PT.touch, dive: 2.55, slow: 5.35, arrive: 5.75, post: 8.4, burst: 9.5, wide: 12.2, end: 13.2 };
const film = { on: false, t: 0, skipReq: false, loaded: false, done: false };
const CAPS = [[0, "Touch", "Receptors in the fingertip fire as it grips the pencil"], [T.dive, "Signal", "The impulse leaps between gaps in the myelin at about 70 meters per second"], [5.6, "Synapse", "At the synapse it slows: chemical messengers cross a gap about 20 nanometers wide"], [T.post, "Cortex", "The message reaches the somatosensory cortex, where touch becomes perception"], [T.burst + .5, "Synaptera", "The bridge between ideas and implementation for biology learning"]];
let capIdx = -1;
const capEl = $("#cap"), progEl = $("#prog");
function words(el, txt) { el.setAttribute("aria-label", txt); el.innerHTML = txt.split(" ").map((w, k) => '<span class="w" aria-hidden="true" style="--i:' + k + '">' + w + "</span>").join(" "); }
function setCap(i) {
  if (i === capIdx) return; capIdx = i; capEl.style.opacity = 0;
  setTimeout(() => { const c = CAPS[i]; if (!c) return; words($("#capT"), c[1]); words($("#capD"), c[2]); capEl.style.opacity = 1; }, 220);
}
/* nerve timing: speed profile integrated once so the impulse ramps up, cruises, then slows into the terminal */
let sTab = null;
function buildSTab() {
  const a = T.dive, b = T.arrive, n = 600, F = [0];
  const v = t => (.35 + .65 * smooth(a, a + .35, t)) * (1 - .9 * smooth(4.55, 5.45, t));
  for (let i = 1; i <= n; i++) { const t = a + (b - a) * i / n; F.push(F[i - 1] + v(t)); }
  sTab = { a, b, n, F, tot: F[n] };
}
function sAt(t) { if (t <= sTab.a) return 0; if (t >= sTab.b) return 1; const x = (t - sTab.a) / (sTab.b - sTab.a) * sTab.n, i = Math.floor(x); return lerp(sTab.F[i], sTab.F[Math.min(sTab.n, i + 1)], x - i) / sTab.tot; }

const _p = V(), _l = V(), camP = V(), camL = V();
const SYN_K = [[6.0, V(-1.2, 1.05, 3.0), V(.2, 0, 0), 42], [6.9, V(.5, .42, 2.25), V(.93, 0, 0), 38], [7.9, V(.92, .2, 1.42), V(1.02, 0, 0), 35], [T.post, V(1.95, -.02, .55), V(2.7, -.1, 0), 55]];
function nerveCam(t, out) {
  const s = sAt(t), Nn = NV.nodes.length + 3, sNode = s * Nn;
  const uAPlin = Math.min(.999, NV.apU(sNode)), k = Math.round(uAPlin * NV.ft.n);
  const lag = lerp(2.2, 3.4, smooth(4.6, 5.4, t)) / NV.L, uc = Math.max(0, uAPlin - lag), kc = Math.round(uc * NV.ft.n);
  NV.curve.getPointAt(uc, out.p).addScaledVector(NV.ft.N[kc], lerp(1.05, 1.5, smooth(4.7, 5.4, t))).addScaledVector(NV.ft.B[kc], lerp(.32, .9, smooth(4.7, 5.4, t)));
  NV.curve.getPointAt(Math.min(1, uc + 6 / NV.L), out.l).addScaledVector(NV.ft.N[kc], .35);
  out.fov = 48; out.s = sNode;
}
function filmShot(t) {
  const o = { p: V(), l: V(), fov: 34, scene: "person", blur: 0, chroma: 0, flash: 0, s: 0, ts: -1, wave: 0, tb: -1 };
  if (t < T.dive) {
    /* a slow push-in on the hand over the page, then a snap zoom into the index fingertip */
    const k = ease(t / T.touch);
    const C = V(lerp(-.255, -.24, k), lerp(1.02, 1.035, k), lerp(.325, .29, k));
    o.p.copy(C).add(V(lerp(.16, .03, k), lerp(.22, .21, k), lerp(.42, .34, k))); o.l.copy(C); o.fov = lerp(28, 25, k);
    if (t > T.touch - .05) {
      const z = (t - (T.touch - .05)) / (T.dive - T.touch + .05), tip = P.fingertip;
      const dir = o.p.clone().sub(tip).normalize();
      const near = tip.clone().addScaledVector(dir, .085), into = tip.clone().addScaledVector(dir, .006);
      const from = o.p.clone();
      if (z < .7) o.p.copy(from).lerp(near, eio(z / .7)); else o.p.copy(near).lerp(into, Math.pow((z - .7) / .3, 2));
      o.l.lerp(tip, eio(Math.min(1, z * 1.4))); o.fov = 24 - 8 * eio(z);
      o.blur = smooth(.35, 1, z) * 1.1; o.chroma = smooth(.5, 1, z); o.flash = smooth(.72, 1, z);
      const sh = (1 - smooth(0, .25, t - T.touch)) * smooth(-.02, 0, t - T.touch) * .002; o.p.x += Math.sin(t * 90) * sh; o.p.y += Math.cos(t * 77) * sh;
    }
    return o;
  }
  if (t < T.post) {
    o.scene = "nerve";
    const c = {}; c.p = V(); c.l = V(); nerveCam(Math.min(t, T.slow), c);
    o.p.copy(c.p); o.l.copy(c.l); o.fov = c.fov;
    o.s = sAt(Math.min(t, T.arrive)) * (NV.nodes.length + 3);
    if (t > T.slow) {
      let prev = [T.slow, c.p, c.l, c.fov];
      for (let i = 0; i < SYN_K.length; i++) {
        const k = SYN_K[i]; if (t <= k[0]) { const e = eio((t - prev[0]) / (k[0] - prev[0])); o.p.copy(prev[1]).lerp(k[1], e); o.l.copy(prev[2]).lerp(k[2], e); o.fov = lerp(prev[3], k[3], e); break; }
        prev = k;
      }
    }
    o.ts = t - T.arrive;
    const sp = smooth(T.dive, T.dive + .3, t) * (1 - smooth(4.4, 5.3, t));
    o.blur = (1 - smooth(T.dive, T.dive + .35, t)) * 1.1 + sp * .45; o.chroma = sp * .6 + (1 - smooth(T.dive, T.dive + .3, t)) * .8;
    o.flash = (1 - smooth(T.dive, T.dive + .3, t)) + smooth(T.post - .28, T.post, t);
    o.blur += smooth(T.post - .35, T.post, t) * 1.2;
    return o;
  }
  o.scene = "brain"; o.wave = smooth(T.post + .05, T.burst + .1, t); o.tb = t - T.burst;
  const A = BR.A, An = BR.An, side = V(0, 1, 0).cross(An).normalize();
  const c0 = A.clone().addScaledVector(An, 2.6).addScaledVector(side, 1.1), c1 = A.clone().addScaledVector(An, 2.1).addScaledVector(side, .8);
  const W = V(2.5, 1.7, 7.4);
  if (t < T.burst) { const e = ease((t - T.post) / (T.burst - T.post)); o.p.copy(c0).lerp(c1, e); o.l.copy(A).lerp(V(0, 0, 0), .35); o.fov = 40; }
  else { const e = expo((t - T.burst) / (T.wide - T.burst) * .9); o.p.copy(c1).lerp(W, e); o.l.copy(A).lerp(V(0, 0, 0), .35 + .65 * eout((t - T.burst) / 1.6)); o.fov = 40;
    const sh = (1 - smooth(0, .4, t - T.burst)) * .02; o.p.x += Math.sin(t * 70) * sh; o.p.y += Math.cos(t * 63) * sh; }
  o.flash = (1 - smooth(T.post, T.post + .3, t)) * .9;
  o.blur = (1 - smooth(T.post, T.post + .35, t)) * 1 + smooth(0, .15, t - T.burst) * (1 - smooth(.15, 1, t - T.burst)) * .8;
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
  film.on = true; film.t = 0; film.done = false; capIdx = -1; lastScene = ""; html.classList.add("film"); window.scrollTo(0, 0);
  if (lenis) { lenis.scrollTo(0, { immediate: true }); lenis.stop(); }
  const g = models[0].g; g.position.set(0, 0, 0); g.rotation.set(0, 0, 0); g.scale.setScalar(1);
  $("#capT").textContent = ""; $("#capD").textContent = ""; setCap(0);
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
  setCap(t < T.dive ? 0 : t < 5.6 ? 1 : t < T.post ? 2 : t < T.burst + .5 ? 3 : 4);
  progEl.style.transform = "scaleX(" + (t / T.end).toFixed(4) + ")";
  fx.uniforms.uBlur.value = o.blur; fx.uniforms.uChroma.value = o.chroma; fx.uniforms.uFlash.value = clamp(o.flash, 0, 1); fx.uniforms.uTime.value = tt;
  if (o.scene === "person") { P.update(Math.min(t, 2.9)); }
  else if (o.scene === "nerve") { NV.update(o.s, o.ts, tt, 1); }
  else {
    const g = models[0].g;
    if (t > T.wide) {
      /* hand the frame over to the homepage: same camera and model pose the hero uses */
      const e = eio((t - T.wide) / (T.end - T.wide)), hp = heroPose(tt);
      g.position.set(hp.x * e, hp.y * e, 0); g.rotation.set(hp.rx * e, hp.ry * e, 0); g.scale.setScalar(lerp(1, hp.s, e));
      o.p.lerp(V(0, 0, 6.5), e); o.l.lerp(V(0, 0, 0), e); o.fov = lerp(o.fov, 45, e);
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
const capLoad = $("#capT");
function attachBrain(b) {
  BR = b; models[0].g.add(b.group); b.setTheme(isDark()); b.setPx(renderer.getPixelRatio() * innerHeight / 900);
}
if (!renderer) { html.classList.remove("film"); $("#replay").style.display = "none"; }
else if (reduce || Q.has("nofilm")) {
  html.classList.remove("film"); $("#replay").style.display = reduce ? "none" : "";
  loadBrain("assets/brain.glb", { lite }).then(attachBrain).catch(() => { });
} else {
  html.classList.add("film");
  if (capLoad) capLoad.textContent = "Loading";
  Promise.all([loadPerson(renderer), loadBrain("assets/brain.glb", { lite })]).then(([p, b]) => {
    P = p; attachBrain(b);
    NV = buildNerve({ lite }); buildSTab();
    /* compile every scene once so the first frames of each shot don't stall */
    try { renderer.compile(P.scene, camera); renderer.compile(NV.scene, camera); renderer.compile(scene, camera); } catch (e) { }
    film.loaded = true;
    if (film.skipReq) finishFilm(); else startFilm();
  }).catch(err => { console.error(err); film.loaded = false; finishFilm(); $("#replay").style.display = "none"; });
}
requestAnimationFrame(loop);
window.__syn = { film, T, get t() { return film.t; } };
