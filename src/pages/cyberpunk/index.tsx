import { useEffect, useRef } from 'react'
import * as THREE from 'three'
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js'
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js'
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js'
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js'

/**
 * 赛博朋克 3D 城市
 * 完全使用原生 Three.js 绘制，不引入任何外部图片 / 纹理资源：
 * 建筑窗格、商铺、广告牌、道路霓虹线条、天空极光、全息光环全部由着色器与纯色材质程序化生成。
 * 光影：UnrealBloom 辉光后处理 + 带阴影的冷色方向光（模拟月光 / 城市天光）+ 多组霓虹点光源。
 * 交互：鼠标 / 触摸拖拽旋转场景，滚轮缩放相机。
 */

/* ============================== 配色与尺寸常量 ============================== */

/** 霓虹配色：青蓝 / 青绿 / 品红 / 洋红 / 紫 / 暖琥珀（商铺与广告牌点缀） */
const NEON = {
  cyan: 0x17fbc6,
  blue: 0x3aa1fe,
  magenta: 0xff2bd6,
  rose: 0xff3d81,
  violet: 0x8a5bff,
  amber: 0xffb35c,
} as const

const NEON_PALETTE = [NEON.cyan, NEON.blue, NEON.magenta, NEON.rose, NEON.violet]

/** 城市布局参数 */
const CITY = {
  cell: 16, // 街区网格间距（建筑中心位于 16 的整数倍上）
  gridRadius: 4, // 向四周扩展的街区数量（9 × 9 个街区）
  blockSize: 10.8, // 每个街区的人行道台基边长
  footprintMin: 6.0, // 建筑底面最小边长
  footprintMax: 8.6, // 建筑底面最大边长
  roadHalfWidth: 2.55, // 道路中心线到道路边缘的距离
  slabHeight: 0.32, // 人行道台基厚度
} as const

/* ============================== 着色器代码 ============================== */

/** 天空穹顶：垂直渐变 + 地平线霓虹光带 + 稀疏星空 */
const SKY_VERTEX_SHADER = `
varying vec3 vDirection;

void main() {
  vDirection = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const SKY_FRAGMENT_SHADER = `
uniform float uTime;
uniform vec3 uTopColor;
uniform vec3 uHorizonColor;
uniform vec3 uGlowA;
uniform vec3 uGlowB;
varying vec3 vDirection;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

void main() {
  vec3 dir = normalize(vDirection);

  // 天空垂直渐变：地平线深蓝紫 → 天顶近黑
  vec3 color = mix(uHorizonColor, uTopColor, smoothstep(0.0, 0.55, dir.y));

  // 地平线上方两条缓慢起伏的霓虹光带，模拟城市上空的雾气辉光
  float waveA = (dir.y - 0.07 - 0.025 * sin(dir.x * 3.2 + uTime * 0.18)) * 15.0;
  float waveB = (dir.y - 0.16 - 0.018 * sin(dir.z * 4.4 - uTime * 0.14)) * 24.0;
  color += uGlowA * exp(-waveA * waveA) * 0.2 * smoothstep(-0.4, 0.4, dir.x);
  color += uGlowB * exp(-waveB * waveB) * 0.09 * smoothstep(0.5, -0.5, dir.z);

  // 稀疏星空：按球面方向划分格子，随机点亮少量星点并轻微闪烁
  vec2 starUv = vec2(atan(dir.z, dir.x) * 2.2, dir.y * 5.0) * 26.0;
  vec2 starCell = floor(starUv);
  float starRnd = hash(starCell);
  float starDot = smoothstep(0.3, 0.0, length(fract(starUv) - 0.5));
  float star = step(0.996, starRnd) * starDot * smoothstep(0.1, 0.4, dir.y);
  color += vec3(0.7, 0.82, 1.0) * star * (0.55 + 0.45 * sin(uTime * 1.6 + starRnd * 80.0));

  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
`

/** 建筑立面：底层商铺 + 标准窗格 + 屋顶（每个建筑通过 aSeed 属性获得独立随机图案） */
const FACADE_VERTEX_SHADER = `
#include <fog_pars_vertex>

attribute float aSeed;
varying vec3 vLocalPos;
varying vec3 vLocalNormal;
varying float vSeed;

void main() {
  vLocalPos = position;
  vLocalNormal = normal;
  vSeed = aSeed;

  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;

  #include <fog_vertex>
}
`

const FACADE_FRAGMENT_SHADER = `
#include <fog_pars_fragment>

uniform float uTime;
uniform vec3 uCyan;
uniform vec3 uBlue;
uniform vec3 uMagenta;
uniform vec3 uAmber;

varying vec3 vLocalPos;
varying vec3 vLocalNormal;
varying float vSeed;

// 简单哈希：根据格子坐标生成稳定的伪随机数
float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

void main() {
  // 墙体底色：深蓝黑，自下而上略微提亮
  vec3 wall = mix(vec3(0.006, 0.011, 0.026), vec3(0.018, 0.031, 0.065), smoothstep(0.0, 46.0, vLocalPos.y));
  vec3 color = wall;

  if (abs(vLocalNormal.y) < 0.5) {
    // 水平方向坐标：x 朝向墙面取 z，z 朝向墙面取 x
    float horizontal = abs(vLocalNormal.x) > 0.5 ? vLocalPos.z : vLocalPos.x;
    float face = vLocalNormal.x + vLocalNormal.z * 3.0;

    if (vLocalPos.y < 3.6) {
      // ---- 底层商铺：宽大的玻璃橱窗与更亮的灯光 ----
      vec2 shopUv = vec2(horizontal, vLocalPos.y) / vec2(3.0, 3.2);
      vec2 shopId = floor(shopUv);
      vec2 shopF = fract(shopUv);

      float shopMaskX = smoothstep(0.06, 0.14, shopF.x) * (1.0 - smoothstep(0.86, 0.94, shopF.x));
      float shopMaskY = smoothstep(0.14, 0.24, shopF.y) * (1.0 - smoothstep(0.72, 0.82, shopF.y));
      float shopMask = shopMaskX * shopMaskY;

      float shopRnd = hash(shopId + vec2(vSeed * 11.3 + face * 3.1, 7.7));
      // 商铺灯光以青色、暖琥珀色为主，少量品红
      vec3 shopColor = mix(uCyan, uAmber, step(0.5, hash(shopId + 4.4)));
      shopColor = mix(shopColor, uMagenta, step(0.82, hash(shopId + 8.8)));
      float shopOn = step(0.42, shopRnd);

      color = mix(color, shopColor * (0.42 + 0.38 * shopRnd), shopMask * shopOn);
      // 未亮灯的橱窗保留玻璃反光
      color += wall * 1.1 * shopMask * (1.0 - shopOn * 0.5);
      // 商铺上方的细檐口
      color += vec3(0.02, 0.035, 0.07) * step(3.45, vLocalPos.y);
    } else {
      // ---- 标准楼层窗格 ----
      vec2 cellSize = vec2(2.0, 2.8);
      vec2 uv = vec2(horizontal, vLocalPos.y - 3.6) / cellSize;
      vec2 id = floor(uv);
      vec2 f = fract(uv);

      // 窗户矩形区域（带平滑边缘，远处不闪烁锯齿）
      float maskX = smoothstep(0.2, 0.28, f.x) * (1.0 - smoothstep(0.72, 0.8, f.x));
      float maskY = smoothstep(0.26, 0.34, f.y) * (1.0 - smoothstep(0.7, 0.78, f.y));
      float mask = maskX * maskY;

      // 区分不同朝向的墙面，并混入建筑种子，让每栋楼的亮灯图案各不相同
      vec2 key = id + vec2(vSeed * 17.3 + face * 5.1, vSeed * 7.7);
      float rnd = hash(key);

      // 随机暗层：整层偶尔不亮灯
      float floorLit = step(0.16, hash(vec2(id.y + vSeed * 3.3, face + 2.0)));
      // 竖向柱子明暗变化，让立面有结构感
      float columnShade = 0.78 + 0.22 * hash(vec2(id.x + face * 1.3, vSeed * 5.0));

      // 约 52% 的窗户亮灯
      float lit = step(0.48, rnd) * floorLit;

      // 少量窗户会缓慢闪烁
      float flickerSeed = hash(id + vec2(face * 1.7, 9.3));
      float flicker = step(0.78, flickerSeed) * step(0.0, sin(uTime * (1.1 + rnd * 2.2) + rnd * 40.0));

      // 窗户灯光颜色：青绿 / 蓝 / 少量品红与暖光
      vec3 windowColor = mix(uCyan, uBlue, hash(id + 1.7));
      windowColor = mix(windowColor, uMagenta, step(0.84, hash(id + 9.2)));
      windowColor = mix(windowColor, uAmber, step(0.95, hash(id + 5.5)));

      color = mix(color, windowColor * (0.4 + 0.42 * rnd) * columnShade, mask * lit * (1.0 - flicker * 0.85));
      // 未点亮的玻璃保留微弱的反光感
      color += wall * 0.8 * mask * (1.0 - lit * 0.35);

      // 楼层之间的分隔线
      color *= 1.0 - 0.16 * (1.0 - smoothstep(0.0, 0.07, f.y));
    }

    // 街面霓虹映在低层墙面上的冷色漫射
    color += vec3(0.018, 0.045, 0.085) * smoothstep(5.0, 0.0, vLocalPos.y);
  } else {
    // ---- 屋顶：更暗的防水层，带一点随机斑驳 ----
    vec2 roofCell = floor(vLocalPos.xz * 0.75);
    color = vec3(0.011, 0.018, 0.036) * (0.72 + 0.28 * hash(roofCell + vSeed));
  }

  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`

/** 屋顶霓虹广告牌：抽象字形矩阵 + 扫描线，叠加在纯色牌面上 */
const BILLBOARD_VERTEX_SHADER = `
#include <fog_pars_vertex>

attribute float aSeed;
varying vec2 vUv;
varying float vSeed;

void main() {
  vUv = uv;
  vSeed = aSeed;

  vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
  gl_Position = projectionMatrix * mvPosition;

  #include <fog_vertex>
}
`

const BILLBOARD_FRAGMENT_SHADER = `
#include <fog_pars_fragment>

uniform float uTime;
uniform vec3 uCyan;
uniform vec3 uBlue;
uniform vec3 uMagenta;
uniform vec3 uRose;

varying vec2 vUv;
varying float vSeed;

float hash(vec2 p) {
  return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
}

void main() {
  // 按种子在霓虹色之间选择广告牌主题色
  float palettePick = hash(vec2(floor(vSeed * 3.7), 1.3));
  vec3 theme = mix(uCyan, uMagenta, step(0.33, palettePick));
  theme = mix(theme, uRose, step(0.66, palettePick));
  theme = mix(theme, uBlue, step(0.88, palettePick));

  // 抽象字形矩阵：把牌面切成 10 × 3 个格子随机点亮
  vec2 grid = vec2(10.0, 3.0);
  vec2 cellUv = vUv * grid;
  vec2 cellId = floor(cellUv);
  vec2 cellF = fract(cellUv);
  float glyph = step(0.42, hash(cellId + vec2(vSeed * 9.1, vSeed * 4.7)));
  float glyphMask = step(0.16, cellF.x) * step(cellF.x, 0.84) * step(0.22, cellF.y) * step(cellF.y, 0.78);
  float pulse = 0.7 + 0.3 * sin(uTime * 2.2 + vSeed * 12.0 + cellId.x * 0.9);

  vec3 color = vec3(0.012, 0.018, 0.04);
  color = mix(color, theme * pulse * 1.1, glyph * glyphMask);

  // 扫描线与发光边框
  color *= 0.82 + 0.18 * sin(vUv.y * 90.0 + uTime * 6.0);
  float border = step(0.965, vUv.y) + step(vUv.y, 0.035) + step(0.985, vUv.x) + step(vUv.x, 0.015);
  color += theme * 1.2 * clamp(border, 0.0, 1.0);

  gl_FragColor = vec4(color, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  #include <fog_fragment>
}
`

/** 道路霓虹线条：道路实线 / 虚线 + 斑马线 + 湿润路面反光 */
const ROAD_VERTEX_SHADER = `
varying vec3 vWorldPos;

void main() {
  vec4 worldPosition = modelMatrix * vec4(position, 1.0);
  vWorldPos = worldPosition.xyz;
  gl_Position = projectionMatrix * viewMatrix * worldPosition;
}
`

const ROAD_FRAGMENT_SHADER = `
uniform float uTime;
uniform float uCell;
uniform float uRoadHalf;
uniform vec3 uCyan;
uniform vec3 uBlue;
uniform vec3 uMagenta;
varying vec3 vWorldPos;

void main() {
  // 地面平面坐标：两个分量分别为世界坐标的 x、z
  vec2 p = vWorldPos.xz;

  // 道路中心线位于 (cell/2 + cell * k)，计算当前位置到最近中心线的垂直距离
  vec2 q = (p - uCell * 0.5) / uCell;
  vec2 dist = abs(q - floor(q + 0.5)) * uCell;

  // 道路两侧的实线边线
  float edgeX = 1.0 - smoothstep(0.12, 0.32, abs(dist.x - uRoadHalf));
  float edgeY = 1.0 - smoothstep(0.12, 0.32, abs(dist.y - uRoadHalf));

  // 道路中央的虚线，沿道路方向缓慢流动
  float dashX = step(0.5, fract(p.y / 3.4 + uTime * 0.06));
  float dashY = step(0.5, fract(p.x / 3.4 - uTime * 0.06));
  float centerX = (1.0 - smoothstep(0.04, 0.16, dist.x)) * dashX;
  float centerY = (1.0 - smoothstep(0.04, 0.16, dist.y)) * dashY;

  // 实线与虚线取最大值合并
  float lines = max(max(edgeX, edgeY), max(centerX, centerY) * 0.85);

  // 交叉口四周的斑马线
  vec2 intersection = uCell * 0.5 + uCell * floor(q + 0.5);
  vec2 offset = abs(p - intersection);
  float zebraA = step(2.9, offset.x) * step(offset.x, 4.2) * step(offset.y, uRoadHalf - 0.3)
    * step(0.55, fract(p.y * 0.95 + 0.25));
  float zebraB = step(2.9, offset.y) * step(offset.y, 4.2) * step(offset.x, uRoadHalf - 0.3)
    * step(0.55, fract(p.x * 0.95 + 0.25));
  float zebra = max(zebraA, zebraB);

  // 中心广场处道路中断
  float plazaCut = smoothstep(4.8, 7.4, length(p));
  lines *= plazaCut;
  zebra *= plazaCut;

  // 湿润路面上被霓虹染出的柔光（越靠近道路中心线越亮），叠加水洼明暗
  float roadGlow = max(exp(-dist.x * dist.x * 0.24), exp(-dist.y * dist.y * 0.24));
  float puddle = 0.55 + 0.45 * sin(p.x * 0.33 + sin(p.y * 0.27) * 1.8)
    * sin(p.y * 0.29 + cos(p.x * 0.21) * 1.6);

  // 城市边缘淡出，避免道路网一直铺到地平线
  float fade = 1.0 - smoothstep(78.0, 118.0, length(p));

  // 青蓝 → 品红的霓虹渐变 + 沿道路传播的亮度脉冲
  float gradient = 0.5 + 0.5 * sin(p.x * 0.045 + p.y * 0.06);
  vec3 lineColor = mix(uCyan, uMagenta, gradient);
  lineColor = mix(lineColor, uBlue, 0.28);
  float pulse = 0.78 + 0.32 * sin(uTime * 1.1 - length(p) * 0.08);

  vec3 color = lineColor * lines * pulse * 0.95;
  color += mix(lineColor, vec3(0.85, 0.93, 1.0), 0.7) * zebra * 0.13;
  color += lineColor * roadGlow * (0.35 + 0.65 * puddle) * 0.06;
  color *= fade * plazaCut;

  gl_FragColor = vec4(color, 1.0);
  #include <colorspace_fragment>
}
`

/* ============================== 工具函数 ============================== */

/** 带种子的伪随机数生成器（保证每次刷新城市布局一致） */
function createRandom(seed: number) {
  let state = seed >>> 0
  return () => {
    state = (state + 0x6d2b79f5) >>> 0
    let t = state
    t = Math.imul(t ^ (t >>> 15), t | 1)
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61)
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296
  }
}

function clamp(value: number, min: number, max: number) {
  return Math.min(Math.max(value, min), max)
}

/** 创建原点位于底部的建筑盒体，并写入每栋建筑独有的种子属性 */
function createFacadeGeometry(width: number, height: number, depth: number, seed: number) {
  const geometry = new THREE.BoxGeometry(width, height, depth)
  geometry.translate(0, height / 2, 0)
  const count = geometry.attributes.position.count
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(new Float32Array(count).fill(seed), 1))
  return geometry
}

/** 创建广告牌平面（uv 用于字形图案），并写入每块广告牌独有的种子属性 */
function createBillboardGeometry(width: number, height: number, seed: number) {
  const geometry = new THREE.PlaneGeometry(width, height)
  const count = geometry.attributes.position.count
  geometry.setAttribute('aSeed', new THREE.BufferAttribute(new Float32Array(count).fill(seed), 1))
  return geometry
}

/* ============================== 动画登记表类型 ============================== */

/** 霓虹灯带材质：按节奏呼吸 / 闪烁 */
interface FlickerMaterial {
  material: THREE.MeshBasicMaterial
  baseColor: THREE.Color
  speed: number
  phase: number
  /** 闪烁时降低到的最低亮度系数（0~1） */
  min: number
}

/** 点光源：模拟霓虹灯管亮度的轻微波动 */
interface FlickerLight {
  light: THREE.PointLight
  baseIntensity: number
  speed: number
  phase: number
}

/** 上下浮动对象（建筑、悬浮平台、全息环） */
interface Bobber {
  object: THREE.Object3D
  baseY: number
  phase: number
  speed: number
  amplitude: number
}

/** 自转对象（全息环） */
interface Spinner {
  object: THREE.Object3D
  speed: number
}

/** 沿道路 / 空中直线行驶的车辆 */
interface MovingCar {
  object: THREE.Group
  axis: 'x' | 'z'
  direction: number
  speed: number
  bound: number
}

/** 悬浮平台 */
interface PlatformItem {
  group: THREE.Group
  baseY: number
  phase: number
  speed: number
  spin: number
}

/* ============================== 场景初始化 ============================== */

function initCyberpunkScene(container: HTMLElement): () => void {
  const width = container.clientWidth || window.innerWidth
  const height = container.clientHeight || window.innerHeight

  /* ---------- 渲染器 ---------- */
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' })
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2))
  renderer.setSize(width, height)
  renderer.toneMapping = THREE.ACESFilmicToneMapping
  renderer.toneMappingExposure = 1.02
  // 开启阴影：让高楼在城市地面与台基上投下阴影
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFShadowMap

  const canvas = renderer.domElement
  canvas.style.display = 'block'
  canvas.style.width = '100%'
  canvas.style.height = '100%'
  canvas.style.touchAction = 'none'
  canvas.style.cursor = 'grab'
  container.appendChild(canvas)

  /* ---------- 场景、雾与相机 ---------- */
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(0x03040c)
  scene.fog = new THREE.FogExp2(0x060a18, 0.0074)

  const camera = new THREE.PerspectiveCamera(52, width / height, 0.1, 1600)

  // 轨道相机参数：球坐标绕场景中心旋转，滚轮改变半径实现缩放
  const orbit = {
    target: new THREE.Vector3(0, 26, 0),
    yaw: Math.PI * 0.25,
    elevation: 0.46,
    radius: 152,
    targetYaw: Math.PI * 0.25,
    targetElevation: 0.46,
    targetRadius: 152,
  }

  /* ---------- 后处理：辉光（Bloom）+ 色调映射输出 ---------- */
  const composer = new EffectComposer(renderer)
  composer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75))
  // 多重采样抗锯齿，让道路细线在远处保持平滑
  composer.renderTarget1.samples = 4
  composer.renderTarget2.samples = 4
  composer.setSize(width, height)

  const renderPass = new RenderPass(scene, camera)
  const bloomPass = new UnrealBloomPass(new THREE.Vector2(width, height), 0.5, 0.52, 0.72)
  const outputPass = new OutputPass()
  composer.addPass(renderPass)
  composer.addPass(bloomPass)
  composer.addPass(outputPass)

  /* ---------- 动画登记表 ---------- */
  const flickerMaterials: FlickerMaterial[] = []
  const flickerLights: FlickerLight[] = []
  const bobbers: Bobber[] = []
  const spinners: Spinner[] = []
  const groundCars: MovingCar[] = []
  const flyingCars: MovingCar[] = []
  const platforms: PlatformItem[] = []
  const timeUniforms: { value: number }[] = []

  /* ---------- 天空穹顶 ---------- */
  const skyMaterial = new THREE.ShaderMaterial({
    side: THREE.BackSide,
    depthWrite: false,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uTopColor: { value: new THREE.Color(0x02030a) },
      uHorizonColor: { value: new THREE.Color(0x090c24) },
      uGlowA: { value: new THREE.Color(NEON.magenta) },
      uGlowB: { value: new THREE.Color(NEON.blue) },
    },
    vertexShader: SKY_VERTEX_SHADER,
    fragmentShader: SKY_FRAGMENT_SHADER,
  })
  const sky = new THREE.Mesh(new THREE.SphereGeometry(520, 32, 16), skyMaterial)
  scene.add(sky)
  timeUniforms.push(skyMaterial.uniforms.uTime)

  /* ---------- 基础光源 ---------- */
  // 环境光：让暗部保留层次，但不至于冲淡阴影
  scene.add(new THREE.AmbientLight(0x18243f, 0.78))
  scene.add(new THREE.HemisphereLight(0x24387f, 0x10051c, 0.42))

  // 冷色方向光（模拟月光 / 城市天光），并投射建筑阴影
  const moonLight = new THREE.DirectionalLight(0x6f8fff, 1.25)
  moonLight.position.set(70, 120, 45)
  moonLight.castShadow = true
  moonLight.shadow.mapSize.set(2048, 2048)
  moonLight.shadow.camera.left = -105
  moonLight.shadow.camera.right = 105
  moonLight.shadow.camera.top = 105
  moonLight.shadow.camera.bottom = -105
  moonLight.shadow.camera.near = 1
  moonLight.shadow.camera.far = 320
  moonLight.shadow.bias = -0.0006
  scene.add(moonLight)
  scene.add(moonLight.target)

  /** 添加模拟霓虹的点光源 */
  const addNeonPointLight = (
    color: number,
    x: number,
    y: number,
    z: number,
    intensity: number,
    distance: number,
  ) => {
    const light = new THREE.PointLight(color, intensity, distance, 2)
    light.position.set(x, y, z)
    scene.add(light)
    flickerLights.push({
      light,
      baseIntensity: intensity,
      speed: 0.7 + flickerLights.length * 0.13,
      phase: flickerLights.length * 1.7,
    })
    return light
  }

  // 场景中心的主蓝光
  addNeonPointLight(NEON.blue, 0, 20, 0, 4600, 120)
  // 四个道路交叉口上方的青 / 品红 / 蓝点光源，照亮街道与台基
  const intersectionLights = [
    { x: -24, z: -24, y: 12, color: NEON.cyan, intensity: 2900 },
    { x: 24, z: -24, y: 11, color: NEON.magenta, intensity: 2600 },
    { x: 24, z: 24, y: 12, color: NEON.blue, intensity: 2500 },
    { x: -24, z: 24, y: 11, color: NEON.magenta, intensity: 2900 },
  ]
  for (const item of intersectionLights) {
    addNeonPointLight(item.color, item.x, item.y, item.z, item.intensity, 95)
  }

  /* ---------- 地面与道路霓虹线条 ---------- */
  const groundMaterial = new THREE.MeshStandardMaterial({ color: 0x101a2e, roughness: 0.46, metalness: 0.55 })
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(640, 640), groundMaterial)
  ground.rotation.x = -Math.PI / 2
  ground.receiveShadow = true
  scene.add(ground)

  const roadMaterial = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    fog: false,
    uniforms: {
      uTime: { value: 0 },
      uCell: { value: CITY.cell },
      uRoadHalf: { value: CITY.roadHalfWidth },
      uCyan: { value: new THREE.Color(NEON.cyan) },
      uBlue: { value: new THREE.Color(NEON.blue) },
      uMagenta: { value: new THREE.Color(NEON.magenta) },
    },
    vertexShader: ROAD_VERTEX_SHADER,
    fragmentShader: ROAD_FRAGMENT_SHADER,
  })
  const road = new THREE.Mesh(new THREE.PlaneGeometry(640, 640), roadMaterial)
  road.rotation.x = -Math.PI / 2
  road.position.y = 0.03
  scene.add(road)
  timeUniforms.push(roadMaterial.uniforms.uTime)

  /* ---------- 中心广场与全息光环 ---------- */
  // 平台甲板 / 广场等金属结构：控制金属度，避免没有环境贴图时反射成纯黑
  const metalMaterial = new THREE.MeshStandardMaterial({ color: 0x263354, roughness: 0.36, metalness: 0.5 })

  const plaza = new THREE.Mesh(new THREE.CylinderGeometry(6.3, 6.7, 0.6, 48), metalMaterial)
  plaza.position.y = 0.3
  plaza.receiveShadow = true
  scene.add(plaza)

  // 广场边缘的霓虹环
  const plazaRingMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(NEON.cyan).multiplyScalar(1.5) })
  const plazaRing = new THREE.Mesh(new THREE.TorusGeometry(6.55, 0.12, 10, 80), plazaRingMaterial)
  plazaRing.rotation.x = Math.PI / 2
  plazaRing.position.y = 0.66
  scene.add(plazaRing)
  flickerMaterials.push({
    material: plazaRingMaterial,
    baseColor: plazaRingMaterial.color.clone(),
    speed: 1.4,
    phase: 0.6,
    min: 0.6,
  })

  // 中心全息光环：三层倾斜圆环，各自以不同速度旋转并上下浮动
  const hologramConfigs = [
    { radius: 7.6, y: 9, tilt: 0.18, color: NEON.cyan, speed: 0.42 },
    { radius: 6.0, y: 13.6, tilt: -0.22, color: NEON.magenta, speed: -0.6 },
    { radius: 8.8, y: 18.4, tilt: 0.13, color: NEON.blue, speed: 0.34 },
  ]
  hologramConfigs.forEach((config, index) => {
    const pivot = new THREE.Group()
    pivot.position.y = config.y
    scene.add(pivot)

    const ringCore = new THREE.Mesh(
      new THREE.TorusGeometry(config.radius, 0.07, 8, 96),
      new THREE.MeshBasicMaterial({
        color: new THREE.Color(config.color).multiplyScalar(1.6),
        transparent: true,
        opacity: 0.9,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
      }),
    )
    ringCore.rotation.x = Math.PI / 2 + config.tilt
    pivot.add(ringCore)

    bobbers.push({
      object: pivot,
      baseY: config.y,
      phase: index * 2.1,
      speed: 0.55,
      amplitude: 0.6,
    })
    spinners.push({ object: pivot, speed: config.speed })
  })

  // 中心向上投射的光柱（上窄下宽的圆锥，叠加混合）
  const beam = new THREE.Mesh(
    new THREE.CylinderGeometry(0.12, 1.5, 34, 20, 1, true),
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(NEON.blue).multiplyScalar(1.3),
      transparent: true,
      opacity: 0.12,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    }),
  )
  beam.position.y = 17.3
  scene.add(beam)

  /* ---------- 共享材质与几何 ---------- */
  // 建筑立面材质：所有建筑、裙楼、远景天际线共用，窗格图案由顶点属性 aSeed 区分
  const facadeMaterial = new THREE.ShaderMaterial({
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uTime: { value: 0 },
      uCyan: { value: new THREE.Color(NEON.cyan) },
      uBlue: { value: new THREE.Color(NEON.blue) },
      uMagenta: { value: new THREE.Color(NEON.magenta) },
      uAmber: { value: new THREE.Color(NEON.amber) },
    },
    vertexShader: FACADE_VERTEX_SHADER,
    fragmentShader: FACADE_FRAGMENT_SHADER,
    fog: true,
  })
  timeUniforms.push(facadeMaterial.uniforms.uTime)

  // 广告牌材质
  const billboardMaterial = new THREE.ShaderMaterial({
    uniforms: {
      ...THREE.UniformsUtils.clone(THREE.UniformsLib.fog),
      uTime: { value: 0 },
      uCyan: { value: new THREE.Color(NEON.cyan) },
      uBlue: { value: new THREE.Color(NEON.blue) },
      uMagenta: { value: new THREE.Color(NEON.magenta) },
      uRose: { value: new THREE.Color(NEON.rose) },
    },
    vertexShader: BILLBOARD_VERTEX_SHADER,
    fragmentShader: BILLBOARD_FRAGMENT_SHADER,
    side: THREE.DoubleSide,
    fog: true,
  })
  timeUniforms.push(billboardMaterial.uniforms.uTime)

  // 人行道台基、屋顶设备等金属材质
  const sidewalkMaterial = new THREE.MeshStandardMaterial({ color: 0x232f49, roughness: 0.78, metalness: 0.15 })
  const roofMaterial = new THREE.MeshStandardMaterial({ color: 0x141d33, roughness: 0.55, metalness: 0.6 })
  // 单位立方体：通过缩放复用于屋顶设备、广告牌支架、车辆等
  const unitBoxGeometry = new THREE.BoxGeometry(1, 1, 1)
  const stripGeometry = new THREE.BoxGeometry(0.2, 1, 0.2) // 单位高度，通过缩放适配楼高

  /* ---------- 街区台基 + 建筑群 ---------- */
  const random = createRandom(20261229)
  const slabGeometry = new THREE.BoxGeometry(CITY.blockSize, CITY.slabHeight, CITY.blockSize)

  for (let gx = -CITY.gridRadius; gx <= CITY.gridRadius; gx += 1) {
    for (let gz = -CITY.gridRadius; gz <= CITY.gridRadius; gz += 1) {
      // 中心 3 × 3 街区留给广场
      if (Math.abs(gx) <= 1 && Math.abs(gz) <= 1) continue

      const blockX = gx * CITY.cell
      const blockZ = gz * CITY.cell

      // 每个街区一块人行道台基，托住建筑并形成街道边界
      const slab = new THREE.Mesh(slabGeometry, sidewalkMaterial)
      slab.position.set(blockX, CITY.slabHeight / 2, blockZ)
      slab.receiveShadow = true
      scene.add(slab)

      // 随机留出少量空地，放置低矮的变电箱与霓虹灯柱
      if (random() < 0.18) {
        const kiosk = new THREE.Mesh(unitBoxGeometry, roofMaterial)
        kiosk.scale.set(2.4, 1.2, 1.7)
        kiosk.position.set(blockX + 1.2, CITY.slabHeight + 0.6, blockZ - 0.8)
        scene.add(kiosk)

        const kioskLight = new THREE.Mesh(
          unitBoxGeometry,
          new THREE.MeshBasicMaterial({ color: new THREE.Color(NEON.cyan).multiplyScalar(1.15) }),
        )
        kioskLight.scale.set(2.5, 0.1, 1.8)
        kioskLight.position.set(kiosk.position.x, CITY.slabHeight + 1.24, kiosk.position.z)
        scene.add(kioskLight)
        continue
      }

      const gridDistance = Math.hypot(gx, gz)
      const centerFactor = Math.max(0, 1 - gridDistance / 5.2)

      // 楼高：越靠近中心越高，并加入随机起伏
      const buildingHeight = 6 + random() * 9 + Math.pow(centerFactor, 1.5) * (22 + random() * 24)
      const footprintWidth = CITY.footprintMin + random() * (CITY.footprintMax - CITY.footprintMin)
      const footprintDepth = CITY.footprintMin + random() * (CITY.footprintMax - CITY.footprintMin)

      const group = new THREE.Group()
      // 立在台基顶面上
      group.position.set(blockX, CITY.slabHeight, blockZ)
      scene.add(group)

      const seed = gx * 73.17 + gz * 19.31 + 5.5

      // 裙楼：部分建筑在底部加一圈更宽的商住底座，形成退台层次
      const hasPodium = random() < 0.45
      const podiumHeight = hasPodium ? 2.4 + random() * 1.6 : 0
      if (hasPodium) {
        const podiumWidth = Math.min(footprintWidth + 1.2, 9.6)
        const podiumDepth = Math.min(footprintDepth + 1.2, 9.6)
        const podium = new THREE.Mesh(
          createFacadeGeometry(podiumWidth, podiumHeight, podiumDepth, seed + 13.1),
          facadeMaterial,
        )
        podium.castShadow = true
        group.add(podium)
      }

      // 主楼体
      const body = new THREE.Mesh(
        createFacadeGeometry(footprintWidth, buildingHeight, footprintDepth, seed),
        facadeMaterial,
      )
      body.position.y = podiumHeight
      body.castShadow = true
      group.add(body)

      // 屋顶高度（不含塔冠）与最高点
      const roofY = podiumHeight + buildingHeight
      let topY = roofY
      let crownWidth = 0
      let crownDepth = 0

      // 高楼加装收窄的塔冠，丰富顶部轮廓
      if (buildingHeight > 30 && random() < 0.7) {
        const crownHeight = buildingHeight * (0.16 + random() * 0.14)
        crownWidth = footprintWidth * 0.58
        crownDepth = footprintDepth * 0.58
        const crown = new THREE.Mesh(
          createFacadeGeometry(crownWidth, crownHeight, crownDepth, seed + 31.7),
          facadeMaterial,
        )
        crown.position.y = roofY
        crown.castShadow = true
        topY += crownHeight
        group.add(crown)
      }

      // 每栋楼一组霓虹灯带材质（同栋楼的灯带同步闪烁）
      const accentColor = NEON_PALETTE[Math.floor(random() * NEON_PALETTE.length)]
      const accentMaterial = new THREE.MeshBasicMaterial({
        color: new THREE.Color(accentColor).multiplyScalar(1.45),
      })
      const flickerSpeed = 0.8 + random() * 2.0
      const flickerPhase = random() * Math.PI * 2
      flickerMaterials.push({
        material: accentMaterial,
        baseColor: accentMaterial.color.clone(),
        speed: flickerSpeed,
        phase: flickerPhase,
        min: 0.45,
      })

      // 楼顶灯带框（略大于楼体截面；上表面略低于屋顶，只露出一圈发光边檐）
      const roofBand = new THREE.Mesh(
        new THREE.BoxGeometry(footprintWidth + 0.24, 0.16, footprintDepth + 0.24),
        accentMaterial,
      )
      roofBand.position.y = roofY - 0.1
      group.add(roofBand)

      // 高层建筑腰部的第二道灯带
      if (buildingHeight > 22) {
        const waistBand = new THREE.Mesh(
          new THREE.BoxGeometry(footprintWidth + 0.2, 0.14, footprintDepth + 0.2),
          accentMaterial,
        )
        waistBand.position.y = podiumHeight + buildingHeight * (0.35 + random() * 0.35)
        group.add(waistBand)
      }

      // 竖直霓虹灯带：贴在随机一个墙角
      const stripHeight = buildingHeight * (0.5 + random() * 0.38)
      const strip = new THREE.Mesh(stripGeometry, accentMaterial)
      const cornerX = random() < 0.5 ? -1 : 1
      const cornerZ = random() < 0.5 ? -1 : 1
      strip.position.set(
        cornerX * (footprintWidth / 2 + 0.02),
        podiumHeight + stripHeight / 2 + 0.1,
        cornerZ * (footprintDepth / 2 + 0.02),
      )
      strip.scale.y = stripHeight
      group.add(strip)

      // 高楼楼顶天线 + 闪烁的航空障碍灯
      if (buildingHeight > 26) {
        const antennaHeight = 2.4 + random() * 3.6
        const antenna = new THREE.Mesh(stripGeometry, accentMaterial)
        antenna.scale.set(0.6, antennaHeight, 0.6)
        antenna.position.set(0, topY + antennaHeight / 2, 0)
        group.add(antenna)

        const beaconColor = accentColor === NEON.magenta ? NEON.cyan : NEON.magenta
        const beaconMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(beaconColor).multiplyScalar(1.8) })
        flickerMaterials.push({
          material: beaconMaterial,
          baseColor: beaconMaterial.color.clone(),
          speed: 2.8 + random() * 1.6,
          phase: random() * Math.PI * 2,
          min: 0.08,
        })
        const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.16, 10, 10), beaconMaterial)
        beacon.position.set(0, topY + antennaHeight + 0.1, 0)
        group.add(beacon)
      }

      // 屋顶设备箱（空调机组 / 水箱），让俯视时的屋顶不再空旷
      const unitCount = random() < 0.45 ? 1 : 2 + Math.floor(random() * 2)
      for (let unitIndex = 0; unitIndex < unitCount; unitIndex += 1) {
        const unitWidth = 1.0 + random() * 1.2
        const unitHeight = 0.6 + random() * 0.9
        const unitDepth = 1.0 + random() * 1.2
        const sideX = random() < 0.5 ? -1 : 1
        const sideZ = random() < 0.5 ? -1 : 1
        // 有塔冠时把设备放在靠近屋顶边缘的位置，避开塔冠
        const pullX = crownWidth > 0 ? 0.6 : 1.5
        const pullZ = crownDepth > 0 ? 0.6 : 1.5
        const unitX = sideX * (footprintWidth / 2 - 0.75 - random() * pullX)
        const unitZ = sideZ * (footprintDepth / 2 - 0.75 - random() * pullZ)

        const unit = new THREE.Mesh(unitBoxGeometry, roofMaterial)
        unit.scale.set(unitWidth, unitHeight, unitDepth)
        unit.position.set(unitX, roofY + unitHeight / 2, unitZ)
        group.add(unit)

        // 部分设备顶部带一条小霓虹指示灯
        if (random() < 0.35) {
          const unitLight = new THREE.Mesh(unitBoxGeometry, accentMaterial)
          unitLight.scale.set(unitWidth + 0.08, 0.1, unitDepth * 0.25)
          unitLight.position.set(unitX, roofY + unitHeight + 0.02, unitZ)
          group.add(unitLight)
        }
      }

      // 停机坪（低矮且无塔冠的楼顶）
      if (crownWidth === 0 && buildingHeight <= 26 && random() < 0.16) {
        const pad = new THREE.Mesh(new THREE.CylinderGeometry(1.9, 1.9, 0.08, 28), roofMaterial)
        pad.position.set(0, roofY + 0.04, 0)
        group.add(pad)

        const padRing = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.07, 8, 40), accentMaterial)
        padRing.rotation.x = Math.PI / 2
        padRing.position.set(0, roofY + 0.1, 0)
        group.add(padRing)
      }

      // 屋顶霓虹广告牌：朝向随机一侧，带背板与两根支架
      if (buildingHeight > 20 && crownWidth === 0 && random() < 0.42) {
        const side = Math.floor(random() * 4)
        const alongX = side < 2 ? footprintDepth : footprintWidth
        const panelWidth = Math.min(4.0 + random() * 1.8, alongX - 1.2)
        const panelHeight = 1.7 + random() * 0.8
        const panelCenterY = roofY + 1.0 + panelHeight / 2

        const billboard = new THREE.Group()
        if (side === 0) {
          billboard.position.set(footprintWidth / 2 - 0.25, panelCenterY, (random() - 0.5) * Math.max(0, alongX - panelWidth - 0.9))
          billboard.rotation.y = Math.PI / 2
        } else if (side === 1) {
          billboard.position.set(-footprintWidth / 2 + 0.25, panelCenterY, (random() - 0.5) * Math.max(0, alongX - panelWidth - 0.9))
          billboard.rotation.y = -Math.PI / 2
        } else if (side === 2) {
          billboard.position.set((random() - 0.5) * Math.max(0, alongX - panelWidth - 0.9), panelCenterY, footprintDepth / 2 - 0.25)
          billboard.rotation.y = 0
        } else {
          billboard.position.set((random() - 0.5) * Math.max(0, alongX - panelWidth - 0.9), panelCenterY, -footprintDepth / 2 + 0.25)
          billboard.rotation.y = Math.PI
        }

        // 发光牌面
        const panel = new THREE.Mesh(
          createBillboardGeometry(panelWidth, panelHeight, seed + 57.3 * (side + 1)),
          billboardMaterial,
        )
        panel.position.z = 0.07
        billboard.add(panel)

        // 背板
        const frame = new THREE.Mesh(unitBoxGeometry, roofMaterial)
        frame.scale.set(panelWidth + 0.25, panelHeight + 0.25, 0.18)
        frame.position.z = -0.05
        billboard.add(frame)

        // 两根支架
        for (const legSign of [-1, 1]) {
          const leg = new THREE.Mesh(unitBoxGeometry, roofMaterial)
          leg.scale.set(0.16, 1.05, 0.16)
          leg.position.set(legSign * (panelWidth / 2 - 0.5), -(panelHeight / 2 + 0.52), -0.05)
          billboard.add(leg)
        }

        group.add(billboard)
      }

      // 建筑轻微上下浮动（台基以上的整栋楼）
      bobbers.push({
        object: group,
        baseY: CITY.slabHeight,
        phase: random() * Math.PI * 2,
        speed: 0.35 + random() * 0.3,
        amplitude: 0.14,
      })
    }
  }

  /* ---------- 远景天际线：城市外围的大楼剪影，让城市向地平线延伸 ---------- */
  const skylineRandom = createRandom(8801)
  for (let i = 0; i < 46; i += 1) {
    const angle = (i / 46) * Math.PI * 2 + skylineRandom() * 0.12
    const radius = 104 + skylineRandom() * 44
    const towerWidth = 8 + skylineRandom() * 6
    const towerDepth = 8 + skylineRandom() * 6
    // 每隔几栋安排一座更高的地标塔楼
    const towerHeight = 12 + skylineRandom() * 24 + (i % 9 === 0 ? 20 : 0)
    const tower = new THREE.Mesh(
      createFacadeGeometry(towerWidth, towerHeight, towerDepth, i * 7.91 + 3.3),
      facadeMaterial,
    )
    tower.position.set(Math.cos(angle) * radius, 0, Math.sin(angle) * radius)
    tower.rotation.y = skylineRandom() * Math.PI
    scene.add(tower)
  }

  /* ---------- 悬浮平台 ---------- */
  // 平台悬浮在道路交叉口上方（坐标均为 8 + 16k），避免与楼体穿插
  const platformConfigs = [
    { x: 24, z: -8, y: 33, scale: 5.2, color: NEON.cyan, light: true },
    { x: -24, z: -24, y: 26, scale: 4.4, color: NEON.magenta, light: true },
    { x: 24, z: 24, y: 42, scale: 5.8, color: NEON.blue, light: false },
    { x: -40, z: 8, y: 30, scale: 4.8, color: NEON.rose, light: true },
    { x: 40, z: 40, y: 24, scale: 4.2, color: NEON.violet, light: false },
    { x: -8, z: 56, y: 36, scale: 5.4, color: NEON.cyan, light: false },
    { x: 56, z: -24, y: 28, scale: 4.6, color: NEON.magenta, light: true },
  ]

  const deckGeometry = new THREE.CylinderGeometry(1, 0.8, 0.72, 40)
  const deckRingGeometry = new THREE.TorusGeometry(1.03, 0.045, 10, 72)

  platformConfigs.forEach((config, index) => {
    const group = new THREE.Group()
    group.position.set(config.x, config.y, config.z)
    scene.add(group)

    // 平台甲板
    const deck = new THREE.Mesh(deckGeometry, metalMaterial)
    deck.scale.set(config.scale, 1, config.scale)
    deck.castShadow = true
    group.add(deck)

    // 平台底部的霓虹光环
    const ringMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(config.color).multiplyScalar(1.5) })
    flickerMaterials.push({
      material: ringMaterial,
      baseColor: ringMaterial.color.clone(),
      speed: 1.2 + index * 0.25,
      phase: index * 1.9,
      min: 0.55,
    })

    const ring = new THREE.Mesh(deckRingGeometry, ringMaterial)
    ring.rotation.x = Math.PI / 2
    ring.scale.setScalar(config.scale)
    ring.position.y = -0.34
    group.add(ring)

    // 甲板上的小型控制舱与灯带
    const cabin = new THREE.Mesh(new THREE.BoxGeometry(1.6, 1.1, 1.6), metalMaterial)
    cabin.position.set(config.scale * 0.22, 0.9, -config.scale * 0.18)
    group.add(cabin)

    const cabinLight = new THREE.Mesh(new THREE.BoxGeometry(1.72, 0.14, 1.72), ringMaterial)
    cabinLight.position.set(cabin.position.x, 1.52, cabin.position.z)
    group.add(cabinLight)

    // 天线与闪烁的航标灯
    const antenna = new THREE.Mesh(stripGeometry, metalMaterial)
    antenna.scale.set(0.5, 2.6, 0.5)
    antenna.position.set(-config.scale * 0.28, 1.85, config.scale * 0.24)
    group.add(antenna)

    const beaconMaterial = new THREE.MeshBasicMaterial({
      color: new THREE.Color(index % 2 === 0 ? NEON.rose : NEON.cyan).multiplyScalar(1.7),
    })
    flickerMaterials.push({
      material: beaconMaterial,
      baseColor: beaconMaterial.color.clone(),
      speed: 3.2 + index * 0.6,
      phase: index * 2.7,
      min: 0.08,
    })
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.17, 10, 10), beaconMaterial)
    beacon.position.set(antenna.position.x, 3.3, antenna.position.z)
    group.add(beacon)

    // 部分平台底部挂载点光源，照亮下方街道
    if (config.light) {
      const light = new THREE.PointLight(config.color, 950, 60, 2)
      light.position.set(0, -2.4, 0)
      group.add(light)
      flickerLights.push({
        light,
        baseIntensity: 950,
        speed: 1.6 + index * 0.4,
        phase: index * 1.3,
      })
    }

    platforms.push({
      group,
      baseY: config.y,
      phase: index * 1.37,
      speed: 0.45 + index * 0.07,
      spin: (index % 2 === 0 ? 1 : -1) * (0.06 + index * 0.01),
    })
  })

  /* ---------- 街角路灯（InstancedMesh，一次绘制所有灯杆 / 灯头） ---------- */
  const streetLampPositions: THREE.Vector3[] = []
  for (let gx = -CITY.gridRadius; gx <= CITY.gridRadius; gx += 1) {
    for (let gz = -CITY.gridRadius; gz <= CITY.gridRadius; gz += 1) {
      if (Math.abs(gx) <= 1 && Math.abs(gz) <= 1) continue
      // 每个街区对角各一盏
      streetLampPositions.push(new THREE.Vector3(gx * CITY.cell - 4.85, CITY.slabHeight, gz * CITY.cell - 4.85))
      streetLampPositions.push(new THREE.Vector3(gx * CITY.cell + 4.85, CITY.slabHeight, gz * CITY.cell + 4.85))
    }
  }

  const poleGeometry = new THREE.CylinderGeometry(0.055, 0.08, 3.5, 6)
  poleGeometry.translate(0, 1.75, 0)
  const poleMaterial = new THREE.MeshStandardMaterial({ color: 0x1a2440, roughness: 0.6, metalness: 0.7 })
  const lampGeometry = new THREE.SphereGeometry(0.2, 8, 8)
  const lampMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xcfeaff).multiplyScalar(1.9) })

  const lampPoles = new THREE.InstancedMesh(poleGeometry, poleMaterial, streetLampPositions.length)
  const lampHeads = new THREE.InstancedMesh(lampGeometry, lampMaterial, streetLampPositions.length)
  const dummy = new THREE.Object3D()
  streetLampPositions.forEach((position, index) => {
    dummy.position.copy(position)
    dummy.rotation.set(0, 0, 0)
    dummy.scale.set(1, 1, 1)
    dummy.updateMatrix()
    lampPoles.setMatrixAt(index, dummy.matrix)

    dummy.position.y += 3.55
    dummy.updateMatrix()
    lampHeads.setMatrixAt(index, dummy.matrix)
  })
  lampPoles.instanceMatrix.needsUpdate = true
  lampHeads.instanceMatrix.needsUpdate = true
  scene.add(lampPoles)
  scene.add(lampHeads)

  /* ---------- 车流：地面车辆与空中飞行器 ---------- */
  const carBodyMaterial = new THREE.MeshStandardMaterial({ color: 0x0c1220, roughness: 0.35, metalness: 0.85 })
  const headlightMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(0xdff6ff).multiplyScalar(2.1) })
  const taillightMaterial = new THREE.MeshBasicMaterial({ color: new THREE.Color(NEON.rose).multiplyScalar(1.9) })
  const streakCyanMaterial = new THREE.MeshBasicMaterial({
    color: new THREE.Color(NEON.cyan).multiplyScalar(1.5),
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })
  const streakMagentaMaterial = new THREE.MeshBasicMaterial({
    color: new THREE.Color(NEON.magenta).multiplyScalar(1.5),
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  })

  const carBodyGeometry = new THREE.BoxGeometry(0.74, 0.34, 1.6)
  const carLightGeometry = new THREE.BoxGeometry(0.54, 0.11, 0.08)
  const streakGeometry = new THREE.BoxGeometry(0.14, 0.06, 2.8)

  /** 组装一辆车：车头朝局部坐标 +z 方向 */
  const buildCar = (withStreak: boolean, streakMaterial?: THREE.MeshBasicMaterial) => {
    const car = new THREE.Group()

    const body = new THREE.Mesh(carBodyGeometry, carBodyMaterial)
    car.add(body)

    const headlight = new THREE.Mesh(carLightGeometry, headlightMaterial)
    headlight.position.set(0, 0.02, 0.8)
    car.add(headlight)

    const taillight = new THREE.Mesh(carLightGeometry, taillightMaterial)
    taillight.position.set(0, 0.02, -0.8)
    car.add(taillight)

    if (withStreak && streakMaterial) {
      // 飞行器尾部的拖尾光带
      const streak = new THREE.Mesh(streakGeometry, streakMaterial)
      streak.position.set(0, 0, -2.2)
      car.add(streak)
    }
    return car
  }

  /** 根据行驶轴与方向设置车辆朝向 */
  const orientCar = (car: THREE.Group, axis: 'x' | 'z', direction: number) => {
    if (axis === 'x') {
      car.rotation.y = direction > 0 ? Math.PI / 2 : -Math.PI / 2
    } else {
      car.rotation.y = direction > 0 ? 0 : Math.PI
    }
  }

  // 地面车辆：沿道路中心线两侧车道行驶
  const roadLines = [-56, -40, -24, -8, 8, 24, 40, 56]
  const carRandom = createRandom(4411)
  for (let i = 0; i < 12; i += 1) {
    const axis = carRandom() < 0.5 ? 'x' : 'z'
    const line = roadLines[Math.floor(carRandom() * roadLines.length)]
    const direction = carRandom() < 0.5 ? 1 : -1
    const laneOffset = (carRandom() < 0.5 ? -1 : 1) * 1.05

    const car = buildCar(false)
    orientCar(car, axis, direction)
    if (axis === 'x') {
      car.position.set((carRandom() - 0.5) * 120, 0.24, line + laneOffset)
    } else {
      car.position.set(line + laneOffset, 0.24, (carRandom() - 0.5) * 120)
    }
    scene.add(car)
    groundCars.push({
      object: car,
      axis,
      direction,
      speed: 5.5 + carRandom() * 5,
      bound: 64,
    })
  }

  // 空中飞行器：沿直线航道缓慢穿过城市上空，尾部拖着长光带
  const flyingRandom = createRandom(9922)
  for (let i = 0; i < 7; i += 1) {
    const axis = flyingRandom() < 0.5 ? 'x' : 'z'
    const direction = flyingRandom() < 0.5 ? 1 : -1
    const lane = (flyingRandom() - 0.5) * 120
    const altitude = 26 + flyingRandom() * 30

    const flyer = buildCar(true, i % 2 === 0 ? streakCyanMaterial : streakMagentaMaterial)
    flyer.scale.setScalar(0.9)
    orientCar(flyer, axis, direction)
    if (axis === 'x') {
      flyer.position.set((flyingRandom() - 0.5) * 180, altitude, lane)
    } else {
      flyer.position.set(lane, altitude, (flyingRandom() - 0.5) * 180)
    }
    scene.add(flyer)
    flyingCars.push({
      object: flyer,
      axis,
      direction,
      speed: 11 + flyingRandom() * 9,
      bound: 112,
    })
  }

  /* ---------- 交互：拖拽旋转 + 滚轮缩放 ---------- */
  let isDragging = false
  let activePointerId: number | null = null
  let lastPointerX = 0
  let lastPointerY = 0

  const onPointerDown = (event: PointerEvent) => {
    if (activePointerId !== null) return
    activePointerId = event.pointerId
    isDragging = true
    lastPointerX = event.clientX
    lastPointerY = event.clientY
    canvas.setPointerCapture(event.pointerId)
    canvas.style.cursor = 'grabbing'
  }

  const onPointerMove = (event: PointerEvent) => {
    if (!isDragging || event.pointerId !== activePointerId) return
    const deltaX = event.clientX - lastPointerX
    const deltaY = event.clientY - lastPointerY
    lastPointerX = event.clientX
    lastPointerY = event.clientY

    // 水平拖拽绕 Y 轴旋转，垂直拖拽调整俯仰角
    orbit.targetYaw -= deltaX * 0.0052
    orbit.targetElevation = clamp(orbit.targetElevation + deltaY * 0.004, 0.08, 1.2)
  }

  const onPointerEnd = (event: PointerEvent) => {
    if (event.pointerId !== activePointerId) return
    isDragging = false
    activePointerId = null
    if (canvas.hasPointerCapture(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId)
    }
    canvas.style.cursor = 'grab'
  }

  const onWheel = (event: WheelEvent) => {
    event.preventDefault()
    // 滚轮缩放：改变相机到场景中心的距离
    orbit.targetRadius = clamp(orbit.targetRadius * (1 + event.deltaY * 0.0011), 52, 300)
  }

  const onContextMenu = (event: Event) => event.preventDefault()

  canvas.addEventListener('pointerdown', onPointerDown)
  canvas.addEventListener('pointermove', onPointerMove)
  canvas.addEventListener('pointerup', onPointerEnd)
  canvas.addEventListener('pointercancel', onPointerEnd)
  canvas.addEventListener('wheel', onWheel, { passive: false })
  canvas.addEventListener('contextmenu', onContextMenu)

  /* ---------- 自适应尺寸 ---------- */
  const resize = () => {
    const nextWidth = container.clientWidth
    const nextHeight = container.clientHeight
    if (nextWidth === 0 || nextHeight === 0) return
    renderer.setSize(nextWidth, nextHeight, false)
    composer.setSize(nextWidth, nextHeight)
    camera.aspect = nextWidth / nextHeight
    camera.updateProjectionMatrix()
  }
  const resizeObserver = new ResizeObserver(resize)
  resizeObserver.observe(container)

  /* ---------- 动画主循环 ---------- */
  let rafId = 0
  let previousTime = performance.now()
  let elapsed = 0

  /** 更新一组直线行驶车辆的位置，到达边界后从另一端循环进入 */
  const updateCars = (cars: MovingCar[], delta: number) => {
    for (const car of cars) {
      const position = car.object.position
      if (car.axis === 'x') {
        position.x += car.direction * car.speed * delta
        if (position.x > car.bound) position.x = -car.bound
        else if (position.x < -car.bound) position.x = car.bound
      } else {
        position.z += car.direction * car.speed * delta
        if (position.z > car.bound) position.z = -car.bound
        else if (position.z < -car.bound) position.z = car.bound
      }
    }
  }

  const animate = () => {
    rafId = requestAnimationFrame(animate)

    const now = performance.now()
    const delta = Math.min((now - previousTime) / 1000, 0.05)
    previousTime = now
    elapsed += delta

    // 1. 相机轨道：未拖拽时缓慢自转，所有参数做阻尼平滑
    if (!isDragging) orbit.targetYaw += delta * 0.032
    const smoothing = 1 - Math.exp(-delta * 7)
    orbit.yaw += (orbit.targetYaw - orbit.yaw) * smoothing
    orbit.elevation += (orbit.targetElevation - orbit.elevation) * smoothing
    orbit.radius += (orbit.targetRadius - orbit.radius) * smoothing

    const cosElevation = Math.cos(orbit.elevation)
    camera.position.set(
      orbit.target.x + orbit.radius * cosElevation * Math.sin(orbit.yaw),
      orbit.target.y + orbit.radius * Math.sin(orbit.elevation),
      orbit.target.z + orbit.radius * cosElevation * Math.cos(orbit.yaw),
    )
    camera.lookAt(orbit.target)

    // 2. 更新着色器时间
    for (const uniform of timeUniforms) uniform.value = elapsed

    // 3. 霓虹灯带呼吸 / 闪烁
    for (const item of flickerMaterials) {
      const breathe = 0.82 + 0.18 * Math.sin(elapsed * item.speed + item.phase)
      const blink = Math.sin(elapsed * item.speed * 2.63 + item.phase * 3.7) > 0.94 ? item.min : 1
      item.material.color.copy(item.baseColor).multiplyScalar(breathe * blink)
    }

    // 4. 点光源亮度轻微波动
    for (const item of flickerLights) {
      const wave = 0.86 + 0.14 * Math.sin(elapsed * item.speed + item.phase)
      const dip = Math.sin(elapsed * item.speed * 4.1 + item.phase * 2.3) > 0.92 ? 0.72 : 1
      item.light.intensity = item.baseIntensity * wave * dip
    }

    // 5. 建筑 / 平台 / 全息环上下浮动
    for (const item of bobbers) {
      item.object.position.y = item.baseY + Math.sin(elapsed * item.speed + item.phase) * item.amplitude
    }

    // 6. 全息环自转
    for (const item of spinners) {
      item.object.rotation.y += item.speed * delta
    }

    // 7. 悬浮平台：轻微浮动、轻微摇摆与缓慢自转
    for (const platform of platforms) {
      platform.group.position.y = platform.baseY + Math.sin(elapsed * platform.speed + platform.phase) * 1.5
      platform.group.rotation.y += platform.spin * delta
      platform.group.rotation.z = Math.sin(elapsed * platform.speed * 0.7 + platform.phase) * 0.035
    }

    // 8. 地面车辆与空中飞行器
    updateCars(groundCars, delta)
    updateCars(flyingCars, delta)

    composer.render()
  }

  animate()

  /* ---------- 清理：组件卸载时释放所有 GPU 资源 ---------- */
  return () => {
    cancelAnimationFrame(rafId)
    resizeObserver.disconnect()

    canvas.removeEventListener('pointerdown', onPointerDown)
    canvas.removeEventListener('pointermove', onPointerMove)
    canvas.removeEventListener('pointerup', onPointerEnd)
    canvas.removeEventListener('pointercancel', onPointerEnd)
    canvas.removeEventListener('wheel', onWheel)
    canvas.removeEventListener('contextmenu', onContextMenu)

    // 释放场景中所有几何体与材质（共享资源重复 dispose 是安全的）
    scene.traverse((object) => {
      const mesh = object as THREE.Mesh
      if (mesh.geometry) mesh.geometry.dispose()
      if (mesh.material) {
        const materials = Array.isArray(mesh.material) ? mesh.material : [mesh.material]
        for (const material of materials) material.dispose()
      }
    })

    composer.dispose()
    bloomPass.dispose()
    renderer.dispose()
    if (canvas.parentElement === container) {
      container.removeChild(canvas)
    }
  }
}

/* ============================== React 页面组件 ============================== */

function CyberpunkPage() {
  const containerRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    // 初始化原生 Three.js 场景，返回清理函数
    return initCyberpunkScene(container)
  }, [])

  return (
    <div className="relative h-dvh w-full select-none overflow-hidden bg-[#03040c]">
      {/* Three.js 画布挂载容器 */}
      <div ref={containerRef} className="absolute inset-0" />

      {/* 页面文字浮层（不拦截鼠标事件，保证拖拽穿透到画布） */}
      <div className="pointer-events-none absolute inset-0 flex flex-col justify-between p-6 text-[#d8f8ff] sm:p-10">
        <div>
          <p className="text-[11px] tracking-[0.5em] text-[#ff2bd6]">NEON DISTRICT 2088</p>
          <h1 className="mt-2 text-2xl font-semibold tracking-[0.18em] sm:text-4xl">CYBERPUNK CITY</h1>
        </div>
        <p className="text-[11px] tracking-[0.32em] text-[#8fd8ff]/70">拖拽旋转 · 滚轮缩放</p>
      </div>
    </div>
  )
}

export default CyberpunkPage
