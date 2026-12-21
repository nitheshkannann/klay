import { Canvas } from '@react-three/fiber'
import World from './World'

export default function SceneCanvas({ mobile, lookYOffset, onReady }: { mobile: boolean; lookYOffset: number; onReady: () => void }) {
  return (
    <Canvas
      frameloop="demand"
      shadows={mobile ? false : 'soft'}
      dpr={mobile ? 1 : [1, 1.75]}
      gl={{ antialias: !mobile, alpha: true, powerPreference: 'high-performance' }}
      camera={{ fov: 32, near: 0.05, far: 80, position: [0, 12.5, 5.6] }}
      style={{ position: 'absolute', inset: 0 }}
      aria-hidden
    >
      <World mobile={mobile} lookYOffset={lookYOffset} onReady={onReady} />
    </Canvas>
  )
}
