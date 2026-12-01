/* Homepage models that follow the intro: cell, DNA and protein (ported from the earlier version). */
import * as THREE from "three";
import { buildSynapse } from "./nerve.js";
function clamp(x,a,b){return Math.max(a,Math.min(b,x))}
function V(x,y,z){return new THREE.Vector3(x,y,z)}
function rnd(s){var x=Math.sin(s*127.1)*43758.5453;return x-Math.floor(x)}
function noiseTex(seed){
  var c=document.createElement("canvas");c.width=c.height=128;var x=c.getContext("2d"),d=x.createImageData(128,128);
  for(var j=0;j<128;j++)for(var i=0;i<128;i++){
    var v=.5+.22*Math.sin(i*.2945+seed)*Math.sin(j*.2454+seed*1.7)+.16*Math.sin((i+j)*.1473+seed*2.3)+.12*(rnd(i*131+j*7+seed)-.5);
    var k=(j*128+i)*4,g=clamp(v*255,0,255);d.data[k]=d.data[k+1]=d.data[k+2]=g;d.data[k+3]=255;
  }
  x.putImageData(d,0,0);var t=new THREE.CanvasTexture(c);t.wrapS=t.wrapT=THREE.RepeatWrapping;t.repeat.set(3,3);return t;
}
function displace(geo,amp,freq,seed){
  var pa=geo.attributes.position,v=new THREE.Vector3();
  for(var i=0;i<pa.count;i++){v.fromBufferAttribute(pa,i);
    var n=Math.sin(v.x*freq+seed)*Math.sin(v.y*freq*1.3+seed*2)*Math.sin(v.z*freq*.9+seed*3);
    v.multiplyScalar(1+amp*n);pa.setXYZ(i,v.x,v.y,v.z)}
  geo.computeVertexNormals();return geo;
}
function phys(c,o){return new THREE.MeshPhysicalMaterial(Object.assign({color:c,roughness:.4,metalness:0,clearcoat:.8,clearcoatRoughness:.25},o||{}))}
function glow(c,op){return new THREE.MeshBasicMaterial({color:c,transparent:true,opacity:op,depthWrite:false})}
/* soft radial glow, drawn once and shared by every sprite (cheap stand-in for bloom) */
var _glowTex=null;
function glowTex(){
  if(_glowTex)return _glowTex;
  var c=document.createElement("canvas");c.width=c.height=64;var x=c.getContext("2d"),g=x.createRadialGradient(32,32,0,32,32,32);
  g.addColorStop(0,"rgba(255,255,255,1)");g.addColorStop(.18,"rgba(255,255,255,.55)");g.addColorStop(.45,"rgba(255,255,255,.14)");g.addColorStop(1,"rgba(255,255,255,0)");
  x.fillStyle=g;x.fillRect(0,0,64,64);_glowTex=new THREE.CanvasTexture(c);return _glowTex;
}
function glowSprite(c,op,s){var sp=new THREE.Sprite(new THREE.SpriteMaterial({map:glowTex(),color:c,transparent:true,opacity:op,depthWrite:false,blending:THREE.AdditiveBlending}));sp.scale.set(s,s,1);return sp}
/* Adds a fresnel rim (light catching the silhouette) and, optionally, fine fibre striations
   computed from object-space position, so UV-less anatomy meshes still read as tissue. */
function rimify(m,o){
  o=Object.assign({rim:0xffffff,pow:2.6,str:.5,fib:0,fibAmp:0,pores:0},o||{});
  m.userData.rim={value:new THREE.Color(o.rim)};m.userData.rimStr={value:o.str};
  m.onBeforeCompile=function(sh){
    sh.uniforms.uRim=m.userData.rim;sh.uniforms.uRimStr=m.userData.rimStr;
    sh.vertexShader=sh.vertexShader.replace("#include <common>","#include <common>\nvarying vec3 vObj;").replace("#include <begin_vertex>","#include <begin_vertex>\nvObj=position;");
    var f="";
    if(o.fib)f+="float fb=sin(vObj.y*"+o.fib.toFixed(1)+"+sin(vObj.x*"+(o.fib*.31).toFixed(1)+")*1.7+sin(vObj.z*"+(o.fib*.23).toFixed(1)+")*1.3);diffuseColor.rgb*=1.0-"+o.fibAmp.toFixed(3)+"*(0.5+0.5*fb);\n";
    if(o.pores)f+="float pn=fract(sin(dot(floor(vObj*"+o.pores.toFixed(1)+"),vec3(12.9898,78.233,37.719)))*43758.5453);diffuseColor.rgb*=0.94+0.08*pn;\n";
    sh.fragmentShader=sh.fragmentShader.replace("#include <common>","#include <common>\nvarying vec3 vObj;uniform vec3 uRim;uniform float uRimStr;")
      .replace("#include <color_fragment>","#include <color_fragment>\n"+f)
      .replace("#include <emissivemap_fragment>","#include <emissivemap_fragment>\ntotalEmissiveRadiance+=uRim*uRimStr*pow(1.0-abs(dot(normal,normalize(vViewPosition))),"+o.pow.toFixed(2)+");");
  };
  m.customProgramCacheKey=function(){return "rim"+o.fib+"_"+o.pores+"_"+o.pow};
  return m;
}
/* x-ray skin: only the silhouette shows, like a clinical render */
function xraySkin(base){
  var m=new THREE.ShaderMaterial({transparent:true,depthWrite:false,side:THREE.FrontSide,
    uniforms:{uOp:{value:1},uCol:{value:new THREE.Color(0x9cc3ff)},uCore:{value:new THREE.Color(0xe9b596)}},
    vertexShader:"varying vec3 vN;varying vec3 vV;void main(){vec4 mv=modelViewMatrix*vec4(position,1.0);vN=normalize(normalMatrix*normal);vV=normalize(-mv.xyz);gl_Position=projectionMatrix*mv;}",
    fragmentShader:"uniform float uOp;uniform vec3 uCol;uniform vec3 uCore;varying vec3 vN;varying vec3 vV;void main(){float f=pow(1.0-abs(dot(normalize(vN),normalize(vV))),2.2);gl_FragColor=vec4(mix(uCore*.55,uCol,f),(0.035+0.5*f)*uOp);}"});
  m.userData.base=base;fadeMats.push(m);return m;
}
function link(p,q,r,m){
  var d=new THREE.Vector3().subVectors(q,p),l=d.length(),me=new THREE.Mesh(new THREE.CylinderGeometry(r,r,l,10),m);
  me.position.copy(p).addScaledVector(d,.5);me.quaternion.setFromUnitVectors(V(0,1,0),d.normalize());return me;
}
function tube(p3,r,m,seg){return new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p3),seg||48,r,14,false),m)}
function wrap(o){var g=new THREE.Group();g.add(o.g);o.g=g;return o}

function buildCell(){
  var g=new THREE.Group(),nt=noiseTex(8);
  g.add(new THREE.Mesh(new THREE.SphereGeometry(1.3,64,64),phys(0x3aa3a8,{transparent:true,opacity:.26,roughness:.25,clearcoat:1,side:THREE.DoubleSide,depthWrite:false,bumpMap:nt,bumpScale:.5})));
  g.add(new THREE.Mesh(new THREE.SphereGeometry(1.22,32,32),glow(0x4a8fc0,.08)));
  g.add(new THREE.Mesh(new THREE.IcosahedronGeometry(1.34,2),new THREE.MeshBasicMaterial({color:0x3aa3a8,wireframe:true,transparent:true,opacity:.1})));
  var nuc=new THREE.Mesh(displace(new THREE.SphereGeometry(.5,48,48),.05,4,2),phys(0x4a5fc0,{transparent:true,opacity:.5,bumpMap:nt,bumpScale:1.2,roughness:.5,side:THREE.DoubleSide,depthWrite:false}));nuc.position.set(-.2,.1,0);g.add(nuc);
  var nl=new THREE.Mesh(new THREE.SphereGeometry(.15,24,24),phys(0xd6457f,{emissive:0xd6457f,emissiveIntensity:.35}));nl.position.set(-.3,.18,.18);g.add(nl);
  var ck=new THREE.Mesh(new THREE.TorusKnotGeometry(.18,.03,120,10,3,4),phys(0x8fa2f0,{roughness:.4}));ck.position.set(-.12,.02,-.08);g.add(ck);
  var pp=phys(0xe9eefb,{roughness:.4}),pgm=new THREE.TorusGeometry(.035,.012,8,14);
  for(var i=0;i<22;i++){var th=rnd(i+300)*6.283,ph=Math.acos(rnd(i+330)*2-1),n=V(Math.sin(ph)*Math.cos(th),Math.sin(ph)*Math.sin(th),Math.cos(ph)),p=new THREE.Mesh(pgm,pp);p.position.copy(n).multiplyScalar(.51).add(nuc.position);p.lookAt(p.position.clone().add(n));g.add(p)}
  /* rough ER: folded sheets wrapped around the nucleus */
  var er=phys(0x8e6bbf,{roughness:.4,transparent:true,opacity:.7,side:THREE.DoubleSide});
  for(i=0;i<5;i++){var s=new THREE.Mesh(new THREE.SphereGeometry(.66+i*.045,40,20,i*.9,Math.PI*1.25,.25+i*.1,1.9),er);s.position.copy(nuc.position);s.rotation.set(i*.7,i*1.1,0);g.add(s)}
  var mm=phys(0xd9784a,{bumpMap:nt,bumpScale:1,roughness:.5,transparent:true,opacity:.85}),sg=new THREE.SphereGeometry(.17,28,28),cr=phys(0xf0b08a,{roughness:.5});
  for(i=0;i<8;i++){var m=new THREE.Mesh(displace(sg.clone(),.08,7,i),mm),t1=rnd(i+20)*6.283,p1=Math.acos(rnd(i+40)*2-1),r=.7+rnd(i+60)*.35;
    m.position.set(r*Math.sin(p1)*Math.cos(t1),r*Math.sin(p1)*Math.sin(t1),r*Math.cos(p1));m.scale.set(1.8,.8,.8);m.rotation.set(rnd(i)*3,rnd(i+5)*3,rnd(i+8)*3);g.add(m);
    for(var k=-1;k<=1;k++){var cs=new THREE.Mesh(new THREE.CylinderGeometry(.12,.12,.012,14),cr);cs.position.x=k*.06;cs.rotation.z=Math.PI/2;m.add(cs)}}
  var gm=phys(0xe0b04a,{roughness:.4});
  for(i=0;i<5;i++){var gs=new THREE.Mesh(new THREE.SphereGeometry(.3,28,16),gm);gs.scale.set(1,.16,.7-i*.05);gs.position.set(.62,-.5+i*.085,-.45);gs.rotation.z=.3;g.add(gs)}
  var lm=phys(0x4caf7a,{emissive:0x2e8f5a,emissiveIntensity:.25}),lg=new THREE.SphereGeometry(.06,14,14);
  for(i=0;i<16;i++){var v=new THREE.Mesh(lg,lm),t2=rnd(i+80)*6.283,p3=Math.acos(rnd(i+99)*2-1),r2=.5+rnd(i+120)*.7;
    v.position.set(r2*Math.sin(p3)*Math.cos(t2),r2*Math.sin(p3)*Math.sin(t2),r2*Math.cos(p3));g.add(v)}
  /* microtubules */
  var mt=phys(0x8a96a8,{roughness:.5});
  for(i=0;i<14;i++){var d=V(rnd(i+500)-.5,rnd(i+520)-.5,rnd(i+540)-.5).normalize(),o=V(-.2,.1,0).addScaledVector(d,.55),e=V(0,0,0).addScaledVector(d,1.15);
    g.add(tube([o,o.clone().lerp(e,.5).add(V(rnd(i+560)*.1,rnd(i+580)*.1,0)),e],.011,mt,24))}
  return wrap({g:g,base:1.15,tilt:.25});
}
function buildDNA(){
  var g=new THREE.Group(),pairs=30,rise=.13,rad=.6,off2=2.4,ph=.4;
  function P(i,s,r){var a=i*ph+s*off2;return V(Math.cos(a)*(r||rad),(i-pairs/2)*rise,Math.sin(a)*(r||rad))}
  var sm=[phys(0x1f4f9c,{roughness:.25,emissive:0x1f4f9c,emissiveIntensity:.05}),phys(0x0b7a75,{roughness:.25,emissive:0x0b7a75,emissiveIntensity:.05})];
  [0,1].forEach(function(s){var pp=[];for(var j=-1;j<=pairs*4+1;j++)pp.push(P(j/4,s));
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pp),pairs*10,.05,12,false),sm[s]));
    var sg=new THREE.SphereGeometry(.1,20,20),su=new THREE.SphereGeometry(.065,14,14);
    for(var i=0;i<=pairs;i++){var b=new THREE.Mesh(sg,sm[s]);b.position.copy(P(i,s));g.add(b);var u=new THREE.Mesh(su,sm[s]);u.position.copy(P(i+.5,s,rad-.05));g.add(u)}});
  var cols=[[0xc2562f,0xe0b04a],[0x4caf7a,0x5a8fd6]];
  for(var i=0;i<=pairs;i++){
    var A=P(i,0,rad-.05),B=P(i,1,rad-.05),M=A.clone().lerp(B,.5),c=cols[Math.floor(rnd(i+3)*2)],fl=rnd(i+9)>.5,c1=c[fl?1:0],c2=c[fl?0:1];
    g.add(link(A,M,.036,phys(c1,{emissive:c1,emissiveIntensity:.15,roughness:.3})));
    g.add(link(M,B,.036,phys(c2,{emissive:c2,emissiveIntensity:.15,roughness:.3})));
    var h=new THREE.Mesh(new THREE.SphereGeometry(.03,10,10),phys(0xffffff,{roughness:.2}));h.position.copy(M);g.add(h);
  }
  return wrap({g:g,base:.95,tilt:.35});
}
function buildProtein(){
  var g=new THREE.Group();
  function B(t){return V(Math.sin(3*t+.3)*1.1+Math.sin(7*t)*.2,Math.cos(2*t)+Math.cos(5*t+1)*.3,Math.sin(5*t+1.2)*.85)}
  var SEG=[[0,.7,0],[.7,1.7,1],[1.7,1.95,0],[1.95,2.65,2],[2.65,2.9,0],[2.9,3.9,1],[3.9,4.15,0],[4.15,4.85,2],[4.85,5.1,0],[5.1,6.1,1],[6.1,6.283,0]];
  var mats=[phys(0x8a96a8,{roughness:.5}),phys(0x2a6fc9,{roughness:.28}),phys(0xd9784a,{roughness:.3})],ref=V(0,1,0);
  SEG.forEach(function(s){
    var n=s[2]===1?90:40,pp=[];
    for(var i=0;i<=n;i++){var u=i/n,t=s[0]+(s[1]-s[0])*u,c=B(t),T=B(t+.01).sub(B(t-.01)).normalize(),Nn=new THREE.Vector3().crossVectors(T,ref).normalize(),Bn=new THREE.Vector3().crossVectors(T,Nn);
      if(s[2]===1){var a=u*(s[1]-s[0])*14,am=.2*Math.pow(Math.sin(Math.PI*u),.5);c.addScaledVector(Nn,Math.cos(a)*am).addScaledVector(Bn,Math.sin(a)*am)}
      pp.push(c)}
    g.add(new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pp),n*3,s[2]===1?.07:(s[2]===2?.055:.035),10,false),mats[s[2]]));
    if(s[2]===2){var dir=pp[n].clone().sub(pp[n-1]).normalize(),cone=new THREE.Mesh(new THREE.ConeGeometry(.12,.28,16),mats[2]);
      cone.position.copy(pp[n]).addScaledVector(dir,.1);cone.quaternion.setFromUnitVectors(V(0,1,0),dir);g.add(cone)}
  });
  var site=new THREE.Mesh(new THREE.SphereGeometry(.09,20,20),phys(0xe0b04a,{emissive:0xe0b04a,emissiveIntensity:.6}));site.position.copy(B(2.3)).multiplyScalar(.6);g.add(site);
  return wrap({g:g,base:1.05,tilt:.2});
}



export function buildHeroModels(lite){
  const syn=buildSynapse({compact:true,lite:true}),sg=new THREE.Group();
  syn.g.position.set(-.75,0,0);sg.add(syn.g);
  const s={g:new THREE.Group(),base:.62,tilt:.12,sway:true};s.g.add(sg);
  s.upd=t=>{const ts=(t%3.4)-.3;syn.update(ts,t)};
  return [s,buildCell(),buildDNA(),buildProtein()];
}
