// 街面、楼群和天空共用雾色，避免远处出现一道平直的模型边界。
export const atmosphere = 0x58485f
export const neonCount = 17

const noise = `
float hash(vec2 p) {
  vec3 q = fract(vec3(p.xyx) * .1031);
  q += dot(q, q.yzx + 33.33);
  return fract((q.x + q.y) * q.z);
}
float noise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3. - 2. * f);
  return mix(mix(hash(i), hash(i + vec2(1., 0.)), f.x),
             mix(hash(i + vec2(0., 1.)), hash(i + 1.), f.x), f.y);
}
float band(float x, float a, float b, float aa) {
  return smoothstep(a-aa, a+aa, x) * (1. - smoothstep(b-aa, b+aa, x));
}
`

const horizon = `
vec3 horizonColor(vec3 dir) {
  float az = atan(dir.x, -dir.z);
  return mix(vec3(.056, .072, .124), vec3(.162, .081, .098), exp(-pow((az + .42) * 1.16, 2.)));
}
`

const haze = `
uniform vec3 uHaze;
${horizon}
vec3 aerial(vec3 color, vec3 p) {
  vec3 ray = p - cameraPosition;
  float d = length(ray);
  float height = max(0., (p.y + cameraPosition.y) * .5);
  float density = mix(.00069, .00295, exp(-height * .018));
  float fog = 1. - exp(-d * density);
  vec3 air = mix(uHaze, vec3(.068, .080, .139), smoothstep(18., 171., height) * .79);
  return mix(mix(color, air, fog), horizonColor(ray), smoothstep(550., 1400., d));
}
`

const shadows = `
#include <common>
#include <shadowmap_pars_fragment>
uniform bool receiveShadow;
#include <shadowmask_pars_fragment>
`

const neon = `
uniform vec4 uNeon[${neonCount * 2}];
vec3 neonSpill(vec3 p, vec3 normal) {
  vec3 spill = vec3(0.);
  for (int i = 0; i < ${neonCount * 2}; i += 2) {
    vec4 lamp = uNeon[i];
    vec3 toLight = lamp.xyz - p;
    float distanceSquared = dot(toLight, toLight);
    if (lamp.w == 0. || distanceSquared * lamp.w >= 1.) continue;
    float extent = 1. - smoothstep(.07, 1., distanceSquared * lamp.w);
    float facing = dot(normal, toLight * inversesqrt(max(.1, distanceSquared)));
    spill += uNeon[i + 1].rgb * extent * extent * max(.09, facing);
  }
  return spill;
}
`

export const skyVertex = `
varying vec3 vPoint;
void main() {
  vPoint = position;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
}
`

export const skyFragment = `
varying vec3 vPoint;
${noise}
${horizon}
void main() {
  vec3 dir = normalize(vPoint - cameraPosition);
  float y = max(0., dir.y);
  float az = atan(dir.x, -dir.z);
  vec3 horizon = horizonColor(dir);
  vec3 high = vec3(.012, .019, .043);
  vec3 color = mix(horizon, high, 1. - exp(-y * 5.9));
  // 低云压平天际线，朝工业区泛暖，云顶保持冷色。
  vec2 p = vec2(az * 3.1, y * 19.);
  float cloud = noise(p) * .49 + noise(p * 2.07 + 6.) * .27 + noise(p * 4.2 - 2.) * .16 + noise(p * 9.1 + 8.) * .08;
  color *= 1. - smoothstep(.39, .76, cloud) * .67 * smoothstep(.012, .13, y);
  color += horizon * smoothstep(.55, .78, cloud) * exp(-abs(y-.13) * 10.) * .11;
  color += (hash(gl_FragCoord.xy) - .5) * .0033;
  gl_FragColor = vec4(color, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export const facadeVertex = `
#include <common>
#include <shadowmap_pars_vertex>
attribute vec4 aMass;
attribute float aType;
varying vec3 vMeters;
varying vec3 vNormal;
varying vec3 vWorld;
varying vec4 vMass;
varying float vType;
void main() {
  vMass = aMass;
  vType = aType;
  vMeters = (position + .5) * aMass.xyz;
  vNormal = normal;
  vec4 worldPosition = modelMatrix * instanceMatrix * vec4(position, 1.);
  vec4 mvPosition = viewMatrix * worldPosition;
  vec3 transformedNormal = mat3(viewMatrix) * normal;
  vWorld = worldPosition.xyz;
  gl_Position = projectionMatrix * mvPosition;
  #include <shadowmap_vertex>
}
`

export const facadeFragment = `
varying vec3 vMeters;
varying vec3 vNormal;
varying vec3 vWorld;
varying vec4 vMass;
varying float vType;
uniform vec3 uKeyDirection;
${shadows}
${noise}
${haze}
${neon}

void main() {
  float seed = vMass.w;
  vec3 n = normalize(vNormal);
  float side = abs(n.x);
  float face = n.x * 3. + n.z * 7.;
  vec2 m = vec2(mix(vMeters.x, vMeters.z, side), vMeters.y);
  float span = mix(vMass.x, vMass.z, side);
  float grain = noise(vWorld.xz * .84 + vWorld.y * vec2(.83, -.67));
  float streak = noise(vec2(m.x * .77, m.y * .083) + seed);
  float cement = noise(m * vec2(5.3, 6.4) + seed);
  float runoff = smoothstep(.49, .86, noise(vec2(m.x * .34, m.y * .061) - seed * 4.));
  float ground = 1. - smoothstep(0., 24., vWorld.y);
  float inStreet = 1. - smoothstep(15., 42., abs(vWorld.x));
  vec3 wall = vType < .5 ? vec3(.117, .090, .077)
    : vType < 1.5 ? vec3(.080, .090, .092)
    : vType < 2.5 ? vec3(.047, .067, .086)
    : vType < 3.5 ? vec3(.145, .117, .088)
    : vType < 4.5 ? vec3(.066, .091, .104)
    : vType < 5.5 ? vec3(.064, .068, .063)
    : vType < 6.5 ? vec3(.120, .101, .083)
    : vec3(.093, .111, .100);
  wall *= mix(.70, 1.30, hash(vec2(seed, 1.74)));
  float light = max(0., dot(n, uKeyDirection));
  float faceLight = .40 + .81 * light * getShadowMask() + .16 * max(0., -n.x);
  wall *= faceLight * (.66 + grain * .31 + streak * .31 + cement * .10 - runoff * .28);
  wall *= mix(vec3(.91, .86, 1.13), vec3(.89, 1.04, 1.20), light);
  wall += vec3(.014, .024, .048) * max(n.y, 0.);
  // 对向店铺的实景灯光只洗亮街谷低层，楼顶由天光照亮。
  float spill = exp(-pow((vWorld.z - 70.) / 20., 2.))
    + .60 * exp(-pow((vWorld.z - 23.) / 15., 2.))
    + .48 * exp(-pow((vWorld.z + 59.) / 17., 2.));
  wall += vec3(.17, .052, .023) * ground * inStreet * spill * max(0., n.x) * .54;
  wall += vec3(.023, .075, .099) * ground * inStreet * spill * max(0., -n.x) * .66;
  vec3 spillLight = neonSpill(vWorld, n);
  wall += spillLight * (.27 + grain * .16);
  vec3 color = wall;
  if (abs(n.y) < .5 && abs(vType - 5.) > .5) {
    float glass = step(1.5, vType) * (1. - step(2.5, vType)) + (1. - step(.5, abs(vType - 4.)));
    float strip = step(5.5, vType);
    float retail = step(2.5, vType) * (1. - step(3.5, vType));
    float spanDiv = glass > .5 ? 1.58 : strip > .5 ? 4.88 : vType < .5 ? 2.48 : 3.04;
    float floorHeight = retail > .5 ? 4.55 : glass > .5 ? 3.62 : strip > .5 ? 3.30 : 3.18 + vType * .26;
    float bays = max(1., floor(span / spanDiv));
    vec2 uv = vec2(m.x / span * bays, (m.y + .03) / floorHeight);
    vec2 id = floor(uv), f = fract(uv);
    vec2 aa = clamp(fwidth(uv) * .64, vec2(.008), vec2(.24));
    vec2 key = id + vec2(seed * 13.4 + face, seed * 4.65);
    float room = hash(key);
    float group = hash(vec2(floor(id.x / 2.) + seed, id.y + face));
    float slit = glass > .5 ? .10 : retail > .5 ? .07 : strip > .5 ? .105 : .20;
    float bottom = glass > .5 ? .13 : retail > .5 ? .065 : strip > .5 ? .49 : .28;
    float top = glass > .5 ? .93 : retail > .5 ? .91 : strip > .5 ? .84 : .79;
    float frame = band(f.x, slit-.045, 1.-slit+.045, aa.x) * band(f.y, bottom-.038, top+.051, aa.y);
    float win = band(f.x, slit, 1.-slit, aa.x) * band(f.y, bottom, top, aa.y);
    float lintel = band(f.y, .01, glass > .5 ? .055 : .103, aa.y);
    float rib = band(f.x, .968, 1., aa.x) + band(f.x, 0., .032, aa.x);
    float baseTrim = band(f.y, .12, .17, aa.y) * (1. - glass);
    color *= 1. - (.21 + streak * .19) * lintel - .20 * rib;
    color += wall * baseTrim * .23;
    color = mix(color, wall * .24, frame);
    float joint = band(f.x, .015, .025, aa.x) + band(f.y, .035, .045, aa.y);
    color *= 1. - joint * .16;

    float viewingAngle = max(0., dot(n, normalize(cameraPosition - vWorld)));
    float grazing = pow(1. - viewingAngle, 3.);
    float panelAngle = hash(vec2(id.x + seed, id.y * .38 + face));
    vec3 reflectedGlass = mix(vec3(.018, .029, .057), vec3(.058, .062, .104), grazing * (.56 + panelAngle * .44));
    vec3 unlit = mix(wall * .34, reflectedGlass + spillLight * .20, glass * .65);
    unlit *= (.64 + room * .52) * (.69 + .48 * f.y);
    float occupancy = step(retail > .5 ? .28 : glass > .5 ? .66 : .74, room);
    occupancy *= .20 + .80 * step(.23, group);
    vec3 inside = mix(vec3(.90, .50, .23), vec3(.36, .54, .69), step(.61, hash(key+4.6)));
    if (retail > .5) inside = mix(vec3(1.36, .63, .25), vec3(.20, .76, .84), step(.56, seed));
    float blind = band(f.y, top - hash(key+7.) * .34, top, aa.y) * step(.38, hash(key-8.));
    float divider = 1. - band(f.x, .479, .521, aa.x) * .84;
    if (strip > .5) divider *= 1. - (band(f.x, .313, .339, aa.x) + band(f.x, .648, .674, aa.x)) * .79;
    float depth = .50 + .50 * smoothstep(bottom, top, f.y);
    float silhouette = band(f.x, .25 + room * .18, .44 + room * .18, aa.x)
      * (1.-smoothstep(.34, .47, f.y)) * step(.58, group);
    inside *= (.17 + group * .74) * (1. - blind * .76) * divider * depth * (1. - silhouette * .78);
    color = mix(color, mix(unlit, inside, occupancy), win);
    // 钢框边缘和窗台的高光把玻璃与墙体分开。
    color += wall * band(f.y, bottom-.032, bottom-.007, aa.y) * frame * .56;
    float service = step(.88, hash(vec2(id.y + seed * 11., face))) * glass;
    color *= 1. - service * .62;
    color += service * rib * vec3(.032, .038, .046);
  } else if (n.y > .5) {
    vec2 seam = fract(vMeters.xz / vec2(2.6, 5.2));
    color *= .79 + noise(vWorld.xz * .24) * .38;
    color *= .84 + .16 * smoothstep(.012, .055, min(seam.x, seam.y));
  }
  gl_FragColor = vec4(aerial(color, vWorld), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`

export const pavingVertex = `
#include <common>
#include <shadowmap_pars_vertex>
varying vec3 vWorld;
void main() {
  vec4 worldPosition = modelMatrix * vec4(position, 1.);
  vec4 mvPosition = viewMatrix * worldPosition;
  vec3 transformedNormal = mat3(viewMatrix) * vec3(0., 1., 0.);
  vWorld = worldPosition.xyz;
  gl_Position = projectionMatrix * mvPosition;
  #include <shadowmap_vertex>
}
`

const pavement = `
vec3 asphalt(vec2 p) {
  float aggregate = hash(floor(p * 94.)) * .40 + noise(p * 13.) * .38 + noise(p * .4) * .22;
  float tire = .90 + .10 * sin(p.x * 4.6);
  vec3 base = vec3(.045, .043, .045) * (.67 + aggregate * .58) * tire;
  float curb = smoothstep(1.8, 12.4, abs(p.x)) * (1. - smoothstep(12.7, 24., abs(p.x)));
  float pools = .74 * exp(-pow((p.y-66.)/13., 2.)) + .54 * exp(-pow((p.y-23.)/18., 2.))
    + .36 * exp(-pow((p.y+53.)/18., 2.)) + .48 * exp(-pow((p.y-110.)/13., 2.));
  base += curb * pools * mix(vec3(.107, .047, .020), vec3(.020, .065, .077), step(0., p.x));
  return base;
}
`

export const pavingFragment = `
varying vec3 vWorld;
${shadows}
${noise}
${haze}
${neon}
${pavement}
void main() {
  float damp = noise(vWorld.xz * vec2(.55, 1.1));
  vec3 base = asphalt(vWorld.xz) * (.35 + getShadowMask() * .44);
  base += neonSpill(vWorld, vec3(0., 1., 0.)) * (.16 + damp * .37);
  gl_FragColor = vec4(aerial(base, vWorld), 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}
`
