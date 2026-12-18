import { NodeIO } from '@gltf-transform/core'
import { KHRONOS_EXTENSIONS } from '@gltf-transform/extensions'
const io = new NodeIO().registerExtensions(KHRONOS_EXTENSIONS)
const doc = await io.read('_incoming/raw/ubc/Universal Base Characters[Standard]/Base Characters/Godot - UE/Superhero_Male_FullBody.gltf')
const root = doc.getRoot(); const jn = root.listSkins()[0].listJoints().map(j=>j.getName())
const p = root.listMeshes().find(m=>m.getName().startsWith('Sphere')).listPrimitives()[0]
const P = p.getAttribute('POSITION').getArray(), J = p.getAttribute('JOINTS_0').getArray(), W = p.getAttribute('WEIGHTS_0').getArray()
const cnt = {}
for (let v=0; v<P.length/3; v++) { const x=P[v*3],y=P[v*3+1],z=P[v*3+2]
  if (Math.abs(x)<0.06 && y>0.7 && y<0.95 && z>0.0) { let b=0,bw=-1; for(let k=0;k<4;k++) if(W[v*4+k]>bw){bw=W[v*4+k];b=J[v*4+k]}
    const key=jn[b]+'@'+(Math.round(y*20)/20); cnt[key]=(cnt[key]||0)+1 } }
console.log(cnt)
