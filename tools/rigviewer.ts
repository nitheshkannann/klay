// DEV-ONLY contact sheet of the film, driven by the REAL scroll timeline.
// /rigviewer.html?ps=10,40,66,70,74,78,85,95&cam=body|scene|rhand|lhand|side&cols=4&yaw=0.6&d=3.2
//   any S key (e.g. &present=1) overrides the timeline value for every tile.
import * as THREE from 'three'
import gsap from 'gsap'
import { S, resetState } from '../src/animation/sceneState'
import { addSceneTweens } from '../src/animation/timeline'
import { loadRealisticCharacter } from '../src/character/RealisticRig'
import { buildLaptop } from '../src/character/Laptop'
import { createRope } from '../src/character/Rope'
import { updateCamera } from '../src/hero/CameraRig'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'

const q = new URLSearchParams(location.search)
const ps = (q.get('ps') ?? '20,50,66,70,73,76,80,95').split(',').map(Number)
const cols = Number(q.get('cols') ?? Math.min(4, ps.length)), rows = Math.ceil(ps.length / cols)
const mode = q.get('cam') ?? 'body'
const yaw = Number(q.get('yaw') ?? '0.5'), dist = Number(q.get('d') ?? '3.4')
const W = innerWidth, H = innerHeight, tw = Math.floor(W / cols), th = Math.floor(H / rows)

const r = new THREE.WebGLRenderer({ antialias: true }); r.setPixelRatio(1); r.setSize(W, H); r.setScissorTest(true)
document.body.style.cssText = 'margin:0;background:#0B0B0C;overflow:hidden;font:12px system-ui;color:#fff'
document.body.appendChild(r.domElement)
const sc = new THREE.Scene(); sc.background = new THREE.Color(q.get('bg') ?? '#f5f1e8')
r.toneMapping = THREE.ACESFilmicToneMapping
{ const pm = new THREE.PMREMGenerator(r); sc.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture; sc.environmentIntensity = 0.75 }
sc.add(new THREE.AmbientLight(0xffffff, 0.8))
const k1 = new THREE.DirectionalLight(0xffffff, 2.4); k1.position.set(-3, 4, 5); sc.add(k1)
const k2 = new THREE.DirectionalLight(0xffffff, 2.5); k2.position.set(3, 3, -4); sc.add(k2)
const floor = new THREE.Mesh(new THREE.CircleGeometry(6, 48), new THREE.MeshStandardMaterial({ color: '#2a2a2e' })); floor.rotation.x = -Math.PI / 2; sc.add(floor)
const grid = new THREE.GridHelper(6, 12, 0x444444, 0x333333); grid.position.y = 0.002; sc.add(grid)

const c = await loadRealisticCharacter(); sc.add(c.root)
const lap = buildLaptop(); lap.group.position.set(0, 0, 0.03); c.laptopMount.add(lap.group)
const rope = createRope(); sc.add(rope.mesh)
const tl = gsap.timeline({ paused: true, defaults: { ease: 'none' } }); addSceneTweens(tl)
const cam = new THREE.PerspectiveCamera(30, tw / th, 0.02, 80)
const v = new THREE.Vector3(), t = new THREE.Vector3()

ps.forEach((p, i) => {
  resetState(); tl.progress(0); tl.progress(p / 100)
  for (const [key, val] of q) if (key in S && key !== 'progress') (S as any)[key] = parseFloat(val)
  S.progress = p / 100
  c.update(S)
  lap.lid.rotation.x = Math.PI / 2 - S.lidOpen; lap.group.rotation.y = S.laptopYaw
  c.root.updateMatrixWorld(true)
  rope.update(S, c.getRopeHandWorld(v), c.ropeXZ)
  const root = c.root.position
  cam.aspect = tw / th; cam.fov = 30
  if (mode === 'scene') { cam.fov = 32; cam.updateProjectionMatrix(); updateCamera(cam, lap, W / H, 0) }
  else {
    if (mode === 'face') {                     // straight at his face, wherever he is
      const named: Record<string, THREE.Vector3> = {}
      c.root.traverse((o) => { if (/^Bip01_(LEye|REye|LMasseter|RMasseter)$/.test(o.name)) named[o.name] = o.getWorldPosition(new THREE.Vector3()) })
      const eyeMid = named.Bip01_LEye.clone().add(named.Bip01_REye).multiplyScalar(0.5)
      const mass = named.Bip01_LMasseter.clone().add(named.Bip01_RMasseter).multiplyScalar(0.5)
      const across = named.Bip01_LEye.clone().sub(named.Bip01_REye), up = eyeMid.clone().sub(mass)
      const fwd = new THREE.Vector3().crossVectors(across, up).normalize().applyAxisAngle(up.normalize(), Number(q.get('fy') ?? '0'))
      t.copy(eyeMid).addScaledVector(up, -0.035)
      cam.fov = 22; cam.position.copy(t).addScaledVector(fwd, dist); cam.up.copy(up); cam.lookAt(t); cam.up.set(0, 1, 0)
      cam.updateProjectionMatrix()
      const x = (i % cols) * tw, y = H - (Math.floor(i / cols) + 1) * th
      r.setViewport(x, y, tw, th); r.setScissor(x, y, tw, th); r.render(sc, cam)
      const lab = document.createElement('div'); lab.textContent = `${p}%`
      lab.style.cssText = `position:absolute;left:${x + 6}px;top:${H - y - th + 4}px;background:#000a;color:#fff;padding:1px 5px`
      document.body.appendChild(lab)
      return
    }
    if (mode === 'rhand') c.getRopeHandWorld(t)
    else if (mode === 'lhand') c.laptopMount.getWorldPosition(t)
    else t.set(root.x, root.y + Number(q.get('ty') ?? '0.95'), root.z)                // ty: look-at height above the root
    const d = mode === 'rhand' || mode === 'lhand' ? 0.9 : dist
    const a = mode === 'side' ? Math.PI / 2 : yaw
    const up = Number(q.get('up') ?? '0.15')
    if (q.has('top')) { cam.position.set(t.x + 0.001, t.y + d * 0.5, t.z + 0.002); cam.up.set(0, 0, -1) }
    else cam.position.set(t.x + Math.sin(a) * d, t.y + up, t.z + Math.cos(a) * d)
    cam.lookAt(t)
  }
  cam.updateProjectionMatrix()
  const x = (i % cols) * tw, y = H - (Math.floor(i / cols) + 1) * th
  r.setViewport(x, y, tw, th); r.setScissor(x, y, tw, th); r.render(sc, cam)
  const lab = document.createElement('div'); lab.textContent = `${p}%  root ${root.x.toFixed(2)},${root.y.toFixed(2)},${root.z.toFixed(2)}`
  lab.style.cssText = `position:absolute;left:${x + 6}px;top:${H - y - th + 4}px;background:#000a;padding:1px 5px`
  document.body.appendChild(lab)
})
document.title = 'ready'
