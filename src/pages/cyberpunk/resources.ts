import * as T from 'three'
import { DRACOLoader } from 'three/addons/loaders/DRACOLoader.js'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import dracoJS from 'three/examples/jsm/libs/draco/gltf/draco_wasm_wrapper.js?url'
import dracoWasm from 'three/examples/jsm/libs/draco/gltf/draco_decoder.wasm?url'
import relay from './assets/relay.glb?url'
import terminal from './assets/terminal.glb?url'
import observatory from './assets/observatory.glb?url'
import shuttle from './assets/shuttle.glb?url'
import pedestrian from './assets/pedestrian.glb?url'
import type { Kit } from './layout'

export function releaseGroup(root: T.Object3D) {
  const geometry = new Set<T.BufferGeometry>(),
    materials = new Set<T.Material>(),
    textures = new Set<T.Texture>()
  root.traverse((object) => {
    if (!(object instanceof T.Mesh || object instanceof T.LineSegments || object instanceof T.Points)) return
    geometry.add(object.geometry)
    for (const mat of Array.isArray(object.material) ? object.material : [object.material]) {
      materials.add(mat)
      for (const value of Object.values(mat)) if (value instanceof T.Texture) textures.add(value)
    }
    if (object instanceof T.InstancedMesh) object.dispose()
  })
  geometry.forEach((g) => g.dispose())
  materials.forEach((m) => m.dispose())
  textures.forEach((t) => t.dispose())
}

export function cityResources() {
  const manager = new T.LoadingManager()
  const decoders: Record<string, string> = {
    'draco_wasm_wrapper.js': dracoJS,
    'draco_decoder.wasm': dracoWasm,
  }
  manager.setURLModifier((url) => decoders[url.split('/').pop() ?? ''] ?? url)
  const draco = new DRACOLoader(manager)
    .setDecoderPath('/decoder/')
    .setDecoderConfig({ type: 'wasm' })
    .setWorkerLimit(1)
  const loader = new GLTFLoader(manager).setDRACOLoader(draco)
  type Model = Kit | 'shuttle' | 'pedestrian'
  const models = new Map<Model, Promise<T.Group>>()
  let closed = false
  function model(kind: Model) {
    let request = models.get(kind)
    if (!request) {
      request = loader
        .loadAsync({ relay, terminal, observatory, shuttle, pedestrian }[kind])
        .then((gltf) => gltf.scene)
      models.set(kind, request)
    }
    return request
  }
  async function load(progress: (n: number) => void) {
    let count = 0
    await Promise.all(
      (['relay', 'pedestrian', 'shuttle'] as const).map(async (kind) => {
        await model(kind)
        if (!closed) progress(Math.round((++count * 100) / 3))
      }),
    )
  }
  return {
    model,
    load,
    dispose() {
      closed = true
      for (const m of models.values())
        void m.then(
          (g) => releaseGroup(g),
          () => {},
        )
      models.clear()
      draco.dispose()
    },
  }
}
