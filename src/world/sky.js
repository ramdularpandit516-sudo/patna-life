// Sky dome, sun/moon, fog and time-of-day colour grading.
import * as THREE from 'three';

const C = (hex) => new THREE.Color(hex);
const NIGHT = { top: C('#0b1534'), hor: C('#2a3764'), sun: C('#b9c6ee'), si: 0.82, hi: 0.96, hs: C('#40518a'), hg: C('#2e2d3a'), fog: C('#202c4c'), cloud: C('#303a5c') };
// Keyframes across 24h. `si` sun/moon intensity, `hi` hemisphere, `hs/hg` hemi sky/ground.
const KEYS = [
  { h: 0.0, ...NIGHT },
  { h: 4.7, ...NIGHT },
  { h: 5.5, top: C('#1c2c5c'), hor: C('#c0705a'), sun: C('#ff9d6b'), si: 1.05, hi: 0.98, hs: C('#4a5680'), hg: C('#3a2f2a'), fog: C('#7c6a74'), cloud: C('#6a6478') },
  { h: 6.6, top: C('#2d5fae'), hor: C('#f6b47c'), sun: C('#ffd09c'), si: 2.5, hi: 1.16, hs: C('#98b3dc'), hg: C('#806b55'), fog: C('#e4bb98'), cloud: C('#e0bfae') },
  { h: 8.3, top: C('#2f76d2'), hor: C('#a9d2f2'), sun: C('#fff0d4'), si: 2.95, hi: 1.28, hs: C('#a9cbf5'), hg: C('#8e806b'), fog: C('#c6d6e4'), cloud: C('#f4f6fa') },
  { h: 12.0, top: C('#2b6fd4'), hor: C('#b5daf6'), sun: C('#fff8ea'), si: 3.15, hi: 1.36, hs: C('#b2d2f8'), hg: C('#978a74'), fog: C('#cbdbe8'), cloud: C('#ffffff') },
  { h: 15.8, top: C('#3577cb'), hor: C('#c4dcea'), sun: C('#ffeccd'), si: 2.95, hi: 1.26, hs: C('#a9c8ef'), hg: C('#93826c'), fog: C('#d0d6d6'), cloud: C('#f8f5f0') },
  { h: 17.3, top: C('#3b64ad'), hor: C('#f4b77e'), sun: C('#ffc07a'), si: 3.05, hi: 1.32, hs: C('#a3b6de'), hg: C('#93755a'), fog: C('#edc49c'), cloud: C('#f8d2b2') },
  { h: 18.25, top: C('#3d5c9c'), hor: C('#e9a87f'), sun: C('#ff9d63'), si: 2.5, hi: 1.28, hs: C('#9aa3cf'), hg: C('#7d6a58'), fog: C('#cfae94'), cloud: C('#d8ab98') },
  { h: 19.05, top: C('#2b3b6c'), hor: C('#cf8d74'), sun: C('#f19172'), si: 1.35, hi: 1.0, hs: C('#5f6a9c'), hg: C('#463b3d'), fog: C('#8d7668'), cloud: C('#7e7280') },
  { h: 19.9, ...NIGHT },
  { h: 24.0, ...NIGHT },
];

const SKY_VERT = `
varying vec3 vDir;
void main() {
  vDir = normalize(position);
  vec4 mv = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mv;
}`;
const SKY_FRAG = `
uniform vec3 topColor;
uniform vec3 horizonColor;
uniform vec3 glowColor;
uniform vec3 bodyDir;
uniform float bodyPower;
uniform float glowAmt;
uniform vec3 cloudColor;
uniform float cloudAmt;
varying vec3 vDir;
float hash(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float noise(vec2 p){
  vec2 i = floor(p), f = fract(p);
  f = f*f*(3.0-2.0*f);
  return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y);
}
void main() {
  vec3 d = normalize(vDir);
  float h = clamp(d.y, 0.0, 1.0);
  vec3 col = mix(horizonColor, topColor, pow(h, 0.42));
  // soft sun / moon halo + disc
  float sd = max(dot(d, normalize(bodyDir)), 0.0);
  col += glowColor * pow(sd, 7.0) * 0.38 * glowAmt;
  col += glowColor * smoothstep(0.9982, 0.9994, sd) * 2.4 * glowAmt;
  // stylised cloud bands (cheap fbm)
  if (cloudAmt > 0.02 && d.y > 0.0) {
    vec2 uv = d.xz / (d.y + 0.22) * 1.7;
    float n = noise(uv * 1.9) * 0.55 + noise(uv * 4.3 + 7.0) * 0.3 + noise(uv * 9.1 + 13.0) * 0.15;
    float band = smoothstep(0.52 - cloudAmt * 0.26, 0.78, n) * smoothstep(0.0, 0.16, d.y);
    col = mix(col, cloudColor, band * (0.5 + 0.45 * cloudAmt));
  }
  // below-horizon ground haze
  col = mix(col, horizonColor * 0.82, smoothstep(0.0, -0.12, d.y));
  gl_FragColor = vec4(col, 1.0);
}`;

const tmpA = new THREE.Color(), tmpB = new THREE.Color();
const tmpKey = { top: new THREE.Color(), hor: new THREE.Color(), sun: new THREE.Color(), hs: new THREE.Color(), hg: new THREE.Color(), fog: new THREE.Color(), cloud: new THREE.Color(), si: 1, hi: 1 };

function sampleKeys(hour, out) {
  let a = KEYS[0], b = KEYS[KEYS.length - 1];
  for (let i = 0; i < KEYS.length - 1; i++) {
    if (hour >= KEYS[i].h && hour <= KEYS[i + 1].h) { a = KEYS[i]; b = KEYS[i + 1]; break; }
  }
  const t = b.h === a.h ? 0 : (hour - a.h) / (b.h - a.h);
  out.top.copy(a.top).lerp(b.top, t);
  out.hor.copy(a.hor).lerp(b.hor, t);
  out.sun.copy(a.sun).lerp(b.sun, t);
  out.hs.copy(a.hs).lerp(b.hs, t);
  out.hg.copy(a.hg).lerp(b.hg, t);
  out.fog.copy(a.fog).lerp(b.fog, t);
  out.cloud.copy(a.cloud).lerp(b.cloud, t);
  out.si = a.si + (b.si - a.si) * t;
  out.hi = a.hi + (b.hi - a.hi) * t;
  return out;
}

export function createSky(scene) {
  const uniforms = {
    topColor: { value: new THREE.Color('#3a80d6') },
    horizonColor: { value: new THREE.Color('#c6e0f4') },
    glowColor: { value: new THREE.Color('#fff0d6') },
    bodyDir: { value: new THREE.Vector3(0, 1, 0.4) },
    bodyPower: { value: 1 },
    glowAmt: { value: 1 },
    cloudColor: { value: new THREE.Color('#ffffff') },
    cloudAmt: { value: 0.2 },
  };
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(1500, 28, 16),
    new THREE.ShaderMaterial({ uniforms, vertexShader: SKY_VERT, fragmentShader: SKY_FRAG, side: THREE.BackSide, depthWrite: false, fog: false })
  );
  dome.frustumCulled = false;
  dome.renderOrder = -10;
  scene.add(dome);

  // stars
  const starGeo = new THREE.BufferGeometry();
  const N = 420, pos = new Float32Array(N * 3);
  let s = 1234567;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; };
  for (let i = 0; i < N; i++) {
    const az = rnd() * Math.PI * 2, el = Math.asin(0.08 + rnd() * 0.9);
    const r = 1400;
    pos[i * 3] = Math.cos(az) * Math.cos(el) * r;
    pos[i * 3 + 1] = Math.sin(el) * r;
    pos[i * 3 + 2] = Math.sin(az) * Math.cos(el) * r;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const starMat = new THREE.PointsMaterial({ color: 0xdfe8ff, size: 1.7, sizeAttenuation: false, transparent: true, opacity: 0, depthWrite: false, fog: false });
  const stars = new THREE.Points(starGeo, starMat);
  stars.frustumCulled = false; stars.renderOrder = -9;
  scene.add(stars);

  const sun = new THREE.DirectionalLight(0xffffff, 2.4);
  sun.position.set(60, 120, 60);
  scene.add(sun);
  scene.add(sun.target);
  const hemi = new THREE.HemisphereLight(0xa8c9f2, 0x7d7263, 1.05);
  scene.add(hemi);
  const ambient = new THREE.AmbientLight(0xffffff, 0.12);
  scene.add(ambient);

  scene.fog = new THREE.Fog(0xc8ddef, 200, 900);
  scene.background = new THREE.Color('#c6e0f4');

  const env = {
    hour: 8, dayFactor: 1, nightFactor: 0, sunElev: 0.7,
    sunDir: new THREE.Vector3(0.3, 0.8, 0.5),
    lightDir: new THREE.Vector3(0.3, 0.8, 0.5),
    top: new THREE.Color(), horizon: new THREE.Color(), sunColor: new THREE.Color(),
    fogColor: new THREE.Color(), hemiSky: new THREE.Color(), hemiGround: new THREE.Color(),
    cloudColor: new THREE.Color(), sunIntensity: 2.4, hemiIntensity: 1.0, cloud: 0.2, rain: 0, fogAmt: 0,
    fogNear: 300, fogFar: 900, exposure: 1.0,
  };
  return { dome, uniforms, stars, starMat, sun, hemi, ambient, env };
}

const DAY_CLOUD = new THREE.Color('#8d98a6'), NIGHT_CLOUD = new THREE.Color('#10141f');
const GREY_DAY = new THREE.Color('#7d8a97'), GREY_NIGHT = new THREE.Color('#0d1220');

/**
 * Compute the full lighting environment for an hour + weather.
 * weather: { rain 0..1, fog 0..1, cloud 0..1, lightning }
 */
export function updateSky(sky, hour, weather, quality, camera, focus) {
  const env = sky.env;
  const k = sampleKeys(((hour % 24) + 24) % 24, tmpKey);
  const th = ((hour - 6) / 12) * Math.PI;
  let sx = Math.cos(th) * 0.85, sy = Math.sin(th) * 0.95, sz = 0.52 + 0.1 * Math.cos(th);
  const sunElev = sy;
  const sl = Math.hypot(sx, sy, sz) || 1;
  env.sunDir.set(sx / sl, sy / sl, sz / sl);
  const dayFactor = THREE.MathUtils.smoothstep(sunElev, -0.22, 0.20);
  const nightFactor = 1 - dayFactor;
  env.dayFactor = dayFactor; env.nightFactor = nightFactor; env.sunElev = sunElev;
  const cloud = Math.max(weather.cloud || 0, weather.rain || 0);
  const rain = weather.rain || 0, fogg = weather.fog || 0;
  env.cloud = cloud; env.rain = rain; env.fogAmt = fogg;
  env.sunIntensity = k.si;
  env.hemiIntensity = k.hi;

  // base colours
  tmpA.copy(k.top); tmpB.copy(GREY_DAY).lerp(GREY_NIGHT, nightFactor);
  env.top.copy(tmpA).lerp(tmpB, cloud * 0.78).multiplyScalar(1 - 0.16 * rain);
  tmpA.copy(k.hor); tmpB.copy(GREY_DAY).lerp(GREY_NIGHT, nightFactor);
  env.horizon.copy(tmpA).lerp(tmpB, Math.min(1, cloud * 0.85 + fogg * 0.2)).multiplyScalar(1 - 0.14 * rain);
  tmpA.copy(k.fog); tmpB.copy(GREY_DAY).lerp(GREY_NIGHT, nightFactor).lerp(new THREE.Color('#aeb6ba'), fogg * 0.35 * dayFactor);
  env.fogColor.copy(tmpA).lerp(tmpB, Math.min(1, cloud * 0.8 + fogg * 0.3)).multiplyScalar(1 - 0.1 * rain);
  tmpA.copy(k.cloud).lerp(NIGHT_CLOUD, nightFactor * 0.9);
  env.cloudColor.copy(tmpA).lerp(GREY_DAY.clone().lerp(GREY_NIGHT, nightFactor), cloud * 0.55).multiplyScalar(1 - 0.18 * rain);
  tmpA.copy(k.sun);
  env.sunColor.copy(tmpA).lerp(new THREE.Color('#b8c2cf').lerp(new THREE.Color('#5c6f9e'), nightFactor), cloud * 0.7);
  tmpA.copy(k.hs); env.hemiSky.copy(tmpA).lerp(new THREE.Color('#8f9aa8').lerp(new THREE.Color('#202a44'), nightFactor), cloud * 0.5);
  tmpA.copy(k.hg); env.hemiGround.copy(tmpA).multiplyScalar(1 - 0.18 * cloud);

  const isDay = dayFactor > 0.24;
  if (isDay) {
    env.lightDir.copy(env.sunDir);
    env.sunIntensity = k.si * (1 - 0.72 * cloud) + 0.3 * cloud;
  } else {
    // moon light at night
    env.lightDir.set(-0.35 * Math.cos(th), 0.72, -0.42).normalize();
    env.sunIntensity = (0.36 + 0.42 * nightFactor) * (1 - 0.5 * cloud) + (1 - dayFactor) * k.si * dayFactor * 2;
    if (sunElev > -0.02) env.lightDir.copy(env.sunDir).lerp(new THREE.Vector3(0, 0.5, 0.4), 0.5).normalize();
  }
  env.hemiIntensity = k.hi * (1 - 0.2 * cloud) + cloud * 0.14;
  env.exposure = 1.08 + nightFactor * 0.2;

  // apply to scene objects
  const u = sky.uniforms;
  u.topColor.value.copy(env.top);
  u.horizonColor.value.copy(env.horizon).lerp(env.fogColor, 0.62);
  u.glowColor.value.copy(env.sunColor);
  u.bodyDir.value.copy(isDay || sunElev > -0.06 ? env.sunDir : env.lightDir);
  u.glowAmt.value = (sunElev > -0.08 ? 1 : 0.35) * (1 - 0.85 * cloud) * (1 - 0.5 * fogg);
  u.cloudColor.value.copy(env.cloudColor);
  u.cloudAmt.value = cloud * 0.3;

  sky.sun.position.copy(env.lightDir).multiplyScalar(120);
  if (focus) { sky.sun.position.add(focus); sky.sun.target.position.copy(focus); }
  sky.sun.color.copy(env.sunColor);
  sky.sun.intensity = env.sunIntensity;
  sky.sun.castShadow = !!sky.sun.castShadow;
  sky.hemi.color.copy(env.hemiSky);
  sky.hemi.groundColor.copy(env.hemiGround);
  sky.hemi.intensity = env.hemiIntensity;
  sky.ambient.intensity = 0.14 + cloud * 0.1 + nightFactor * 0.16;
  sky.ambient.color.copy(env.hemiSky).lerp(new THREE.Color('#ffffff'), 0.5);

  // fog & camera distance
  const draw = (quality.drawDistance || 750);
  const near = draw * 0.56;
  let far = draw * (1.52 - 0.36 * rain - 0.5 * fogg);
  far = Math.max(150, far);
  env.fogNear = near; env.fogFar = far;
  if (camera) { const wantFar = Math.min(2300, Math.max(1650, far * 1.35 + 250)); if (Math.abs(camera.far - wantFar) > 60) { camera.far = wantFar; camera.updateProjectionMatrix(); } }
  sky.dome.position.copy(focus || sky.dome.position);
  sky.stars.position.copy(focus || sky.stars.position);
  sky.stars.rotation.y = hour * 0.02;
  sky.starMat.opacity = Math.max(0, nightFactor - 0.15) * (1 - cloud * 0.92) * (1 - fogg * 0.8);
  sky.stars.visible = sky.starMat.opacity > 0.02;
  sky.dome.visible = true;
  return env;
}
