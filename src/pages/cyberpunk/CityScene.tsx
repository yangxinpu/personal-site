import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas, useFrame, useThree } from '@react-three/fiber'
import { Detailed } from '@react-three/drei'
import { Bloom, EffectComposer } from '@react-three/postprocessing'
import { gsap } from 'gsap'
import * as T from 'three'
import { buildWaterfront } from './waterfront'
import { horizon } from './airway'
import { cityResources, releaseGroup } from './resources'
import {
  districts,
  landmarks,
  roofKitScale,
  spawn,
  towerRoof,
  type Settings,
  type Site,
  type Position,
} from './layout'
import { Flight } from './flight'
import { skimmer } from './skimmer'
import { Air, Traffic } from './Dynamics'

type Assets = ReturnType<typeof cityResources>
type Props = {
  active: boolean
  settings: Settings
  inside: Site | null
  onControl: (control: Flight | null) => void
  onMove: (position: Position) => void
  onProgress: (n: number) => void
  onReady: () => void
  onError: () => void
}
function Landmark({
  site,
  assets,
  low,
  onError,
}: {
  site: Site
  assets: Assets
  low: boolean
  onError: () => void
}) {
  const [model, setModel] = useState<T.Group | null>(null)
  const requested = useRef(false),
    alive = useRef(false)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  useFrame(({ camera }) => {
    if (
      requested.current ||
      Math.hypot(camera.position.x - site.x, camera.position.z - site.z) > (low ? 75 : 130)
    )
      return
    requested.current = true
    void assets
      .model(site.kit!)
      .then((group) => {
        if (alive.current) setModel(group.clone())
      })
      .catch(() => {
        if (alive.current) onError()
      })
  })
  const roof = towerRoof(site)
  return (
    <Detailed position={[roof.x, roof.top + 0.71, roof.z]} distances={[0, low ? 115 : 175]} hysteresis={0.1}>
      <group>{model && <primitive object={model} scale={roofKitScale(site)} />}</group>
      <mesh position-y={4}>
        <cylinderGeometry args={[1, 4, 8, 8]} />
        <meshStandardMaterial color="#425268" />
      </mesh>
    </Detailed>
  )
}

function Hangar({ site, assets, onError }: { site: Site; assets: Assets; onError: () => void }) {
  const [model, setModel] = useState<T.Group | null>(null)
  const exhibit = useRef<T.Group>(null)
  const color = districts[site.district].color
  useEffect(() => {
    let live = true
    void assets
      .model(site.kit!)
      .then((g) => {
        if (live) setModel(g.clone())
      })
      .catch(() => {
        if (live) onError()
      })
    return () => {
      live = false
    }
  }, [assets, site, onError])
  useFrame((_, dt) => {
    if (exhibit.current) exhibit.current.rotation.y += dt * 0.15
  })
  return (
    <group>
      <mesh position-y={11}>
        <boxGeometry args={[40, 22, 52]} />
        <meshStandardMaterial color="#203045" roughness={0.62} side={T.BackSide} />
      </mesh>
      <gridHelper args={[40, 32, color, '#2a3850']} position-y={0.015} />
      {[-19.5, 19.5].map((x) => (
        <group key={x} position-x={x}>
          {[-22, -14, -6, 2, 10, 18, 24].map((z) => (
            <mesh key={z} position={[0, 9, z]}>
              <boxGeometry args={[0.12, 16, 0.16]} />
              <meshBasicMaterial color={color} />
            </mesh>
          ))}
        </group>
      ))}
      <mesh position={[0, 0.35, -7.5]}>
        <cylinderGeometry args={[3.3, 3.7, 0.7, 12]} />
        <meshStandardMaterial color="#54616c" metalness={0.5} roughness={0.35} />
      </mesh>
      <group ref={exhibit} position={[0, 0.72, -7.5]}>
        {model && <primitive object={model} scale={0.45} />}
      </group>
      <pointLight position={[0, 6, -1]} color={color} intensity={48} distance={18} />
    </group>
  )
}

function World(props: Props) {
  const { gl, camera, scene } = useThree()
  const [city, setCity] = useState<{ world: ReturnType<typeof buildWaterfront>; assets: Assets } | null>(null)
  const flight = useRef<Flight | null>(null),
    lamp = useRef<T.PointLight>(null)
  const { onError, onProgress, onReady, onControl, onMove } = props
  useEffect(() => {
    let live = true,
      world: ReturnType<typeof buildWaterfront> | undefined,
      assets: Assets | undefined
    void Promise.resolve()
      .then(async () => {
        if (!live) return
        onProgress(0)
        assets = cityResources()
        await assets.load(onProgress)
        if (!live) return
        world = buildWaterfront()
        setCity({ world, assets })
        onReady()
      })
      .catch(() => {
        if (live) onError()
      })
    const canvas = gl.domElement
    canvas.addEventListener('webglcontextlost', onError)
    return () => {
      live = false
      canvas.removeEventListener('webglcontextlost', onError)
      if (world) {
        world.dispose()
        releaseGroup(world.group)
      }
      assets?.dispose()
    }
  }, [gl, onReady, onProgress, onError])
  useEffect(() => {
    const ship = skimmer()
    ship.name = 'player-skimmer'
    scene.add(ship)
    const controller = new Flight(gl.domElement, camera as T.PerspectiveCamera, ship, onMove)
    flight.current = controller
    onControl(controller)
    return () => {
      controller.dispose()
      scene.remove(ship)
      releaseGroup(ship)
      flight.current = null
      onControl(null)
    }
  }, [gl, camera, scene, onMove, onControl])
  useEffect(() => {
    flight.current?.enable(props.active && !!city)
  }, [props.active, city])
  useEffect(() => {
    if (flight.current) flight.current.sensitivity = props.settings.sensitivity
  }, [props.settings.sensitivity])
  useEffect(() => {
    if (!city || window.matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const shot = gsap.fromTo(
      camera,
      { zoom: 0.86 },
      { zoom: 1, duration: 1.45, ease: 'power2.out', onUpdate: () => camera.updateProjectionMatrix() },
    )
    return () => {
      shot.kill()
    }
  }, [camera, city])
  useFrame(({ clock }, dt) => {
    flight.current?.tick(dt)
    city?.world.animate(
      clock.elapsedTime,
      props.settings.rain,
      props.settings.low,
      props.inside ? undefined : flight.current?.position,
    )
    if (lamp.current) lamp.current.intensity = 28 + Math.sin(clock.elapsedTime * 1.7) * 4
  })
  return (
    <>
      <color attach="background" args={[props.inside ? '#080f1c' : horizon]} />
      <fogExp2 attach="fog" args={[props.inside ? '#080f1c' : horizon, props.inside ? 0.021 : 0.0041]} />
      <hemisphereLight args={['#c8ddff', '#38445f', 1.23]} />
      <directionalLight position={[70, 40, -56]} color="#79b6ce" intensity={1.2} />
      <directionalLight
        position={[-40, 93, 38]}
        intensity={2.2}
        color="#bfd2ef"
        castShadow={!props.settings.low}
        shadow-mapSize-width={1024}
        shadow-mapSize-height={1024}
        shadow-camera-left={-100}
        shadow-camera-right={100}
        shadow-camera-top={100}
        shadow-camera-bottom={-100}
        shadow-normalBias={0.2}
      />
      {city && (
        <>
          <group visible={!props.inside}>
            <primitive object={city.world.group} />
            {landmarks.map((s) => (
              <Landmark key={s.id} site={s} assets={city.assets} low={props.settings.low} onError={onError} />
            ))}
            <pointLight ref={lamp} color="#00f5d4" position={[-7, 4, 67]} distance={28} />
            <spotLight
              position={[8, 16, 74]}
              angle={0.6}
              penumbra={0.6}
              intensity={300}
              color="#a855f7"
              distance={66}
            />
            {!props.inside && (
              <>
                <Traffic assets={city.assets} low={props.settings.low} onError={onError} />
                <Air rain={props.settings.rain} low={props.settings.low} />
              </>
            )}
          </group>
          {props.inside && (
            <Hangar key={props.inside.id} site={props.inside} assets={city.assets} onError={onError} />
          )}
        </>
      )}
      {!props.settings.low && (
        <EffectComposer multisampling={0}>
          <Bloom mipmapBlur intensity={1.05} luminanceThreshold={0.46} radius={0.76} />
        </EffectComposer>
      )}
    </>
  )
}

export default function CityScene(props: Props) {
  const camera = useMemo(
    () => ({
      position: [spawn.x, spawn.y + 3, spawn.z + 13] as [number, number, number],
      near: 0.08,
      far: 1000,
      fov: 72,
    }),
    [],
  )
  return (
    <Canvas
      camera={camera}
      dpr={props.settings.low ? 1 : Math.min(window.devicePixelRatio, 1.5)}
      shadows={!props.settings.low}
      gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: T.ACESFilmicToneMapping }}
      fallback={<span role="alert">此浏览器需要启用 WebGL 2 才能进入城市。</span>}
    >
      <World {...props} />
    </Canvas>
  )
}
