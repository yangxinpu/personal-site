import * as T from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'
import { letters } from './campaigns'
import { horizon } from './airway'

export type RooftopAd = {
  x: number
  y: number
  z: number
  yaw: number
  width: number
  sky: boolean
}

const density = 0.0041

const words = [
  'VOLT',
  'ECHO',
  'LUX',
  'NOVA',
  'ION',
  'HELIX',
  'LUCENT',
  'TALON',
  'VITAL',
  'NEON',
  'NEXT',
  'HALO',
  'TITAN',
  'UNION',
  'ELITE',
  'CANAL',
  'VELVET',
  'ONLINE',
  'OATH',
  'LAUNCH',
  'VIOLET',
  'TUNNEL',
  'EXOTIC',
  'OCTANE',
  'CIVIC',
  'HOTEL',
  'HEAVEN',
  'AXION',
]
const tags = [
  'LIVE',
  'NEXT',
  'NEON',
  'ELITE',
  'VITAL',
  'ALIVE',
  'HEAVEN',
  'UNION',
  'TITAN',
  'HOTEL',
  'LAUNCH',
  'ONLINE',
  'OATH',
  'IONIC',
  'NOVEL',
  'CULT',
  'LUXE',
  'TECH',
  'EVOLVE',
  'OCTANE',
  'TUNNEL',
  'VIOLET',
  'HALO',
  'AXION',
]
const palettes = [
  [0x00f5d4, 0xd7fff3],
  [0xab85ff, 0xff9ad5],
  [0x54caff, 0xe8f7ff],
  [0xff715e, 0xffc46b],
  [0xffb253, 0xfff1c9],
  [0x80ffdb, 0x00a6ff],
  [0xff5ea8, 0xffd6ee],
  [0xb8ff5e, 0x4dffd0],
  [0x7d7bff, 0x9be8ff],
  [0xff8a4c, 0xffe0a8],
  [0x3dffc0, 0xab85ff],
  [0xe9f7ff, 0x54caff],
] as const

// Compile every rooftop word into distance functions; each ad picks its own word, tagline,
// emblem, layout, motion and palette so no two billboards share the same presentation.
const glyphFunctions = Object.entries(letters)
  .map(([letter, paths]) => {
    const segments: string[] = []
    for (const path of paths)
      for (let i = 2; i < path.length; i += 2) {
        const point = (j: number) => `vec2(${path[j].toFixed(3)},${path[j + 1].toFixed(3)})`
        segments.push(`d=min(d,strokeDistance(p,${point(i - 2)},${point(i)}));`)
      }
    return `float glyph${letter}(vec2 p){float d=2.;${segments.join('')}return d;}`
  })
  .join('\n')
const wordCases = words
  .map((word, index) => {
    const chars = [...word].map((letter, slot) => `if(slot==${slot})return glyph${letter}(p);`).join('')
    return `if(id==${index}){${chars}return 2.;}`
  })
  .join('\n')
const tagCases = tags
  .map((word, index) => {
    const chars = [...word].map((letter, slot) => `if(slot==${slot})return glyph${letter}(p);`).join('')
    return `if(id==${index}){${chars}return 2.;}`
  })
  .join('\n')
const wordLengths = words.map((word, index) => `if(id==${index})return ${word.length}.;`).join('')
const tagLengths = tags.map((word, index) => `if(id==${index})return ${word.length}.;`).join('')

const creativeSource = `
  float strokeDistance(vec2 p,vec2 a,vec2 b){
    vec2 ab=b-a;return length(p-a-ab*clamp(dot(p-a,ab)/dot(ab,ab),0.,1.));
  }
  ${glyphFunctions}
  float rooftopWordLength(int id){${wordLengths}return 4.;}
  float rooftopTagLength(int id){${tagLengths}return 4.;}
  float rooftopWordLetter(int id,int slot,vec2 p){${wordCases}return 2.;}
  float rooftopTagLetter(int id,int slot,vec2 p){${tagCases}return 2.;}
  float rooftopWordInk(vec2 p,int id,float size){
    float count=rooftopWordLength(id);
    vec2 q=p/size+vec2(count*.45-.095,.5);
    if(q.x<-.07||q.x>count*.9||q.y<-.10||q.y>1.10)return 0.;
    int slot=int(floor((q.x+.08)/.9));
    float d=rooftopWordLetter(id,slot,vec2(q.x-float(slot)*.9,q.y));
    return 1.-smoothstep(.050,.072+min(.10,fwidth(q.y)),d);
  }
  float rooftopTagInk(vec2 p,int id,float size){
    float count=rooftopTagLength(id);
    vec2 q=p/size+vec2(count*.45-.095,.5);
    if(q.x<-.07||q.x>count*.9||q.y<-.10||q.y>1.10)return 0.;
    int slot=int(floor((q.x+.08)/.9));
    float d=rooftopTagLetter(id,slot,vec2(q.x-float(slot)*.9,q.y));
    return 1.-smoothstep(.055,.078+min(.11,fwidth(q.y)),d);
  }
  float rooftopEmblem(vec2 p,int id,float time){
    float r=length(p),a=atan(p.y,p.x+.00001);
    float aa=clamp(fwidth(r),.004,.04);
    if(id==0){
      float bolt=min(strokeDistance(p,vec2(.31,.72),vec2(-.21,.06)),
        min(strokeDistance(p,vec2(-.21,.06),vec2(.18,.06)),strokeDistance(p,vec2(.18,.06),vec2(-.30,-.73))));
      return max(1.-smoothstep(.075,.09+aa,bolt),(1.-smoothstep(.018,.035+aa,abs(r-.82)))*step(-.55,cos(a)));
    }
    if(id==1){
      float band=floor((p.x+1.)*10.);
      float extent=.18+.58*pow(abs(sin(band*.51+time*.51)*cos(band*.23-time*.29)),.8);
      return (1.-smoothstep(.12,.38,abs(fract((p.x+1.)*10.)-.5)))*(1.-smoothstep(extent,extent+.045,abs(p.y)))*step(abs(p.x),.92);
    }
    if(id==2){
      float aperture=abs(r-(.44+.15*cos(6.*a-time*.38)));
      return max(1.-smoothstep(.035,.054+aa,aperture),max(1.-smoothstep(.017,.034+aa,abs(r-.79)),1.-smoothstep(.07,.13,r)));
    }
    if(id==3){
      float star=abs(pow(abs(p.x),.55)+pow(abs(p.y),.55)-.84);
      return max(1.-smoothstep(.040,.069+aa,star),(1.-smoothstep(.012,.032+aa,abs(r-.81)))*step(.47,cos(a*3.-time*.26)));
    }
    if(id==4){
      float spin=time*.17;
      vec2 q=mat2(cos(spin),-sin(spin),sin(spin),cos(spin))*p;
      float orbit=abs(length(vec2(q.x,q.y*2.2))-.75);
      float second=abs(length(vec2(q.x*1.9,q.y))-.66);
      return max(1.-smoothstep(.026,.052+aa,min(orbit,second)),1.-smoothstep(.11,.17,r));
    }
    if(id==5){
      float hex=abs(max(abs(p.x)*.866+abs(p.y)*.5,abs(p.y))-.72);
      return max(1.-smoothstep(.040,.062+aa,hex),max(1.-smoothstep(.020,.040+aa,abs(r-.34)),1.-smoothstep(.09,.13,r)));
    }
    if(id==6){
      float d=min(min(abs(abs(p.x)+abs(p.y)-.86),abs(abs(p.x)+abs(p.y)-.52)),abs(abs(p.x)+abs(p.y)-.18));
      return 1.-smoothstep(.028,.048+aa,d);
    }
    if(id==7){
      float tri=min(strokeDistance(p,vec2(0.,.86),vec2(-.75,-.43)),
        min(strokeDistance(p,vec2(-.75,-.43),vec2(.75,-.43)),strokeDistance(p,vec2(.75,-.43),vec2(0.,.86))));
      float inner=min(strokeDistance(p,vec2(0.,.36),vec2(-.28,-.18)),
        min(strokeDistance(p,vec2(-.28,-.18),vec2(.28,-.18)),strokeDistance(p,vec2(.28,-.18),vec2(0.,.36))));
      return max(1.-smoothstep(.035,.055+aa,min(tri,inner)),1.-smoothstep(.07,.11,r));
    }
    float ring=abs(fract(r*2.2-time*.12)-.5);
    float gaps=step(.25,sin(a*4.+time*.6));
    return max((1.-smoothstep(.04,.075+aa,ring))*gaps,max(1.-smoothstep(.05,.10,r),1.-smoothstep(.025,.05+aa,abs(r-.82))));
  }`

// A slim square bezel with neon trims, support pylons and a crown mast. Base sits at y = 0.
function frameGeometry() {
  const parts: T.BufferGeometry[] = []
  const metal = 0x1b2937,
    edge = 0x2c4054
  function tint(geometry: T.BufferGeometry, color: number, power = 1) {
    const rgb = new T.Color(color).multiplyScalar(power)
    const count = geometry.getAttribute('position').count
    const colors = new Float32Array(count * 3)
    for (let i = 0; i < colors.length; i += 3) {
      colors[i] = rgb.r
      colors[i + 1] = rgb.g
      colors[i + 2] = rgb.b
    }
    geometry.setAttribute('color', new T.BufferAttribute(colors, 3))
    return geometry
  }
  function bar(
    w: number,
    h: number,
    d: number,
    x: number,
    y: number,
    z: number,
    color: number,
    power = 1,
  ) {
    const g = new T.BoxGeometry(w, h, d)
    g.translate(x, y, z)
    parts.push(tint(g, color, power))
  }
  bar(1.07, 0.035, 0.065, 0, 1.2375, 0, edge, 1.15)
  bar(1.07, 0.035, 0.065, 0, 0.2025, 0, edge, 1.15)
  bar(0.035, 1.07, 0.065, -0.5175, 0.72, 0, edge, 1.15)
  bar(0.035, 1.07, 0.065, 0.5175, 0.72, 0, edge, 1.15)
  bar(1.0, 1.0, 0.03, 0, 0.72, -0.04, metal)
  // Brand-tinted shadowgap trims rendered white and tinted per instance.
  bar(0.965, 0.012, 0.02, 0, 1.213, 0.03, 0xffffff, 2.3)
  bar(0.965, 0.012, 0.02, 0, 0.227, 0.03, 0xffffff, 2.3)
  bar(0.011, 0.96, 0.02, -0.488, 0.72, 0.03, 0xffffff, 1.55)
  bar(0.011, 0.96, 0.02, 0.488, 0.72, 0.03, 0xffffff, 1.55)
  for (const side of [-1, 1]) {
    bar(0.085, 0.014, 0.026, side * 0.44, 1.244, 0.038, 0xffffff, 3.1)
    bar(0.085, 0.014, 0.026, side * 0.44, 0.196, 0.038, 0xffffff, 3.1)
    bar(0.024, 0.185, 0.05, side * 0.34, 0.093, -0.015, metal, 1.35)
    bar(0.075, 0.018, 0.1, side * 0.34, 0.009, 0, edge, 1.2)
    bar(0.008, 0.13, 0.012, side * 0.34, 0.09, 0.012, 0xffffff, 1.5)
  }
  bar(0.68, 0.016, 0.035, 0, 0.06, -0.02, metal, 1.3)
  bar(0.86, 0.012, 0.018, 0, 0.022, 0.045, 0xffffff, 1.8)
  bar(0.012, 0.09, 0.012, 0, 1.3, 0, edge, 1.3)
  bar(0.03, 0.03, 0.03, 0, 1.36, 0, 0xffffff, 3.2)
  const merged = mergeGeometries(parts)!
  for (const g of parts) g.dispose()
  return merged
}

const frameVertex = `
  attribute vec3 adInk;
  varying vec3 ink;
  varying float depth;
  void main(){
    vec4 world=modelMatrix*instanceMatrix*vec4(position,1.);
    vec4 view=viewMatrix*world;
    depth=-view.z;
    float lamp=smoothstep(.15,.6,max(color.r,max(color.g,color.b)));
    ink=mix(color,color*adInk,lamp);
    gl_Position=projectionMatrix*view;
  }`

const frameFragment = `
  uniform float clock;
  uniform float density;
  uniform vec3 haze;
  varying vec3 ink;
  varying float depth;
  void main(){
    float tube=smoothstep(.12,.6,max(ink.r,max(ink.g,ink.b)));
    float transmission=exp(-pow(depth*mix(density,density*.42,tube),2.));
    vec3 light=ink*(1.+.14*tube*sin(clock*1.3+depth*.02));
    gl_FragColor=vec4(mix(haze,light,transmission),1.);
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

const screenVertex = `
  attribute float adWord;
  attribute float adTag;
  attribute float adEmblem;
  attribute float adLayout;
  attribute float adAnim;
  attribute float adSeed;
  attribute float adFade;
  attribute vec3 adInk;
  attribute vec3 adAccent;
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vWord;
  varying float vTag;
  varying float vEmblem;
  varying float vLayout;
  varying float vAnim;
  varying float vSeed;
  varying float vFade;
  varying vec3 vInk;
  varying vec3 vAccent;
  void main(){
    vUv=uv;
    vWord=adWord;
    vTag=adTag;
    vEmblem=adEmblem;
    vLayout=adLayout;
    vAnim=adAnim;
    vSeed=adSeed;
    vFade=adFade;
    vInk=adInk;
    vAccent=adAccent;
    vec4 world=modelMatrix*instanceMatrix*vec4(position,1.);
    vWorld=world.xyz;
    gl_Position=projectionMatrix*viewMatrix*world;
  }`

const screenFragment = `
  uniform float clock;
  uniform float density;
  uniform float holo;
  uniform vec3 haze;
  varying vec2 vUv;
  varying vec3 vWorld;
  varying float vWord;
  varying float vTag;
  varying float vEmblem;
  varying float vLayout;
  varying float vAnim;
  varying float vSeed;
  varying float vFade;
  varying vec3 vInk;
  varying vec3 vAccent;
  ${creativeSource}
  void main(){
    float tt=clock*(.62+vSeed*.8)+vSeed*37.;
    int word=int(vWord+.5);
    int tag=int(vTag+.5);
    int emblem=int(vEmblem+.5);
    int lay=int(vLayout+.5);
    int anim=int(vAnim+.5);
    bool swapped=fract(vSeed*5.7)>.5;
    vec3 key=swapped?vAccent:vInk;
    vec3 aux=swapped?vInk:vAccent;
    vec2 uv=vUv;
    float pulse=anim==3?(.5+.5*sin(tt*1.7)):0.;
    if(anim==3||anim==5)uv=(uv-.5)*(1.-.018*pulse)+.5;
    float glitch=0.;
    if(anim==2){
      float row=floor(uv.y*26.);
      float h=fract(sin(row*12.9898+floor(tt*7.)*78.233+vSeed*51.)*43758.5);
      glitch=step(.8,h);
      uv.x+=(fract(h*7.13)-.5)*.10*glitch;
    }else if(anim==4){
      float row=floor(uv.y*18.);
      float h=fract(sin(row*17.31+floor(tt*4.)*37.71+vSeed*17.)*43758.5);
      glitch=step(.86,h);
      uv.x+=(fract(h*5.7)-.5)*.045*glitch;
    }
    float flicker=.94+.06*sin(tt*7.3);
    if(anim==0)flicker*=mix(1.,.58,step(.9,fract(sin(floor(tt*16.)*91.7+vSeed*33.)*43758.5)));
    if(anim==5)flicker*=.86+.14*step(.5,fract(tt*.55));
    float sweep=smoothstep(.10,.0,abs(uv.y-fract(tt*(anim==1?.45:.22))));
    float beam=smoothstep(.09,.0,abs(fract(uv.x*.7+tt*.08+vSeed)-.5));
    float wordSize=min(.23,.72/(rooftopWordLength(word)*.9));
    float tagSize=min(.105,.5/(rooftopTagLength(tag)*.9));
    float wordMask=0.;
    float tagMask=0.;
    float embMask=0.;
    vec3 bg=vec3(.008,.014,.026);
    if(lay==0){
      float diag=fract(uv.y*2.1+uv.x*.35+vSeed);
      float field=smoothstep(.20,.24,diag)*(1.-smoothstep(.56,.60,diag));
      bg=vec3(.008,.014,.026)+vInk*(.03+.055*field)+aux*.015*(1.-smoothstep(0.,.7,length(uv-.5)));
      wordMask=rooftopWordInk(vec2(uv.x-.5,uv.y-.58),word,wordSize*1.05);
      tagMask=rooftopTagInk(vec2(uv.x-.5,uv.y-.30),tag,min(.075,.5/(rooftopTagLength(tag)*.9)));
      embMask=rooftopEmblem((vec2(uv.x-.82,uv.y-.82))/.15,emblem,tt);
      bg+=aux*.08*step(.5,fract(uv.x*38.))*step(uv.y,.07)*step(.025,uv.y);
    }else if(lay==1){
      float rings=.5+.5*sin(length(uv-.5)*34.-tt*.5);
      bg=vec3(.007,.013,.024)+vInk*(.025+.04*rings)+aux*.04*smoothstep(.55,.0,length(uv-vec2(.5,.60)));
      embMask=rooftopEmblem((uv-vec2(.5,.60))/.35,emblem,tt*1.1);
      wordMask=rooftopWordInk(vec2(uv.x-.5,uv.y-.18),word,wordSize*.9);
      tagMask=rooftopTagInk(vec2(uv.y-.5,uv.x-.88),tag,.055);
      bg+=aux*.06*(1.-smoothstep(.01,.015,abs(uv.x-.06)))*step(.15,uv.y)*step(uv.y,.85);
    }else if(lay==2){
      float cut=smoothstep(0.,.05,uv.x*1.1+uv.y-.95);
      bg=mix(vec3(.01,.016,.028),vec3(.006,.011,.022),cut)+vInk*(.028+.05*cut)+aux*.03*fract(uv.x*5.+uv.y*3.);
      float dl=abs(fract((uv.x+uv.y)*4.-tt*.04)-.5);
      bg+=aux*.10*(1.-smoothstep(.02,.05,dl));
      wordMask=rooftopWordInk(vec2(uv.x-.58,uv.y-.38),word,wordSize*.82);
      embMask=rooftopEmblem((uv-vec2(.27,.74))/.18,emblem,tt);
      tagMask=rooftopTagInk(vec2(uv.y-.5,uv.x-.92),tag,.048);
    }else if(lay==3){
      float stripes=fract(uv.x*9.+vSeed*3.);
      bg=vec3(.008,.014,.026)+vInk*(.028+.04*step(.5,stripes))+aux*.025*uv.y;
      wordMask=rooftopWordInk(vec2(uv.y-.5,uv.x-.33),word,min(.23,.68/(rooftopWordLength(word)*.9)));
      embMask=rooftopEmblem((uv-vec2(.7,.55))/.24,emblem,tt*.9);
      tagMask=rooftopTagInk(vec2(uv.x-.5,uv.y-.12),tag,.065);
      bg+=aux*.07*(1.-smoothstep(.012,.02,abs(uv.x-.55)));
    }else if(lay==4){
      bg=vec3(.007,.013,.025)+vInk*.03+aux*.02*step(.5,fract(uv.y*11.));
      float tile=fract(uv.x*1.35-tt*(.05+vSeed*.04));
      wordMask=rooftopWordInk(vec2(tile-.5,uv.y-.52),word,min(.2,.74/(rooftopWordLength(word)*.9)));
      float tile2=fract(uv.x*2.1+tt*.035+.31);
      tagMask=rooftopTagInk(vec2(tile2-.5,uv.y-.18),tag,.07);
      embMask=rooftopEmblem((uv-vec2(.8,.83))/.17,emblem,tt);
      float rail=max(1.-smoothstep(.01,.02,abs(uv.y-.65)),1.-smoothstep(.01,.02,abs(uv.y-.39)));
      bg+=aux*.12*rail;
    }else{
      bg=vec3(.008,.015,.027)+vInk*.03*step(.5,fract(uv.x*6.+vSeed))+aux*.02*step(.5,fract(uv.y*6.));
      float arc=abs(length(uv-vec2(.72,.3))-.27);
      bg+=aux*.16*(1.-smoothstep(.006,.016,arc))*step(.0,sin(atan(uv.y-.3,uv.x-.72)*3.+tt*.25));
      wordMask=rooftopWordInk(vec2(uv.x-.36,uv.y-.72),word,wordSize*.68);
      embMask=rooftopEmblem((uv-vec2(.72,.3))/.2,emblem,tt);
      tagMask=rooftopTagInk(vec2(uv.y-.5,uv.x-.1),tag,.045);
    }
    float edgeDist=min(min(uv.x,1.-uv.x),min(uv.y,1.-uv.y));
    float rim=1.-smoothstep(.004,.012,abs(edgeDist-.025));
    vec3 emission=key*(wordMask*1.55+embMask*1.35+rim*.35)
      +aux*(tagMask*1.2+rim*.25)
      +key*sweep*.10+aux*beam*.05;
    emission*=flicker;
    vec3 panel=bg*(.94+.06*cos(uv.y*150.-tt*2.))*flicker;
    float eyeDistance=distance(cameraPosition,vWorld);
    float baseHaze=1.-exp(-pow(eyeDistance*density,2.));
    float glowTransmission=exp(-pow(eyeDistance*density*.42,2.));
    if(holo>.5){
      float holoScan=.82+.18*sin(uv.y*190.-clock*4.5+vSeed*30.);
      float frame=(1.-smoothstep(.008,.02,abs(edgeDist-.018)))+rim*.8;
      vec3 holoEmission=(emission+aux*frame*(1.3+.5*flicker))*holoScan;
      float alpha=vFade*glowTransmission*clamp(.12+dot(holoEmission,vec3(.333))*.55+frame*.25,0.,.95);
      gl_FragColor=vec4(bg*.5+holoEmission,alpha);
    }else{
      gl_FragColor=vec4(mix(panel,haze,baseHaze)+emission*glowTransmission,1.);
    }
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
  }`

type Creative = {
  word: number
  tag: number
  emblem: number
  layout: number
  anim: number
  seed: number
  ink: [number, number, number]
  accent: [number, number, number]
}

function creativeFor(index: number): Creative {
  const palette = palettes[(index * 5 + Math.floor(index / 12)) % palettes.length]
  const lin = (hex: number) => {
    const c = new T.Color(hex)
    return [c.r, c.g, c.b] as [number, number, number]
  }
  return {
    word: index % words.length,
    tag: (index * 7 + Math.floor(index / words.length) * 11) % tags.length,
    emblem: (index * 3 + Math.floor(index / 4)) % 9,
    layout: (index * 5) % 6,
    anim: (index + Math.floor(index / 4)) % 6,
    seed: (index * 0.6180339887 + 0.173) % 1,
    ink: lin(palette[0]),
    accent: lin(palette[1]),
  }
}

const echoFades = [0.86, 0.5, 0.29, 0.17, 0.095, 0.05]

export function buildRooftopAds(ads: RooftopAd[], clock: { value: number }) {
  const group = new T.Group()
  group.name = 'rooftop-advertisements'
  if (!ads.length) return group
  const haze = new T.Color(horizon)
  const frameGeo = frameGeometry()
  const baseScreenGeo = new T.PlaneGeometry(1, 1).translate(0, 0.72, 0.012)
  const echoGeo = new T.PlaneGeometry(1, 1)
  const basePoses: T.Matrix4[] = []
  const echoPoses: T.Matrix4[] = []
  const echoes: { creative: Creative; fade: number }[] = []
  const creatives: Creative[] = []
  const pose = new T.Object3D()
  ads.forEach((ad, index) => {
    const creative = creativeFor(index)
    creatives.push(creative)
    pose.position.set(ad.x, ad.y, ad.z)
    pose.rotation.set(0, ad.yaw, 0)
    pose.scale.setScalar(ad.width)
    pose.updateMatrix()
    basePoses.push(pose.matrix.clone())
    if (!ad.sky) return
    const count = 5 + (index % 2)
    const S = ad.width
    const zLocal = 0.012 * S
    const wx = ad.x + Math.sin(ad.yaw) * zLocal
    const wz = ad.z + Math.cos(ad.yaw) * zLocal
    for (let level = 0; level < count; level++) {
      const yLocal = 1.9 + level * 1.08
      pose.position.set(wx, ad.y + yLocal * S, wz)
      pose.rotation.set(0, ad.yaw, 0)
      pose.scale.set(S, S, S)
      pose.updateMatrix()
      echoPoses.push(pose.matrix.clone())
      echoes.push({ creative, fade: echoFades[level] })
    }
  })
  const setVec3 = (geometry: T.BufferGeometry, name: string, values: number[][]) =>
    geometry.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(values.flat()), 3))
  const setVec1 = (geometry: T.BufferGeometry, name: string, values: number[]) =>
    geometry.setAttribute(name, new T.InstancedBufferAttribute(new Float32Array(values), 1))

  // Physical frame: one shared unit geometry, tinted per instance by adInk.
  frameGeo.setAttribute(
    'adInk',
    new T.InstancedBufferAttribute(new Float32Array(creatives.flatMap((c) => c.ink)), 3),
  )
  const frames = new T.InstancedMesh(frameGeo, new T.ShaderMaterial({
    vertexColors: true,
    uniforms: { clock, haze: { value: haze }, density: { value: density } },
    vertexShader: frameVertex,
    fragmentShader: frameFragment,
  }), basePoses.length)
  basePoses.forEach((m, i) => frames.setMatrixAt(i, m))
  frames.computeBoundingSphere()
  group.add(frames)

  // Solid square screens.
  setVec1(baseScreenGeo, 'adWord', creatives.map((c) => c.word))
  setVec1(baseScreenGeo, 'adTag', creatives.map((c) => c.tag))
  setVec1(baseScreenGeo, 'adEmblem', creatives.map((c) => c.emblem))
  setVec1(baseScreenGeo, 'adLayout', creatives.map((c) => c.layout))
  setVec1(baseScreenGeo, 'adAnim', creatives.map((c) => c.anim))
  setVec1(baseScreenGeo, 'adSeed', creatives.map((c) => c.seed))
  setVec1(baseScreenGeo, 'adFade', creatives.map(() => 1))
  setVec3(baseScreenGeo, 'adInk', creatives.map((c) => c.ink))
  setVec3(baseScreenGeo, 'adAccent', creatives.map((c) => c.accent))
  const screenMaterial = new T.ShaderMaterial({
    uniforms: { clock, haze: { value: haze }, density: { value: density }, holo: { value: 0 } },
    vertexShader: screenVertex,
    fragmentShader: screenFragment,
  })
  const screens = new T.InstancedMesh(baseScreenGeo, screenMaterial, basePoses.length)
  basePoses.forEach((m, i) => screens.setMatrixAt(i, m))
  screens.computeBoundingSphere()
  group.add(screens)

  // Sky-reaching holographic echoes stacked above selected rooftops.
  if (echoPoses.length) {
    const echoCreative = echoes.map((e) => e.creative)
    setVec1(echoGeo, 'adWord', echoCreative.map((c) => c.word))
    setVec1(echoGeo, 'adTag', echoCreative.map((c) => c.tag))
    setVec1(echoGeo, 'adEmblem', echoCreative.map((c) => c.emblem))
    setVec1(echoGeo, 'adLayout', echoCreative.map((c) => c.layout))
    setVec1(echoGeo, 'adAnim', echoCreative.map((c) => c.anim))
    setVec1(echoGeo, 'adSeed', echoCreative.map((c) => c.seed))
    setVec1(echoGeo, 'adFade', echoes.map((e) => e.fade))
    setVec3(echoGeo, 'adInk', echoCreative.map((c) => c.ink))
    setVec3(echoGeo, 'adAccent', echoCreative.map((c) => c.accent))
    const echoesMesh = new T.InstancedMesh(echoGeo, new T.ShaderMaterial({
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      uniforms: { clock, haze: { value: haze }, density: { value: density }, holo: { value: 1 } },
      vertexShader: screenVertex,
      fragmentShader: screenFragment,
    }), echoPoses.length)
    echoPoses.forEach((m, i) => echoesMesh.setMatrixAt(i, m))
    echoesMesh.computeBoundingSphere()
    group.add(echoesMesh)
  }
  return group
}
