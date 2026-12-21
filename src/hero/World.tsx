import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { S, hooks } from '../animation/sceneState'
import type { CharacterRig } from '../character/CharacterRig'
import { loadRealisticCharacter } from '../character/RealisticRig'
import { buildMannequin } from '../character/Mannequin' // fallback only if the GLB fails to load
import { buildLaptop } from '../character/Laptop'
import { createRope } from '../character/Rope'
import { createScreenTexture, BUTTON_RECT, TEX_W, TEX_H } from '../character/screenTexture'
import { updateCamera } from './CameraRig'
import { LAND_X, LAND_Z } from '../animation/timeline'

const v = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3()

export default function World({ mobile, lookYOffset, onReady }: { mobile: boolean; lookYOffset: number; onReady: () => void }) {
  const { gl, invalidate } = useThree()
  const [character, setCharacter] = useState<CharacterRig | null>(null)
  const laptop = useMemo(() => { const l = buildLaptop(); l.setButtonRect(BUTTON_RECT, TEX_W, TEX_H); l.group.position.set(0, 0.0, 0.03); return l }, [])
  useEffect(() => {
    let dead = false
    loadRealisticCharacter()
      .then((c) => { if (dead) c.dispose(); else setCharacter(c) })
      .catch((e) => { console.warn('GLB character failed, using fallback', e); if (!dead) setCharacter(buildMannequin()) })
    return () => { dead = true }
  }, [])
  useEffect(() => {
    if (!character) return
    character.laptopMount.add(laptop.group)
    onReady(); invalidate()
    return () => { character.laptopMount.remove(laptop.group); character.dispose() }
  }, [character, laptop, onReady, invalidate])
  const rope = useMemo(() => createRope(), [])

  const key = useRef<THREE.DirectionalLight>(null)
  const fill = useRef<THREE.DirectionalLight>(null)
  const rimL = useRef<THREE.DirectionalLight>(null)
  const rimR = useRef<THREE.DirectionalLight>(null)
  const glow = useRef<THREE.PointLight>(null)
  const ring = useRef<THREE.Mesh>(null)
  const contact = useRef<THREE.Mesh>(null)
  const fog = useRef<THREE.Fog>(null)
  const sized = useRef({ w: 1, h: 1 })

  // The canvas is transparent: the page's own background (beige / near-black) shows through, so the film always
  // matches the site and its theme. Fog, the landing ring and light balance follow the theme too.
  const { scene } = useThree()
  const [theme, setTheme] = useState(() => readTheme())
  useEffect(() => {
    const mo = new MutationObserver(() => { setTheme(readTheme()); invalidate() })
    mo.observe(document.documentElement, { attributes: true, attributeFilter: ['data-theme'] })
    return () => mo.disconnect()
  }, [invalidate])
  useEffect(() => { fog.current?.color.set(theme.bg); invalidate() }, [theme, invalidate])
  useEffect(() => {                            // studio reflections (procedural room: no download)
    const pm = new THREE.PMREMGenerator(gl)
    const env = pm.fromScene(new RoomEnvironment(), 0.04).texture
    scene.environment = env; scene.environmentIntensity = 0.75
    pm.dispose()
    return () => { scene.environment = null; env.dispose() }
  }, [gl, scene])
  const contactTex = useMemo(() => {
    const c = document.createElement('canvas'); c.width = c.height = 128
    const g = c.getContext('2d')!, gr = g.createRadialGradient(64, 64, 4, 64, 64, 62)
    gr.addColorStop(0, 'rgba(0,0,0,0.9)'); gr.addColorStop(0.45, 'rgba(0,0,0,0.35)'); gr.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = gr; g.fillRect(0, 0, 128, 128)
    return new THREE.CanvasTexture(c)
  }, [])
  useEffect(() => () => contactTex.dispose(), [contactTex])

  useEffect(() => {
    hooks.invalidate = invalidate
    let dead = false
    createScreenTexture(gl.capabilities.getMaxAnisotropy()).then((tex) => {
      if (dead) { tex.dispose(); return }
      laptop.screenMesh.material.map = tex
      laptop.screenMesh.material.color.setScalar(S.screenReveal)
      laptop.screenMesh.material.needsUpdate = true
      invalidate()
    })
    return () => { dead = true; hooks.invalidate = null }
  }, [gl, invalidate, laptop])

  useEffect(() => () => { laptop.dispose(); rope.dispose() }, [laptop, rope])

  useFrame((state) => {
    if (!character) return
    const { camera, size } = state
    sized.current = { w: size.width, h: size.height }
    // 1. pose (order matters: character → laptop → rope → camera → lights → DOM)
    laptop.lid.rotation.x = Math.PI / 2 - S.lidOpen
    // laptopYaw is local to the hand: π = screen faces the character (held to read), 0 = turned to the visitor
    laptop.group.rotation.y = S.laptopYaw
    character.setViewer?.(camera.position)
    character.update(S)
    laptop.screenMesh.material.color.setScalar(S.screenReveal)
    character.root.updateMatrixWorld(true)
    rope.update(S, character.getRopeHandWorld(v), character.ropeXZ)
    updateCamera(camera as THREE.PerspectiveCamera, laptop, size.width / size.height, lookYOffset)

    // 2. lights follow the character
    const p = character.root.position
    const place = (l: THREE.DirectionalLight | null, x: number, y: number, z: number) => {
      if (!l) return
      l.position.set(p.x + x, p.y + y, p.z + z)
      l.target.position.set(p.x, p.y, p.z)
      l.target.updateMatrixWorld()
    }
    place(key.current, -2.2, 4.8, 4.2); place(fill.current, 4, 1.2, 4)
    place(rimL.current, -4, 3, -5); place(rimR.current, 4, 3, -5)
    if (contact.current) {                     // soft contact shadow under the feet once he stands on the floor
      const m = contact.current.material as THREE.MeshBasicMaterial
      m.opacity = Math.max(0, Math.min(1, (0.55 - p.y) / 0.45)) * (theme.dark ? 0.75 : 0.42)   // root ≈ 0 when standing
      contact.current.position.set(p.x, 0.002, p.z)
    }
    if (glow.current) {
      laptop.screen.getWorldPosition(v2)
      glow.current.position.copy(v2).add(v3.set(0, 0, 0).setFromMatrixColumn(laptop.screen.matrixWorld, 2).multiplyScalar(0.25))
      glow.current.intensity = S.screenGlow * 1.2
    }
    if (ring.current) (ring.current.material as THREE.MeshBasicMaterial).opacity = S.ringOpacity * (theme.dark ? 0.9 : 0.55)

    // 3. CTA hit-area over the on-screen button
    const a = hooks.contactLink
    if (a) {
      if (S.screenReveal > 0.97) {
        const prj = (o: THREE.Object3D, t: THREE.Vector3) => {
          o.getWorldPosition(t).project(camera)
          t.set((t.x * 0.5 + 0.5) * size.width, (-t.y * 0.5 + 0.5) * size.height, 0)
        }
        const c = v.clone(), r = v2.clone(), t = v3.clone()
        prj(laptop.btn.c, c); prj(laptop.btn.r, r); prj(laptop.btn.t, t)
        const w = Math.abs(r.x - c.x) * 2, h = Math.abs(c.y - t.y) * 2
        a.style.visibility = 'visible'
        a.style.width = `${w}px`; a.style.height = `${h}px`
        a.style.transform = `translate(${c.x - w / 2}px, ${c.y - h / 2}px)`
      } else a.style.visibility = 'hidden'
    }
  })

  return (
    <>
      <fog ref={fog} attach="fog" args={[theme.bg, 9, 26]} />
      <hemisphereLight args={['#ffffff', theme.dark ? '#1a1a1a' : '#d9d2c2', theme.dark ? 0.55 : 0.8]} />
      <directionalLight ref={key} intensity={theme.dark ? 2.6 : 2.3} color="#fff6ea" castShadow={!mobile}
        shadow-mapSize={[2048, 2048]} shadow-camera-left={-3} shadow-camera-right={3} shadow-radius={6}
        shadow-camera-top={3} shadow-camera-bottom={-3} shadow-camera-near={0.5} shadow-camera-far={24} shadow-bias={-0.0004} shadow-normalBias={0.02} />
      <directionalLight ref={fill} intensity={theme.dark ? 0.7 : 0.9} color="#eef2ff" />
      <directionalLight ref={rimL} intensity={theme.dark ? 3.2 : 1.6} />
      <directionalLight ref={rimR} intensity={theme.dark ? 3.2 : 1.6} />
      <pointLight ref={glow} intensity={0.4} distance={3} color="#dfe8ff" />

      <primitive object={rope.mesh} />
      {character && <primitive object={character.root} />}

      {/* seamless "studio" floor: invisible except for the shadows it catches, on the page's own colour */}
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <planeGeometry args={[40, 40]} />
        <shadowMaterial transparent opacity={theme.dark ? 0.55 : 0.2} />
      </mesh>
      <mesh ref={contact} rotation-x={-Math.PI / 2} position={[LAND_X, 0.002, LAND_Z]} renderOrder={1}>
        <planeGeometry args={[1.1, 0.8]} />
        <meshBasicMaterial map={contactTex} transparent opacity={0} depthWrite={false} toneMapped={false} />
      </mesh>
      {/* landing marker in the theme's ink colour (lime is reserved for buttons) */}
      <mesh ref={ring} rotation-x={-Math.PI / 2} position={[LAND_X, 0.004, LAND_Z]}>
        <ringGeometry args={[0.8, 0.83, 96]} />
        <meshBasicMaterial color={theme.fg} transparent opacity={0} toneMapped={false} depthWrite={false} />
      </mesh>
    </>
  )
}

function readTheme() {
  const cs = getComputedStyle(document.documentElement)
  const bg = cs.getPropertyValue('--c-bg').trim() || '#f5f1e8', fg = cs.getPropertyValue('--c-fg').trim() || '#111111'
  return { bg, fg, dark: document.documentElement.dataset.theme === 'dark' }
}
