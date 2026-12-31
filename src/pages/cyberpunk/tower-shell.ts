import * as T from 'three'
import { facadeMedia } from './media-facade'

export type TowerForm = 'block' | 'octagon' | 'taper'

// A plan edge carries its cladding treatment: glazing, armoured panel, or recessed service bay.
type Edge = [number, number, number]
const elevations: Edge[][] = [
  [
    [-0.39, 0.5, 1],
    [-0.29, 0.5, 2],
    [-0.25, 0.482, 0],
    [0.23, 0.482, 2],
    [0.28, 0.5, 1],
    [0.39, 0.5, 1],
  ],
  [
    [-0.424, 0.5, 1],
    [-0.19, 0.5, 2],
    [-0.14, 0.478, 0],
    [0.12, 0.478, 2],
    [0.18, 0.49, 1],
    [0.39, 0.49, 1],
  ],
  [
    [-0.37, 0.5, 1],
    [-0.31, 0.5, 2],
    [-0.28, 0.484, 0],
    [0.28, 0.484, 2],
    [0.31, 0.5, 1],
    [0.37, 0.5, 0],
  ],
  [
    [-0.42, 0.5, 0],
    [-0.13, 0.5, 2],
    [-0.13, 0.47, 2],
    [0.06, 0.47, 2],
    [0.06, 0.5, 1],
    [0.23, 0.5, 0],
    [0.41, 0.5, 1],
  ],
]

/** Loft a load-bearing skin around an articulated plan, including maintenance recesses and a sloped shoulder. */
export function towerShell(style: number, form: TowerForm) {
  const round = form !== 'block'
  const plan: Edge[] = []
  for (let face = 0; face < 4; face++) {
    const outline = round ? elevations[2] : elevations[(style + (style === 3 ? face % 2 : 0)) % 4]
    for (const [u, v, finish] of outline) {
      const x = [u, v, -u, -v][face],
        z = [v, -u, -v, u][face]
      plan.push([x, z, finish])
    }
  }
  // Cross-sections are [height, footprint scale, finish override]. A negative override preserves the plan material.
  const rings: number[][] = [
    [0, 0.93, 1],
    [0.024, 1, 1],
  ]
  const breaks =
    style === 0 ? [0.31, 0.66] : style === 1 ? [0.21, 0.72] : style === 2 ? [0.28, 0.48, 0.68] : [0.39, 0.74]
  for (const t of breaks)
    rings.push(
      [t - 0.012, 1, -1],
      [t - 0.006, 0.988, 1],
      [t + 0.01, 0.988, 2],
      [t + 0.015, 0.988, style === 2 ? 3 : 2],
      [t + 0.02, 1, 1],
    )
  const cap = form === 'taper' ? 0.9 : 0.965
  rings.push([0.959, 1, -1], [0.979, cap, 1], [1, cap, 2])
  const positions: number[] = [],
    finishes: number[] = []
  const point = (edge: Edge, ring: number[]) => {
    const [y, scale] = ring
    const taper = form === 'taper' ? 1 - 0.22 * y : 1
    return [edge[0] * scale * taper, y - 0.5, edge[1] * scale * taper]
  }
  const triangle = (a: number[], b: number[], c: number[], finish: number) => {
    positions.push(...a, ...b, ...c)
    finishes.push(finish, finish, finish)
  }
  for (let j = 1; j < rings.length; j++) {
    const lo = rings[j - 1],
      hi = rings[j]
    for (let i = 0; i < plan.length; i++) {
      const a = plan[i],
        b = plan[(i + 1) % plan.length]
      const finish = hi[2] < 0 ? a[2] : hi[2]
      const p = point(a, lo),
        q = point(b, lo),
        r = point(b, hi),
        s = point(a, hi)
      triangle(p, q, r, finish)
      triangle(p, r, s, finish)
      if (j === rings.length - 1) triangle([0, 0.5, 0], s, r, 1)
      if (j === 1) triangle([0, -0.5, 0], q, p, 2)
    }
  }
  const geometry = new T.BufferGeometry()
  geometry.setAttribute('position', new T.Float32BufferAttribute(positions, 3))
  geometry.setAttribute('finish', new T.Float32BufferAttribute(finishes, 1))
  geometry.computeVertexNormals()
  return geometry
}

export const towerVertex = `
  attribute vec2 elevation;
  attribute float finish;
  attribute vec4 mediaFrame;
  #ifndef SKYLINE_TINT
    attribute vec2 lotSize;
  #endif
  varying vec3 mediaCoords,mediaFormat;
  #ifdef SKYLINE_TINT
    attribute vec3 claddingTint;
    varying vec3 skylineTint;
  #endif
  varying vec3 world, wallNormal;
  varying vec2 design;
  varying float facing, localHeight;
  void main(){
    vec4 p=instanceMatrix*vec4(position,1.);
    vec3 a=instanceMatrix[0].xyz,b=instanceMatrix[1].xyz,c=instanceMatrix[2].xyz;
    wallNormal=normalize(mat3(instanceMatrix)*(normal/vec3(dot(a,a),dot(b,b),dot(c,c))));
    world=p.xyz; design=elevation; facing=finish; localHeight=position.y+.5;
    #ifdef SKYLINE_TINT
      skylineTint=claddingTint;
      mediaCoords=vec3(position.x,position.y+.5,position.z);
      mediaFormat=vec3(length(a)/length(b),length(c)/length(b),mediaFrame.w);
    #else
      mediaCoords=vec3((p.x-mediaFrame.x)/lotSize.x,p.y/mediaFrame.z,(p.z-mediaFrame.y)/lotSize.y);
      mediaFormat=vec3(lotSize/mediaFrame.z,mediaFrame.w);
    #endif
    gl_Position=projectionMatrix*viewMatrix*p;
  }`

export const towerFragment = `
  varying vec3 world,wallNormal;
  varying vec2 design;
  varying float facing,localHeight;
  uniform vec3 haze;uniform float density,clock;
  #ifdef SKYLINE_TINT
    varying vec3 skylineTint;
  #endif
  ${facadeMedia}
  float hash(vec2 p){
    vec3 s=fract(vec3(p.xyx)*.1031);s+=dot(s,s.yzx+33.33);return fract((s.x+s.y)*s.z);
  }
  void main(){
    vec3 n=normalize(wallNormal),eye=normalize(cameraPosition-world);
    vec3 tangent=normalize(vec3(n.z+.0001,0.,-n.x));
    float bay=dot(world,tangent),seed=design.x,kind=design.y;
    vec2 grid=vec2(bay/(kind<1.?1.4:1.08),world.y/3.6)+vec2(seed,0.);
    vec2 cell=floor(grid),uv=fract(grid);
    float grazing=pow(1.-abs(dot(eye,n)),2.5);
    float daylight=.55+.45*max(dot(n,normalize(vec3(-.54,.65,.53))),0.);
    float podiumShade=.7+.3*smoothstep(0.,.35,localHeight);
    float panel=hash(floor(grid/vec2(3.,4.))+seed);
    vec3 color=mix(vec3(.007,.013,.02),vec3(.034,.044,.051),panel*.58)*daylight*podiumShade;
    if(facing<.5 && abs(n.y)<.6){
      // The inner partition moves behind the fixed mullion as the ship passes the window.
      vec2 parallax=vec2(dot(eye,tangent),eye.y)*.18/max(.25,abs(dot(eye,n)));
      vec2 room=fract(grid-parallax);
      float light=hash(cell+seed),floorBank=hash(vec2(floor(cell.y*.34),seed));
      float occupied=smoothstep(.64,.94,light)*(.11+.89*floorBank);
      float aperture=smoothstep(.07,.14,uv.x)*(1.-smoothstep(.85,.94,uv.x));
      aperture*=smoothstep(.2,.25,uv.y)*(1.-smoothstep(.62,.7,uv.y));
      float divider=mix(1.,.27,step(.47,uv.x)*step(uv.x,.53));
      float interior=.30+.48*smoothstep(.18,.72,room.y)+.22*step(.6,room.x);
      vec3 reflected=reflect(-eye,n);
      float skyBand=smoothstep(.16,.73,reflected.y+.19*sin(atan(reflected.z,reflected.x)*17.));
      vec3 glass=vec3(.010,.020,.037)+(grazing+skyBand*.42)*vec3(.034,.067,.096);
      vec3 lamp=mix(vec3(.39,.68,.85),vec3(1.28,.92,.54),smoothstep(.39,.91,hash(floor(cell*.34)+seed)));
      color+=aperture*divider*(glass+lamp*occupied*interior*(.9+.1*sin(clock*.38+cell.y)));
      float slit=1.-smoothstep(.012,.035,abs(uv.y-.84));
      float run=step(.15,fract((bay+seed)/19.));
      if(kind<.5)color+=slit*run*step(.56,fract(cell.y*.173+seed))*vec3(.37,1.12,.61);
      if(kind>.5&&kind<1.5){
        float lamps=1.-smoothstep(.018,.048,abs(uv.y-.56));
        color+=lamps*step(.59,fract((cell.x+seed)*.175))*step(.72,floorBank)*vec3(.25,.53,.79);
      }
    }else{
      vec2 joint=abs(fract(vec2(bay*.37,world.y*.20)+seed)-.5);
      color*=1.-.55*smoothstep(.475,.499,max(joint.x,joint.y));
      if(facing>1.5)color*=.43+.25*smoothstep(.38,.5,fract(world.y*1.45));
      color+=grazing*vec3(.016,.032,.047);
      if(facing>2.5)color+=vec3(.12,1.22,.91);
    }
    float distanceToEye=distance(cameraPosition,world);
    float mist=1.-exp(-pow(density*distanceToEye,2.));
    vec4 advert=campaignLight(clock);
    color=color*(1.-advert.a*.76)+advert.rgb*advert.a;
    #ifdef SKYLINE_TINT
      // The wall pigment follows the lighting; only the crown and selected floors emit light through the haze.
      float upper=smoothstep(.44,.94,localHeight);
      color+=skylineTint*(.14+.19*grazing+.20*upper)*daylight*podiumShade;
      float bank=fract(world.y/16.+seed*.033);
      float ribbon=(1.-smoothstep(.018,.090,abs(bank-.52)))*step(.25,fract(bay/23.+seed));
      float crown=smoothstep(.88,.90,localHeight)*(1.-smoothstep(.941,.959,localHeight));
      float fin=1.-smoothstep(.012,.069,abs(fract((bay+seed)/13.)-.28));
      float accent=(kind==1.||kind==2.) ? fin*smoothstep(.42,.7,localHeight)
        : ribbon*step(.24,hash(vec2(floor(world.y/16.),seed)));
      float spread=exp(-pow(density*.68*distanceToEye,2.));
      vec3 lights=skylineTint*(.46*accent+.29*crown)*spread*(1.-smoothstep(.45,.86,abs(n.y)));
      mist=1.-exp(-pow(density*mix(.87,.69,advert.a)*distanceToEye,2.));
      gl_FragColor=vec4(mix(color,haze,mist)+lights,1.);
    #else
      gl_FragColor=vec4(mix(color,haze,mist),1.);
    #endif
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`
