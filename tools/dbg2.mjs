import { NodeIO } from '@gltf-transform/core'
import { KHRONOS_EXTENSIONS } from '@gltf-transform/extensions'
const io = new NodeIO().registerExtensions(KHRONOS_EXTENSIONS)
const doc = await io.read('public/models/character/character.glb')
const J = Object.fromEntries(doc.getRoot().listSkins()[0].listJoints().map(j => [j.getName(), j]))
const dec = (m) => { // world matrix (col-major 16) -> axes
  return { x: [m[0], m[1], m[2]].map(v => +v.toFixed(2)), y: [m[4], m[5], m[6]].map(v => +v.toFixed(2)), z: [m[8], m[9], m[10]].map(v => +v.toFixed(2)), pos: [m[12], m[13], m[14]].map(v => +v.toFixed(3)) } }
for (const n of ['lowerarm_l', 'hand_l', 'middle_01_l', 'middle_02_l', 'thumb_01_l', 'index_01_l', 'upperarm_r', 'hand_r', 'middle_01_r']) console.log(n, JSON.stringify(dec(J[n].getWorldMatrix())), 'localQ', J[n].getRotation().map(v => +v.toFixed(3)))
