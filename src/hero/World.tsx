import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { Environment, Lightformer } from '@react-three/drei'
import * as THREE from 'three'
import { S, hooks } from '../animation/sceneState'
import type { CharacterRig } from '../character/CharacterRig'
import { loadGLBCharacter } from '../character/GLBCharacterRig'
import { buildMannequin } from '../character/Mannequin' // fallback only if the GLB fails to load
import { buildLaptop } from '../character/Laptop'
import { createRope } from '../character/Rope'
import { createScreenTexture, BUTTON_RECT, TEX_W, TEX_H } from '../character/screenTexture'
import { updateCamera } from './CameraRig'

const v = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3()

export default function World({ mobile, lookYOffset, onReady }: { mobile: boolean; lookYOffset: number; onReady: () => void }) {
  const { gl, invalidate } = useThree()
  const [character, setCharacter] = useState<CharacterRig | null>(null)
  const laptop = useMemo(() => { const l = buildLaptop(); l.setButtonRect(BUTTON_RECT, TEX_W, TEX_H); l.group.position.set(0, 0.0, 0.03); return l }, [])
  useEffect(() => {
    let dead = false
    loadGLBCharacter()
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
  const sized = useRef({ w: 1, h: 1 })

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
    character.update(S)
    laptop.lid.rotation.x = Math.PI / 2 - S.lidOpen
    // laptopYaw is local to the hand: π = screen faces the character (held to read), 0 = turned to the visitor
    laptop.group.rotation.y = S.laptopYaw
    laptop.screenMesh.material.color.setScalar(S.screenReveal)
    character.root.updateMatrixWorld(true)
    rope.update(S, character.getRopeHandWorld(v))
    updateCamera(camera as THREE.PerspectiveCamera, laptop, size.width / size.height, lookYOffset)

    // 2. lights follow the character
    const p = character.root.position
    const place = (l: THREE.DirectionalLight | null, x: number, y: number, z: number) => {
      if (!l) return
      l.position.set(p.x + x, p.y + y, p.z + z)
      l.target.position.set(p.x, p.y, p.z)
      l.target.updateMatrixWorld()
    }
    place(key.current, -2.5, 4.5, 4.5); place(fill.current, 4, 0.5, 4)
    place(rimL.current, -4, 3, -5); place(rimR.current, 4, 3, -5)
    if (glow.current) {
      laptop.screen.getWorldPosition(v2)
      glow.current.position.copy(v2).add(v3.set(0, 0, 0).setFromMatrixColumn(laptop.screen.matrixWorld, 2).multiplyScalar(0.25))
      glow.current.intensity = S.screenGlow * 1.2
    }
    if (ring.current) (ring.current.material as THREE.MeshBasicMaterial).opacity = S.ringOpacity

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
      <color attach="background" args={['#0B0B0C']} />
      <fog attach="fog" args={["#0B0B0C", 7, 18]} />
      <ambientLight intensity={0.55} />
      <directionalLight ref={key} intensity={2.4} castShadow={!mobile}
        shadow-mapSize={[1024, 1024]} shadow-camera-left={-3} shadow-camera-right={3}
        shadow-camera-top={3} shadow-camera-bottom={-3} shadow-camera-near={0.5} shadow-camera-far={20} shadow-bias={-0.0005} />
      <directionalLight ref={fill} intensity={1.0} />
      <directionalLight ref={rimL} intensity={4} />
      <directionalLight ref={rimR} intensity={4} />
      <pointLight ref={glow} intensity={0.4} distance={3} />
      <Environment resolution={64} frames={1} environmentIntensity={0.5}>
        <Lightformer form="rect" intensity={3} position={[0, 4, 5]} scale={[8, 4, 1]} />
        <Lightformer form="rect" intensity={2} position={[-5, 1, -3]} scale={[4, 6, 1]} />
      </Environment>

      <primitive object={rope.mesh} />
      {character && <primitive object={character.root} />}

      {/* floor + landing marker (neutral white; lime is reserved for buttons) */}
      <mesh rotation-x={-Math.PI / 2} receiveShadow>
        <circleGeometry args={[16, 64]} />
        <meshStandardMaterial color="#030304" roughness={1} metalness={0} />
      </mesh>
      <mesh ref={ring} rotation-x={-Math.PI / 2} position={[0, 0.004, 0.75]}>
        <ringGeometry args={[0.8, 0.84, 64]} />
        <meshBasicMaterial color="#ffffff" transparent opacity={0} toneMapped={false} />
      </mesh>
    </>
  )
}
