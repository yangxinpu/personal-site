import * as T from 'three'

// Normalized sections: height, width, depth and offset from the centre of the plot.
type Level = [height: number, width: number, depth: number, x?: number, z?: number]
type Wing = { cut: number; levels: Level[] }
type Profile = {
  name: string
  wings: Wing[]
  // Wing and level bounding a straight, exposed advertising bay.
  signBay: [wing: number, level: number]
}

export const skylineProfiles: Profile[] = [
  {
    name: 'terraces',
    signBay: [0, 2],
    wings: [
      {
        cut: 0.06,
        levels: [
          [0, 1, 1],
          [0.55, 1, 1],
          [0.55, 0.84, 0.88, -0.045],
          [0.83, 0.84, 0.88, -0.045],
          [0.83, 0.7, 0.74, -0.09],
          [0.94, 0.7, 0.74, -0.09],
          [0.94, 0.53, 0.59, -0.09],
          [1, 0.53, 0.59, -0.09],
        ],
      },
    ],
  },
  {
    name: 'linked-spires',
    signBay: [1, 0],
    wings: [
      {
        cut: 0.08,
        levels: [
          [0, 1, 0.96],
          [0.32, 1, 0.96],
        ],
      },
      {
        cut: 0.09,
        levels: [
          [0.32, 0.43, 0.81, -0.265, 0.03],
          [0.92, 0.43, 0.81, -0.265, 0.03],
          [1, 0.34, 0.7, -0.28, 0.03],
        ],
      },
      {
        cut: 0.09,
        levels: [
          [0.32, 0.32, 0.74, 0.29, -0.04],
          [0.78, 0.32, 0.74, 0.29, -0.04],
          [0.83, 0.25, 0.61, 0.29, -0.04],
        ],
      },
      {
        cut: 0.04,
        levels: [
          [0.65, 0.53, 0.29, 0, -0.03],
          [0.7, 0.53, 0.29, 0, -0.03],
        ],
      },
    ],
  },
  {
    name: 'blade',
    signBay: [0, 0],
    wings: [
      {
        cut: 0.18,
        levels: [
          [0, 0.96, 0.66],
          [0.82, 0.96, 0.66],
          [0.9, 0.79, 0.61, 0.065],
          [1, 0.56, 0.56, 0.16],
        ],
      },
      {
        cut: 0.09,
        levels: [
          [0, 0.27, 0.88, -0.34],
          [0.65, 0.27, 0.88, -0.34],
          [0.69, 0.21, 0.76, -0.35],
        ],
      },
    ],
  },
  {
    name: 'lantern',
    signBay: [0, 2],
    wings: [
      {
        cut: 0.16,
        levels: [
          [0, 1, 0.95],
          [0.19, 1, 0.95],
          [0.19, 0.89, 0.87],
          [0.84, 0.89, 0.87],
          [0.84, 0.78, 0.78],
          [0.92, 0.78, 0.78],
          [0.95, 0.66, 0.68],
          [1, 0.66, 0.68],
        ],
      },
    ],
  },
  {
    name: 'cantilever',
    signBay: [0, 4],
    wings: [
      {
        cut: 0.055,
        levels: [
          [0, 0.92, 0.89],
          [0.22, 0.92, 0.89],
          [0.22, 0.79, 0.78, -0.04],
          [0.56, 0.79, 0.78, -0.04],
          [0.58, 0.94, 0.88, 0, 0.025],
          [0.85, 0.94, 0.88, 0, 0.025],
          [0.85, 0.78, 0.73, 0.1, 0.02],
          [1, 0.78, 0.73, 0.1, 0.02],
        ],
      },
    ],
  },
  {
    name: 'pinnacle',
    signBay: [0, 0],
    wings: [
      {
        cut: 0.12,
        levels: [
          [0, 0.94, 0.98],
          [0.78, 0.94, 0.98],
          [0.78, 0.75, 0.78],
          [0.91, 0.75, 0.78],
          [0.91, 0.53, 0.58],
          [0.97, 0.53, 0.58],
          [0.97, 0.32, 0.34],
          [1, 0.32, 0.34],
        ],
      },
    ],
  },
]

export function skylineShell(profile: Profile) {
  const vertices: number[] = [],
    finishes: number[] = []
  const triangle = (a: number[], b: number[], c: number[], finish: number) => {
    vertices.push(...a, ...b, ...c)
    finishes.push(finish, finish, finish)
  }
  for (const { cut, levels } of profile.wings) {
    const inset = 0.5 - cut
    const plan = [
      [-inset, 0.5],
      [inset, 0.5],
      [0.5, inset],
      [0.5, -inset],
      [inset, -0.5],
      [-inset, -0.5],
      [-0.5, -inset],
      [-0.5, inset],
    ]
    const ring = ([y, w, d, x = 0, z = 0]: Level) => plan.map(([u, v]) => [x + u * w, y - 0.5, z + v * d])
    let bottom = ring(levels[0])
    for (let j = 1; j < levels.length; j++) {
      const upper = ring(levels[j])
      const ledge = levels[j][0] === levels[j - 1][0]
      for (let i = 0; i < 8; i++) {
        const k = (i + 1) % 8,
          finish = ledge || i % 2 === 1 ? 1 : 0
        triangle(bottom[i], bottom[k], upper[k], finish)
        triangle(bottom[i], upper[k], upper[i], finish)
      }
      bottom = upper
    }
    // Convex roof cap with the same footprint used by the rooftop advert.
    for (let i = 1; i < 7; i++) triangle(bottom[0], bottom[i], bottom[i + 1], 1)
    const underside = ring(levels[0])
    for (let i = 1; i < 7; i++) triangle(underside[0], underside[i + 1], underside[i], 1)
  }
  const g = new T.BufferGeometry()
  g.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  g.setAttribute('finish', new T.Float32BufferAttribute(finishes, 1))
  g.computeVertexNormals()
  return g
}

export function advertMount(
  profile: Profile,
  rooftop: boolean,
  width: number,
  height: number,
  depth: number,
  anchor: boolean,
) {
  if (rooftop) {
    const roof = profile.wings
      .map((w) => w.levels[w.levels.length - 1])
      .reduce((a, b) => (a[0] > b[0] ? a : b))
    const [y, w, d, x = 0, z = 0] = roof
    const scale = (Math.min(w * width, d * depth) * (anchor ? 1.8 : 1.55)) / 12
    return { x: x * width, y: y * height + 3 * scale, z: z * depth, scale }
  }
  const [wing, level] = profile.signBay,
    { cut, levels } = profile.wings[wing]
  const [bottom, w, d, x = 0, z = 0] = levels[level],
    top = levels[level + 1][0]
  const scale = Math.min((w * width * (1 - 2 * cut) * 0.86) / 3.5, ((top - bottom) * height * 0.8) / 11, 4.2)
  return {
    x: x * width,
    y: (bottom + top) * 0.5 * height,
    z: (z + d / 2) * depth + 0.15 * scale + 0.008,
    scale,
  }
}
