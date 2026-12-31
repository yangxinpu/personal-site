import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { horizon } from './airway'

import { brands, letters } from './campaigns'

function signGeometry(index: number, vertical: boolean, distant: boolean) {
  const [word, ink] = brands[index],
    parts: T.BufferGeometry[] = []
  const w = vertical ? 3.5 : 12,
    h = vertical ? 11 : 4
  const plate = 0x122130,
    white = 0xd9f8ff
  function part(g: T.BufferGeometry, x: number, y: number, z: number, color: number, power = 1, angle = 0) {
    g.rotateZ(angle)
    g.translate(x, y, z)
    const rgb = new T.Color(color).multiplyScalar(power),
      count = g.getAttribute('position').count
    const colors = new Float32Array(count * 3)
    for (let i = 0; i < colors.length; i += 3) {
      colors[i] = rgb.r
      colors[i + 1] = rgb.g
      colors[i + 2] = rgb.b
    }
    g.setAttribute('color', new T.BufferAttribute(colors, 3))
    parts.push(g)
  }
  function bar(
    x: number,
    y: number,
    z: number,
    width: number,
    height: number,
    depth: number,
    color: number,
    power = 1,
    angle = 0,
  ) {
    part(new T.BoxGeometry(width, height, depth), x, y, z, color, power, angle)
  }
  bar(0, 0, 0, w, h, 0.3, plate)
  bar(-w * 0.49, 0, 0.18, distant ? 0.22 : 0.09, h, 0.1, ink, distant ? 3.8 : 2)
  if (distant && !vertical) {
    for (const side of [-1, 1]) bar(side * w * 0.215, -h / 2 - 0.5, 0, 0.16, 1.08, 0.23, 0x415261)
  }
  if (distant && vertical) for (const y of [-h * 0.32, h * 0.32]) bar(0, y, -0.43, 0.56, 0.25, 0.85, 0x415261)
  bar(0, -h * 0.46, 0.18, w * 0.91, 0.055, 0.09, white, 1.6)
  function tube(
    path: number[],
    x: number,
    y: number,
    scale: number,
    thickness: number,
    color: number,
    power: number,
  ) {
    for (let j = 2; j < path.length; j += 2) {
      const x1 = path[j - 2] * scale,
        y1 = path[j - 1] * scale,
        x2 = path[j] * scale,
        y2 = path[j + 1] * scale
      bar(
        x + (x1 + x2) / 2,
        y + (y1 + y2) / 2,
        0.26,
        Math.hypot(x2 - x1, y2 - y1) + 0.035,
        thickness,
        0.12,
        color,
        power,
        Math.atan2(y2 - y1, x2 - x1),
      )
    }
  }
  const size = vertical ? 1.48 : 1.98
  for (let i = 0; i < word.length; i++) {
    const x = vertical ? -0.5 : -w * 0.44 + i * size * 0.91,
      y = vertical ? h * 0.26 - i * 2.05 : -0.78
    for (const path of letters[word[i]])
      tube(path, x, y, size, size * (distant ? 0.17 : 0.102), distant ? ink : white, distant ? 4.3 : 2.5)
  }
  if (!vertical) {
    const x = w * 0.31,
      stroke = distant ? 0.14 : 0.09
    if (word === 'VOLT')
      tube([0.49, 1.06, -0.34, 0.03, 0.31, 0.03, -0.49, -1.04], x, 0, 1, stroke * 1.8, ink, 3.2)
    else if (word === 'ECHO') {
      for (let i = 0; i < 9; i++)
        bar(x + (i - 4) * 0.25, 0, 0.26, 0.14, 0.35 + 1.52 * Math.abs(Math.sin(i * 0.81)), 0.12, ink, 3.2)
    } else if (word === 'NOVA') {
      tube(
        [0, 1.13, 0.22, 0.24, 1.06, 0, 0.22, -0.22, 0, -1.12, -0.22, -0.22, -1.06, 0, -0.22, 0.24, 0, 1.13],
        x,
        0,
        1,
        stroke,
        ink,
        3.2,
      )
    } else {
      for (let i = 0; i < 2; i++) {
        const orbital = word === 'ION'
        const arc = new T.TorusGeometry(
          orbital ? 1.02 : 0.62 + i * 0.38,
          stroke * 0.66,
          distant ? 3 : 5,
          distant ? 18 : 32,
          orbital ? 2 * Math.PI : 1.73 * Math.PI,
        )
        if (orbital) arc.scale(1, 0.48, 1)
        part(arc, x, 0, 0.26, ink, 3.2, orbital ? (i - 0.5) * 1.8 : i * 1.7)
      }
    }
    if (!distant)
      for (let i = 0; i < 13; i++)
        bar(-w * 0.44 + i * 0.22, -1.26, 0.23, 0.09, 0.14 + (i % 3) * 0.08, 0.07, ink, 1.65)
  } else {
    for (let i = 0; i < 5; i++) bar(0, h * 0.43 - i * 0.12, 0.23, 2.42 - i * 0.25, 0.045, 0.08, ink, 2)
  }
  const merged = mergeGeometries(parts)!
  for (const p of parts) p.dispose()
  return merged
}

export function neonSigns(skylineClock?: { value: number }) {
  const placements: T.Matrix4[][] = Array.from({ length: brands.length * 2 }, () => [])
  const pose = new T.Object3D()
  function place(
    brand: number,
    vertical: boolean,
    x: number,
    y: number,
    z: number,
    angle: number,
    scale: number,
  ) {
    pose.position.set(x, y, z)
    pose.rotation.y = angle
    pose.scale.setScalar(scale)
    pose.updateMatrix()
    placements[(brand % brands.length) * 2 + Number(vertical)].push(pose.matrix.clone())
  }
  function mount(group: T.Group) {
    const material = skylineClock
      ? new T.ShaderMaterial({
          vertexColors: true,
          uniforms: { clock: skylineClock, haze: { value: new T.Color(horizon) } },
          vertexShader: `varying vec3 ink;varying float depth,row;
        void main(){vec4 world=instanceMatrix*vec4(position,1.);
          vec4 p=viewMatrix*world;ink=color;depth=-p.z;row=position.y+world.x*.027;
          gl_Position=projectionMatrix*p;}`,
          fragmentShader: `uniform float clock;uniform vec3 haze;varying vec3 ink;varying float depth,row;
        void main(){float tube=smoothstep(.16,1.,max(ink.r,max(ink.g,ink.b)));
          float density=mix(.0041,.0019,tube);float transmission=exp(-pow(depth*density,2.));
          vec3 light=ink*(1.+tube*.12*sin(clock*1.5-row*.6));
          gl_FragColor=vec4(mix(haze,light,transmission),1.);
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
        })
      : new T.MeshBasicMaterial({ vertexColors: true })
    placements.forEach((transforms, i) => {
      if (!transforms.length) return
      const mesh = new T.InstancedMesh(
        signGeometry(Math.floor(i / 2), i % 2 === 1, !!skylineClock),
        material,
        transforms.length,
      )
      transforms.forEach((m, j) => mesh.setMatrixAt(j, m))
      mesh.computeBoundingSphere()
      group.add(mesh)
    })
  }
  return { place, mount }
}

// A projected navigation vane. There is no physical obstacle in the marked air lane.
export function guideVane() {
  const group = new T.Group()
  const ribs = new T.MeshBasicMaterial({
    color: new T.Color(0.16, 1.8, 1.15),
    transparent: true,
    opacity: 0.84,
    depthWrite: false,
  })
  const core = new T.Mesh(
    new T.OctahedronGeometry(2.2, 0),
    new T.MeshBasicMaterial({ color: new T.Color(0.16, 1.2, 1.5), wireframe: true }),
  )
  core.scale.y = 2.45
  group.add(core)
  for (let i = 0; i < 8; i++) {
    const t = i / 7,
      y = (t - 0.5) * 12,
      radius = 1 + 3.2 * Math.sin(t * Math.PI)
    const arc = new T.Mesh(new T.TorusGeometry(radius, 0.053, 5, 36, Math.PI * 1.46), ribs)
    arc.rotation.set(Math.PI / 2, 0, t * Math.PI)
    arc.position.y = y
    group.add(arc)
  }
  return group
}

// The dock projects a swimming ray above its approach. Wing shape, scan lines and
// the sweeping light along its leading edge are evaluated directly on the mesh.
export function tidalProjection(clock: { value: number }) {
  const skin = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    side: T.DoubleSide,
    blending: T.AdditiveBlending,
    uniforms: { clock },
    vertexShader: `uniform float clock;varying vec2 sampleUv;varying float wing;
      void main(){
        sampleUv=uv;
        float span=position.x;wing=abs(span);
        float chord=1.-pow(wing,.67);
        float sweep=pow(wing,.78)*2.8;
        float wave=sin(clock*1.22-wing*3.+position.y*.56);
        vec3 ray=vec3(span*8.7,wave*wing*1.65+(1.-position.y*position.y)*chord*.72,
          sweep+position.y*chord*3.4);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(ray,1.);
      }`,
    fragmentShader: `varying vec2 sampleUv;varying float wing;uniform float clock;
      void main(){
        float ribs=abs(sin(sampleUv.x*106.8));
        float bands=abs(sin(sampleUv.y*69.1+wing*8.));
        float grid=1.-smoothstep(.04,.24,min(ribs,bands));
        float edge=1.-smoothstep(.0,.083,min(sampleUv.y,1.-sampleUv.y));
        float scan=pow(max(0.,cos(wing*8.-clock*2.1)),12.);
        vec3 light=mix(vec3(.13,.78,1.6),vec3(.66,.24,1.35),wing);
        gl_FragColor=vec4(light*(.9+grid+edge+scan*.65),.14+grid*.38+edge*.35);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const group = new T.Group()
  const wings = new T.PlaneGeometry(2, 2, 60, 20)
  wings.boundingSphere = new T.Sphere(new T.Vector3(), 10)
  group.add(new T.Mesh(wings, skin))
  const tail = new T.Mesh(
    new T.TubeGeometry(
      new T.CatmullRomCurve3([
        new T.Vector3(0, 0.08, 2),
        new T.Vector3(0, 0.12, 4),
        new T.Vector3(0.6, 0.18, 5.8),
        new T.Vector3(1.8, 0.57, 7.1),
      ]),
      22,
      0.075,
      5,
      false,
    ),
    new T.MeshBasicMaterial({ color: new T.Color(0.3, 1.5, 2) }),
  )
  group.add(tail)
  return group
}
