import * as T from 'three'
import { airspace } from './airspace'
import { neonSigns } from './neon'
import { districtAt } from './layout'
import { brands } from './campaigns'
import { skylineProfiles, skylineShell, advertMount } from './skyline-profiles'
import { buildRooftopAds, type RooftopAd } from './rooftop-ads'

export function buildSkyline(facade: T.ShaderMaterial, clock: { value: number }) {
  const group = new T.Group(),
    signs = neonSigns(clock),
    roofAds: RooftopAd[] = [],
    pose = new T.Object3D()
  const batches = skylineProfiles.map(() => ({
    matrices: [] as T.Matrix4[],
    elevations: [] as number[],
    tints: [] as number[],
    frames: [] as number[],
  }))
  const palette = [0x66b3a9, 0x9d8cc3, 0x639fc2, 0xc5957d].map((hex) => new T.Color(hex))
  const color = new T.Color()
  // Leave space for both the chase camera and the advertising structures outside all four corners.
  const setbacks = [42, 92, 150]
  for (const [ring, setback] of setbacks.entries()) {
    const west = airspace.west - setback,
      east = airspace.east + setback
    const north = airspace.north - setback,
      south = airspace.south + setback
    for (let side = 0; side < 4; side++) {
      const alongX = side % 2 === 0
      const count = Math.floor((alongX ? east - west : south - north) / 32)
      const yaw = (-side * Math.PI) / 2,
        nx = Math.sin(yaw),
        nz = Math.cos(yaw)
      for (let column = 0; column < count; column++) {
        const seed = column * 71 + side * 47 + ring * 113,
          t = (column + 0.5) / count
        const anchor = ring === 0 && column === Math.floor(count / 2)
        const x = (alongX ? T.MathUtils.lerp(west, east, t) : side === 1 ? east : west) - nx * (seed % 13)
        const z =
          (alongX ? (side === 0 ? north : south) : T.MathUtils.lerp(north, south, t)) - nz * (seed % 13)
        const width = anchor ? 33 : 13 + (seed % 17),
          depth = anchor ? 40 : 15 + (seed % 19)
        const height = anchor
          ? 194 + side * 9
          : Math.round(
              Math.min(53 + (seed % 167), Math.min(width, depth) * (5.9 + (seed % 4) * 0.43)) / 3.6,
            ) * 3.6
        pose.position.set(x, height / 2, z)
        pose.rotation.y = yaw
        pose.scale.set(width, height, depth)
        pose.updateMatrix()
        const family = anchor
          ? [4, 0, 3, 1][side]
          : (column + Math.floor(column / 5) * 2 + side * 3 + ring) % skylineProfiles.length
        const batch = batches[family]
        batch.matrices.push(pose.matrix.clone())
        batch.elevations.push(seed % 81, family)
        const brand = (Math.floor(column / 3) + side + ring) % brands.length
        const wrap = anchor || ((column + side * 4 + ring * 7) % 17 === 8 && height > 90)
        batch.frames.push(x, z, height, wrap ? brand + 1 : (column + side) % 3 === 0 ? -(brand + 1) : 0)
        color
          .copy(palette[districtAt(x, z)])
          .lerp(palette[(Math.floor(column / 2) + side + ring) % palette.length], 0.43)
        batch.tints.push(color.r, color.g, color.b)

        if (!anchor && (height < 100 || (column + ring + side) % 2 !== 0)) continue
        let rooftop = wrap || column % 3 !== 0
        let mount = advertMount(skylineProfiles[family], rooftop, width, height, depth, anchor)
        if (rooftop && mount.scale < 1) {
          if (wrap) continue
          // A needle or a narrow blade has room for a large advert on its shaft instead.
          rooftop = false
          mount = advertMount(skylineProfiles[family], false, width, height, depth, anchor)
        }
        const adX = x + nz * mount.x + nx * mount.z,
          adZ = z - nx * mount.x + nz * mount.z
        if (rooftop) {
          roofAds.push({
            x: adX,
            y: mount.y,
            z: adZ,
            yaw,
            width: mount.scale * 8.5,
            // Anchor towers and a scattered subset of tall rooftops stack their square ad into the sky.
            sky: anchor || (column * 5 + side * 3 + ring * 7) % 6 === 0,
          })
        } else {
          signs.place(brand, true, adX, mount.y, adZ, yaw, mount.scale)
        }
      }
    }
  }
  const material = facade.clone()
  material.defines.SKYLINE_TINT = 1
  material.uniforms = facade.uniforms
  batches.forEach(({ matrices, elevations, tints, frames }, i) => {
    const profile = skylineProfiles[i],
      shell = skylineShell(profile)
    shell.setAttribute('elevation', new T.InstancedBufferAttribute(new Float32Array(elevations), 2))
    shell.setAttribute('claddingTint', new T.InstancedBufferAttribute(new Float32Array(tints), 3))
    shell.setAttribute('mediaFrame', new T.InstancedBufferAttribute(new Float32Array(frames), 4))
    const mesh = new T.InstancedMesh(shell, material, matrices.length)
    mesh.name = 'skyline-' + profile.name
    matrices.forEach((m, index) => mesh.setMatrixAt(index, m))
    mesh.computeBoundingSphere()
    group.add(mesh)
  })
  const ads = new T.Group()
  ads.name = 'skyline-advertisements'
  signs.mount(ads)
  group.add(ads)
  group.add(buildRooftopAds(roofAds, clock))
  return group
}
