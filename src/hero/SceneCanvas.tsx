import { Canvas } from '@react-three/fiber'
import World from './World'

/** Phones and tablets: a little less resolution and a smaller shadow map. Decided by the device, not the window's width. */
const handheld = () => matchMedia('(pointer: coarse)').matches && !matchMedia('(any-pointer: fine)').matches
/** Render a bit above the screen's own resolution (smooth edges), within a pixel budget so huge windows stay fast. */
const quality = (lite: boolean) => {
  const want = lite ? Math.min(devicePixelRatio, 1.75) : Math.min(2, Math.max(1.6, devicePixelRatio * 1.25))
  return Math.max(1, Math.min(want, Math.sqrt((lite ? 1.4e6 : 2.6e6) / (innerWidth * innerHeight))))
}

export default function SceneCanvas({ lookYOffset, onReady }: { lookYOffset: number; onReady: () => void }) {
  const lite = handheld()
  return (
    <Canvas
      frameloop="demand"
      shadows="percentage"
      dpr={quality(lite)}
      gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
      camera={{ fov: 32, near: 0.05, far: 80, position: [0, 12.5, 5.6] }}
      style={{ position: 'absolute', inset: 0 }}
      aria-hidden
    >
      <World lite={lite} lookYOffset={lookYOffset} onReady={onReady} />
    </Canvas>
  )
}
