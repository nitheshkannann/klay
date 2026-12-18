// DEV-ONLY: /rigviewer.html?p=100&present=1&ropeHold=0&charY=0.3&cam=front|side|hand&yaw=0 ... (any S key overrides)
import * as THREE from 'three'
import { S, resetState } from '../src/animation/sceneState'
import { loadGLBCharacter } from '../src/character/GLBCharacterRig'
import { buildLaptop } from '../src/character/Laptop'
const q = new URLSearchParams(location.search)
resetState()
for (const [k, v] of q) if (k in S) (S as any)[k] = parseFloat(v)
S.progress = parseFloat(q.get('p') ?? '0') / 100
const r = new THREE.WebGLRenderer({ antialias: true }); r.setSize(innerWidth, innerHeight); document.body.appendChild(r.domElement)
const sc = new THREE.Scene(); sc.background = new THREE.Color('#0B0B0C')
sc.add(new THREE.AmbientLight(0xffffff, 0.7))
const k = new THREE.DirectionalLight(0xffffff, 2.5); k.position.set(-3, 4, 5); sc.add(k)
const rim = new THREE.DirectionalLight(0xffffff, 3); rim.position.set(3, 3, -4); sc.add(rim)
const floor = new THREE.Mesh(new THREE.CircleGeometry(5, 32), new THREE.MeshStandardMaterial({ color: '#222' })); floor.rotation.x = -Math.PI / 2; sc.add(floor)
const c = await loadGLBCharacter(); sc.add(c.root)
const lap = buildLaptop(); lap.group.position.set(0, 0, 0.03); c.laptopMount.add(lap.group); lap.lid.rotation.x = Math.PI / 2 - S.lidOpen; lap.group.rotation.y = S.laptopYaw
c.update(S)
const hand = new THREE.Vector3(); c.root.updateMatrixWorld(true); c.laptopMount.getWorldPosition(hand)
// rope through the grip point (same as the real scene)
const rp = c.getRopeHandWorld(new THREE.Vector3())
const rope = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 3, 12), new THREE.MeshStandardMaterial({ color: '#b9b9bd' })); rope.position.set(rp.x, rp.y, rp.z); sc.add(rope)
const cam = new THREE.PerspectiveCamera(30, innerWidth / innerHeight, 0.02, 50)
const mode = q.get('cam') ?? 'front'
const cy = parseFloat(q.get('cy') ?? '1.0'), d = parseFloat(q.get('d') ?? '4')
if (mode === 'rhand') { cam.position.set(rp.x + parseFloat(q.get('dx') ?? '0.5'), rp.y, rp.z + parseFloat(q.get('dz') ?? '0.7')); cam.lookAt(rp) }
else if (mode === 'hand') { cam.position.set(hand.x + 0.2, hand.y + 0.1, hand.z + 1.0); cam.lookAt(hand) }
else if (mode === 'side') { cam.position.set(d, cy, S.charZ); cam.lookAt(0, cy, S.charZ) }
else { cam.position.set(0.3, cy + 0.2, d); cam.lookAt(0, cy, 0) }
r.render(sc, cam); document.title = 'ready'
