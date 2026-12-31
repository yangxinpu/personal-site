import * as T from 'three'
import { Reflector } from 'three/addons/objects/Reflector.js'
import { buildSkyline } from './skyline'
import {
  sites,
  bridges,
  streets,
  avenues,
  districts,
  towerParts,
  towerRoof,
  podiumHeight,
  dockApproaches,
  type Site,
} from './layout'
import { atmosphere, airLane, beaconBeam, flightBoundary, horizon } from './airway'
import { guideVane, neonSigns, tidalProjection } from './neon'

import { towerShell, towerVertex, towerFragment, type TowerForm } from './tower-shell'

export function buildWaterfront() {
  const group = new T.Group(),
    unit = new T.BoxGeometry(),
    clock = { value: 0 }
  const steel = new T.MeshStandardMaterial({ color: 0x293746, roughness: 0.53, metalness: 0.37 })
  const alloy = new T.MeshStandardMaterial({ color: 0x6a7781, roughness: 0.44, metalness: 0.34 })
  const concrete = new T.MeshStandardMaterial({ color: 0x414f60, roughness: 0.83 })
  const glazing = new T.MeshPhysicalMaterial({
    color: 0x16303c,
    metalness: 0.15,
    roughness: 0.17,
    clearcoat: 0.7,
  })
  const lights = [...districts.map((d) => d.color), '#ffb265', '#ccedff'].map(
    (c) => new T.MeshBasicMaterial({ color: new T.Color(c).multiplyScalar(2.7) }),
  )
  const facade = new T.ShaderMaterial({
    vertexShader: towerVertex,
    fragmentShader: towerFragment,
    uniforms: { haze: { value: new T.Color(horizon) }, density: { value: 0.0041 }, clock },
  })
  const batches = new Map<
    string,
    {
      mat: T.Material
      form: TowerForm | 'podium'
      style: number
      matrices: T.Matrix4[]
      attributes: number[]
      frames: number[]
      spans: number[]
    }
  >()
  const transform = new T.Object3D(),
    signs = neonSigns()
  function block(
    mat: T.Material,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    style = 0,
    form: TowerForm | 'podium' = 'block',
    roll = 0,
    pitch = 0,
  ) {
    const key = [Math.floor(x / 100), Math.floor(z / 100), mat.id, form, mat === facade ? style : 0].join(':')
    if (!batches.has(key))
      batches.set(key, { mat, form, style, matrices: [], attributes: [], frames: [], spans: [] })
    const b = batches.get(key)!
    transform.position.set(x, y, z)
    transform.rotation.set(pitch, 0, roll)
    transform.scale.set(w, h, d)
    transform.updateMatrix()
    b.matrices.push(transform.matrix.clone())
    if (mat === facade) b.attributes.push(Math.abs(x * 0.47 + z * 0.82), style)
    return b
  }
  function skin(
    site: Site,
    x: number,
    y: number,
    z: number,
    w: number,
    h: number,
    d: number,
    form: TowerForm | 'podium',
  ) {
    const batch = block(facade, x, y, z, w, h, d, site.style, form)
    batch.frames.push(site.x, site.z, site.h, site.campaign)
    batch.spans.push(site.w, site.d)
  }
  const boundary = flightBoundary()
  group.add(atmosphere(), boundary.mesh)
  for (const [i, s] of sites.entries()) {
    const { x, z, w, h, d, style } = s,
      side = x > 0 ? -1 : 1,
      front = z + d / 2,
      inner = x + (side * w) / 2
    const neon = lights[s.district],
      parts = towerParts(s),
      shopLight = lights[[4, 1, 5][i % 3]]
    // The shop floor is open on the street side, so the counter, racks and lamps exhibit parallax.
    if (s.campaign > 0) skin(s, x - side * w * 0.11, 2.85, z, w * 0.73, 5.7, d, 'podium')
    else block(concrete, x - side * w * 0.11, 2.85, z, w * 0.73, 5.7, d)
    // Every projecting shop sign has a continuous, flat mechanical fascia behind it.
    const fasciaBase = 5.45,
      fasciaHeight = podiumHeight - fasciaBase,
      fasciaY = (podiumHeight + fasciaBase) / 2
    const fasciaW = w + 1.1,
      fasciaD = d + 1.1
    if (s.campaign > 0) skin(s, x, fasciaY, z, fasciaW, fasciaHeight, fasciaD, 'podium')
    else block(steel, x, fasciaY, z, fasciaW, fasciaHeight, fasciaD)
    block(steel, x, 0.18, z, w + 0.9, 0.36, d + 0.9)
    for (const off of [-0.46, -0.15, 0.17, 0.46])
      block(alloy, inner - side * 0.24, 2.96, z + d * off, 0.5, 5.45, 0.42)
    block(shopLight, inner - side * 1.3, 5.24, z, 0.18, 0.09, d * 0.88)
    block(glazing, inner - side * 2.6, 2.63, z, 0.17, 4.1, d * 0.84)
    for (const off of [-0.32, 0, 0.32]) {
      block(steel, inner - side * 1.36, 1.1, z + d * off, 1.45, 1.5, d * 0.23)
      block(alloy, inner - side * 1.36, 1.92, z + d * off, 1.7, 0.15, d * 0.26)
      block(shopLight, inner - side * 1.1, 2.35, z + d * off, 0.51, 0.71, 0.55, 0, 'octagon')
    }
    block(steel, x - w * 0.21, 2.1, front + 0.14, w * 0.21, 4.17, 0.5)
    for (const dx of [-0.32, -0.1]) block(neon, x + w * dx, 2.1, front + 0.42, 0.09, 4.17, 0.1)
    for (const [level, b] of parts.entries()) {
      if (level === 0) continue
      const height = b.top - b.base
      skin(s, b.x, b.base + height / 2, b.z, b.w, height, b.d, b.form)
      if (height < 5 || s.campaign > 0) continue
      const streetFace = b.x + side * b.w * 0.474
      // Each family exposes different structure on the side that the pilot actually passes.
      if (style === 0) {
        // A thick terrace fascia above a shadow slot; only its street-facing lip is lit.
        for (let y = b.base + 3.1; y < b.top - height * 0.14; y += 4.6) {
          block(steel, b.x, y, b.z, b.w * 0.985, 0.44, b.d * 0.94)
          block(lights[0], streetFace + side * 0.25, y + 0.2, b.z, 0.12, 0.14, b.d * 0.73)
          block(neon, b.x + side * b.w * 0.23, y + 0.2, b.z + b.d * 0.475, b.w * 0.43, 0.14, 0.12)
        }
      } else if (style === 1) {
        // External lift trunks: projecting fins and perforated maintenance landings.
        for (const dz of [-0.27, 0.27]) {
          block(alloy, streetFace, b.base + height * 0.49, b.z + b.d * dz, 0.65, height * 0.85, 0.76)
          block(
            steel,
            streetFace + side * 0.32,
            b.base + height * 0.49,
            b.z + b.d * dz,
            0.3,
            height * 0.82,
            0.38,
          )
          block(
            lights[5],
            streetFace + side * 0.53,
            b.base + height * 0.66,
            b.z + b.d * dz,
            0.1,
            height * 0.23,
            0.12,
          )
        }
        for (let y = b.base + 6; y < b.top - height * 0.18; y += 12) {
          block(steel, streetFace + side * 0.3, y, b.z, 1.4, 0.64, b.d * 0.67)
          for (let j = 0; j < 5; j++)
            block(alloy, streetFace + side * 0.92, y + 1.15, b.z + (j - 2) * b.d * 0.113, 0.15, 1.5, 0.15)
        }
      } else if (style === 3 && b.w > 6) {
        // Service louvres align with the mechanical floors of the data-centre wing.
        for (let floor = b.base + 5.4; floor < b.top - 2; floor += 14.4) {
          block(steel, streetFace - side * 0.4, floor, b.z, 1.5, 2.6, b.d * 0.6)
          for (let l = 0; l < 4; l++)
            block(alloy, streetFace + side * 0.32, floor - 0.9 + l * 0.55, b.z, 0.38, 0.16, b.d * 0.57)
        }
        block(
          lights[2],
          b.x - b.w * 0.32,
          b.base + height * 0.61,
          b.z + b.d * 0.47,
          0.18,
          height * 0.54,
          0.12,
        )
      }
    }
    const roof = towerRoof(s)
    // Recessed plant, parapets and intake stacks sit on the highest supported roof.
    const deckW = roof.w * 0.61,
      deckD = roof.d * 0.61
    block(steel, roof.x, h + 0.35, roof.z, deckW, 0.7, deckD)
    for (const edge of [-1, 1]) block(alloy, roof.x + edge * deckW * 0.48, h + 0.7, roof.z, 0.17, 0.55, deckD)
    if (!s.kit) {
      for (const edge of [-1, 1]) {
        block(steel, roof.x + deckW * edge * 0.22, h + 1.35, roof.z, deckW * 0.32, 1.4, deckD * 0.48)
        block(
          alloy,
          roof.x + deckW * edge * 0.22,
          h + 2.19,
          roof.z,
          deckW * 0.27,
          0.28,
          deckW * 0.27,
          0,
          'octagon',
        )
      }
      if (i % 3 !== 0) {
        const mast = 4.4 + s.h * 0.047
        block(alloy, roof.x, h + mast / 2 + 0.7, roof.z - deckD * 0.32, 0.24, mast, 0.24)
        block(lights[3], roof.x, h + mast + 0.7, roof.z - deckD * 0.32, 0.37, 0.47, 0.37)
      }
    }
    if (s.campaign <= 0) {
      const scale = Math.min((fasciaHeight - 0.38) / 4, (Math.min(fasciaW, fasciaD) - 2) / 12)
      const clearance = 0.15 * scale + 0.008 // half the depth of the sign's backplate
      signs.place(i, false, x, fasciaY, z + fasciaD / 2 + clearance, 0, scale)
      signs.place(i + 2, false, x + side * (fasciaW / 2 + clearance), fasciaY, z, (side * Math.PI) / 2, scale)
      if (s.kit || i % 4 === 0)
        signs.place(i + 1, false, x, fasciaY, z - fasciaD / 2 - clearance, Math.PI, scale)
    }
  }
  for (const b of bridges) {
    block(steel, b.x, b.y, b.z, b.w, 1.8, b.d)
    for (const side of [-1, 1]) {
      block(concrete, b.x, b.y + 2.4, b.z + (side * b.d) / 2, b.w, 0.4, 0.42)
      block(lights[0], b.x, b.y + 0.25, b.z + side * (b.d / 2 + 0.19), b.w, 0.12, 0.15)
      for (let x = -b.w / 2 + 2; x < b.w / 2 - 1; x += 3.4)
        block(alloy, b.x + x, b.y + 1.55, b.z + (side * b.d) / 2, 0.21, 2.12, 0.29, 0, 'block', -0.57)
    }
  }
  const pavement = new T.MeshStandardMaterial({ color: 0x1e2d3b, roughness: 0.74 })
  block(pavement, 0, -0.38, 0, 510, 0.67, 630)
  for (const x of streets)
    for (const side of [-1, 1])
      block(
        lights[x === 0 ? 0 : 2],
        x + side * (x === 0 ? 5.2 : 2.1),
        0.022,
        0,
        x === 0 ? 0.21 : 0.12,
        0.036,
        486,
      )
  for (const z of avenues)
    for (const side of [-1, 1]) block(lights[1], 0, 0.026, z + side * 1.7, 336, 0.025, 0.12)
  // A continuous air route turns above the ground junction, with travelling chevrons.
  group.add(
    airLane(
      [
        [1, 24, 220],
        [1, 31, 119],
        [0, 32, 47],
        [0, 33, 11],
        [6, 34, 1],
        [31, 34, 0],
        [41, 34, -7],
        [42, 36, -85],
        [42, 30, -228],
      ],
      0x35fbd6,
      clock,
      3.9,
    ),
  )
  group.add(
    airLane(
      [
        [-166, 19, 80],
        [-38, 19, 80],
        [5, 19, 80],
        [68, 17, 80],
        [166, 19, 80],
      ],
      0x9a79ff,
      clock,
      2.1,
    ),
  )
  // Each enterable landmark is linked to a trunk lane by its own directional guide lane.
  for (const guide of dockApproaches) group.add(airLane(guide.points, guide.color, clock, 1.7))
  const vane = (x: number, y: number, z: number, color = 0x59d9bb) => {
    const g = guideVane()
    g.position.set(x, y, z)
    group.add(g)
    const beam = beaconBeam(25, 3.7, color)
    beam.position.set(x, y - 17, z)
    group.add(beam)
    return g
  }
  const vanes = [
    vane(1, 48, 18),
    vane(42, 48, -110),
    vane(-84, 35, -20),
    ...dockApproaches.map((guide) => {
      const roof = towerRoof(guide.site)
      return vane(roof.x, guide.site.h + 26, roof.z, guide.color)
    }),
  ]
  const storefrontSigns = new T.Group()
  storefrontSigns.name = 'podium-advertisements'
  signs.mount(storefrontSigns)
  group.add(storefrontSigns)
  const ray = tidalProjection(clock)
  group.add(ray)
  // Sectors keep frustum culling local; repeated sections share their immutable vertex buffers.
  const shells = new Map<string, T.BufferGeometry>()
  for (const { mat, form, style, matrices, attributes, frames, spans } of batches.values()) {
    let geometry: T.BufferGeometry = unit
    if (mat === facade) {
      const key = style + ':' + form
      if (!shells.has(key)) {
        const base = form === 'podium' ? unit.clone() : towerShell(style, form)
        if (form === 'podium')
          base.setAttribute(
            'finish',
            new T.Float32BufferAttribute(new Float32Array(base.getAttribute('position').count).fill(1), 1),
          )
        shells.set(key, base)
      }
      const template = shells.get(key)!
      geometry = new T.BufferGeometry()
      for (const [attribute, buffer] of Object.entries(template.attributes))
        geometry.setAttribute(attribute, buffer)
    } else if (form !== 'block') {
      geometry = new T.CylinderGeometry(form === 'taper' ? 0.32 : 0.52, 0.52, 1, 8, 1, false, Math.PI / 8)
    }
    if (mat === facade) {
      geometry.setAttribute('elevation', new T.InstancedBufferAttribute(new Float32Array(attributes), 2))
      geometry.setAttribute('mediaFrame', new T.InstancedBufferAttribute(new Float32Array(frames), 4))
      geometry.setAttribute('lotSize', new T.InstancedBufferAttribute(new Float32Array(spans), 2))
    }
    const mesh = new T.InstancedMesh(geometry, mat, matrices.length)
    matrices.forEach((m, i) => mesh.setMatrixAt(i, m))
    mesh.computeBoundingSphere()
    mesh.castShadow = mat === facade
    mesh.receiveShadow = mat === concrete || mat === pavement
    group.add(mesh)
  }
  group.add(buildSkyline(facade, clock))

  const reflection = new Reflector(new T.PlaneGeometry(500, 620), {
    textureWidth: 480,
    textureHeight: 270,
    clipBias: 0.002,
    multisample: 0,
    shader: {
      name: 'StreetReflection',
      uniforms: {
        tDiffuse: { value: null },
        color: { value: new T.Color() },
        textureMatrix: { value: new T.Matrix4() },
        strength: { value: 0.28 },
      },
      vertexShader: `uniform mat4 textureMatrix;varying vec4 reflected;varying vec2 street;
        void main(){reflected=textureMatrix*vec4(position,1.);street=position.xy;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`,
      fragmentShader: `uniform sampler2D tDiffuse;uniform float strength;varying vec4 reflected;varying vec2 street;
        void main(){vec2 uv=reflected.xy/reflected.w;
          uv.y+=sin(street.y*4.7+sin(street.x*1.4))*.0012;
          vec3 reflectedLight=texture2D(tDiffuse,uv).rgb;
          float roughness=.65+.35*sin(street.x*1.7+street.y*.23);
          gl_FragColor=vec4(reflectedLight,strength*roughness);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    },
  })
  reflection.rotation.x = -Math.PI / 2
  reflection.position.y = 0.001
  const surface = reflection.material as T.ShaderMaterial
  surface.transparent = true
  surface.depthWrite = false
  const reflect = reflection.onBeforeRender
  let elapsed = 0,
    last = -Infinity
  reflection.onBeforeRender = function (...args) {
    if (elapsed - last < 0.125) return
    last = elapsed
    reflect.apply(this, args)
  }
  group.add(reflection)
  return {
    group,
    animate(time: number, wet: boolean, low: boolean, pilot: T.Vector3 | undefined) {
      boundary.follow(pilot)
      clock.value = elapsed = time
      reflection.visible = !low
      surface.uniforms.strength.value = wet ? 0.28 : 0.085
      ray.position.set(
        5.5 + Math.sin(time * 0.18) * 2.7,
        52 + Math.sin(time * 0.48) * 0.7,
        43 + Math.cos(time * 0.18) * 1.8,
      )
      ray.rotation.set(0.08, -0.62 + Math.sin(time * 0.18) * 0.3, -0.11 + Math.sin(time * 0.48) * 0.07)
      vanes.forEach((g, i) => {
        g.rotation.y = time * (0.27 + i * 0.04)
        g.rotation.z = Math.sin(time * 0.23 + i) * 0.095
      })
    },
    dispose() {
      reflection.removeFromParent()
      reflection.geometry.dispose()
      reflection.dispose()
    },
  }
}
