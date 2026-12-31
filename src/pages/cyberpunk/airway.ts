import * as T from 'three'
import { airspace } from './airspace'

export const horizon = 0x465c75

export function flightBoundary() {
  const { west, east, north, south, floor, ceiling, approach } = airspace
  const mesh = new T.Mesh(
    new T.BoxGeometry(east - west, ceiling - floor, south - north),
    new T.ShaderMaterial({
      uniforms: { pilot: { value: new T.Vector3() }, approach: { value: approach } },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: `varying vec3 world,face;
        void main(){vec4 p=modelMatrix*vec4(position,1.);world=p.xyz;face=normal;gl_Position=projectionMatrix*viewMatrix*p;}`,
      fragmentShader: `varying vec3 world,face;uniform vec3 pilot;uniform float approach;
        void main(){
          if(face.y<-.5)discard;
          vec3 delta=world-pilot;
          float nearEdge=1.-smoothstep(0.,approach,abs(dot(delta,face)));
          float local=1.-smoothstep(16.,60.,length(delta));
          if(nearEdge*local<.005)discard;
          vec2 uv=(abs(face.y)>.5?world.xz:vec2(abs(face.x)>.5?world.z:world.x,world.y))/8.;
          vec2 line=abs(fract(uv+.5)-.5)/max(fwidth(uv),vec2(.004));
          float grid=1.-smoothstep(.55,1.4,min(line.x,line.y));
          float marks=1.-smoothstep(1.2,3.3,max(line.x,line.y));
          vec3 tint=mix(vec3(.25,.84,.8),vec3(1.6,.68,.18),nearEdge);
          gl_FragColor=vec4(tint,nearEdge*local*(.025+.33*grid+.42*marks));
          #include <tonemapping_fragment>
          #include <colorspace_fragment>
        }`,
    }),
  )
  mesh.position.set((east + west) / 2, (ceiling + floor) / 2, (south + north) / 2)
  mesh.visible = false
  return {
    mesh,
    follow(p: T.Vector3 | undefined) {
      mesh.visible =
        !!p && Math.min(p.x - west, east - p.x, p.z - north, south - p.z, ceiling - p.y) < approach
      if (mesh.visible && p) mesh.material.uniforms.pilot.value.copy(p)
    },
  }
}

export function atmosphere() {
  const sky = new T.Mesh(
    new T.SphereGeometry(720, 32, 16),
    new T.ShaderMaterial({
      side: T.BackSide,
      depthWrite: false,
      uniforms: { mist: { value: new T.Color(horizon) }, zenith: { value: new T.Color(0x18273d) } },
      vertexShader: `varying vec3 dir;
      void main(){dir=position;vec4 p=projectionMatrix*viewMatrix*vec4(cameraPosition+position,1.);gl_Position=p.xyww;}`,
      fragmentShader: `varying vec3 dir;uniform vec3 mist,zenith;
      void main(){vec3 d=normalize(dir);
        float bank=sin(d.x*9.+d.z*4.)*.055+sin(d.z*19.-d.y*6.)*.025;
        vec3 air=mix(mist,zenith,smoothstep(-.02,.77,d.y+bank));
        float scatter=pow(max(0.,dot(d,normalize(vec3(.15,.16,-1.)))),15.);
        gl_FragColor=vec4(air+scatter*vec3(.08,.099,.11),1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  )
  sky.frustumCulled = false
  sky.renderOrder = -10
  return sky
}

export function airLane(points: number[][], color: number, clock: { value: number }, halfWidth: number) {
  const curve = new T.CatmullRomCurve3(points.map(([x, y, z]) => new T.Vector3(x, y, z)))
  const path = curve.getSpacedPoints(180),
    vertices: number[] = [],
    uv: number[] = [],
    indices: number[] = []
  const tangent = new T.Vector3()
  let distance = 0
  path.forEach((p, i) => {
    if (i) distance += p.distanceTo(path[i - 1])
    tangent.subVectors(path[Math.min(i + 1, path.length - 1)], path[Math.max(i - 1, 0)]).normalize()
    for (const side of [-1, 1]) {
      vertices.push(p.x - tangent.z * halfWidth * side, p.y, p.z + tangent.x * halfWidth * side)
      uv.push(side, distance)
    }
    const j = i * 2
    if (i) indices.push(j - 2, j - 1, j, j - 1, j + 1, j)
  })
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(vertices, 3))
  geometry.setAttribute('uv', new T.Float32BufferAttribute(uv, 2))
  geometry.setIndex(indices)
  return new T.Mesh(
    geometry,
    new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      blending: T.AdditiveBlending,
      uniforms: { clock, tint: { value: new T.Color(color) } },
      vertexShader: `varying vec2 lane;varying float depth;void main(){lane=uv;vec4 p=modelViewMatrix*vec4(position,1.);depth=-p.z;gl_Position=projectionMatrix*p;}`,
      fragmentShader: `uniform float clock;uniform vec3 tint;varying vec2 lane;varying float depth;
      void main(){float x=abs(lane.x);float edge=smoothstep(.946,.986,x);
        float p=abs(fract((lane.y+x*2.4-clock*3.)/11.)-.5)*11.;
        float arrow=(1.-smoothstep(.08,.26+fwidth(lane.y)*.4,p))*(1.-smoothstep(.62,.77,x));
        float pulse=.6+.4*sin(lane.y*.12-clock*2.4);
        float alpha=(edge*.7+arrow*.92+.012)*(1.-smoothstep(40.,240.,depth));
        gl_FragColor=vec4(tint*(1.4+pulse),alpha);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  )
}

export function beaconBeam(height: number, radius: number, color: number) {
  const beam = new T.Mesh(
    new T.ConeGeometry(radius, height, 32, 1, true),
    new T.ShaderMaterial({
      side: T.DoubleSide,
      transparent: true,
      blending: T.AdditiveBlending,
      depthWrite: false,
      uniforms: { tint: { value: new T.Color(color) } },
      vertexShader: `varying vec2 c;varying vec3 view,normalV;
      void main(){vec4 p=modelViewMatrix*vec4(position,1.);c=uv;view=-p.xyz;normalV=normalMatrix*normal;gl_Position=projectionMatrix*p;}`,
      fragmentShader: `uniform vec3 tint;varying vec2 c;varying vec3 view,normalV;
      void main(){float face=abs(dot(normalize(view),normalize(normalV)));
        float glow=pow(face,1.7)*smoothstep(0.,.85,c.y)*(1.-smoothstep(.96,1.,c.y));
        gl_FragColor=vec4(tint,glow*.17);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
    }),
  )
  beam.rotation.z = Math.PI
  return beam
}
