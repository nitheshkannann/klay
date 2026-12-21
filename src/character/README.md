# Character

`CharacterRig.ts` is the contract the timeline/rope/camera/laptop code depends on. Implementations:

- **RealisticRig.ts** (default, the Why Us film): Microsoft Rocketbox "Male_Adult_18" (MIT) with motion-captured Rocketbox
  clips (idle, neutral idle, crouch). Mocap gives the base posture; IK (`CharacterIK`) does the rope grip, foot lock,
  laptop hold, planted landing and the two-handed laptop turn. Palm/finger axes, reach and heights are measured from the
  bind pose at load, so any Rocketbox (3ds Max Biped) avatar can be swapped in.
  Pipeline: download the avatar FBX + TGA textures and the animation FBXs into `_incoming/rocketbox/`, convert with
  FBX2glTF (`npm i fbx2gltf`), then `node tools/build-rocketbox.mjs` (compresses textures to WebP, packs the clips;
  roughness comes from the specular maps, with glossy eyes/mouth and their occlusion set by UV region in the script).
  The face is driven through its 26 face bones: expressions, scroll-timed blinks, reading saccades, lids that follow
  the gaze, and eyes aimed at the laptop screen or the viewer.
- **GLBCharacterRig.ts**: the earlier CC0 Quaternius character. Its GLB still feeds the Our Crew particle bust.
- **Mannequin.ts**: procedural fallback, used only if the GLB fails to load.

`Rope.ts` draws a twisted 3-strand rope (procedural texture + normal map, stopper knot); `Laptop.ts` builds the laptop.
Dev viewer: `/rigviewer.html?ps=10,40,70&cam=body|scene|rhand|lhand|side|face` renders frames of the real scroll timeline
(`d` distance, `yaw`, `up`, `ty` look-at height, `top`, `bg`, plus any scene-state key as an override).
Licences: `public/models/LICENSES.txt`.
