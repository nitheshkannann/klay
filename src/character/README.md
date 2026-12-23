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

`Rope.ts` draws a twisted 3-strand rope and simulates it as a hanging rope (waves under tension); `Laptop.ts` builds the laptop.
`realism.ts` patches the avatar's materials: soft red-edged light on skin; knit, fuzz and a matt finish on cloth.

**Scroll vs real time.** The scroll timeline (`src/animation/timeline.ts` → `S`) owns the story. `src/animation/life.ts` adds
real-time physics on top while the film is on screen: body swing and give on the rope, the landing, the laptop's hinge and
tilt, breathing, blinking, weight shifts, hand-held camera. All of it is an offset (`LIFE`) that is zero until stepped, so the
rig viewer shows the authored pose exactly.
Dev viewer: `/rigviewer.html?ps=10,40,70&cam=body|scene|rhand|lhand|side|face` renders frames of the real scroll timeline
(`d` distance, `yaw`, `up`, `ty` look-at height, `top`, `bg`, plus any scene-state key as an override).
Licences: `public/models/LICENSES.txt`.
