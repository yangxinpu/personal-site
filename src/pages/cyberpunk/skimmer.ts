import * as T from 'three'

// Each station describes a transverse hull section: length, half-beam, keel and roof.
function shell(stations: number[][], material: T.Material) {
  const vertices: number[] = [],
    indices: number[] = []
  for (const [z, w, low, top] of stations) {
    const depth = top - low
    for (const [x, y] of [
      [-0.63, 0],
      [-1, 0.27],
      [-0.97, 0.7],
      [-0.72, 1],
      [0.72, 1],
      [0.97, 0.7],
      [1, 0.27],
      [0.63, 0],
    ]) {
      vertices.push(x * w, low + y * depth, z)
    }
  }
  for (let row = 0; row < stations.length - 1; row++) {
    for (let i = 0; i < 8; i++) {
      const a = row * 8 + i,
        b = row * 8 + ((i + 1) % 8)
      indices.push(a, b + 8, b, a, a + 8, b + 8)
    }
  }
  const end = (stations.length - 1) * 8
  for (let i = 1; i < 7; i++) indices.push(0, i, i + 1, end, end + i + 1, end + i)
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setIndex(indices)
  const flat = geometry.toNonIndexed()
  flat.computeVertexNormals()
  geometry.dispose()
  return new T.Mesh(flat, material)
}

export function skimmer() {
  const body = new T.Group()
  const paint = new T.MeshStandardMaterial({ color: 0x4e6777, metalness: 0.4, roughness: 0.32 })
  const grey = new T.MeshStandardMaterial({ color: 0x90a7ae, metalness: 0.38, roughness: 0.45 })
  const rubber = new T.MeshStandardMaterial({ color: 0x17212b, roughness: 0.81 })
  const glass = new T.MeshPhysicalMaterial({
    color: 0x254653,
    metalness: 0.52,
    roughness: 0.13,
    clearcoat: 0.9,
  })
  const coral = new T.MeshBasicMaterial({ color: new T.Color(0xff503e).multiplyScalar(4) })
  glass.onBeforeCompile = (shader) => {
    shader.fragmentShader = shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `
      vec3 eye=normalize(vViewPosition);
      vec3 direction=inverseTransformDirection(reflect(-eye,normal),viewMatrix);
      float fresnel=pow(1.-abs(dot(eye,normal)),3.);
      float lamps=smoothstep(.82,.98,sin(atan(direction.z,direction.x)*13.));
      outgoingLight+=(.28+.72*fresnel)*(vec3(.06,.14,.21)*smoothstep(-.35,.58,direction.y)
        +lamps*vec3(.05,.16,.13)*(1.-smoothstep(.1,.65,abs(direction.y))));
      #include <opaque_fragment>
    `,
    )
  }
  const frost = new T.MeshBasicMaterial({ color: new T.Color(0x83e8fd).multiplyScalar(2.6) })
  const brass = new T.MeshStandardMaterial({ color: 0xcf9757, metalness: 0.52, roughness: 0.44 })
  const unit = new T.BoxGeometry()
  function plate(mat: T.Material, x: number, y: number, z: number, w: number, h: number, d: number) {
    const p = new T.Mesh(unit, mat)
    p.position.set(x, y, z)
    p.scale.set(w, h, d)
    body.add(p)
    return p
  }
  body.add(
    shell(
      [
        [-3.5, 0.64, -0.16, 0.07],
        [-2.4, 1.48, -0.38, 0.35],
        [-0.8, 1.68, -0.43, 0.54],
        [1.75, 1.62, -0.43, 0.5],
        [2.68, 1.35, -0.21, 0.34],
      ],
      paint,
    ),
  )
  body.add(
    shell(
      [
        [-2.6, 0.75, 0.25, 0.31],
        [-1.15, 1.18, 0.38, 1.02],
        [0.36, 1.1, 0.44, 1.03],
        [1.48, 0.86, 0.38, 0.55],
      ],
      glass,
    ),
  )
  plate(paint, 0, 1.04, -0.41, 1.51, 0.055, 1.08)
  plate(rubber, 0, 0.4, 2.1, 1.64, 0.12, 1.06)
  for (let i = 0; i < 7; i++) plate(grey, 0, 0.49, 1.69 + i * 0.12, 1.3, 0.07, 0.044)
  // Outboard lift nacelles leave a split silhouette around the centre cargo bay.
  for (const side of [-1, 1]) {
    const nacelle = shell(
      [
        [-2, 0.23, -0.24, 0.08],
        [-0.95, 0.39, -0.29, 0.25],
        [1.4, 0.43, -0.32, 0.3],
        [2.55, 0.31, -0.16, 0.17],
      ],
      grey,
    )
    nacelle.position.set(side * 1.66, -0.06, 0.06)
    body.add(nacelle)
    plate(rubber, side * 1.62, 0.03, 2.64, 0.7, 0.33, 0.18)
    for (let j = 0; j < 3; j++) plate(coral, side * 1.62, -0.064 + j * 0.09, 2.74, 0.54, 0.036, 0.038)
    plate(brass, side * 1.78, 0.24, 0.54, 0.15, 0.08, 1.18)
    plate(frost, side * 1.98, -0.15, 0.12, 0.07, 0.08, 0.88)
    plate(rubber, side * 0.99, -0.46, 0.25, 0.28, 0.2, 3.47)
    plate(coral, side * 0.92, -0.04, 2.61, 0.53, 0.052, 0.08)
  }
  // A recessed rear grille and brass ribs remain legible in the tail lights.
  plate(rubber, 0, 0.02, 2.68, 1.34, 0.27, 0.06)
  for (let i = -3; i <= 3; i++) plate(brass, i * 0.155, 0.02, 2.72, 0.047, 0.18, 0.035).rotation.z = -0.3
  return body
}
