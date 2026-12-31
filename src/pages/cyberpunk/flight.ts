import * as T from 'three'
import { airspace } from './airspace'
import {
  avenues,
  sites,
  solids,
  spawn,
  streets,
  roofKitScale,
  towerRoof,
  type Site,
  type Position,
} from './layout'

const box = (left: number, right: number, bottom: number, top: number, near: number, far: number) =>
  new T.Box3(new T.Vector3(left, bottom, near), new T.Vector3(right, top, far))
const cityBlocks = solids.map((s) => box(s.left, s.right, s.base, s.top, s.near, s.far))
// 地标屋顶的天线与展馆高出主楼，单独参与避碰。
for (const [i, s] of sites.entries()) {
  const roof = towerRoof(s)
  if (s.kit) {
    const scale = roofKitScale(s),
      r = 6.5 * scale
    cityBlocks.push(
      box(
        roof.x - r,
        roof.x + r,
        s.h,
        s.h + 0.71 + (s.kit === 'relay' ? 20.4 : 14) * scale,
        roof.z - r,
        roof.z + r,
      ),
    )
  } else {
    cityBlocks.push(
      box(
        roof.x - roof.w * 0.31,
        roof.x + roof.w * 0.31,
        s.h,
        s.h + 2.4,
        roof.z - roof.d * 0.31,
        roof.z + roof.d * 0.31,
      ),
    )
    if (i % 3 !== 0) {
      const z = roof.z - roof.d * 0.61 * 0.32
      cityBlocks.push(box(roof.x - 0.2, roof.x + 0.2, s.h, s.h + 5.4 + s.h * 0.047, z - 0.2, z + 0.2))
    }
  }
}
const hangarExhibit = [box(-4.1, 4.1, 0, 10, -11.3, -3.7)]
const hullClearance = new T.Vector3(3.6, 2.1, 3.6)
const padded = (blocks: T.Box3[]) => blocks.map((b) => b.clone().expandByVector(hullClearance))
const cityHullBlocks = padded(cityBlocks),
  hangarHullBlocks = padded(hangarExhibit)
export const hangar = box(-20, 20, 0, 22, -26, 26)
const cityFlightLimits = box(
  airspace.west,
  airspace.east,
  airspace.floor,
  airspace.ceiling,
  airspace.north,
  airspace.south,
)
const hangarFlightLimits = hangar.clone().expandByVector(hullClearance.clone().negate())
const up = new T.Vector3(0, 1, 0)
const nearest = (lines: number[], value: number) =>
  lines.reduce((best, n) => (Math.abs(n - value) < Math.abs(best - value) ? n : best))

export class Flight {
  private velocity = new T.Vector3()
  private desired = new T.Vector3()
  private aim = new T.Vector3()
  private direction = new T.Vector3()
  private boom = new T.Ray()
  private hit = new T.Vector3()
  private keys = new Set<string>()
  private abort = new AbortController()
  private drag: { x: number; y: number; distance: number } | null = null
  private yaw = -0.09
  private steer = this.yaw
  private pitch = 0
  private sample = 0
  private active = true
  private inside = false
  sensitivity = 1
  private canvas: HTMLCanvasElement
  private camera: T.PerspectiveCamera
  private ship: T.Group
  private onMove: (position: Position) => void
  constructor(
    canvas: HTMLCanvasElement,
    camera: T.PerspectiveCamera,
    ship: T.Group,
    onMove: (position: Position) => void,
  ) {
    this.canvas = canvas
    this.camera = camera
    this.ship = ship
    this.onMove = onMove
    ship.position.set(spawn.x, spawn.y, spawn.z)
    ship.rotation.order = 'YXZ'
    ship.rotation.y = this.yaw
    const options = { signal: this.abort.signal }
    canvas.tabIndex = 0
    canvas.setAttribute('aria-label', 'NEON CITY 飞船驾驶，WASD 平移，空格上升，C 下降，Shift 加速')
    const codes = [
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
      'ArrowLeft',
      'ArrowRight',
      'ArrowUp',
      'ArrowDown',
      'Space',
      'KeyC',
      'ShiftLeft',
      'ShiftRight',
    ]
    const key = (e: KeyboardEvent) => {
      if (
        !this.active ||
        !codes.includes(e.code) ||
        (e.target instanceof HTMLElement && e.target.closest('input,textarea,button,a,select'))
      )
        return
      e.preventDefault()
      this.press(e.code, e.type === 'keydown')
    }
    window.addEventListener('keydown', key, options)
    window.addEventListener('keyup', (e) => this.press(e.code, false), options)
    const clear = () => {
      this.keys.clear()
      this.velocity.set(0, 0, 0)
      this.drag = null
    }
    window.addEventListener('blur', clear, options)
    document.addEventListener('visibilitychange', clear, options)
    document.addEventListener('pointerlockchange', clear, options)
    canvas.addEventListener(
      'pointerdown',
      (e) => {
        if (!this.active || e.button !== 0) return
        canvas.focus()
        this.drag = { x: e.clientX, y: e.clientY, distance: 0 }
        if (document.pointerLockElement !== canvas) {
          canvas.setPointerCapture(e.pointerId)
        }
      },
      options,
    )
    canvas.addEventListener(
      'pointermove',
      (e) => {
        if (!this.active) return
        const locked = document.pointerLockElement === canvas
        if (!locked && !this.drag) return
        const dx = locked ? e.movementX : e.clientX - this.drag!.x,
          dy = locked ? e.movementY : e.clientY - this.drag!.y
        this.steer -= dx * 0.0024 * this.sensitivity
        this.pitch = T.MathUtils.clamp(this.pitch - dy * 0.0024 * this.sensitivity, -0.8, 0.8)
        if (this.drag) {
          this.drag.x = e.clientX
          this.drag.y = e.clientY
          this.drag.distance += Math.abs(dx) + Math.abs(dy)
        }
      },
      options,
    )
    canvas.addEventListener(
      'pointerup',
      (e) => {
        if (!this.active || !this.drag) return
        const click = this.drag.distance < 6
        this.drag = null
        if (click && e.pointerType === 'mouse') this.lock()
      },
      options,
    )
    canvas.addEventListener(
      'pointercancel',
      () => {
        this.drag = null
      },
      options,
    )
    this.updateCamera()
  }
  lock() {
    this.canvas.focus()
    if (this.active && document.pointerLockElement !== this.canvas)
      this.canvas.requestPointerLock?.()?.catch(() => {})
  }
  press(code: string, down: boolean) {
    if (!down) {
      this.keys.delete(code)
      return
    }
    if (!this.active) return
    this.keys.add(code)
  }
  enable(value: boolean) {
    this.active = value
    if (!value) {
      this.keys.clear()
      this.velocity.set(0, 0, 0)
      this.drag = null
      if (document.pointerLockElement === this.canvas) document.exitPointerLock()
    }
  }
  go(site: Site, inside = false) {
    this.inside = inside
    const p = this.ship.position
    if (inside) {
      p.set(0, 5, 8)
      this.steer = 0
    } else {
      p.set(nearest(streets, site.x), Math.min(35, site.h * 0.42), nearest(avenues, site.z))
      this.steer = Math.atan2(p.x - site.x, p.z - site.z)
    }
    this.yaw = this.steer
    this.pitch = 0
    this.ship.rotation.set(0, this.yaw, 0, 'YXZ')
    this.velocity.set(0, 0, 0)
    this.keys.clear()
    this.updateCamera()
    this.publish()
  }
  get position() {
    return this.ship.position
  }
  private move(dt: number, cruiseSpeed: number) {
    const p = this.ship.position,
      blocks = this.inside ? hangarHullBlocks : cityHullBlocks
    const limits = this.inside ? hangarFlightLimits : cityFlightLimits
    // Substeps keep boost movement shorter than the thinnest collision volume.
    for (const axis of ['x', 'z', 'y'] as const) {
      const last = p[axis]
      const v = this.velocity[axis]
      if (!this.inside && v !== 0) {
        // Brake only the component towards the approached face. Sliding along it and turning back stay responsive.
        const remaining = v > 0 ? limits.max[axis] - last : last - limits.min[axis]
        const buffer = axis === 'y' && v < 0 ? airspace.groundApproach : airspace.approach
        if (remaining < buffer)
          this.velocity[axis] =
            Math.sign(v) * Math.min(Math.abs(v), cruiseSpeed * Math.sqrt(Math.max(0, remaining) / buffer))
      }
      const next = last + this.velocity[axis] * dt
      p[axis] = T.MathUtils.clamp(next, limits.min[axis], limits.max[axis])
      if (next !== p[axis]) this.velocity[axis] = 0
      if (blocks.some((b) => b.containsPoint(p))) {
        p[axis] = last
        this.velocity[axis] = 0
      }
    }
  }
  private clearance(direction: T.Vector3, requested: number) {
    const origin = this.ship.position
    this.boom.set(origin, direction)
    let length = requested
    for (const b of this.inside ? hangarExhibit : cityBlocks) {
      if (this.boom.intersectBox(b, this.hit)) length = Math.min(length, origin.distanceTo(this.hit) - 0.42)
    }
    if (this.inside && this.boom.intersectBox(hangar, this.hit))
      length = Math.min(length, origin.distanceTo(this.hit) - 0.45)
    if (direction.y < 0) length = Math.min(length, (origin.y - 0.5) / -direction.y)
    return Math.max(0.1, length)
  }
  private updateCamera() {
    const p = this.ship.position
    const distance = (this.inside ? 9 : 13) * Math.max(1, 0.66 / this.camera.aspect)
    this.direction
      .set(
        Math.sin(this.yaw) * Math.cos(this.pitch),
        0.27 - Math.sin(this.pitch),
        Math.cos(this.yaw) * Math.cos(this.pitch),
      )
      .normalize()
    let length = this.clearance(this.direction, distance)
    // If a wall closes behind the tail, lift the chase camera instead of entering the hull.
    if (length < 6.4) {
      this.aim.copy(this.direction)
      this.aim.y += 1.45
      this.aim.normalize()
      const lifted = this.clearance(this.aim, distance)
      if (lifted > length) {
        length = lifted
        this.direction.copy(this.aim)
      }
      if (length < 6.4) {
        for (const side of [-1, 1]) {
          this.aim.set(Math.cos(this.yaw) * side, 0.32, -Math.sin(this.yaw) * side).normalize()
          const sideRoom = this.clearance(this.aim, distance)
          if (sideRoom > length) {
            length = sideRoom
            this.direction.copy(this.aim)
          }
        }
      }
    }
    this.camera.position.copy(p).addScaledVector(this.direction, length)
    this.aim.set(p.x - Math.sin(this.yaw) * 1.6, p.y + 1.2, p.z - Math.cos(this.yaw) * 1.6)
    this.camera.lookAt(this.aim)
    this.camera.updateMatrixWorld()
  }
  private publish() {
    const { x, y, z } = this.ship.position
    this.onMove({ x, y, z })
  }
  tick(delta: number) {
    if (!this.active) return
    const dt = Math.min(delta, 0.09),
      k = (code: string) => Number(this.keys.has(code))
    this.steer += (k('ArrowLeft') - k('ArrowRight')) * dt * 1.65
    const previousYaw = this.yaw
    this.yaw = T.MathUtils.damp(this.yaw, this.steer, 11, dt)
    const strafe = k('KeyD') - k('KeyA'),
      forward = k('KeyW') + k('ArrowUp') - k('KeyS') - k('ArrowDown')
    const rise = k('Space') - k('KeyC')
    const boost = k('ShiftLeft') || k('ShiftRight')
    const speed = this.inside ? (boost ? 9 : 6) : boost ? 46 : 24
    this.desired.set(strafe, rise, -forward).normalize().applyAxisAngle(up, this.yaw).multiplyScalar(speed)
    this.velocity.lerp(this.desired, 1 - Math.exp(-7 * dt))
    const steps = Math.max(1, Math.ceil(dt / 0.016))
    for (let i = 0; i < steps; i++) this.move(dt / steps, speed)
    const bank = T.MathUtils.clamp(
      -strafe * 0.16 + ((this.yaw - previousYaw) / Math.max(0.001, dt)) * 0.085,
      -0.29,
      0.29,
    )
    const r = this.ship.rotation
    r.y = this.yaw
    r.z = T.MathUtils.damp(r.z, bank, 5, dt)
    r.x = T.MathUtils.damp(r.x, this.pitch * 0.28 + this.velocity.y * 0.008 - forward * 0.038, 6, dt)
    this.updateCamera()
    this.sample += dt
    if (this.sample >= 0.12) {
      this.sample = 0
      this.publish()
    }
  }
  dispose() {
    this.abort.abort()
    if (document.pointerLockElement === this.canvas) document.exitPointerLock()
  }
}
