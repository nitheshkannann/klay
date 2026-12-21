import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { MeshSurfaceSampler } from 'three/examples/jsm/math/MeshSurfaceSampler.js'
import { GPUComputationRenderer, type Variable } from 'three/examples/jsm/misc/GPUComputationRenderer.js'
import { CHARACTER_URL } from '../character/GLBCharacterRig'

/**
 * "Particle scatter" bust: the crew character's head and shoulders, sampled into tens of thousands of points and
 * simulated on the GPU. Each particle has a velocity; a spring pulls it home into the statue, and the pointer blows
 * swirling, curl-noise wind through it, so the figure smears into streams and re-forms.
 */

// ── GLSL: 3D simplex noise + curl (finite differences) ───────────────────────────────────────────────
const NOISE = /* glsl */`
vec4 permute(vec4 x){return mod(((x*34.0)+1.0)*x,289.0);}
vec4 taylorInvSqrt(vec4 r){return 1.79284291400159-0.85373472095314*r;}
float snoise(vec3 v){
  const vec2 C=vec2(1.0/6.0,1.0/3.0); const vec4 D=vec4(0.0,0.5,1.0,2.0);
  vec3 i=floor(v+dot(v,C.yyy)); vec3 x0=v-i+dot(i,C.xxx);
  vec3 g=step(x0.yzx,x0.xyz); vec3 l=1.0-g; vec3 i1=min(g.xyz,l.zxy); vec3 i2=max(g.xyz,l.zxy);
  vec3 x1=x0-i1+C.xxx; vec3 x2=x0-i2+C.yyy; vec3 x3=x0-D.yyy;
  i=mod(i,289.0);
  vec4 p=permute(permute(permute(i.z+vec4(0.0,i1.z,i2.z,1.0))+i.y+vec4(0.0,i1.y,i2.y,1.0))+i.x+vec4(0.0,i1.x,i2.x,1.0));
  float n_=1.0/7.0; vec3 ns=n_*D.wyz-D.xzx;
  vec4 j=p-49.0*floor(p*ns.z*ns.z); vec4 x_=floor(j*ns.z); vec4 y_=floor(j-7.0*x_);
  vec4 x=x_*ns.x+ns.yyyy; vec4 y=y_*ns.x+ns.yyyy; vec4 h=1.0-abs(x)-abs(y);
  vec4 b0=vec4(x.xy,y.xy); vec4 b1=vec4(x.zw,y.zw);
  vec4 s0=floor(b0)*2.0+1.0; vec4 s1=floor(b1)*2.0+1.0; vec4 sh=-step(h,vec4(0.0));
  vec4 a0=b0.xzyw+s0.xzyw*sh.xxyy; vec4 a1=b1.xzyw+s1.xzyw*sh.zzww;
  vec3 p0=vec3(a0.xy,h.x); vec3 p1=vec3(a0.zw,h.y); vec3 p2=vec3(a1.xy,h.z); vec3 p3=vec3(a1.zw,h.w);
  vec4 norm=taylorInvSqrt(vec4(dot(p0,p0),dot(p1,p1),dot(p2,p2),dot(p3,p3)));
  p0*=norm.x; p1*=norm.y; p2*=norm.z; p3*=norm.w;
  vec4 m=max(0.6-vec4(dot(x0,x0),dot(x1,x1),dot(x2,x2),dot(x3,x3)),0.0); m=m*m;
  return 42.0*dot(m*m,vec4(dot(p0,x0),dot(p1,x1),dot(p2,x2),dot(p3,x3)));
}
vec3 snoise3(vec3 p){ return vec3(snoise(p), snoise(p+vec3(31.4,-17.1,8.3)), snoise(p+vec3(-9.2,45.7,-23.9))); }
vec3 curl(vec3 p){
  const float e=0.1;
  vec3 dx=vec3(e,0,0), dy=vec3(0,e,0), dz=vec3(0,0,e);
  vec3 px0=snoise3(p-dx), px1=snoise3(p+dx), py0=snoise3(p-dy), py1=snoise3(p+dy), pz0=snoise3(p-dz), pz1=snoise3(p+dz);
  return normalize(vec3((py1.z-py0.z)-(pz1.y-pz0.y), (pz1.x-pz0.x)-(px1.z-px0.z), (px1.y-px0.y)-(py1.x-py0.x)) + 1e-5);
}`

const VEL = /* glsl */`
uniform sampler2D tOrigin;
uniform mat3 uRot;
uniform vec3 uMouse, uMouseVel;
uniform float uTime, uDt, uActive, uRadius;
${NOISE}
void main(){
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec3 p = texture2D(texturePosition, uv).xyz;
  vec3 v = texture2D(textureVelocity, uv).xyz;
  vec3 home = uRot * texture2D(tOrigin, uv).xyz;
  vec3 off = home - p;
  float away = length(off);

  // spring home: critically-ish damped together with the drag below, so blown-off trails drift back into the statue
  v += off * 7.0 * uDt;

  // wind: a soft cylinder along the view ray through the pointer
  vec2 d = p.xy - uMouse.xy;
  float f = exp(-dot(d, d) / (uRadius * uRadius)) * uActive;
  vec3 swirl = normalize(vec3(-d.y, d.x, 0.15 * sin(uTime + p.y * 9.0)) + 1e-5);
  vec3 c = curl(p * 2.6 + vec3(0.0, uTime * 0.25, 0.0));
  v += (swirl * 2.6 + uMouseVel * 0.9 + c * 2.2) * f * uDt * 10.0;

  // particles already blown loose ride the turbulence as streams; resting ones only shimmer
  v += c * (0.008 + min(away, 0.3) * 0.22) * uDt * 10.0;

  v *= exp(-3.8 * uDt);   // air drag
  float sp = length(v); if (sp > 3.0) v *= 3.0 / sp;   // cap: keeps the integration stable on long frames
  gl_FragColor = vec4(v, 1.0);
}`

const POS = /* glsl */`
uniform float uDt;
void main(){
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec4 p = texture2D(texturePosition, uv);
  vec3 v = texture2D(textureVelocity, uv).xyz;
  gl_FragColor = vec4(p.xyz + v * uDt, p.w);
}`

const RENDER_V = /* glsl */`
uniform sampler2D tPos, tNormal, tOrigin;
uniform mat3 uRot;
uniform float uSize, uPR;
attribute vec2 ref;
varying float vShade, vAlpha;
void main(){
  vec4 p = texture2D(tPos, ref);
  vec3 n = normalize(uRot * texture2D(tNormal, ref).xyz);
  vec3 home = uRot * texture2D(tOrigin, ref).xyz;
  float loose = clamp(length(home - p.xyz) * 6.0, 0.0, 1.0);
  vec3 L = normalize(vec3(-0.55, 0.65, 0.7));
  float lam = max(dot(n, L), 0.0);
  float rim = pow(1.0 - max(n.z, 0.0), 2.0);
  vShade = mix(0.12 + 0.95 * pow(lam, 1.15) + 0.18 * rim, 0.8, loose);   // sculpted while at rest, flat dust when blown away
  vAlpha = mix(0.9, 0.55, loose) * (0.6 + 0.4 * p.w);
  vec4 mv = modelViewMatrix * vec4(p.xyz, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * uPR * (1.0 / -mv.z) * (0.75 + 0.5 * p.w);
}`

const RENDER_F = /* glsl */`
uniform vec3 uInk, uBg;
varying float vShade, vAlpha;
void main(){
  vec2 c = gl_PointCoord - 0.5;
  if (dot(c, c) > 0.25) discard;
  gl_FragColor = vec4(mix(uBg, uInk, vShade * vAlpha), 1.0);
}`

const css = (name: string) => getComputedStyle(document.documentElement).getPropertyValue(name).trim() || '#111'

export interface BustHandle { dispose(): void }

/** Cooperative time-slicing: long setup loops call this often; it yields to the browser every few ms so scrolling never stalls. */
function slicer(budgetMs = 6) {
  let t = performance.now()
  return async () => {
    if (performance.now() - t < budgetMs) return
    await new Promise<void>((r) => { const ch = new MessageChannel(); ch.port1.onmessage = () => r(); ch.port2.postMessage(0) })
    await new Promise<void>((r) => requestAnimationFrame(() => r()))
    t = performance.now()
  }
}

export async function createParticleBust(host: HTMLElement, opts: { mobile: boolean; reduced: boolean }): Promise<BustHandle> {
  const SIDE = opts.mobile ? 128 : 256                  // 16k / 65k particles
  const COUNT = SIDE * SIDE

  // ── sample the bust from the character mesh (bind pose) ────────────────────────────────────────────
  const tick = slicer()
  const gltf = await new GLTFLoader().loadAsync(CHARACTER_URL)
  await tick()
  const model = gltf.scene
  model.updateMatrixWorld(true)
  const meshes: THREE.Mesh[] = []
  const SKIP = /^(Eyes|Trousers|Sneaker|Hood$)/   // not part of a bust (the bunched hood reads as a ring on the chest)
  model.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh && m.geometry?.attributes.position && !SKIP.test(m.name)) meshes.push(m) })
  // Bake each mesh into the pose it is shown in (skinned), in world space, then sample its surface.
  // Meshes are picked in proportion to surface area, so small parts (eyebrows) aren't over-dense.
  const tri = new THREE.Triangle(), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3()
  const samplersAll: { s: MeshSurfaceSampler; g: THREE.BufferGeometry; area: number; minY: number }[] = []
  for (const m of meshes) {
    const g = m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()
    const at = g.attributes.position as THREE.BufferAttribute
    const sk = (m as THREE.SkinnedMesh).isSkinnedMesh ? (m as THREE.SkinnedMesh) : null
    const src = m.geometry.index ? m.geometry.index.array : null
    for (let i = 0; i < at.count; i++) {
      if ((i & 511) === 0) await tick()
      a.fromBufferAttribute(at, i)
      if (sk) { a.fromBufferAttribute(m.geometry.attributes.position as THREE.BufferAttribute, src ? src[i] : i); sk.applyBoneTransform(src ? src[i] : i, a) }
      a.applyMatrix4(m.matrixWorld); at.setXYZ(i, a.x, a.y, a.z)
    }
    for (const k of Object.keys(g.attributes)) if (k !== 'position') g.deleteAttribute(k)
    g.computeVertexNormals()
    let area = 0
    for (let i = 0; i < at.count; i += 3) { a.fromBufferAttribute(at, i); b.fromBufferAttribute(at, i + 1); c.fromBufferAttribute(at, i + 2); tri.set(a, b, c); if (Math.max(a.y, b.y, c.y) > (/SuperHero|Face|Body/i.test(m.name) ? 1.47 : 1.4)) area += tri.getArea() }
    const minY = /SuperHero|Face|Body/i.test(m.name) ? 1.47 : 1.4   // skin only where the hoodie doesn't cover it
    if (!/Hoodie/i.test(m.name)) area *= 2.6        // face and hair carry the likeness: give them more dots
    await tick()
    samplersAll.push({ s: new MeshSurfaceSampler(new THREE.Mesh(g)).build(), g, area, minY })
    await tick()
  }
  const samplers = samplersAll.filter((x) => x.area > 0)
  const total = samplers.reduce((t, x) => t + x.area, 0)
  const pick = () => { let r = Math.random() * total; for (const x of samplers) { if ((r -= x.area) <= 0) return x } return samplers[0] }
  const pos = new Float32Array(COUNT * 4), nor = new Float32Array(COUNT * 4)
  const P = new THREE.Vector3(), N = new THREE.Vector3()
  // bust region: chest up, arms trimmed off
  const keep = (p: THREE.Vector3) => Math.abs(p.x) < 0.2 + Math.max(0, 1.52 - p.y) * 0.9   // shoulders taper out below the neck, arms trimmed
  let k = 0, guard = 0
  while (k < COUNT && guard++ < COUNT * 40) {
    if ((guard & 1023) === 0) await tick()
    const sm = pick()
    sm.s.sample(P, N)
    if (P.y < sm.minY || !keep(P)) continue
    pos[k * 4] = P.x; pos[k * 4 + 1] = P.y; pos[k * 4 + 2] = P.z; pos[k * 4 + 3] = Math.random()
    nor[k * 4] = N.x; nor[k * 4 + 1] = N.y; nor[k * 4 + 2] = N.z; nor[k * 4 + 3] = 0
    k++
  }
  for (; k < COUNT; k++) { const j = ((Math.random() * k) | 0) * 4; pos.copyWithin(k * 4, j, j + 4); nor.copyWithin(k * 4, j, j + 4) }
  samplers.forEach((x) => x.g.dispose())
  model.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { m.geometry.dispose(); ([] as THREE.Material[]).concat(m.material).forEach((mt) => { Object.values(mt).forEach((t) => (t as THREE.Texture)?.isTexture && (t as THREE.Texture).dispose()); mt.dispose() }) } })
  // centre + normalise (bust ≈ 1 unit tall)
  await tick()
  const box = new THREE.Box3(); for (let i = 0; i < COUNT; i++) box.expandByPoint(P.set(pos[i * 4], pos[i * 4 + 1], pos[i * 4 + 2]))
  const ctr = box.getCenter(new THREE.Vector3()), sc = 1 / (box.max.y - box.min.y)
  for (let i = 0; i < COUNT; i++) { pos[i * 4] = (pos[i * 4] - ctr.x) * sc; pos[i * 4 + 1] = (pos[i * 4 + 1] - ctr.y) * sc; pos[i * 4 + 2] = (pos[i * 4 + 2] - ctr.z) * sc }

  // ── renderer / scene ───────────────────────────────────────────────────────────────────────────────
  const renderer = new THREE.WebGLRenderer({ antialias: false, alpha: true, powerPreference: 'high-performance' })
  const pr = Math.min(window.devicePixelRatio, opts.mobile ? 1.5 : 2)
  renderer.setPixelRatio(pr)
  renderer.setClearColor(0x000000, 0)
  host.appendChild(renderer.domElement)
  renderer.domElement.style.cssText = 'display:block;width:100%;height:100%'
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 20)
  camera.position.set(0, 0.02, 2.35)

  const dataTex = (a: Float32Array) => { const t = new THREE.DataTexture(a, SIDE, SIDE, THREE.RGBAFormat, THREE.FloatType); t.needsUpdate = true; return t }
  const originTex = dataTex(pos.slice()), normalTex = dataTex(nor)

  const gpu = new GPUComputationRenderer(SIDE, SIDE, renderer)
  if (/(iPad|iPhone|iPod)/g.test(navigator.userAgent)) gpu.setDataType(THREE.HalfFloatType)
  const p0 = gpu.createTexture(), v0 = gpu.createTexture()
  ;(p0.image.data as Float32Array).set(pos)
  const vel = gpu.addVariable('textureVelocity', VEL, v0)
  const psn = gpu.addVariable('texturePosition', POS, p0)
  gpu.setVariableDependencies(vel, [psn, vel]); gpu.setVariableDependencies(psn, [psn, vel])
  const rot = new THREE.Matrix3()
  const vu = vel.material.uniforms, pu = psn.material.uniforms
  Object.assign(vu, {
    tOrigin: { value: originTex }, uRot: { value: rot }, uMouse: { value: new THREE.Vector3(9, 9, 0) }, uMouseVel: { value: new THREE.Vector3() },
    uTime: { value: 0 }, uDt: { value: 0.016 }, uActive: { value: 0 }, uRadius: { value: 0.16 },
  })
  pu.uDt = { value: 0.016 }
  await tick()
  const err = gpu.init()
  await tick()
  const simOK = err === null
  if (!simOK) console.warn('particle bust: GPU simulation unavailable, showing a still figure', err)

  const geo = new THREE.BufferGeometry()
  const ref = new Float32Array(COUNT * 2)
  for (let i = 0; i < COUNT; i++) { ref[i * 2] = ((i % SIDE) + 0.5) / SIDE; ref[i * 2 + 1] = (Math.floor(i / SIDE) + 0.5) / SIDE }
  geo.setAttribute('ref', new THREE.BufferAttribute(ref, 2))
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(COUNT * 3), 3))
  geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 3)
  const mat = new THREE.ShaderMaterial({
    vertexShader: RENDER_V, fragmentShader: RENDER_F, transparent: false, depthWrite: true, depthTest: true,   // near dots hide far ones: reads as a solid statue
    uniforms: {
      tPos: { value: originTex }, tNormal: { value: normalTex }, tOrigin: { value: originTex }, uRot: { value: rot },
      uSize: { value: opts.mobile ? 3.8 : 2.7 }, uPR: { value: pr },
      uInk: { value: new THREE.Color() }, uBg: { value: new THREE.Color() },
    },
  })
  const points = new THREE.Points(geo, mat)
  scene.add(points)
  // compile every shader in parallel (KHR_parallel_shader_compile) instead of stalling the first frame
  try {
    const warm = new THREE.Scene(), quad = new THREE.PlaneGeometry(2, 2)
    warm.add(points.clone())
    if (simOK) for (const v of [vel, psn]) warm.add(new THREE.Mesh(quad, v.material))
    await renderer.compileAsync(warm, camera)
    quad.dispose()
  } catch { /* older three/browsers: compile on first frame instead */ }
  await tick()
  const recolor = () => { mat.uniforms.uInk.value.set(css('--c-fg')); mat.uniforms.uBg.value.set(css('--c-bg')) }
  recolor()
  const themeObs = new MutationObserver(recolor)
  themeObs.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })

  // ── sizing ─────────────────────────────────────────────────────────────────────────────────────────
  const resize = () => {
    const w = host.clientWidth || 1, h = host.clientHeight || 1
    renderer.setSize(w, h, false)
    camera.aspect = w / h
    camera.position.z = 2.35 * Math.max(1, 0.95 / camera.aspect)   // narrow boxes: back off so the bust fits
    camera.updateProjectionMatrix()
  }
  const ro = new ResizeObserver(resize); ro.observe(host); resize()

  // ── pointer → world point on the z=0 plane, with smoothed velocity ───────────────────────────────────
  const ndc = new THREE.Vector2(), ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0)
  const mouse = vu.uMouse.value as THREE.Vector3, mvel = vu.uMouseVel.value as THREE.Vector3
  const hit = new THREE.Vector3(), prev = new THREE.Vector3(9, 9, 0)
  let target = 0, lastMove = -1e9
  const toWorld = (cx: number, cy: number) => {
    const r = renderer.domElement.getBoundingClientRect()
    ndc.set(((cx - r.left) / r.width) * 2 - 1, -((cy - r.top) / r.height) * 2 + 1)
    ray.setFromCamera(ndc, camera); ray.ray.intersectPlane(plane, hit)
    return hit
  }
  const onMove = (e: PointerEvent) => { toWorld(e.clientX, e.clientY); target = 1; lastMove = performance.now() }
  const onLeave = () => { target = 0 }
  host.addEventListener('pointermove', onMove)
  host.addEventListener('pointerdown', onMove)
  host.addEventListener('pointerleave', onLeave)

  // ── loop (only while on screen) ──────────────────────────────────────────────────────────────────────
  let raf = 0, visible = false, last = performance.now(), t = 0, active = 0
  const frame = (now: number) => {
    const dt = Math.min(0.033, (now - last) / 1000); last = now; t += dt
    // idle breeze: with no pointer for a while, an invisible gust sweeps through now and then (keeps touch screens alive)
    const idle = now - lastMove > 3500
    if (idle) {
      const cyc = (t % 10) / 10
      if (cyc < 0.22) { const s = cyc / 0.22; hit.set(-0.75 + s * 1.5, 0.28 - s * 0.45 + Math.sin(s * 6.28) * 0.08, 0); target = 1 }
      else target = 0
    }
    active += (target - active) * Math.min(1, dt * 6)
    mouse.lerp(hit, Math.min(1, dt * 18))
    mvel.subVectors(mouse, prev).divideScalar(Math.max(dt, 1e-3)).clampLength(0, 3); prev.copy(mouse)
    // a slow, statue-on-a-turntable sway; particles follow through the spring, so they lag a little
    const yaw = -0.42 + Math.sin(t * 0.25) * 0.18
    rot.setFromMatrix4(new THREE.Matrix4().makeRotationY(yaw))
    if (simOK) {
      vu.uTime.value = t; vu.uDt.value = dt; pu.uDt.value = dt; vu.uActive.value = active
      gpu.compute()
      mat.uniforms.tPos.value = gpu.getCurrentRenderTarget(psn).texture
    }
    renderer.render(scene, camera)
    raf = visible ? requestAnimationFrame(frame) : 0
  }
  const start = () => { if (!raf && visible && !opts.reduced) { last = performance.now(); raf = requestAnimationFrame(frame) } }
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting && !document.hidden; start() }, { rootMargin: '100px' })
  io.observe(host)
  const onVis = () => { visible = !document.hidden && visible; start() }
  document.addEventListener('visibilitychange', onVis)

  if (opts.reduced || !simOK) { rot.setFromMatrix4(new THREE.Matrix4().makeRotationY(-0.42)); renderer.render(scene, camera) }

  return {
    dispose() {
      cancelAnimationFrame(raf); io.disconnect(); ro.disconnect(); themeObs.disconnect()
      document.removeEventListener('visibilitychange', onVis)
      host.removeEventListener('pointermove', onMove); host.removeEventListener('pointerdown', onMove); host.removeEventListener('pointerleave', onLeave)
      gpu.dispose(); geo.dispose(); mat.dispose(); originTex.dispose(); normalTex.dispose(); renderer.dispose()
      renderer.domElement.remove()
    },
  }
}
