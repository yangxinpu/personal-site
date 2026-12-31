export const districts = [
  { name: '潮汐港', en: 'TIDAL DOCK', color: '#00f5d4' },
  { name: '信号坊', en: 'SIGNAL WARD', color: '#ab85ff' },
  { name: '蓝线枢纽', en: 'BLUE LINE', color: '#00a6ff' },
  { name: '余晖集市', en: 'AFTERGLOW', color: '#ff706e' },
] as const

export type Kit = 'relay' | 'terminal' | 'observatory'
export type Site = {
  id: string
  name: string
  district: number
  x: number
  z: number
  w: number
  d: number
  h: number
  style: number
  campaign: number
  kit?: Kit
}
export type Solid = { left: number; right: number; near: number; far: number; base: number; top: number }
export const districtAt = (x: number, z: number) => (z < 0 ? 2 : 0) + (x >= 0 ? 1 : 0)
export const streets = [-168, -125, -82, -42, 0, 42, 82, 125, 168]
export const avenues = Array.from({ length: 13 }, (_, i) => -240 + i * 40)

const destinations: Record<string, [string, Kit]> = {
  '3:7': ['潮汐信标', 'relay'],
  '4:6': ['回声电台', 'relay'],
  '1:9': ['浮桥船坞', 'terminal'],
  '6:9': ['棱镜天文台', 'observatory'],
  '2:3': ['蓝线总站', 'terminal'],
  '5:2': ['余晖光场', 'observatory'],
}

export const sites: Site[] = []
export const podiumHeight = 8.4
// Positive campaigns occupy the entire curtain wall; other plots carry smaller displays.
const mediaTowers: Record<string, number> = {
  '4:7': 2,
  '3:6': 1,
  '1:9': 3,
  '6:8': 4,
  '2:10': 5,
  '4:3': 3,
  '5:2': 2,
  '1:3': 4,
  '6:4': 1,
  '0:6': 5,
}
// Low terraces at the approach reveal the taller, offset towers beyond the first intersection.
const dockFrontage: Record<string, [height: number, width: number, style: number]> = {
  '3:8': [76, 30, 0],
  '4:8': [37, 33, 0],
  '3:7': [113, 25, 1],
  '4:7': [92, 32, 2],
  '3:6': [137, 27, 3],
  '4:6': [84, 24, 1],
  '3:5': [70, 30, 2],
  '4:5': [157, 24, 3],
}
const towerTypes = ['办公楼', '研发中心', '商务楼', '数据中心']
const gutter = 3.4
const seeded = (...values: number[]) => {
  let hash = 2166136261
  for (const value of values) {
    hash ^= Math.imul(value + 0x9e3779b9, 0x85ebca6b)
    hash = Math.imul(hash ^ (hash >>> 13), 0xc2b2ae35)
  }
  return ((hash >>> 0) % 100000) / 100000
}
const roofHeight = (value: number) => Math.max(18, Math.round(value / 3.6) * 3.6)
function addSite(
  row: number,
  site: Pick<Site, 'id' | 'x' | 'z' | 'w' | 'd' | 'h' | 'style' | 'campaign' | 'kit'> & { name?: string },
) {
  const district = districtAt(site.x, site.z)
  sites.push({
    ...site,
    district,
    name: site.name ?? districts[district].name + String(row + 1).padStart(2, '0') + '号' + towerTypes[site.style],
  })
}
// Blocks are no longer one tower per cell: plots stagger towards street edges, some stay
// open as plazas, and others split into pairs of slim towers of different heights.
for (let col = 0; col < streets.length - 1; col++) {
  for (let row = 0; row < avenues.length - 1; row++) {
    const id = col + ':' + row
    const x0 = streets[col],
      x1 = streets[col + 1],
      z0 = avenues[row],
      z1 = avenues[row + 1]
    const middleX = (x0 + x1) / 2,
      middleZ = (z0 + z1) / 2,
      cellW = x1 - x0,
      cellD = z1 - z0
    const special = destinations[id],
      frontage = dockFrontage[id],
      media = mediaTowers[id]
    const style = Math.floor(seeded(col, row, 2) * 4)
    const factor = [3.2, 4.6, 4.1, 2.85][style]
    if (frontage) {
      const [h, w, frontStyle] = frontage
      const hash = (col * 41 + row * 73 + col * row * 17) % 97
      const x = middleX + (Math.abs(middleX) === 21 ? Math.sign(middleX) * 1.5 : 0)
      const z = middleZ + (seeded(col, row, 1) - 0.5) * 4
      addSite(row, {
        id,
        x,
        z,
        w,
        d: 24 + ((hash * 3) % 9),
        h,
        style: frontStyle,
        campaign: media ?? ((col + row) % 4 !== 0 ? -(1 + ((col * 3 + row) % 5)) : 0),
        name: special?.[0],
        kit: special?.[1],
      })
    } else if (special) {
      const w = 23 + seeded(col, row, 3) * 8
      const d = 25 + seeded(col, row, 4) * 7
      const maxX = Math.max(0, (cellW - w) / 2 - gutter - 1.2)
      const maxZ = Math.max(0, (cellD - d) / 2 - gutter - 1.2)
      const x = middleX + (seeded(col, row, 5) * 2 - 1) * Math.min(1.8, maxX)
      const z = middleZ + (seeded(col, row, 6) * 2 - 1) * Math.min(1.8, maxZ)
      const mult = 1.05 + seeded(col, row, 7) * 0.45
      addSite(row, {
        id,
        x,
        z,
        w,
        d,
        h: Math.max(104.4, roofHeight(Math.min(w, d) * factor * mult)),
        style,
        campaign: media ?? -(1 + ((col * 3 + row) % 5)),
        name: special[0],
        kit: special[1],
      })
    } else if (media) {
      const w = 25 + seeded(col, row, 3) * 8
      const d = 26 + seeded(col, row, 4) * 7
      const maxX = Math.max(0, (cellW - w) / 2 - gutter)
      const maxZ = Math.max(0, (cellD - d) / 2 - gutter)
      const x = middleX + (seeded(col, row, 5) * 2 - 1) * maxX
      const z = middleZ + (seeded(col, row, 6) * 2 - 1) * maxZ
      const mult = 0.9 + seeded(col, row, 7) * 0.75
      addSite(row, {
        id,
        x,
        z,
        w,
        d,
        h: Math.max(126, roofHeight(Math.min(w, d) * factor * mult)),
        style,
        campaign: media,
      })
    } else if (seeded(col, row, 10) >= 0.17) {
      if (seeded(col, row, 11) < 0.16) {
        const gap = 5 + seeded(col, row, 12) * 4
        const lot = (cellW - gutter * 2 - gap) / 2
        const wA = Math.min(lot, 13 + seeded(col, row, 14) * 5)
        const wB = Math.min(lot, 13 + seeded(col, row, 15) * 5)
        const pair: [string, number, number, number][] = [
          ['a', middleX - gap / 2 - wA / 2, wA, 31],
          ['b', middleX + gap / 2 + wB / 2, wB, 41],
        ]
        for (const [suffix, rawX, w, salt] of pair) {
          const twinStyle = Math.floor(seeded(col, row, salt) * 4)
          const d = 21 + seeded(col, row, salt + 1) * 11
          const maxZ = Math.max(0, (cellD - d) / 2 - gutter)
          const z = middleZ + (seeded(col, row, salt + 2) * 2 - 1) * maxZ
          const x = Math.min(x1 - gutter - w / 2, Math.max(x0 + gutter + w / 2, rawX))
          const mult = 0.78 + seeded(col, row, salt + 3) * 1.05
          addSite(row, {
            id: id + suffix,
            x,
            z,
            w,
            d,
            h: roofHeight(Math.min(w, d) * [3.2, 4.6, 4.1, 2.85][twinStyle] * mult),
            style: twinStyle,
            campaign:
              seeded(col, row, salt + 4) < 0.35 ? 0 : -(1 + Math.floor(seeded(col, row, salt + 5) * 5)),
          })
        }
      } else {
        const w = 18 + seeded(col, row, 3) * 15
        const d = 21 + seeded(col, row, 4) * 13
        const maxX = Math.max(0, (cellW - w) / 2 - gutter)
        const maxZ = Math.max(0, (cellD - d) / 2 - gutter)
        const x = middleX + (seeded(col, row, 5) * 2 - 1) * maxX
        const z = middleZ + (seeded(col, row, 6) * 2 - 1) * maxZ
        const mult = 0.74 + seeded(col, row, 7) * 0.9
        addSite(row, {
          id,
          x,
          z,
          w,
          d,
          h: roofHeight(Math.min(w, d) * factor * mult),
          style,
          campaign: seeded(col, row, 8) < 0.3 ? 0 : -(1 + Math.floor(seeded(col, row, 9) * 5)),
        })
      }
    }
  }
}
export const landmarks = sites.filter((s) => s.kit)
// Every enterable landmark gets a street-level guide lane from a trunk route to the block
// corner beside its hangar, matched by a rooftop beacon in its district colour.
const approachSpecs: Record<
  string,
  { corner: [number, number]; anchor: [number, number]; altitude: [number, number] }
> = {
  '3:7': { corner: [streets[3], avenues[7]], anchor: [streets[3], avenues[8]], altitude: [19, 22] },
  '4:6': { corner: [streets[5], avenues[7]], anchor: [streets[5], avenues[8]], altitude: [17.8, 21] },
  '1:9': { corner: [streets[2], avenues[9]], anchor: [streets[2], avenues[8]], altitude: [19, 21] },
  '6:9': { corner: [streets[6], avenues[9]], anchor: [streets[6], avenues[8]], altitude: [17.3, 21] },
  '2:3': { corner: [streets[3], avenues[4]], anchor: [streets[5], avenues[4]], altitude: [35.9, 29] },
  '5:2': { corner: [streets[6], avenues[3]], anchor: [streets[5], avenues[3]], altitude: [34.5, 29] },
}
export const dockApproaches = landmarks.map((site) => {
  const spec = approachSpecs[site.id]
  const [startX, startZ] = spec.anchor
  const [endX, endZ] = spec.corner
  const [startY, endY] = spec.altitude
  return {
    site,
    color: parseInt(districts[site.district].color.slice(1), 16),
    corner: spec.corner,
    points: [
      [startX, startY, startZ],
      [(startX + endX) / 2, (startY + endY) / 2, (startZ + endZ) / 2],
      [endX, endY, endZ],
    ] as [number, number, number][],
  }
})
export const spawn = { x: -1.8, y: 43, z: 102 }
export const bridges = [
  { x: 0, z: 10, y: 26, w: 60, d: 4 },
  { x: 82, z: -90, y: 18, w: 62, d: 5 },
  { x: -82, z: 98, y: 32, w: 62, d: 4 },
]
type Mass = {
  x: number
  z: number
  w: number
  d: number
  base: number
  top: number
  form: 'block' | 'octagon' | 'taper'
}
// The same stepped envelopes drive rendering and flight clearance.
export function towerParts(s: Site): Mass[] {
  const { x, z, w, d, h } = s
  const part = (
    base: number,
    top: number,
    width: number,
    depth: number,
    dx = 0,
    dz = 0,
    form: Mass['form'] = 'block',
  ): Mass => ({ x: x + dx, z: z + dz, w: width, d: depth, base, top, form })
  const podium = part(0, podiumHeight, w, d)
  switch (s.style) {
    case 0:
      return [
        podium,
        part(podiumHeight, h * 0.65, w * 0.94, d * 0.92),
        part(h * 0.65, h * 0.92, w * 0.78, d * 0.81, -w * 0.06),
        part(h * 0.92, h, w * 0.6, d * 0.64, -w * 0.09),
      ]
    case 1:
      return [
        podium,
        part(podiumHeight, h * 0.47, w * 0.95, d * 0.94),
        part(h * 0.47, h, w * 0.44, d * 0.8, -w * 0.245, d * 0.025),
        part(h * 0.47, h * 0.88, w * 0.36, d * 0.81, w * 0.27, -d * 0.03),
        part(h * 0.7, h * 0.735, w * 0.39, d * 0.32, w * 0.02),
      ]
    case 2:
      return [
        podium,
        part(podiumHeight, h * 0.81, w * 0.95, d * 0.94, 0, 0, 'octagon'),
        part(h * 0.81, h * 0.94, w * 0.81, d * 0.8, 0, 0, 'octagon'),
        part(h * 0.94, h, w * 0.65, d * 0.64),
      ]
    default:
      return [
        podium,
        part(podiumHeight, h * 0.88, w * 0.74, d * 0.91, w * 0.1),
        part(podiumHeight, h * 0.8, w * 0.25, d * 0.83, -w * 0.36),
        part(h * 0.88, h, w * 0.64, d * 0.7, w * 0.1),
      ]
  }
}
export function towerRoof(site: Site) {
  return towerParts(site).reduce((a, b) => (a.top > b.top ? a : b))
}
export function roofKitScale(site: Site) {
  const roof = towerRoof(site)
  return Math.min(1.35, Math.min(roof.w, roof.d) * 0.066)
}
export const solids: Solid[] = [
  ...sites.flatMap(towerParts).map((b) => ({
    left: b.x - b.w / 2 - 0.4,
    right: b.x + b.w / 2 + 0.4,
    near: b.z - b.d / 2 - 0.4,
    far: b.z + b.d / 2 + 0.4,
    base: b.base,
    top: b.top,
  })),
  ...bridges.map((b) => ({
    left: b.x - b.w / 2,
    right: b.x + b.w / 2,
    near: b.z - b.d / 2,
    far: b.z + b.d / 2,
    base: b.y - 1,
    top: b.y + 1,
  })),
]
export type Position = { x: number; y: number; z: number }
export type Settings = { low: boolean; rain: boolean; sensitivity: number }
