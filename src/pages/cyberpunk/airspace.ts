import { avenues, sites, streets, type Position } from './layout'

// Limits are defined at the ship's centre. The outer streets and even the tallest rooftop remain reachable.
export const airspace = {
  west: streets[0] - 12,
  east: streets[streets.length - 1] + 12,
  north: avenues[0] - 12,
  south: avenues[avenues.length - 1] + 12,
  floor: 2.1,
  ceiling: Math.ceil((Math.max(...sites.map((s) => s.h)) + 54) / 10) * 10,
  approach: 24,
  groundApproach: 6,
}

export function boundaryNotice({ x, y, z }: Pick<Position, 'x' | 'y' | 'z'>) {
  const margins: [label: string, distance: number, buffer: number][] = [
    ['西侧边界', x - airspace.west, airspace.approach],
    ['东侧边界', airspace.east - x, airspace.approach],
    ['北侧边界', z - airspace.north, airspace.approach],
    ['南侧边界', airspace.south - z, airspace.approach],
    ['高度上限', airspace.ceiling - y, airspace.approach],
    ['高度下限', y - airspace.floor, airspace.groundApproach],
  ]
  const [label, distance, buffer] = margins.reduce((best, m) => (m[1] / m[2] < best[1] / best[2] ? m : best))
  return distance < buffer ? { label, distance: Math.max(0, distance) } : null
}
