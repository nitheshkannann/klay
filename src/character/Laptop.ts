import * as THREE from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'

export const SCREEN = { w: 0.288, h: 0.18 }
const BASE = { w: 0.31, d: 0.217, t: 0.0125 }
const LID = { h: 0.208, t: 0.0055 }

export interface LaptopRig {
  group: THREE.Group
  lid: THREE.Group
  /** Center of the screen; +Z of this object is the screen normal. */
  screen: THREE.Object3D
  screenMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>
  /** Anchors for projecting the CTA button hit-area to the DOM. */
  btn: { c: THREE.Object3D; r: THREE.Object3D; t: THREE.Object3D }
  setButtonRect(px: { x: number; y: number; w: number; h: number }, texW: number, texH: number): void
  dispose(): void
}

/**
 * A modern aluminium laptop: rounded unibody base with a recessed keyboard (real keys), glass trackpad and hinge barrel;
 * a lid with a glossy black glass bezel around the display and the KLAY mark inset in its back.
 * Origin = centre of the base's underside; the lid hinges at the back edge (rotate `lid.rotation.x`).
 */
export function buildLaptop(): LaptopRig {
  const alu = new THREE.MeshPhysicalMaterial({ color: '#a9abae', metalness: 0.92, roughness: 0.34, clearcoat: 0.25, clearcoatRoughness: 0.4 })
  const aluDark = new THREE.MeshStandardMaterial({ color: '#2a2b2e', metalness: 0.6, roughness: 0.5 })
  const keyMat = new THREE.MeshStandardMaterial({ color: '#111113', roughness: 0.62 })
  const well = new THREE.MeshStandardMaterial({ color: '#1b1c1f', roughness: 0.7, metalness: 0.2 })
  const pad = new THREE.MeshPhysicalMaterial({ color: '#9a9ca0', metalness: 0.4, roughness: 0.18, clearcoat: 1, clearcoatRoughness: 0.08 })
  const glass = new THREE.MeshPhysicalMaterial({ color: '#030304', roughness: 0.06, metalness: 0.1, clearcoat: 1, clearcoatRoughness: 0.03 })
  const logoMat = new THREE.MeshPhysicalMaterial({ color: '#d9dadc', metalness: 1, roughness: 0.12, transparent: true, alphaTest: 0.5 })
  const disposables: { dispose(): void }[] = [alu, aluDark, keyMat, well, pad, glass, logoMat]
  const group = new THREE.Group()

  // ── base ──
  const base = new THREE.Mesh(new RoundedBoxGeometry(BASE.w, BASE.t, BASE.d, 4, 0.0045), alu)
  base.position.y = BASE.t / 2
  base.castShadow = true; base.receiveShadow = true
  group.add(base)
  const top = BASE.t + 0.0002
  const kb = new THREE.Mesh(new THREE.PlaneGeometry(BASE.w * 0.86, BASE.d * 0.46), well)
  kb.rotation.x = -Math.PI / 2; kb.position.set(0, top - 0.0004, -BASE.d * 0.13)
  group.add(kb)
  // keys: 6 rows (function row thinner), space bar
  const keyGeo = new RoundedBoxGeometry(1, 1, 1, 2, 0.18)
  const rows = [{ n: 14, h: 0.009 }, { n: 14, h: 0.0155 }, { n: 14, h: 0.0155 }, { n: 13, h: 0.0155 }, { n: 12, h: 0.0155 }, { n: 0, h: 0.0155 }]
  const KW = (BASE.w * 0.84) / 14, GAP = 0.0028
  const keys = new THREE.InstancedMesh(keyGeo, keyMat, rows.reduce((t, r) => t + r.n, 0) + 7)
  keys.castShadow = false; keys.receiveShadow = true
  const m4 = new THREE.Matrix4(), qI = new THREE.Quaternion(), pV = new THREE.Vector3(), sV = new THREE.Vector3()
  let ki = 0, z = -BASE.d * 0.13 - BASE.d * 0.21
  for (const r of rows) {
    z += r.h / 2 + 0.0012
    if (r.n) {
      const w = (BASE.w * 0.84) / r.n
      for (let i = 0; i < r.n; i++) keys.setMatrixAt(ki++, m4.compose(pV.set(-BASE.w * 0.42 + w * (i + 0.5), top + 0.0006, z), qI, sV.set(w - GAP, 0.0012, r.h - GAP)))
    } else {
      const layout = [1, 1, 1.25, 5.2, 1.25, 1, 1]   // fn ctrl opt cmd [space] cmd opt arrows
      const unit = (BASE.w * 0.84) / layout.reduce((a, b) => a + b, 0)
      let x = -BASE.w * 0.42
      for (const u of layout) { keys.setMatrixAt(ki++, m4.compose(pV.set(x + (u * unit) / 2, top + 0.0006, z), qI, sV.set(u * unit - GAP, 0.0012, r.h - GAP))); x += u * unit }
    }
    z += r.h / 2
  }
  keys.count = ki
  keys.instanceMatrix.needsUpdate = true
  group.add(keys)
  disposables.push(keyGeo)
  const trackpad = new THREE.Mesh(new RoundedBoxGeometry(0.128, 0.0006, 0.078, 2, 0.0003), pad)
  trackpad.position.set(0, top, BASE.d * 0.27)
  group.add(trackpad)
  const hingeBar = new THREE.Mesh(new THREE.CylinderGeometry(0.0055, 0.0055, BASE.w * 0.8, 20), aluDark)
  hingeBar.rotation.z = Math.PI / 2; hingeBar.position.set(0, BASE.t, -BASE.d / 2 + 0.003)
  group.add(hingeBar)

  // ── lid ──
  const hinge = new THREE.Group()
  hinge.position.set(0, BASE.t, -BASE.d / 2)
  group.add(hinge)
  const lid = new THREE.Group()
  hinge.add(lid)
  const shell = new THREE.Mesh(new RoundedBoxGeometry(BASE.w, LID.h, LID.t, 4, 0.0025), alu)
  shell.position.set(0, LID.h / 2, -LID.t / 2)
  shell.castShadow = true
  lid.add(shell)
  const bezel = new THREE.Mesh(new THREE.PlaneGeometry(BASE.w - 0.004, LID.h - 0.004), glass)
  bezel.position.set(0, LID.h / 2, 0.00025)
  lid.add(bezel)
  const screenMesh = new THREE.Mesh(new THREE.PlaneGeometry(SCREEN.w, SCREEN.h), new THREE.MeshBasicMaterial({ color: '#000000', toneMapped: false }))
  screenMesh.position.set(0, LID.h / 2 + 0.006, 0.0005)
  lid.add(screenMesh)
  // the KLAY mark on the back of the lid (a mirror-finish inlay)
  const logo = new THREE.Mesh(new THREE.PlaneGeometry(0.05, 0.053), logoMat)
  logo.rotation.y = Math.PI; logo.position.set(0, LID.h / 2 + 0.004, -LID.t - 0.0003)
  lid.add(logo)
  const img = new Image()
  img.onload = () => {
    const c = document.createElement('canvas'); c.width = c.height = 256
    const g = c.getContext('2d')!; g.fillStyle = '#000'; g.fillRect(0, 0, 256, 256)
    const s = Math.min(232 / img.width, 232 / img.height)
    g.filter = 'invert(1)'; g.drawImage(img, (256 - img.width * s) / 2, (256 - img.height * s) / 2, img.width * s, img.height * s)
    const t = new THREE.CanvasTexture(c); logoMat.alphaMap = t; logoMat.needsUpdate = true; disposables.push(t)
  }
  img.src = `${import.meta.env.BASE_URL}brand/klay-mark.svg`

  const mk = () => { const o = new THREE.Object3D(); screenMesh.add(o); return o }
  const btn = { c: mk(), r: mk(), t: mk() }

  return {
    group, lid, screen: screenMesh, screenMesh, btn,
    setButtonRect({ x, y, w, h }, tw, th) {
      const lx = (px: number) => (px / tw - 0.5) * SCREEN.w
      const ly = (py: number) => (0.5 - py / th) * SCREEN.h
      btn.c.position.set(lx(x + w / 2), ly(y + h / 2), 0)
      btn.r.position.set(lx(x + w), ly(y + h / 2), 0)
      btn.t.position.set(lx(x + w / 2), ly(y), 0)
    },
    dispose() {
      group.traverse((o) => { const m = o as THREE.Mesh; if (m.geometry) m.geometry.dispose() })
      disposables.forEach((d) => d.dispose())
      screenMesh.material.map?.dispose(); screenMesh.material.dispose()
    },
  }
}
