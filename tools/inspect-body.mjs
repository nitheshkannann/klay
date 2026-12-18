import { NodeIO } from '@gltf-transform/core'
import { KHRONOS_EXTENSIONS } from '@gltf-transform/extensions'
const io = new NodeIO().registerExtensions(KHRONOS_EXTENSIONS)
const base = '_incoming/raw/ubc/Universal Base Characters[Standard]/'
const doc = await io.read(base + 'Base Characters/Godot - UE/Superhero_Male_FullBody.gltf')
const root = doc.getRoot()
for (const n of root.listNodes()) if (n.getMesh()) console.log('node', n.getName(), 'mesh', n.getMesh().getName(), 'skin', !!n.getSkin(), 'parent', n.getParentNode()?.getName(), 'scale', n.getScale(), 'T', n.getTranslation())
for (const m of root.listMeshes()) for (const p of m.listPrimitives()) console.log(m.getName(), 'verts', p.getAttribute('POSITION').getCount(), 'attrs', p.listSemantics().join(','), 'mat', p.getMaterial()?.getName())
for (const t of root.listTextures()) console.log('tex', t.getName(), t.getSize(), t.getMimeType())
const sk = root.listSkins()[0]; const j = sk.listJoints()
const names = ['pelvis','spine_03','neck_01','Head','upperarm_l','lowerarm_l','hand_l','thigh_l','calf_l','foot_l','ball_l']
for (const n of j) if (names.includes(n.getName())) console.log(n.getName(), n.getWorldTranslation().map(v=>+v.toFixed(3)))
const h = await io.read(base + 'Hairstyles/Origin at 0/glTF (Godot)/Hair_SimpleParted.gltf')
for (const n of h.getRoot().listNodes()) console.log('hair node', n.getName(), !!n.getMesh(), !!n.getSkin(), n.getTranslation().map(v=>+v.toFixed(3)))
for (const m of h.getRoot().listMeshes()) for (const p of m.listPrimitives()) console.log('hair', m.getName(), p.getAttribute('POSITION').getCount(), p.listSemantics().join(','), p.getMaterial()?.getName())
