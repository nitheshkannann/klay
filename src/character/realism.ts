import * as THREE from 'three'

/**
 * Turns the avatar's plain PBR materials into skin and cloth.
 *  - Skin: light wraps softly past the shadow edge and turns red there, as it does when it scatters under real skin.
 *  - Cloth (body texture only): a knitted micro-surface that shows up close, a matt finish, and the pale fuzz real
 *    fabric has where it curves away from you.
 * Which is which is read from the texture itself (skin is far redder than any of his clothes), so no mask is needed.
 */
let knit: THREE.Texture | null = null
function knitTexture() {
  if (knit) return knit
  const N = 128, h = new Float32Array(N * N)
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {     // rows of little interlocking V stitches
    const u = (x / N) * 8, v = (y / N) * 8, side = u % 1 < 0.5 ? -1 : 1, fu = (u % 0.5) * 2
    const slant = (v + side * (fu - 0.5) * 0.55 + 8) % 1
    const yarn = Math.pow(Math.sin(Math.PI * fu), 0.7) * Math.pow(Math.sin(Math.PI * slant), 0.6)
    const fibre = 0.12 * Math.sin((u * 3 + v * 5 * side) * 9)
    h[y * N + x] = yarn * (1 + fibre)
  }
  const c = document.createElement('canvas'); c.width = c.height = N
  const g = c.getContext('2d')!, img = g.createImageData(N, N), at = (x: number, y: number) => h[((y + N) % N) * N + ((x + N) % N)]
  for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) {
    const dx = (at(x + 1, y) - at(x - 1, y)) * 1.6, dy = (at(x, y + 1) - at(x, y - 1)) * 1.6, l = Math.hypot(dx, dy, 1), i = (y * N + x) * 4
    img.data[i] = (-dx / l * 0.5 + 0.5) * 255; img.data[i + 1] = (dy / l * 0.5 + 0.5) * 255; img.data[i + 2] = at(x, y) * 255; img.data[i + 3] = 255   // xy = slope, z = height
  }
  g.putImageData(img, 0, 0)
  knit = new THREE.CanvasTexture(c); knit.wrapS = knit.wrapT = THREE.RepeatWrapping; knit.anisotropy = 8
  return knit
}

export function makeRealistic(mat: THREE.MeshStandardMaterial, part: 'body' | 'head') {
  const cloth = part === 'body'
  for (const t of [mat.map, mat.normalMap, mat.roughnessMap]) if (t) t.anisotropy = 8
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uKnit = { value: knitTexture() }
    let f = sh.fragmentShader
    const swap = (a: string, b: string) => { if (!f.includes(a)) console.warn('realism: shader hook missing', a); f = f.replace(a, b) }
    swap('#include <common>', '#include <common>\nuniform sampler2D uKnit;\nfloat gSkin = 0.0;')
    // light on skin: each colour travels a different distance under the surface, red the furthest
    swap('#include <lights_physical_pars_fragment>', THREE.ShaderChunk.lights_physical_pars_fragment.replace('vec3 irradiance = dotNL * directLight.color;', /* glsl */`
      float rawNL = dot( geometryNormal, directLight.direction );
      vec3 wrapNL = saturate( ( rawNL + vec3( 0.34, 0.12, 0.07 ) ) / ( 1.0 + vec3( 0.34, 0.12, 0.07 ) ) );
      vec3 irradiance = mix( vec3( dotNL ), wrapNL, gSkin ) * directLight.color;`))
    swap('#include <map_fragment>', /* glsl */`#include <map_fragment>
      { vec3 a = diffuseColor.rgb; gSkin = smoothstep( 1.9, 2.5, a.r / ( a.b + 0.012 ) ) * smoothstep( 0.015, 0.045, a.r ); }
      ${cloth ? 'vec3 knitTx = texture2D( uKnit, vMapUv * 34.0 ).xyz; float gCloth = 1.0 - gSkin; diffuseColor.rgb *= mix( 1.0, 0.78 + 0.36 * knitTx.z, gCloth );' : ''}`)
    if (cloth) {
      swap('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix( max( roughnessFactor, 0.86 ), roughnessFactor * 0.8, gSkin );')
      swap('#include <normal_fragment_maps>', /* glsl */`#include <normal_fragment_maps>
        #ifdef USE_NORMALMAP_TANGENTSPACE
          normal = normalize( tbn * vec3( mapN.xy * 1.25 + ( knitTx.xy * 2.0 - 1.0 ) * 0.55 * gCloth, mapN.z ) );
        #endif`)
      swap('#include <opaque_fragment>', /* glsl */`
        { float nv = saturate( dot( normal, normalize( vViewPosition ) ) );
          outgoingLight -= max( totalSpecular - 0.12, 0.0 );                    // no sparkles on the silhouette from the lights behind him
          outgoingLight += min( totalDiffuse, vec3( 0.7 ) ) * gCloth * pow( 1.0 - nv, 2.6 ) * 0.9; }
        #include <opaque_fragment>`)
    }
    sh.fragmentShader = f
  }
  mat.customProgramCacheKey = () => `klay-real-${part}`
  mat.needsUpdate = true
}
