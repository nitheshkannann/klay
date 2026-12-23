import { useEffect, useMemo, useRef, useState } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import * as THREE from 'three'
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js'
import { S, hooks } from '../animation/sceneState'
import { LIFE, resetLife, stepLife } from '../animation/life'
import Dust from './Dust'
import type { CharacterRig } from '../character/CharacterRig'
import { loadRealisticCharacter } from '../character/RealisticRig'
import { buildMannequin } from '../character/Mannequin' // fallback only if the GLB fails to load
import { buildLaptop } from '../character/Laptop'
import { createRope } from '../character/Rope'
import { createScreenTexture, BUTTON_RECT, TEX_W, TEX_H } from '../character/screenTexture'
import { updateCamera } from './CameraRig'
import { LAND_X, LAND_Z } from '../animation/timeline'

const v = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3()

export default function World({ lite, lookYOffset, onReady }: { lite: boolean; lookYOffset: number; onReady: () => void }) {
  const { gl, invalidate, setDpr } = useThree()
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
  const floor = useRef<THREE.Mesh>(null)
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
    scene.environment = env; scene.environmentIntensity = 0.55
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
  const floorMat = useMemo(softFloorShadow, [])
  useEffect(() => { floorMat.opacity = theme.dark ? 0.62 : 0.34 }, [floorMat, theme])
  useEffect(() => () => floorMat.dispose(), [floorMat])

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

  useEffect(() => () => { laptop.dispose(); rope.dispose(); resetLife() }, [laptop, rope])

  // While the film is on screen it runs in real time (he breathes, blinks, sways); off screen it costs nothing.
  // On fast displays every other frame is enough when nothing is being scrolled. If the machine can't keep up, the
  // resolution steps down until it can.
  useEffect(() => {
    let raf = 0, seen = false, last = 0, lastP = -1, slow = 0, count = 0, dpr = gl.getPixelRatio()
    const tick = (t: number) => {
      raf = seen && !document.hidden ? requestAnimationFrame(tick) : 0
      const dt = t - last, still = S.progress === lastP
      if (still && dt < 12) return
      last = t; lastP = S.progress
      if (dt < 200) {
        count++; if (dt > 24) slow++
        if (count >= 90) { if (slow > 45 && dpr > 1) { dpr = Math.max(1, dpr * 0.8); setDpr(dpr) } count = slow = 0 }
      }
      invalidate()
    }
    const wake = () => { if (!raf && seen && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(tick) } }
    const io = new IntersectionObserver(([e]) => { seen = e.isIntersecting; wake() })
    io.observe(gl.domElement); document.addEventListener('visibilitychange', wake)
    return () => { cancelAnimationFrame(raf); io.disconnect(); document.removeEventListener('visibilitychange', wake) }
  }, [gl, invalidate, setDpr])

  useFrame((state, delta) => {
    if (!character) return
    stepLife(delta, S, rope.sim)
    const { camera, size } = state
    sized.current = { w: size.width, h: size.height }
    // 1. pose (order matters: character → laptop → rope → camera → lights → DOM)
    laptop.lid.rotation.x = Math.PI / 2 - S.lidOpen + LIFE.lid
    // laptopYaw is local to the hand: π = screen faces the character (held to read), 0 = turned to the visitor
    laptop.group.rotation.y = S.laptopYaw
    character.setViewer?.(camera.position)
    character.update(S)
    laptop.screenMesh.material.color.setScalar(S.screenReveal)
    character.root.updateMatrixWorld(true)
    rope.update(S, character.getRopeHandWorld(v), character.ropeXZ)
    updateCamera(camera as THREE.PerspectiveCamera, laptop, size.width / size.height, lookYOffset)
    camera.position.addScaledVector(LIFE.cam, 1 - S.focus * 0.85); camera.updateMatrixWorld()      // hand-held; steadies for the close-up

    // 2. lights follow the character
    const p = character.root.position
    const place = (l: THREE.DirectionalLight | null, x: number, y: number, z: number) => {
      if (!l) return
      l.position.set(p.x + x, p.y + y, p.z + z)
      l.target.position.set(p.x, p.y, p.z)
      l.target.updateMatrixWorld()
    }
    place(key.current, -3.2, 4.6, 3.6); place(fill.current, 4, 1.2, 4)
    place(rimL.current, -4, 3, -5); place(rimR.current, 4, 3, -5)
    if (floor.current) floor.current.visible = p.y < 3.2                    // nothing to catch while he is high up the rope
    if (contact.current) {                     // soft contact shadow under the feet once he stands on the floor
      const m = contact.current.material as THREE.MeshBasicMaterial
      m.opacity = Math.max(0, Math.min(1, (0.55 - p.y) / 0.45)) * (theme.dark ? 0.75 : 0.42)   // root ≈ 0 when standing
      contact.current.position.set(p.x, 0.002, p.z)
    }
    if (glow.current) {
      laptop.screen.getWorldPosition(v2)
      glow.current.position.copy(v2).add(v3.set(0, 0, 0).setFromMatrixColumn(laptop.screen.matrixWorld, 2).multiplyScalar(0.12))
      glow.current.intensity = (S.screenGlow * 0.35 + 0.3) * (theme.dark ? 1.35 : 0.9)      // the screen lights his face while he reads
    }
    if (ring.current) (ring.current.material as THREE.MeshBasicMaterial).opacity = S.ringOpacity * (theme.dark ? 0.9 : 0.55)

    // 3. CTA hit-area over the on-screen button
    const a = hooks.contactLink
    if (a) {
      if (S.focus > 0.72) {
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
      <hemisphereLight args={['#ffffff', theme.dark ? '#1a1a1a' : '#d9d2c2', theme.dark ? 0.35 : 0.45]} />
      {/* the shadow camera hugs his body, so folds, fingers and the laptop all cast crisp, soft-edged shadows on him */}
      <directionalLight ref={key} intensity={theme.dark ? 3 : 3.1} color="#fff1de" castShadow
        shadow-mapSize={lite ? [1024, 1024] : [2048, 2048]} shadow-camera-left={-1.35} shadow-camera-right={1.35} shadow-radius={3.5}
        shadow-camera-top={1.6} shadow-camera-bottom={-1.6} shadow-camera-near={0.5} shadow-camera-far={16} shadow-bias={-0.0003} shadow-normalBias={0.008} />
      <directionalLight ref={fill} intensity={theme.dark ? 0.45 : 0.55} color="#dfe8ff" />
      <directionalLight ref={rimL} intensity={theme.dark ? 3.2 : 1.6} />
      <directionalLight ref={rimR} intensity={theme.dark ? 3.2 : 1.6} />
      <pointLight ref={glow} intensity={0.4} distance={2.2} decay={1} color="#d6e2ff" />

      <primitive object={rope.mesh} />
      {character && <primitive object={character.root} />}

      {/* seamless "studio" floor: invisible except for the shadows it catches, on the page's own colour */}
      <mesh ref={floor} rotation-x={-Math.PI / 2} position={[LAND_X, 0, LAND_Z]} receiveShadow>
        <circleGeometry args={[2.05, 48]} />
        <primitive object={floorMat} attach="material" />
      </mesh>
      <mesh ref={contact} rotation-x={-Math.PI / 2} position={[LAND_X, 0.002, LAND_Z]} renderOrder={1}>
        <planeGeometry args={[1.1, 0.8]} />
        <meshBasicMaterial map={contactTex} transparent opacity={0} depthWrite={false} toneMapped={false} />
      </mesh>
      <Dust color={theme.dark ? '#8d8a84' : '#b9ad98'} strength={theme.dark ? 0.22 : 0.5} />
      {/* landing marker in the theme's ink colour (lime is reserved for buttons) */}
      <mesh ref={ring} rotation-x={-Math.PI / 2} position={[LAND_X, 0.004, LAND_Z]}>
        <ringGeometry args={[0.8, 0.83, 96]} />
        <meshBasicMaterial color={theme.fg} transparent opacity={0} toneMapped={false} depthWrite={false} />
      </mesh>
    </>
  )
}

/** Floor that only shows shadow, with a real penumbra: sharp where his shoes touch the ground, softer and paler further out. */
function softFloorShadow() {
  const m = new THREE.ShadowMaterial({ transparent: true })
  m.onBeforeCompile = (sh) => {
    sh.vertexShader = sh.vertexShader.replace('void main() {', 'varying vec3 vFloor;\nvoid main() {\n vFloor = ( modelMatrix * vec4( position, 1.0 ) ).xyz;')
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', `varying vec3 vFloor;
      float penumbra( float reach ) {
        #if NUM_DIR_LIGHT_SHADOWS > 0
          DirectionalLightShadow l = directionalLightShadows[ 0 ]; float lit = 0.0;
          float turn = fract( 52.9829189 * fract( dot( gl_FragCoord.xy, vec2( 0.06711056, 0.00583715 ) ) ) ) * 6.2832;
          for ( int i = 0; i < 9; i ++ ) {
            float r = sqrt( ( float( i ) + 0.5 ) / 9.0 ) * reach, a = float( i ) * 2.39996 + turn;
            vec4 c = vDirectionalShadowCoord[ 0 ]; c.xy += vec2( cos( a ), sin( a ) ) * r * c.w;
            lit += getShadow( directionalShadowMap[ 0 ], l.shadowMapSize, l.shadowIntensity, l.shadowBias, 1.0, c );
          }
          return lit / 9.0;
        #else
          return 1.0;
        #endif
      }
      void main() {`)
      .replace('getShadowMask()', `mix( 1.0, penumbra( 0.0015 + 0.03 * smoothstep( 0.1, 1.9, distance( vFloor.xz, vec2( ${LAND_X.toFixed(3)}, ${LAND_Z.toFixed(3)} ) ) ) ), 1.0 - smoothstep( 0.5, 2.0, distance( vFloor.xz, vec2( ${LAND_X.toFixed(3)}, ${LAND_Z.toFixed(3)} ) ) ) * 0.95 )`)
  }
  return m
}

function readTheme() {
  const cs = getComputedStyle(document.documentElement)
  const bg = cs.getPropertyValue('--c-bg').trim() || '#f5f1e8', fg = cs.getPropertyValue('--c-fg').trim() || '#111111'
  return { bg, fg, dark: document.documentElement.dataset.theme === 'dark' }
}
