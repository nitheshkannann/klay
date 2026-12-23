import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as THREE from 'three'
import { LIFE } from '../animation/life'
import { LAND_X, LAND_Z } from '../animation/timeline'

const N = 46

/** A little dust kicked up by his feet each time he lands: thrown out low, slowed by the air, drifting and fading. */
export default function Dust({ color, strength }: { color: string; strength: number }) {
  const seen = useRef(LIFE.landings), age = useRef(9)
  const { geo, mat, vel } = useMemo(() => {
    const geo = new THREE.BufferGeometry()
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3), 3))
    geo.setAttribute('size', new THREE.BufferAttribute(Float32Array.from({ length: N }, () => 0.05 + Math.random() * 0.13), 1))
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: false,
      uniforms: { uAge: { value: 9 }, uColor: { value: new THREE.Color() }, uScale: { value: 600 }, uStrength: { value: 1 } },
      vertexShader: `attribute float size; uniform float uAge, uScale; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.); gl_Position = projectionMatrix * mv; gl_PointSize = size * (0.5 + uAge * 1.5) * uScale / -mv.z; }`,
      fragmentShader: `uniform float uAge, uStrength; uniform vec3 uColor; void main(){ float d = length(gl_PointCoord - .5) * 2.; float a = smoothstep(1., 0., d) * smoothstep(1.5, .15, uAge) * smoothstep(0., .05, uAge) * uStrength; if (a < .003) discard; gl_FragColor = vec4(uColor, a);\n#include <colorspace_fragment>\n}`,
    })
    return { geo, mat, vel: new Float32Array(N * 3) }
  }, [])
  useEffect(() => { mat.uniforms.uColor.value.set(color); mat.uniforms.uStrength.value = strength }, [mat, color, strength])
  useEffect(() => () => { geo.dispose(); mat.dispose() }, [geo, mat])

  useFrame(({ size, viewport }, raw) => {
    const dt = Math.min(raw, 0.05), pos = geo.attributes.position.array as Float32Array
    if (seen.current !== LIFE.landings) {
      seen.current = LIFE.landings; age.current = 0
      for (let i = 0; i < N; i++) {
        const foot = i % 2 ? 0.11 : -0.11, a = Math.random() * Math.PI * 2, v = 0.35 + Math.random() * 0.95
        pos.set([LAND_X + foot + Math.cos(a) * 0.07, 0.015, LAND_Z + 0.05 + Math.sin(a) * 0.11], i * 3)
        vel.set([Math.cos(a) * v, 0.12 + Math.random() * 0.45, Math.sin(a) * v], i * 3)
      }
    }
    if (age.current > 1.6) { mat.visible = false; return }
    age.current += dt; mat.visible = true
    mat.uniforms.uAge.value = age.current; mat.uniforms.uScale.value = size.height * viewport.dpr * 1.7
    const drag = Math.exp(-dt * 3.6)
    for (let i = 0; i < N * 3; i += 3) {
      vel[i] *= drag; vel[i + 2] *= drag; vel[i + 1] = (vel[i + 1] - 0.1 * dt) * drag
      pos[i] += vel[i] * dt; pos[i + 1] = Math.max(0.01, pos[i + 1] + vel[i + 1] * dt); pos[i + 2] += vel[i + 2] * dt
    }
    geo.attributes.position.needsUpdate = true
  })
  return <points geometry={geo} material={mat} frustumCulled={false} renderOrder={2} />
}
