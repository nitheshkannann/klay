import * as THREE from 'three'

export const SCREEN = { w: 0.288, h: 0.18 }
const BASE = { w: 0.31, d: 0.215, t: 0.012 }
const LID_H = 0.205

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

export function buildLaptop(): LaptopRig {
  const silver = new THREE.MeshStandardMaterial({ color: '#c9cacd', metalness: 0.85, roughness: 0.32 })
  const dark = new THREE.MeshStandardMaterial({ color: '#202023', roughness: 0.6 })
  const group = new THREE.Group()

  const base = new THREE.Mesh(new THREE.BoxGeometry(BASE.w, BASE.t, BASE.d), silver)
  base.position.y = BASE.t / 2
  base.castShadow = true
  const deck = new THREE.Mesh(new THREE.PlaneGeometry(BASE.w * 0.88, BASE.d * 0.5), dark)
  deck.rotation.x = -Math.PI / 2
  deck.position.set(0, BASE.t + 0.0005, -BASE.d * 0.12)
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(0.09, 0.055), dark)
  pad.rotation.x = -Math.PI / 2
  pad.position.set(0, BASE.t + 0.0005, BASE.d * 0.3)
  group.add(base, deck, pad)

  const hinge = new THREE.Group()
  hinge.position.set(0, BASE.t, -BASE.d / 2)
  group.add(hinge)
  const lid = new THREE.Group()
  hinge.add(lid)

  const shell = new THREE.Mesh(new THREE.BoxGeometry(BASE.w, LID_H, 0.008), silver)
  shell.position.set(0, LID_H / 2, -0.004)
  shell.castShadow = true
  lid.add(shell)
  const bezel = new THREE.Mesh(new THREE.PlaneGeometry(BASE.w - 0.008, LID_H - 0.008), new THREE.MeshBasicMaterial({ color: '#050505' }))
  bezel.position.set(0, LID_H / 2, 0.0003)
  lid.add(bezel)

  const screenMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(SCREEN.w, SCREEN.h),
    new THREE.MeshBasicMaterial({ color: '#000000', toneMapped: false }),
  )
  screenMesh.position.set(0, LID_H / 2, 0.0006)
  lid.add(screenMesh)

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
      silver.dispose(); dark.dispose()
      screenMesh.material.map?.dispose(); screenMesh.material.dispose()
    },
  }
}
