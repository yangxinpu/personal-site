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
for (let col = 0; col < streets.length - 1; col++) {
  for (let row = 0; row < avenues.length - 1; row++) {
    const hash = (col * 41 + row * 73 + col * row * 17) % 97
    const middle = (streets[col] + streets[col + 1]) / 2
    const x = middle + (Math.abs(middle) === 21 ? Math.sign(middle) * 5 : 0) + ((hash % 5) - 2) * 0.65,
      z = (avenues[row] + avenues[row + 1]) / 2 + ((hash % 7) - 3) * 0.65
    const id = col + ':' + row,
      district = districtAt(x, z),
      special = destinations[id],
      frontage = dockFrontage[id]
    const types = ['办公楼', '研发中心', '商务楼', '数据中心']
    const style = frontage?.[2] ?? (col + Math.floor(row / 3)) % 4
    const width = frontage?.[1] ?? 22 + (hash % 10),
      depth = 24 + ((hash * 3) % 9)
    sites.push({
      id,
      district,
      x,
      z,
      w: width,
      d: depth,
      h:
        frontage?.[0] ??
        Math.round((Math.min(width, depth) * ([3.2, 4.6, 4.1, 2.85][style] + (hash % 13) * 0.085)) / 3.6) *
          3.6,
      style,
      campaign: mediaTowers[id] ?? ((col + row) % 4 !== 0 ? -(1 + ((col * 3 + row) % 5)) : 0),
      name: special?.[0] ?? districts[district].name + String(row + 1).padStart(2, '0') + '号' + types[style],
      kit: special?.[1],
    })
  }
}
export const landmarks = sites.filter((s) => s.kit)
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
