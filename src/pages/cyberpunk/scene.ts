import * as THREE from 'three'
import { OrbitControls } from 'three/addons/controls/OrbitControls.js'
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js'
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js'
import { FXAAShader } from 'three/addons/shaders/FXAAShader.js'
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js'
import { buildCity } from './city'
import { atmosphere, pavingFragment, pavingVertex, skyFragment, skyVertex } from './shaders'

export function initCity(container: HTMLDivElement) {
  const renderer = new THREE.WebGLRenderer({ powerPreference: 'high-performance' })
  const canvas = renderer.domElement
  canvas.tabIndex = 0
  canvas.setAttribute('aria-label', '夜之城天际线。方向键平移，加减键缩放，Home 键复位。')
  container.append(canvas)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.07
  renderer.outputColorSpace = THREE.SRGBColorSpace
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap
  renderer.shadowMap.autoUpdate = false
  renderer.shadowMap.needsUpdate = true

  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x161c2c)
  scene.fog = new THREE.FogExp2(atmosphere, .00183)
  const camera = new THREE.PerspectiveCamera(49, 1, .18, 2700)
  camera.position.set(142, 122, 132)

  scene.add(new THREE.HemisphereLight(0x9ebbf3, 0x655376, 1.32))
  const keyLight = new THREE.DirectionalLight(0xceeeff, 2.16)
  keyLight.position.set(472, 490, 119)
  keyLight.target.position.set(0, 48, -164)
  keyLight.castShadow = true
  keyLight.shadow.mapSize.set(2048, 2048)
  const shadowCamera = keyLight.shadow.camera
  shadowCamera.left = -530
  shadowCamera.right = 530
  shadowCamera.top = 490
  shadowCamera.bottom = -510
  shadowCamera.near = 35
  shadowCamera.far = 1240
  shadowCamera.updateProjectionMatrix()
  keyLight.shadow.bias = -.00019
  keyLight.shadow.normalBias = .38
  keyLight.shadow.intensity = .84
  scene.add(keyLight, keyLight.target)

  const sky = new THREE.Mesh(new THREE.SphereGeometry(1880, 42, 24), new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    vertexShader: skyVertex,
    fragmentShader: skyFragment,
  }))
  sky.frustumCulled = false
  sky.renderOrder = -4
  scene.add(sky)

  const city = buildCity(scene, keyLight.position.clone().sub(keyLight.target.position).normalize())
  const paving = new THREE.Mesh(new THREE.PlaneGeometry(3920, 3920), new THREE.ShaderMaterial({
    lights: true,
    uniforms: THREE.UniformsUtils.merge([
      THREE.UniformsLib.lights,
      { uHaze: { value: new THREE.Color(atmosphere) }, uNeon: { value: city.neon } },
    ]),
    vertexShader: pavingVertex,
    fragmentShader: pavingFragment,
  }))
  paving.position.z = -90
  paving.rotation.x = -Math.PI / 2
  paving.receiveShadow = true
  scene.add(paving)

  const composer = new EffectComposer(renderer)
  const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), .52, .37, .84)
  const output = new OutputPass()
  const fxaa = new ShaderPass(FXAAShader)
  composer.addPass(new RenderPass(scene, camera))
  composer.addPass(bloom)
  composer.addPass(output)
  composer.addPass(fxaa)

  const controls = new OrbitControls(camera, canvas)
  controls.target.set(-12, 66, -158)
  controls.cursor.copy(controls.target)
  controls.minDistance = 7
  controls.maxDistance = 1100
  controls.maxTargetRadius = 690
  controls.minPolarAngle = .16
  controls.maxPolarAngle = Math.PI * .487
  controls.rotateSpeed = .57
  controls.panSpeed = .85
  controls.zoomSpeed = 1.12
  controls.zoomToCursor = true
  controls.update()
  controls.saveState()
  controls.listenToKeyEvents(canvas)

  let frame = 0
  let resetting = false
  let contextAvailable = true
  const previous = camera.position.clone()
  const ray = new THREE.Ray()
  const hit = new THREE.Vector3()
  const displacement = new THREE.Vector3()

  // 缩放和旋转仍然可以靠近立面，移动路径会停在建筑表面外。
  function avoidBuildings() {
    displacement.copy(camera.position).sub(previous)
    const span = displacement.length()
    if (span <= .001) return
    ray.set(previous, displacement.normalize())
    let limit = span
    for (const box of city.volumes) {
      if (box.containsPoint(previous)) continue
      if (!ray.intersectBox(box, hit)) continue
      const distance = hit.distanceTo(previous)
      if (distance < span + 2.1) limit = Math.min(limit, Math.max(0, distance - 2.1))
    }
    if (limit < span) {
      controls.target.addScaledVector(ray.direction, limit - span)
      camera.position.copy(ray.at(limit, hit))
    }
    if (camera.position.y < 2.6) {
      controls.target.y += 2.6 - camera.position.y
      camera.position.y = 2.6
    }
  }

  function draw() {
    frame = 0
    if (contextAvailable) composer.render()
  }

  // 静态城市只在视角或尺寸变化时绘制；隐藏的内嵌预览也能出首帧。
  function requestDraw() {
    if (!contextAvailable || frame) return
    if (document.hidden) draw()
    else frame = requestAnimationFrame(draw)
  }

  function onViewChange() {
    if (resetting) return
    avoidBuildings()
    previous.copy(camera.position)
    requestDraw()
  }

  function reset() {
    resetting = true
    controls.reset()
    previous.copy(camera.position)
    resetting = false
    requestDraw()
  }

  function onKey(event: KeyboardEvent) {
    if (event.key === 'Home') {
      event.preventDefault()
      reset()
    } else if (['+', '=', '-'].includes(event.key)) {
      event.preventDefault()
      const offset = camera.position.clone().sub(controls.target)
      const distance = offset.length() * (event.key === '-' ? 1.16 : 1 / 1.16)
      camera.position.copy(controls.target).add(offset.setLength(THREE.MathUtils.clamp(distance, controls.minDistance, controls.maxDistance)))
      controls.update()
    }
  }

  function resize() {
    const { clientWidth: width, clientHeight: height } = container
    if (!width || !height) return
    const ratio = Math.min(window.devicePixelRatio, width < 660 ? 1.55 : 1.4, 2048 / width, 1360 / height)
    renderer.setPixelRatio(ratio)
    renderer.setSize(width, height, false)
    composer.setPixelRatio(ratio)
    composer.setSize(width, height)
    fxaa.uniforms.resolution.value.set(1 / (width * ratio), 1 / (height * ratio))
    camera.aspect = width / height
    camera.fov = 49 + THREE.MathUtils.clamp((1.4 - camera.aspect) * 26, 0, 25)
    camera.updateProjectionMatrix()
    requestDraw()
  }

  function onLost(event: Event) {
    event.preventDefault()
    contextAvailable = false
  }

  function onRestored() {
    contextAvailable = true
    renderer.shadowMap.needsUpdate = true
    requestDraw()
  }

  function startDrag() { canvas.classList.add('is-dragging') }
  function endDrag() { canvas.classList.remove('is-dragging') }

  controls.addEventListener('change', onViewChange)
  controls.addEventListener('start', startDrag)
  controls.addEventListener('end', endDrag)
  canvas.addEventListener('keydown', onKey)
  canvas.addEventListener('webglcontextlost', onLost)
  canvas.addEventListener('webglcontextrestored', onRestored)
  const resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(container)
  resize()

  return {
    reset,
    dispose() {
      cancelAnimationFrame(frame)
      resizeObserver.disconnect()
      controls.dispose()
      canvas.removeEventListener('keydown', onKey)
      canvas.removeEventListener('webglcontextlost', onLost)
      canvas.removeEventListener('webglcontextrestored', onRestored)
      canvas.remove()
      const geometries = new Set<THREE.BufferGeometry>()
      const materials = new Set<THREE.Material>()
      scene.traverse((object) => {
        if (!(object instanceof THREE.Mesh)) return
        if (object instanceof THREE.InstancedMesh) object.dispose()
        geometries.add(object.geometry)
        materials.add(object.material as THREE.Material)
      })
      for (const geometry of geometries) geometry.dispose()
      for (const material of materials) {
        if (material instanceof THREE.MeshBasicMaterial) material.map?.dispose()
        material.dispose()
      }
      keyLight.shadow.dispose()
      bloom.dispose()
      fxaa.dispose()
      output.dispose()
      composer.dispose()
      renderer.dispose()
    },
  }
}
