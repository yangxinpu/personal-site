import { brands, letters } from './campaigns'

// Compile the same bent-glass alphabet used on the physical shop signs into distance functions.
// A fragment evaluates just the letter it occupies. No font atlas or raster image is needed.
const glyphs = Object.entries(letters)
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
const wordCases = brands
  .map(([word], i) => {
    const chars = [...word].map((letter, j) => `if (slot==${j}) return glyph${letter}(p);`).join('')
    return `if (brand==${i}){${chars}return 2.;}`
  })
  .join('\n')
const colors = brands
  .map(([, hex], i) => {
    const rgb = [16, 8, 0].map((shift) => (((hex >> shift) & 255) / 255) ** 2.2).map((v) => v.toFixed(4))
    return `if (brand==${i}) return vec3(${rgb.join(',')});`
  })
  .join('\n')

export const glyphMedia = `
  float strokeDistance(vec2 p,vec2 a,vec2 b){
    vec2 ab=b-a;return length(p-a-ab*clamp(dot(p-a,ab)/dot(ab,ab),0.,1.));
  }
  ${glyphs}
  float letterInk(int brand,int slot,vec2 p){${wordCases}return 2.;}
  vec3 phosphor(int brand){${colors}return vec3(1.);}
  float wordInk(vec2 p,int brand,float size){
    float count=(brand==2||brand==4)?3.:4.;
    vec2 q=p/size+vec2(count*.45-.095,.5);
    if(q.x<-.07 || q.x>count*.9 || q.y<-.10 || q.y>1.10)return 0.;
    int slot=int(floor((q.x+.08)/.9));
    float d=letterInk(brand,slot,vec2(q.x-float(slot)*.9,q.y));
    return 1.-smoothstep(.050,.072+min(.10,fwidth(q.y)),d);
  }
  float emblem(vec2 p,int brand,float time){
    float r=length(p),a=atan(p.y,p.x+.00001);
    float aa=clamp(fwidth(r),.003,.035);
    if(brand==0){
      // A split lightning ribbon inside an open power dial.
      float bolt=min(strokeDistance(p,vec2(.31,.72),vec2(-.21,.06)),
                     min(strokeDistance(p,vec2(-.21,.06),vec2(.18,.06)),strokeDistance(p,vec2(.18,.06),vec2(-.30,-.73))));
      return max(1.-smoothstep(.075,.09+aa,bolt),(1.-smoothstep(.018,.035+aa,abs(r-.82)))*step(-.55,cos(a)));
    }
    if(brand==1){
      float band=floor((p.x+1.)*10.);
      float extent=.18+.58*pow(abs(sin(band*.51+time*.51)*cos(band*.23-time*.29)),.8);
      return (1.-smoothstep(.12,.38,abs(fract((p.x+1.)*10.)-.5)))*(1.-smoothstep(extent,extent+.045,abs(p.y)))*step(abs(p.x),.92);
    }
    if(brand==2){
      float aperture=abs(r-(.44+.15*cos(6.*a-time*.38)));
      return max(1.-smoothstep(.035,.054+aa,aperture),max(1.-smoothstep(.017,.034+aa,abs(r-.79)),1.-smoothstep(.07,.13,r)));
    }
    if(brand==3){
      float star=abs(pow(abs(p.x),.55)+pow(abs(p.y),.55)-.84);
      float halo=abs(r-.81);
      return max(1.-smoothstep(.040,.069+aa,star),(1.-smoothstep(.012,.032+aa,halo))*step(.47,cos(a*3.-time*.26)));
    }
    float spin=time*.17;
    vec2 q=mat2(cos(spin),-sin(spin),sin(spin),cos(spin))*p;
    float orbit=abs(length(vec2(q.x,q.y*2.2))-.75);
    float second=abs(length(vec2(q.x*1.9,q.y))-.66);
    return max(1.-smoothstep(.026,.052+aa,min(orbit,second)),1.-smoothstep(.11,.17,r));
  }
`
export const facadeMedia = `
  varying vec3 mediaCoords, mediaFormat;
  ${glyphMedia}
  vec4 campaignLight(float time){
    float code=mediaFormat.z;
    if(abs(code)<.5 || abs(normalize(wallNormal).y)>.72)return vec4(0.);
    int brand=int(abs(code)+.5)-1;
    vec2 p=mediaCoords.xz/max(max(abs(mediaCoords.x),abs(mediaCoords.z)),.001);
    bool front=abs(p.y)>=abs(p.x);
    vec2 uv=vec2(.5+.5*(front?sign(p.y)*p.x:-sign(p.x)*p.y),mediaCoords.y);
    float aspect=front?mediaFormat.x:mediaFormat.y;
    bool wrap=code>0.;
    if(!wrap){
      // Two real LED bays on the curtain wall, with the floor spandrels left exposed between them.
      float bottom=front?.24:.48;
      float height=clamp(aspect*.53,.11,.30);
      uv=(uv-vec2(.08,bottom))/vec2(.84,height);
      if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.))))return vec4(0.);
      aspect*=.84/height;
    }
    vec3 ink=phosphor(brand);
    float art=wrap?emblem(vec2(uv.x-.5,(uv.y-.59)/aspect)/.42,brand,time)
                  :emblem(vec2(uv.x-.77,(uv.y-.5)/aspect)/.19,brand,time);
    float text=wrap?wordInk(vec2(uv.x-.5,(uv.y-.30)/aspect),brand,.235)
                   :wordInk(vec2(uv.x-.30,(uv.y-.49)/aspect),brand,.143);
    float diagonal=fract(uv.y*2.3+.26*uv.x+float(brand)*.18);
    float field=smoothstep(.20,.23,diagonal)*(1.-smoothstep(.55,.59,diagonal));
    float rule=(1.-smoothstep(.002,.008,abs(uv.x-.055)))*step(.07,uv.y)*step(uv.y,.93);
    float data=(1.-smoothstep(.007,.016,abs(uv.y-.14)))*step(.35,fract(uv.x*34.))*step(.09,uv.x)*step(uv.x,.68);
    float scan=.93+.07*cos(uv.y*90.-time*1.4);
    vec3 display=vec3(.009,.017,.026)+ink*(.055+.16*field+1.74*art*scan+rule*.69+data*.77);
    display+=mix(ink,vec3(1.),.62)*text*1.65;
    // Floor rails and mullions interrupt the LEDs at the real-world dimensions of the modules.
    vec3 n=normalize(wallNormal);
    float horizontal=dot(world,normalize(vec3(n.z+.0001,0.,-n.x)));
    vec2 seam=abs(fract(vec2(horizontal/1.35,world.y/3.6)+.5)-.5);
    vec2 pixel=fwidth(vec2(horizontal/1.35,world.y/3.6));
    float module=smoothstep(.0,.026+min(pixel.x,.07),seam.x)*smoothstep(.0,.024+min(pixel.y,.06),seam.y);
    display*=.68+.32*module;
    return vec4(display,wrap?.84:.94);
  }`
