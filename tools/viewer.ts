// DEV-ONLY asset viewer. /viewer.html?sheet=Jump_Loop:0,Jump_Loop:.5&cam=side&anims=ual1|ual2&char=<url>
import * as THREE from 'three'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js'
import { clone } from 'three/examples/jsm/utils/SkeletonUtils.js'
const q = new URLSearchParams(location.search)
const R = '/_incoming/raw/'
const URLS: Record<string, string> = {
  ual1: R + 'ual1/Universal Animation Library[Standard]/Unreal-Godot/UAL1_Standard.glb',
  ual2: R + 'ual2/Universal Animation Library 2[Standard]/Unreal-Godot/UAL2_Standard.glb',
}
const charUrl = q.get('char') ?? R + 'ubc/Universal Base Characters[Standard]/Base Characters/Godot - UE/Superhero_Male_FullBody.gltf'
const renderer = new THREE.WebGLRenderer({ antialias: true }); renderer.setSize(innerWidth, innerHeight)
document.body.appendChild(renderer.domElement)
const scene = new THREE.Scene(); scene.background = new THREE.Color('#0B0B0C')
scene.add(new THREE.AmbientLight(0xffffff, 0.6))
const key = new THREE.DirectionalLight(0xffffff, 2.5); key.position.set(-3, 4, 5); scene.add(key)
const rim = new THREE.DirectionalLight(0xffffff, 2); rim.position.set(3, 3, -4); scene.add(rim)
const loader = new GLTFLoader()
const c = await loader.loadAsync(charUrl)
const libs: Record<string, THREE.AnimationClip[]> = {}
for (const k of ['ual1', 'ual2']) libs[k] = (await loader.loadAsync(URLS[k])).animations
const all = [...libs.ual1, ...libs.ual2]
const sheet = (q.get('sheet') ?? 'A_TPose:0').split(',')
const side = q.get('cam') === 'side'
const sp = parseFloat(q.get('space') ?? '1.6')
sheet.forEach((s, i) => {
  const [name, t] = s.split(':')
  const o = clone(c.scene) as THREE.Object3D
  o.position.x = i * sp
  scene.add(o)
  const clip = all.find((x) => x.name === name)
  if (clip) { const m = new THREE.AnimationMixer(o); const a = m.clipAction(clip); a.play(); a.paused = true; a.time = parseFloat(t) * clip.duration; m.update(0) }
})
const cx = ((sheet.length - 1) * sp) / 2
const cam = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.05, 80)
const dist = Math.max(4.2, sheet.length * sp * 0.9)
cam.position.set(cx, 1.0, dist); cam.lookAt(cx, 0.9, 0)
if (side) { /* characters rotated to face +x so we see their profile */ scene.children.forEach((ch) => { if (ch.type === 'Group' || ch.type === 'Object3D') ch.rotation.y = Math.PI / 2 }) }
renderer.render(scene, cam)
;(window as any).clips = Object.fromEntries(all.map((a) => [a.name, +a.duration.toFixed(2)]))
document.title = 'ready'
