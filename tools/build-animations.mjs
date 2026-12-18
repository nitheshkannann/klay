/** Extracts the clips we use from the CC0 Universal Animation Library (Standard) into one small GLB. */
import { NodeIO } from '@gltf-transform/core'
import { KHRONOS_EXTENSIONS } from '@gltf-transform/extensions'
import { prune, dedup, resample } from '@gltf-transform/functions'
const KEEP = ['Idle_Loop', 'Jump_Start', 'Jump_Loop', 'Jump_Land']
const io = new NodeIO().registerExtensions(KHRONOS_EXTENSIONS)
const doc = await io.read('_incoming/raw/ual1/Universal Animation Library[Standard]/Unreal-Godot/UAL1_Standard.glb')
const root = doc.getRoot()
for (const a of root.listAnimations()) if (!KEEP.includes(a.getName())) { for (const s of a.listSamplers()) s.dispose(); for (const c of a.listChannels()) c.dispose(); a.dispose() }
// bones only need rotation (translation only for root/pelvis); scale/translation tracks are constant → drop them
for (const a of root.listAnimations()) for (const ch of a.listChannels()) {
  const p = ch.getTargetPath(), nm = ch.getTargetNode()?.getName()
  if (p === 'scale' || (p === 'translation' && nm !== 'pelvis' && nm !== 'root')) { const smp = ch.getSampler(); a.removeChannel(ch); ch.dispose(); if (smp && !a.listChannels().some((c) => c.getSampler() === smp)) { a.removeSampler(smp); smp.dispose() } }
}
for (const n of root.listNodes()) if (n.getMesh()) n.setMesh(null).setSkin(null)
for (const s of root.listSkins()) s.dispose()
await doc.transform(resample({ tolerance: 0.0005 }), prune({ keepLeaves: true }), dedup())
for (const a of root.listAccessors()) if (a.listParents().filter((p) => p.propertyType !== 'Root').length === 0) a.dispose()
console.log('accessors before write', root.listAccessors().length, root.listAccessors().filter((a) => a.listParents().filter((p) => p.propertyType !== 'Root').length === 0).length)
await io.write('public/models/animations/animations.glb', doc)
console.log(root.listAnimations().map((a) => a.getName()))
