import * as THREE from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { atmosphere, facadeFragment, facadeVertex, neonCount } from './shaders'

const avenueHalf = 12.65
const railZ = -10.5

// 每排地块有不同进深，狭窄后巷和干道共存。
const rows = [
  [91, 47], [25, 44], [-45, 45], [-112, 50], [-186, 57],
  [-267, 57], [-348, 51], [-427, 58], [156, 53], [230, 55], [309, 65],
]
const columns = [[30, 34], [75, 39], [131, 46], [194, 49], [263, 58], [336, 54], [410, 60]]
const crossStreets = [125, 60, railZ, -79, -150, -226, -307, -388, 194, 268]

function randomFrom(seed: number) {
  return () => {
    seed = (Math.imul(1664525, seed) + 1013904223) | 0
    return (seed >>> 0) / 4294967296
  }
}

const finishes = {
  concrete: 0x59565a, stone: 0x77716b, curb: 0x8c7b70, tar: 0x31353d,
  black: 0x202733, steel: 0x555f69, duct: 0x7c8382, rust: 0x754d42,
  ivory: 0xb4aeb1, yellow: 0xb59156, rail: 0x727681, railBase: 0x505666,
  coral: 0xbb5e40, slate: 0x426475, leaf: 0x4b5340,
}

const glow = {
  warm: [0xffcc89, 3.6], cool: [0xa6e8ff, 2.5], red: [0xff3330, 5.0],
  signal: [0xff4a25, 2.65], teal: [0x73efc5, 1.45], cyan: [0x15c8ff, 5.2],
  pink: [0xff267e, 8.2], violet: [0xa064ff, 5.3], amber: [0xff9c36, 5.1],
} as const

type Finish = keyof typeof finishes | keyof typeof glow
type Box = [x: number, y: number, z: number, w: number, h: number, d: number, yaw?: number]
type Mass = [x: number, y: number, z: number, w: number, h: number, d: number, type: number, seed: number]

function makeBatches(scene: THREE.Scene) {
  const buckets = new Map<Finish, Box[]>()
  return {
    box(finish: Finish, ...box: Box) {
      const bucket = buckets.get(finish)
      if (bucket) bucket.push(box)
      else buckets.set(finish, [box])
    },
    mount() {
      const unit = new THREE.BoxGeometry()
      const dummy = new THREE.Object3D()
      for (const [finish, boxes] of buckets) {
        const lamp = finish in glow ? glow[finish as keyof typeof glow] : undefined
        const material = lamp
          ? new THREE.MeshBasicMaterial({ color: new THREE.Color(lamp[0]).multiplyScalar(lamp[1]) })
          : new THREE.MeshLambertMaterial({ color: finishes[finish as keyof typeof finishes] })
        const mesh = new THREE.InstancedMesh(unit, material, boxes.length)
        mesh.receiveShadow = !lamp
        boxes.forEach(([x, y, z, w, h, d, yaw = 0], i) => {
          dummy.position.set(x, y, z)
          dummy.scale.set(w, h, d)
          dummy.rotation.y = yaw
          dummy.updateMatrix()
          mesh.setMatrixAt(i, dummy.matrix)
        })
        scene.add(mesh)
      }
    },
  }
}

function mountMasses(scene: THREE.Scene, masses: Mass[], keyDirection: THREE.Vector3, neon: THREE.Vector4[]) {
  const geometry = new THREE.BoxGeometry()
  const shapes = new Float32Array(masses.length * 4)
  const types = new Float32Array(masses.length)
  geometry.setAttribute('aMass', new THREE.InstancedBufferAttribute(shapes, 4))
  geometry.setAttribute('aType', new THREE.InstancedBufferAttribute(types, 1))
  const material = new THREE.ShaderMaterial({
    lights: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.lights,
      { uHaze: { value: new THREE.Color(atmosphere) }, uKeyDirection: { value: keyDirection }, uNeon: { value: neon } },
    ]),
    vertexShader: facadeVertex,
    fragmentShader: facadeFragment,
  })
  const mesh = new THREE.InstancedMesh(geometry, material, masses.length)
  mesh.castShadow = true
  mesh.receiveShadow = true
  const matrix = new THREE.Matrix4()
  masses.forEach(([x, y, z, w, h, d, type, seed], i) => {
    shapes.set([w, h, d, seed], i * 4)
    types[i] = type
    matrix.makeScale(w, h, d).setPosition(x, y + h / 2, z)
    mesh.setMatrixAt(i, matrix)
  })
  scene.add(mesh)
}

const ads = [
  ['KIRO', 'SYNTHETIC VISION', 'SEE PAST THE HUMAN LIMIT', '#7af1e7', '#0b393e'],
  ['夜間診療', 'RIPPER CLINIC', '24 HOURS  /  WALK INS', '#fff3db', '#9b302b'],
  ['鉄龍麺店', 'IRON DRAGON', 'NOODLES  /  OPEN LATE', '#ffd985', '#77271c'],
  ['N54', 'LIVE FROM NIGHT CITY', 'INDEPENDENT SIGNAL', '#e3efff', '#233c69'],
  ['H10', 'MEGABUILDING', 'RESIDENTIAL SECTOR  /  WATSON', '#ffd19e', '#663d2a'],
  ['KABUKI', 'NIGHT MARKET', 'LOCAL GOODS & REPAIRS', '#fca8aa', '#56283e'],
  ['NCART', 'WATSON EXCHANGE', 'PLATFORM B  /  BLUE LINE', '#e4f1ef', '#244850'],
  ['有機市場', 'FOOD TERMINAL', 'DELIVERIES ALL NIGHT', '#d9ed97', '#45572a'],
  ['ARASAKA', 'CORPORATE PLAZA', 'CITY CENTER', '#ffe9dc', '#733437'],
  ['DATA', 'TERMINAL 09', 'NEURAL TRANSIT', '#b7def8', '#2a4961'],
  ['記憶商店', 'MEMORY DEALERS', 'BRAINDANCE  /  EDITS', '#f7acd8', '#6a325a'],
  ['FUEL', 'AUTOMATED DEPOT', 'CHOOH²  /  ACCESS 24H', '#ffe4a3', '#685122'],
  ['KABUKI', 'EASTBOUND', 'WATSON  /  ROUTE 07', '#ecf0d1', '#385049'],
  ['電脳修理', 'QUICK FIX', 'AUGMENT MODS', '#abeaff', '#285166'],
  ['KANG TAO', 'DEFENSE SYSTEMS', 'INNOVATION THROUGH SECURITY', '#ffe6bd', '#743513'],
  ['AFTERLIFE', 'WATSON / LOWER LEVEL', 'INDEPENDENT SINCE 2045', '#ff95cb', '#741738'],
  ['NIGHT CORP', 'INFRASTRUCTURE DIVISION', 'THE FUTURE OF NIGHT CITY', '#ded7ff', '#351a71'],
  ['KIRO', 'OPTICS LABORATORY', 'SYNTHETIC VISION / 07', '#94eaff', '#125471'],
  ['DELAMAIN', 'AEROTAXI TERMINAL', 'WATSON / PAD 04', '#bcf2fc', '#163857'],
  ['H08', 'MEGABUILDING / KABUKI', 'RESIDENTIAL & TRANSIT COMPLEX', '#ffb1d2', '#6c164a'],
  ['MIZU', 'AQUA NETWORK', 'WATER RECLAMATION / WATSON', '#abedff', '#10506c'],
] as const

type Sign = [ad: number, x: number, y: number, z: number, w: number, h: number, yaw: number]

function paintEye(ctx: CanvasRenderingContext2D) {
  const iris = ctx.createRadialGradient(374, 104, 6, 374, 104, 160)
  iris.addColorStop(0, '#e3ffde')
  iris.addColorStop(.11, '#67d8b5')
  iris.addColorStop(.32, '#1f7d7a')
  iris.addColorStop(.66, '#124649')
  iris.addColorStop(1, '#0a2d34')
  ctx.fillStyle = iris
  ctx.fillRect(233, 4, 279, 188)
  ctx.strokeStyle = '#b0ffc9'
  for (let i = 0; i < 92; i++) {
    const angle = i / 92 * Math.PI * 2
    const radius = 26 + (i * 13 % 31)
    ctx.globalAlpha = .19 + (i % 5) * .09
    ctx.lineWidth = i % 7 === 0 ? 2.9 : 1
    ctx.beginPath()
    ctx.moveTo(374 + Math.cos(angle) * radius, 104 + Math.sin(angle) * radius)
    ctx.lineTo(374 + Math.cos(angle) * 75, 104 + Math.sin(angle) * 75)
    ctx.stroke()
  }
  ctx.globalAlpha = 1
  ctx.fillStyle = '#10272e'
  ctx.beginPath()
  ctx.arc(374, 104, 24, 0, Math.PI * 2)
  ctx.fill()
  ctx.strokeStyle = '#b9f9d9'
  ctx.lineWidth = 2
  ctx.beginPath()
  ctx.moveTo(263, 111)
  ctx.bezierCurveTo(314, 44, 416, 25, 484, 99)
  ctx.bezierCurveTo(414, 175, 329, 173, 263, 111)
  ctx.stroke()
  ctx.fillStyle = '#e9ffe6'
  ctx.fillRect(353, 87, 9, 8)
  ctx.fillRect(389, 121, 4, 4)
}

// 所有路牌共用一张程序绘制的纹理和一份几何体。
function mountSigns(scene: THREE.Scene, signs: Sign[]) {
  const tileW = 512
  const tileH = 192
  const canvas = document.createElement('canvas')
  canvas.width = tileW * 4
  canvas.height = tileH * Math.ceil(ads.length / 4)
  const ctx = canvas.getContext('2d')
  if (!ctx) return

  ads.forEach(([name, label, line, ink, backing], i) => {
    ctx.save()
    ctx.translate(i % 4 * tileW, Math.floor(i / 4) * tileH)
    ctx.fillStyle = backing
    ctx.fillRect(0, 0, tileW, tileH)
    if (i === 0) paintEye(ctx)
    ctx.strokeStyle = ink
    ctx.lineWidth = i === 6 || i === 12 ? 5 : 2
    ctx.strokeRect(9, 9, 494, 174)
    ctx.fillStyle = ink
    ctx.fillRect(24, 24, 32, 5)
    ctx.fillRect(62, 24, 8, 5)
    ctx.font = '700 16px Arial, sans-serif'
    ctx.fillText(label, 82, 31)
    ctx.font = `900 ${name.length > 6 ? 65 : 88}px "Arial Black", "PingFang SC", sans-serif`
    ctx.fillText(name, 23, 123, i === 0 ? 210 : 462)
    ctx.font = '700 15px Arial, sans-serif'
    ctx.fillText(line, 27, 158)
    if (i !== 0) {
      for (let b = 0; b < 27; b++) {
        if (b % 6 !== 0) ctx.fillRect(421 + b * 2, 142, b % 3 === 0 ? 2 : 1, b % 5 === 0 ? 22 : 15)
      }
    }
    ctx.fillStyle = '#16212a'
    ctx.globalAlpha = .16
    for (let lineY = 3; lineY < tileH; lineY += 4) ctx.fillRect(0, lineY, tileW, 1)
    ctx.restore()
  })

  const texture = new THREE.CanvasTexture(canvas)
  texture.colorSpace = THREE.SRGBColorSpace
  texture.anisotropy = 8
  const vertices: number[] = []
  const uv: number[] = []
  const colors: number[] = []
  const index: number[] = []
  signs.forEach(([ad, x, y, z, w, h, yaw], i) => {
    const left = (ad % 4 * tileW + 2) / canvas.width
    const right = (ad % 4 * tileW + tileW - 2) / canvas.width
    const top = 1 - (Math.floor(ad / 4) * tileH + 2) / canvas.height
    const bottom = 1 - (Math.floor(ad / 4) * tileH + tileH - 2) / canvas.height
    for (const [px, py] of [[-w / 2, -h / 2], [w / 2, -h / 2], [w / 2, h / 2], [-w / 2, h / 2]]) {
      vertices.push(x + Math.cos(yaw) * px, y + py, z - Math.sin(yaw) * px)
      const intensity = ad >= 14 || ad === 8 ? 2.9 : 1.92
      colors.push(intensity, intensity, intensity)
    }
    uv.push(left, bottom, right, bottom, right, top, left, top)
    const p = i * 4
    index.push(p, p + 1, p + 2, p, p + 2, p + 3)
  })
  const geometry = new THREE.BufferGeometry()
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3))
  geometry.setIndex(index)
  scene.add(new THREE.Mesh(geometry, new THREE.MeshBasicMaterial({
    map: texture,
    vertexColors: true,
    side: THREE.DoubleSide,
  })))
}

export function buildCity(scene: THREE.Scene, keyDirection: THREE.Vector3) {
  const random = randomFrom(2077)
  const batch = makeBatches(scene)
  const { box } = batch
  const masses: Mass[] = []
  const signs: Sign[] = []
  const neon: THREE.Vector4[] = []
  const between = (min: number, max: number) => min + (max - min) * random()
  const mass = (x: number, y: number, z: number, w: number, h: number, d: number, type: number) => {
    masses.push([x, y, z, w, h, d, type, random()])
  }

  function addSign(ad: number, x: number, y: number, z: number, w: number, h: number, yaw = 0) {
    signs.push([ad, x, y, z, w, h, yaw])
    box('black', x - Math.sin(yaw) * .16, y, z - Math.cos(yaw) * .16, w + .29, h + .28, .24, yaw)
  }

  function addSpill(x: number, y: number, z: number, range: number, color: number, amount: number) {
    const light = new THREE.Color(color).multiplyScalar(amount)
    neon.push(new THREE.Vector4(x, y, z, 1 / range ** 2), new THREE.Vector4(light.r, light.g, light.b, 0))
  }

  function roof(x: number, y: number, z: number, w: number, d: number, mast: boolean) {
    box('black', x, y + .10, z, w + .16, .25, d + .16)
    for (const side of [-1, 1]) {
      box('concrete', x + side * (w / 2 - .21), y + .37, z, .4, .70, d)
      box('concrete', x, y + .37, z + side * (d / 2 - .21), w, .70, .4)
      box('steel', x, y + .73, z + side * (d / 2 - .21), w, .08, .46)
    }
    const room = Math.min(d * .4, 8)
    box('concrete', x + w * .15, y + 1.55, z - d * .14, w * .36, 3.1, room)
    box('tar', x + w * .15, y + 3.19, z - d * .14, w * .39, .18, room + .3)
    for (let i = 0; i < 3; i++) {
      const ax = x - w * .32 + i * Math.min(w * .12, 3.6)
      box('duct', ax, y + .88, z + d * .22, 1.9, 1.6, 2.3)
      for (let j = 0; j < 5; j++) box('black', ax, y + .34 + j * .22, z + d * .22 + 1.18, 1.62, .068, .065)
    }
    if (mast) {
      const h = between(7, 18)
      box('steel', x, y + h / 2, z, .26, h, .26)
      box('steel', x, y + h * .67, z, 2.8, .12, .12)
      box('signal', x, y + h, z, .32, .25, .32)
    }
  }

  function streetFront(side: number, x: number, z: number, w: number, d: number, block: number) {
    const front = x - side * w / 2
    const length = d - 1.5
    const count = Math.max(2, Math.floor(length / 5.4))
    const bay = length / count
    for (let i = 0; i < count; i++) {
      const localZ = z - length / 2 + (i + .5) * bay
      const closed = random() < .30 || block > 3
      box('black', front - side * .08, 1.6, localZ, .36, 3.2, bay - .26)
      // 卷帘、底框、玻璃和灯管都落在具体店面上。
      box(closed ? 'steel' : 'slate', front - side * .29, 1.57, localZ, .11, 2.65, bay - .65)
      if (closed) {
        for (let slat = 0; slat < 8; slat++) box('black', front - side * .36, .48 + slat * .30, localZ, .08, .07, bay - .65)
      } else {
        box(i % 3 === 1 ? 'cool' : 'warm', front - side * .38, 2.79, localZ, .07, .10, bay - .85)
        box('stone', front - side * .31, .83, localZ - bay * .21, .13, 1.23, bay * .29)
        box('black', front - side * .41, 1.55, localZ + bay * .11, .10, 2.63, .085)
      }
      box('steel', front - side * .33, 1.64, localZ + bay * .46, .20, 3.26, .12)
    }
    box(block % 2 === 0 ? 'rust' : 'steel', front - side * .65, 3.56, z, 1.58, .42, d)
    box('black', front - side * .79, 3.77, z, 1.60, .11, d)
    box('duct', front - side * .26, 4.51, z, .16, .14, d)
    for (let i = 0; i < 4; i++) {
      const p = z - d * .37 + i * d * .22
      box('duct', front - side * .43, 5.7, p, .82, .89, 1.11)
      for (let j = 0; j < 4; j++) box('black', front - side * .87, 5.39 + j * .17, p, .06, .06, .92)
    }
    if (block < 6) {
      const name = (side < 0 ? [2, 5, 7, 13, 11, 5] : [13, 1, 10, 7, 5, 11])[block]
      addSign(name, front - side * 1.51, 3.98, z + d * .21, Math.min(d * .4, 10.5), 1.84, -side * Math.PI / 2)
      const cornerZ = z + d * .32
      box('steel', front - side * .95, 9.5, cornerZ - .19, 2.1, .16, .16)
      box('steel', front - side * .95, 7.25, cornerZ - .19, 2.1, .16, .16)
      addSign(side < 0 ? name : (block === 0 ? 1 : name), front - side * 1.13, 8.35, cornerZ, 2.03, 2.69)
    }
  }

  // 沿主干道布置旧住宅与底商；后排逐渐抬升成写字楼和企业塔楼。
  for (const side of [-1, 1]) {
    rows.forEach(([z, depth], row) => {
      columns.forEach(([offset, lotWidth], column) => {
        const center = side * offset
        box('concrete', center, .10, z, lotWidth, .24, depth)
        if (column === 0) {
          box('curb', side * (avenueHalf + .10), .14, z, .21, .28, depth)
          box('stone', side * 14.26, .19, z, 2.91, .14, depth)
          for (let j = -depth / 2 + 1.9; j < depth / 2; j += 2.45) {
            box('concrete', side * 14.17, .264, z + j, 2.77, .018, .065)
          }
          const face = between(15.75, 17.8)
          const w = between(23, 29)
          const d = depth - between(3.8, 7.5)
          const x = side * (face + w / 2)
          const h = row === 0 ? (side < 0 ? 32 : 27) : row === 1 ? (side < 0 ? 44 : 56) : between(21, 71)
          const curbY = .26
          mass(x, curbY, z, w, 4.6, d, 3)
          const facade = side < 0 ? [6, 1, 7, 0][row % 4] : [1, 6, 4, 7][row % 4]
          mass(x, curbY + 4.6, z, w - .22, h - 4.6, d, facade)
          streetFront(side, x, z, w, d, row)
          for (let y = 8.2; y < h; y += facade === 6 || facade === 7 ? 6.6 : 9.65) {
            if (facade === 4) {
              box('steel', x, y, z, w + .31, .11, d + .19)
            } else {
              box(y > h - 3 ? 'duct' : 'concrete', x, y, z, w + .69, .34, d + .61)
              box('black', x, y - .21, z, w + .48, .12, d + .42)
            }
            if (facade === 6 || facade === 7) {
              const reach = side * (face - .52)
              const corner = z + (side > 0 ? .20 : -.28) * d
              box('concrete', reach, y + .57, corner, 1.42, .19, d * .27)
              box('steel', reach - side * .60, y + 1.48, corner, .09, .09, d * .27)
              for (let post = -3; post <= 3; post++) {
                box('steel', reach - side * .59, y + 1.04, corner + post * d * .043, .065, .88, .064)
              }
            }
          }
          for (let j = 0; j < 4; j++) {
            box('concrete', side * face, h * .51, z - d * .42 + j * d * .28, .46, h - 6, .33)
          }
          roof(x, h + curbY, z, w - .18, d, row < 4 && (row + side) % 2 !== 0)
          if (row === 1) {
            const upperX = x + side * 7.0
            const tall = h + (side > 0 ? 55 : 32)
            mass(upperX, h + .26, z - 3, w * .55, tall - h, d * .70, side > 0 ? 1 : 2)
            roof(upperX, tall + .26, z - 3, w * .55, d * .70, true)
            const frontZ = z + d / 2 + .43
            addSign(side < 0 ? 0 : 4, x - side * 5.9, side < 0 ? 16.0 : 19.4, frontZ, side < 0 ? 22 : 17, side < 0 ? 9.6 : 8.4)
            for (const off of [-.34, .34]) box('steel', x - side * 2.6 + off * 17, 12, frontZ - .23, .28, 9.3, .41)
            if (side > 0) {
              const inner = upperX - w * .275 - .21
              for (let j = 0; j < 3; j++) box('coral', inner, h + 17, z - 11 + j * 6.1, .27, 31, 1.06)
              box('warm', upperX, tall - 2.4, z - 3 + d * .35 + .14, w * .42, .19, .17)
            }
          }
        } else {
          const central = row >= 3 && row <= 7 && column < 5
          const type = central ? (random() > .41 ? 2 : 4) : random() > .62 ? 1 : 0
          const h = (central ? between(62, 116) : between(13, 66)) * (column > 4 ? .68 : 1)
          const w = lotWidth * between(.52, .89)
          const d = depth * between(.45, .85)
          const x = center + between(-3.8, 3.8)
          const streetZ = z + between(-4, 4)
          const podium = central ? between(8, 19) : between(4, 9)
          mass(x, .22, streetZ, w + 2.9, podium, d + 3.7, 5)
          mass(x, podium, streetZ, w, h - podium, d, type)
          if (central || (column < 4 && random() > .57)) {
            const shift = side * between(-1.8, 5.1)
            const height = between(10, central ? 48 : 26)
            const capW = w * between(.44, .78)
            const capD = d * between(.48, .82)
            mass(x + shift, h, streetZ - 2, capW, height, capD, type)
            if (column < 4) roof(x + shift, h + height, streetZ - 2, capW, capD, random() > .47)
            if (central && column < 4 && random() > .57) {
              box('cool', x + shift, h + height - 1.9, streetZ - 2 + capD / 2 + .15, capW * .70, .16, .20)
              box('steel', x, h - .48, streetZ, w + .24, .92, d + .28)
            }
          } else if (column < 4) roof(x, h, streetZ, w, d, random() > .73)
          if (column < 4 && !central) {
            const lowX = x + side * (w * .42)
            const lowZ = z - depth * .33
            mass(lowX, .25, lowZ, w * .48, h * between(.31, .62), d * .48, type)
          }
        }
      })
    })
  }

  // 低矮的外圈街区接入雾层，俯瞰时仍能读到远处的城市轮廓。
  for (let z = -1100; z <= 670; z += 75) {
    for (let x = -1100; x <= 1100; x += 67) {
      if (Math.abs(x) < 435 && z > -474 && z < 362) continue
      if (random() < .22) continue
      const centerX = x + between(-17, 17)
      const centerZ = z + between(-19, 19)
      const width = between(19, 53)
      const depth = between(22, 52)
      const h = between(9, 32) + (random() > .71 ? between(17, 58) : 0)
      const type = random() > .75 ? 2 : 7
      mass(centerX, .02, centerZ, width, h, depth, type)
      if (h > 44) mass(centerX + width * .12, h, centerZ - depth * .1, width * .65, between(4, 27), depth * .68, type)
    }
  }

  // 企业广场的塔楼集中在主路尽头，退台、空桥和通信桅杆决定天际线。
  const towers = [
    [-34, -190, 28, 28, 194], [19, -231, 30, 32, 163],
    [43, -179, 23, 32, 137], [-25, -288, 43, 36, 171], [33, -329, 35, 33, 207],
  ]
  towers.forEach(([x, z, w, d, h], i) => {
    const coreW = w * (i === 0 ? .78 : .66)
    mass(x, .23, z, w + 7, 18, d + 5, 5)
    mass(x, 18, z, w, h * .65 - 18, d, i % 2 === 0 ? 2 : 4)
    mass(x, h * .65, z - 1, coreW, h * .26, d * .83, 2)
    mass(x + w * .055, h * .91, z - 2, w * .43, h * .09, d * .62, 4)
    roof(x + w * .055, h, z - 2, w * .43, d * .62, true)
    for (const dir of [-1, 1]) {
      box('steel', x + dir * w * .495, h * .33, z + d / 2 + .08, .62, h * .62, .43)
      box('black', x + dir * coreW * .43, h * .76, z + d * .417, .84, h * .25, .48)
      box(i === 0 ? 'signal' : 'cool', x + dir * w * .32, h * .891, z + d * .42, .23, h * .21, .17)
    }
  })
  // 企业塔楼的字标、灯槽和设备层都挂在具体结构上。
  box('black', -34, 156, -178.2, 23.7, 13.8, 1.64)
  addSign(8, -34, 157.8, -177.16, 21.5, 6.6)
  box('red', -34, 152.7, -177.41, 22.8, .21, .38)
  for (const side of [-1, 1]) {
    box('steel', -34 + side * 11.07, 166.2, -178.29, .46, 18.6, 1.2)
    box('red', -34 + side * 11.38, 168.0, -177.61, .28, 12.7, .25)
  }
  box('red', -34, 176.4, -179.18, 19.3, .19, .35)
  addSpill(-34, 158, -174, 43, 0xff263d, .67)
  addSpill(-25, 174, -176, 28, 0xff2840, .47)

  const opticX = 43
  const opticZ = -179
  mass(opticX + 6, 91, opticZ + 4.5, 22.1, 20.1, 31, 4)
  box('steel', opticX + 6, 91.3, opticZ + 4.5, 22.7, 1.18, 31.8)
  box('black', opticX + 6, 109.45, opticZ + 19.72, 21.4, 3.25, 1.04)
  box('cyan', opticX + 6, 110.11, opticZ + 20.3, 21.4, .19, .19)
  box('cyan', opticX + 17.12, 107.51, opticZ + 4.5, .16, .21, 28.7)
  addSign(17, opticX + 6, 101.7, opticZ + 20.23, 19.5, 6.0)
  addSign(17, opticX + 17.22, 97.4, opticZ + 7.0, 16.2, 4.5, Math.PI / 2)
  for (let j = 0; j < 4; j++) {
    box('black', opticX + 17.53, 101.9, opticZ - 5.0 + j * 7.3, .35, 16.4, .39)
  }
  addSpill(50, 105, -155, 41, 0x1da9ff, .82)
  addSpill(62, 105, -169, 33, 0x16ccff, .45)

  const clubX = -59
  const clubZ = -104
  mass(clubX, .22, clubZ, 33, 35.5, 23, 5)
  mass(clubX - 2.5, 35.72, clubZ - 2, 28, 46.8, 24.5, 6)
  mass(clubX - 6, 82.52, clubZ - 3, 16.2, 7.9, 13.8, 5)
  roof(clubX - 6, 90.42, clubZ - 3, 16.2, 13.8, true)
  addSign(15, clubX + 1.3, 65.3, clubZ + 10.61, 24, 8.5)
  box('pink', clubX + 1.3, 59.66, clubZ + 10.76, 24.2, .19, .33)
  box('pink', clubX + 1.3, 75.31, clubZ + 10.64, 26.9, .14, .21)
  box('pink', clubX + 11.68, 75.31, clubZ - 2, .21, .14, 24.8)
  box('black', clubX + 11.62, 54.8, clubZ + 5.6, .69, 39.2, 1.7)
  for (let j = 0; j < 5; j++) {
    box('pink', clubX + 12.02, 45.5 + j * 5.8, clubZ + 5.6, .15, 3.9, .37)
  }
  addSpill(clubX + 1.3, 64.6, clubZ + 14.7, 44, 0xff237e, .74)
  addSpill(clubX + 15, 69, clubZ + 2, 34, 0xf436a7, .59)

  const corpX = 116
  const corpZ = -213
  mass(corpX, .18, corpZ, 44, 51, 34, 5)
  mass(corpX, 51.18, corpZ, 35, 79, 29, 2)
  mass(corpX - 5.6, 130.18, corpZ - 2.3, 21, 24, 20.5, 2)
  roof(corpX - 5.6, 154.18, corpZ - 2.3, 21, 20.5, true)
  box('steel', corpX, 58.1, corpZ, 36.7, 1.7, 34.2)
  box('steel', corpX, 123.8, corpZ, 35.7, 1.47, 29.7)
  for (const side of [-1, 1]) {
    box('steel', corpX + side * 15.7, 92.2, corpZ + 14.83, 1.42, 66, .83)
    box('violet', corpX + side * 15.7, 104.1, corpZ + 15.30, .24, 38.8, .25)
    box('violet', corpX + side * 17.9, 123.13, corpZ + .5, .15, .20, 26.4)
  }
  box('violet', corpX, 123.13, corpZ + 15.13, 33.1, .20, .19)
  addSign(16, corpX, 119, corpZ + 15.15, 26.2, 6.8)
  addSpill(corpX + 2, 118, corpZ + 19, 49, 0x9a48ff, .68)
  addSpill(corpX + 21, 113, corpZ + 1, 36, 0x6c62ff, .62)

  addSign(14, 34.9, 174.8, -315.85, 19.8, 5.4)
  box('amber', 34.9, 181.9, -317.10, 19.7, .20, .48)
  addSpill(34.9, 175.0, -310, 44, 0xff9b41, .56)

  // H08 由两座不对称的住宅翼楼、共用设备层和多层连廊组成。
  const megaZ = -87
  mass(62, .22, megaZ, 53, 21, 28, 5)
  mass(47, 21.22, megaZ - 2.8, 20.1, 101.8, 28.4, 7)
  mass(47, 123.02, megaZ - 4, 17.2, 19.4, 24.2, 4)
  mass(77.5, 21.22, megaZ + 1.2, 22.2, 82.3, 27, 6)
  mass(77.5, 103.52, megaZ - 2.1, 17.7, 15.1, 19.4, 4)
  roof(47, 142.42, megaZ - 4, 17.2, 24.2, true)
  roof(77.5, 118.62, megaZ - 2.1, 17.7, 19.4, false)
  for (const [y, depth, front] of [[34, 24.5, 12.3], [66, 17, 8.6], [95, 22.1, 11.1]]) {
    mass(62, y, megaZ, 43, 7.1, depth, 4)
    box('steel', 62, y + 7.22, megaZ, 44.8, .58, depth + 1.2)
    box('black', 62, y - .83, megaZ, 44.2, 1.45, depth + 1.1)
    box('pink', 62, y + .65, megaZ + front + .16, 41.8, .14, .23)
    for (let beam = -4; beam <= 4; beam++) {
      box('steel', 62 + beam * 4.9, y + 3.7, megaZ + front, .25, 6.7, .45)
    }
  }
  for (const [ax, width, front, top] of [[47, 20.1, 11.4, 123], [77.5, 22.2, 14.7, 103.5]]) {
    for (const side of [-1, 1]) {
      box('concrete', ax + side * (width * .46), top / 2 + 11, megaZ + front, .93, top - 22, 1.4)
      box('steel', ax + side * (width * .47), top - 10, megaZ + front + .5, 1.37, 19, 2.2)
      box('pink', ax + side * (width * .47), top - 11, megaZ + front + 1.63, .20, 17.4, .15)
    }
  }
  addSign(19, 47, 113.7, megaZ + 12.28, 16.4, 7.3)
  addSign(19, 88.77, 90.0, megaZ + 1.7, 17.3, 7.2, Math.PI / 2)
  addSpill(49, 111, megaZ + 16, 39, 0xff237e, .98)
  addSpill(91, 90, megaZ + 4, 39, 0xff1d7f, 1.05)
  addSpill(63, 72, megaZ + 13, 29, 0xfc42a5, .55)

  // 前景水处理塔用较窄的冷色灯束，与住宅楼的暖色窗灯分开。
  const waterX = -33
  const waterZ = -17
  mass(waterX, .26, waterZ, 21.5, 34.7, 15, 5)
  mass(waterX, 34.96, waterZ - 1.3, 14.7, 6.7, 12.4, 2)
  roof(waterX, 41.66, waterZ - 1.3, 14.7, 12.4, false)
  box('steel', waterX, 34.64, waterZ, 22.2, .84, 15.7)
  addSign(20, waterX, 31.36, waterZ + 7.69, 17.3, 4.4)
  box('cyan', waterX, 28.9, waterZ + 8.02, 17.4, .15, .24)
  addSpill(waterX, 31, waterZ + 12, 24, 0x0ebeff, .62)

  const padX = 72
  const padZ = 26
  mass(padX, .26, padZ, 30, 26, 27, 5)
  box('steel', padX, 26.6, padZ, 31.1, .75, 28.1)
  box('tar', padX, 27.05, padZ, 27.8, .19, 25.8)
  for (const side of [-1, 1]) {
    box('ivory', padX + side * 2.0, 27.16, padZ, .40, .08, 6.4)
    box('cyan', padX, 27.17, padZ + side * 11.8, 22.8, .08, .14)
    box('cyan', padX + side * 12.4, 27.17, padZ, .14, .08, 21.2)
    for (const end of [-1, 1]) box('cool', padX + side * 13.8, 27.52, padZ + end * 12.5, .25, .42, .25)
  }
  box('ivory', padX, 27.16, padZ, 4.0, .08, .40)
  addSign(18, padX, 23.5, padZ + 13.77, 13.2, 3.8)
  addSpill(padX, 30, padZ + 8, 33, 0x27bafa, .72)

  mass(-24, 100, -243, 34, 4.4, 5.0, 4)
  mass(30, 78, -206, 5.9, 4.4, 22.0, 4)
  mass(-5, 42, -106, 62, 5.2, 6.5, 5)
  box('cool', -5, 45.92, -102.68, 61.4, .14, .14)
  for (let j = -5; j <= 5; j++) {
    box('steel', j * 5.5 - 5, 45.7, -102.4, .20, 4.8, .22)
    if (j % 2 === 0) box('warm', j * 5.5 - 5, 43.5, -102.20, 1.0, .16, .26)
  }
  addSpill(0, 47, -100, 32, 0x65baf5, .30)
  addSpill(-26, 9, 46, 24, 0x19d2be, .48)
  addSpill(25, 10, 47, 24, 0xff611e, .41)

  for (const z of crossStreets) {
    if (z === railZ) continue
    for (const side of [-1, 1]) {
      for (let i = 0; i < 10; i++) {
        box('ivory', -10.8 + i * 2.39, .031, z + side * 5.8, .91, .023, 3.35)
      }
      box('ivory', 6.2 * side, .031, z + side * 8.55, 11.5, .023, .36)
      for (let j = 0; j < 4; j++) {
        const x = side * (15.1 + j * 2.17)
        box('ivory', x, .031, z, .89, .023, 2.6)
      }
    }
  }
  for (let z = -433; z < 336; z += 9.4) {
    if (crossStreets.some((cross) => Math.abs(z - cross) < 11.1)) continue
    for (const x of [-8.2, -4.3, 4.3, 8.2]) box('ivory', x, .028, z, .13, .021, 3.65)
  }
  for (let z = -440; z < 340; z += 1.6) {
    if (crossStreets.some((cross) => Math.abs(z - cross) < 10.8)) continue
    for (const x of [-.27, .27]) box('yellow', x, .029, z, .118, .021, 1.63)
  }

  // 干道两侧的路灯、消防设施、机柜和护柱给宽路面提供人的尺度。
  for (const side of [-1, 1]) {
    for (let z = -346; z < 192; z += 21.8) {
      if (crossStreets.some((p) => Math.abs(z - p) < 10.4)) continue
      const x = side * 13.53
      box('black', x, 3.72, z, .17, 7.10, .17)
      box('steel', x, .34, z, .49, .24, .49)
      box('black', x - side * 1.27, 7.32, z, 2.62, .12, .142)
      box('steel', x - side * 2.61, 7.26, z, .98, .17, .40)
      box(side < 0 ? 'warm' : 'cool', x - side * 2.61, 7.15, z, .69, .055, .23)
      box('black', x + side * .66, .355, z + 2.1, .25, .31, .33)
      box('rust', x + side * .66, .68, z + 2.1, .20, .53, .22)
      box('steel', x + side * 1.23, .76, z - 4.7, .66, .96, .51)
      box('black', x + side * 1.23, 1.27, z - 4.7, .68, .14, .54)
    }
    rows.slice(0, 6).forEach(([z, d], i) => {
      const x = side * 13.48
      const end = z - d / 2 + 1.5
      for (let n = 0; n < 4; n++) {
        box('black', x, .68, end + n * 1.12, .115, .83, .115)
        box(n % 3 === 0 ? 'warm' : 'yellow', x, 1.045, end + n * 1.12, .121, .085, .121)
      }
      box('steel', x, 2.83, end - .59, .11, 5.2, .11)
      box('black', x, 4.8, end - .23, .44, 1.05, .55)
      for (let q = 0; q < 3; q++) {
        const y = 5.09 - q * .30
        box(q === (i % 2 === 0 ? 0 : 2) ? q === 0 ? 'red' : 'teal' : 'rust', x, y, end + .058, .24, .18, .038)
      }
    })
  }

  // 高架轨道跨过车道，中间不落柱；站厅、斜撑与护栏承接真实跨度。
  for (const x of [-75, -44, -16.2, 16.2, 44, 75]) {
    for (const z of [railZ - 2.78, railZ + 2.78]) {
      box('concrete', x, 5.9, z, 2.08, 11.42, 2.00)
      box('steel', x, 10.64, z, 3.18, 1.08, 2.77)
      box('steel', x, .59, z, 2.61, .71, 2.54)
    }
    box('concrete', x, 11.38, railZ, 3.36, 1.51, 8.80)
  }
  box('railBase', 0, 12.58, railZ, 244, 1.81, 9.26)
  box('steel', 0, 13.57, railZ, 244, .28, 9.58)
  for (const side of [-1, 1]) {
    box('black', 0, 11.52, railZ + side * 3.56, 244, .38, .31)
    box('rail', 0, 13.82, railZ + side * 1.66, 244, .12, .16)
    box('rail', 0, 13.82, railZ + side * 3.01, 244, .12, .16)
    box('steel', 0, 14.74, railZ + side * 4.67, 244, .09, .10)
    for (let x = -115; x <= 115; x += 2.86) box('steel', x, 14.16, railZ + side * 4.67, .09, 1.17, .095)
  }
  for (let i = -11; i < 12; i++) {
    const x = i * 4.55
    box('black', x, 12.46, railZ + 4.68, .19, 1.31, .19)
    if (i % 2 === 0) box('warm', x, 11.61, railZ + 1.15, 1.08, .12, .31)
  }
  box('railBase', -29, 15.4, railZ + 5.18, 22.7, 3.0, 3.6)
  box('black', -29, 17.14, railZ + 5.18, 23.4, .52, 4.26)
  box('cool', -29, 16.25, railZ + 7.01, 21.7, .14, .11)
  box('steel', 0, 11.93, railZ + 4.72, 8.07, .23, .33)
  addSign(6, 0, 12.55, railZ + 4.94, 8.4, 1.83)
  addSign(12, -9.8, 5.10, 61.8, 4.83, 1.71)
  box('steel', -12.88, 2.66, 61.65, .14, 5.32, .15)
  box('steel', -10.32, 4.04, 61.65, 5.21, .16, .19)

  mass(-66.0, .24, 57.2, 17.0, 5.6, 6.0, 5)
  addSign(3, -66, 5.5, 60.43, 13.3, 3.65)
  addSign(9, 26.0, 16.5, -69.5, 16.2, 5.7)
  batch.mount()
  while (neon.length < neonCount * 2) neon.push(new THREE.Vector4(0, 0, 0, 0))
  mountMasses(scene, masses, keyDirection, neon)
  mountSigns(scene, signs)

  const cables = [71, 49, -29].flatMap((z, i) => [0, .36, .71].map((offset) => {
    const rise = 10.5 + offset + (i % 2) * 2
    const path = new THREE.CatmullRomCurve3([
      new THREE.Vector3(-19.2, rise, z + offset),
      new THREE.Vector3(-8, rise - 1.0, z + offset + .9),
      new THREE.Vector3(5, rise - 1.26, z + offset + 2.01),
      new THREE.Vector3(18.6, rise + .20, z + offset + 2.9),
    ])
    return new THREE.TubeGeometry(path, 20, .032, 4)
  }))
  scene.add(new THREE.Mesh(mergeGeometries(cables), new THREE.MeshLambertMaterial({ color: 0x242831 })))
  cables.forEach((cable) => cable.dispose())
  const volumes = masses.map(([x, y, z, w, h, d]) => new THREE.Box3(
    new THREE.Vector3(x - w / 2, y, z - d / 2),
    new THREE.Vector3(x + w / 2, y + h, z + d / 2),
  ))
  return { volumes, neon }
}
