import { useEffect, useMemo, useRef } from 'react'
import { useFrame } from '@react-three/fiber'
import * as T from 'three'
import type { cityResources } from './resources'

function instances(model: T.Group, count: number) {
  const group = new T.Group(),
    pose = new T.Object3D(),
    matrix = new T.Matrix4()
  const parts: { mesh: T.InstancedMesh; local: T.Matrix4 }[] = []
  model.updateMatrixWorld()
  model.traverse((object) => {
    if (!(object instanceof T.Mesh)) return
    const mesh = new T.InstancedMesh(object.geometry, object.material, count)
    mesh.instanceMatrix.setUsage(T.DynamicDrawUsage)
    mesh.frustumCulled = false
    parts.push({ mesh, local: object.matrixWorld.clone() })
    group.add(mesh)
  })
  return {
    group,
    update(time: number, airborne: boolean) {
      for (let i = 0; i < count; i++) {
        const sign = i % 2 ? 1 : -1,
          across = i % 3 === 0
        const lane = (((time * (airborne ? 10 + (i % 5) : 1 + (i % 2) * 0.3) + i * 47) % 478) - 239) * sign
        const cross = ((i % 5) - 2) * 41 + sign * (airborne ? 2.6 : 4.9)
        pose.position.set(
          across ? lane : cross,
          airborne ? 18 + (i % 7) * 9 : 0.023 + 0.022 * Math.sin(time * 5 + i),
          across ? ((i % 5) - 2) * 40 + sign * (airborne ? 2.6 : 4.9) : lane,
        )
        pose.rotation.set(0, (sign === 1 ? Math.PI : 0) + (across ? Math.PI / 2 : 0), 0)
        pose.updateMatrix()
        for (const { mesh, local } of parts) mesh.setMatrixAt(i, matrix.multiplyMatrices(pose.matrix, local))
      }
      for (const { mesh } of parts) mesh.instanceMatrix.needsUpdate = true
    },
    dispose() {
      for (const { mesh } of parts) mesh.dispose()
    },
  }
}

export function Traffic({
  assets,
  low,
  onError,
}: {
  assets: ReturnType<typeof cityResources>
  low: boolean
  onError: () => void
}) {
  const root = useRef<T.Group>(null)
  const fleet = useRef<ReturnType<typeof instances>[]>([])
  useEffect(() => {
    let live = true
    const host = root.current
    void Promise.all([assets.model('shuttle'), assets.model('pedestrian')])
      .then(([ship, person]) => {
        if (!live || !host) return
        fleet.current = [instances(ship, low ? 9 : 18), instances(person, low ? 10 : 24)]
        for (const item of fleet.current) host.add(item.group)
      })
      .catch(() => {
        if (live) onError()
      })
    return () => {
      live = false
      for (const item of fleet.current) {
        host?.remove(item.group)
        item.dispose()
      }
      fleet.current = []
    }
  }, [assets, low, onError])
  useFrame(({ clock }) => {
    fleet.current[0]?.update(clock.elapsedTime, true)
    fleet.current[1]?.update(clock.elapsedTime, false)
  })
  return <group ref={root} />
}

export function Air({ rain, low }: { rain: boolean; low: boolean }) {
  const group = useRef<T.Group>(null)
  const particles = useMemo(() => {
    const n = low ? 140 : 470,
      lines = new Float32Array(n * 6),
      dots = new Float32Array(n * 3)
    for (let i = 0; i < n; i++) {
      const r = (v: number) => T.MathUtils.euclideanModulo(Math.sin(i * 17.37 + v) * 43758.5, 1)
      const x = r(1) * 50 - 25,
        y = r(2) * 28,
        z = r(3) * 50 - 25
      lines.set([x, y, z, x + 0.06, y, z], i * 6)
      dots.set([x, y, z], i * 3)
    }
    return { lines, dots }
  }, [low])
  const uniform = useMemo(() => ({ clock: { value: 0 } }), [])
  const rainMat = useRef<T.ShaderMaterial>(null),
    dustMat = useRef<T.ShaderMaterial>(null)
  useFrame(({ camera, clock }) => {
    if (group.current) group.current.position.set(camera.position.x, camera.position.y - 3, camera.position.z)
    if (rainMat.current) rainMat.current.uniforms.clock.value = clock.elapsedTime
    if (dustMat.current) dustMat.current.uniforms.clock.value = clock.elapsedTime
  })
  return (
    <group ref={group}>
      {rain && (
        <lineSegments frustumCulled={false}>
          <bufferGeometry>
            <bufferAttribute attach="attributes-position" args={[particles.lines, 3]} />
          </bufferGeometry>
          <shaderMaterial
            ref={rainMat}
            transparent
            depthWrite={false}
            uniforms={uniform}
            vertexShader={
              'uniform float clock; void main(){vec3 p=position;p.y=mod(p.y-clock*14.,28.)+float(gl_VertexID%2)*.65;gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}'
            }
            fragmentShader={'void main(){gl_FragColor=vec4(.34,.59,.78,.20);}'}
          />
        </lineSegments>
      )}
      <points frustumCulled={false}>
        <bufferGeometry>
          <bufferAttribute attach="attributes-position" args={[particles.dots, 3]} />
        </bufferGeometry>
        <shaderMaterial
          ref={dustMat}
          transparent
          depthWrite={false}
          uniforms={uniform}
          vertexShader={
            'uniform float clock;void main(){vec3 p=position;p.y=mod(p.y+clock*.32,28.);p.x+=sin(clock*.32+p.z)*.5;vec4 v=modelViewMatrix*vec4(p,1.);gl_Position=projectionMatrix*v;gl_PointSize=clamp(12./max(1.,-v.z),1.,2.5);}'
          }
          fragmentShader={
            'void main(){float a=1.-smoothstep(.1,.5,distance(gl_PointCoord,vec2(.5)));gl_FragColor=vec4(.36,.95,.92,a*.45);}'
          }
        />
      </points>
    </group>
  )
}
