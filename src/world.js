import * as T from 'three'
import { channel, height, pad } from './land.js'
import { createNoiseTextures } from './noise.js'
import { mulberry32 } from './core.js'

export const common = /*glsl*/ `
uniform float t,day,bolt;
uniform vec3 sun,heli;
uniform sampler2D tex,bump;
vec4 field(vec2 p){return texture2D(tex,p);}
float sq(float f){return f*f;}
float satur(float f){return clamp(f,0.,1.);}
vec3 horizon(vec3 d){
  float a=length(d-sun);
  return mix(vec3(.031,.044,.085)+bolt*vec3(.036,.042,.089),
    vec3(.54,.41,.39)+vec3(.78,.42,.155)*exp(-a*3.),day);
}
vec3 mist(vec3 c,vec3 p){
  vec3 d=p-cameraPosition;
  float dist=length(d);
  float fog=1.-exp(-dist*(.00044+.0006*day)*smoothstep(25.,350.,dist));
  fog=mix(fog,1.,day*.85*exp(-max(0.,p.y-110.)*.02)*smoothstep(130.,910.,dist));
  return mix(c,horizon(normalize(d)),fog);
}
`
const terrain =
  common +
  /*glsl*/ `
varying vec3 P,N;
varying float D;
void main(){
  float dist=distance(P,cameraPosition);
  float r=length(P.xz);
  vec2 st=P.xz+P.y*vec2(.17,.26);
  vec4 f=field(st*.0027),m=field(st*.016),s=field(st*.134);
  vec2 slope=texture2D(bump,st*.038).rg+texture2D(bump,st*.165).rg-1.;
  vec3 n=normalize(N+vec3(slope.x,.08*m.b,slope.y)*.53);
  float vein=smoothstep(.22,.68,m.r*.45+f.g*.55);
  float value=(.21+f.b*.8+m.b*.41+s.b*.33)*(.31+.75*vein)*(.5+.5*N.y);
  vec3 dir=normalize(vec3(-.51,.63,-.7));
  float light=max(dot(dir,n),0.);
  vec3 cold=vec3(.003,.005,.012)+vec3(.009,.015,.03)*light;
  cold+=bolt*(.02+.31*max(0.,dot(n,normalize(vec3(-P.x,480.-P.y,-P.z)))))*vec3(.17,.19,.37);
  vec3 warm=vec3(.037,.041,.069)*(.25+.75*n.y)+vec3(.43,.224,.125)*max(0.,dot(n,sun));
  vec3 rock=value*mix(cold,warm,day);
  vec3 view=normalize(cameraPosition-P);
  float glint=pow(max(0.,dot(reflect(-sun,n),view)),13.);
  rock+=vec3(.24,.123,.055)*glint*day;
  float d=D+(m.g-.5)*5.+(s.g-.5)*1.5;
  float fire=exp(-max(0.,d)*.088);
  float uplight=exp(-max(r-80.,0.)*.011);
  vec3 c=rock+(fire*.22+uplight*.41)*vec3(1.,.062,.006)*value*(.15+max(0.,dot(n,normalize(vec3(-P.x,155.,-P.z)))));
  if(d<3.){
    vec2 flow=P.xz/max(20.,r);
    vec2 q=P.xz-t*flow*1.27;
    vec4 a=field(q*.012);
    vec2 w=q+6.*(a.rg-.5)+1.9*(field(q*.047).gb-.5)+.54*(field(q*.19).gb-.5);
    vec4 j=field(w*.009), k=field(w*.043), v=field(w*.096);
    float edge=abs(j.g-.495+.06*(k.g-.5));
    float split=abs(k.r-.5+(v.r-.5)*.13);
    float thin=1.-smoothstep(.002,.022,min(edge,split*1.6));
    float rim=(1.-smoothstep(.04,1.12,abs(d+1.35)))*smoothstep(.25,.68,a.g*.58+f.b*.42);
    float plates=smoothstep(.44,.75,.6*j.r+.22*k.g+.18*a.g+.22*uplight+.058*sin(t*.6+j.r*8.));
    float hot=satur(.023+thin*(.23+.66*v.r)+.56*rim+plates*.83+.45*smoothstep(80.,20.,r));
    vec3 lava=vec3(7.*hot*hot,1.18*pow(hot,4.),.045*pow(hot,7.))*(.51+.9*v.b);
    lava+=vec3(.018,.019,.023)*k.g+.46*rock;
    c=mix(c,lava,1.-smoothstep(-.71,-.13,d));
  }
  float shadow=exp(-sq(length((P.xz-heli.xz)*vec2(.28,.19))))*exp(-abs(P.y-heli.y)*.085);
  vec2 sp=(P.xz-vec2(135.,-1090.))/vec2(19.3);
  c*=(1.-.82*shadow)*(1.-.42*(1.-smoothstep(.99,1.064,length(sp))));
  c*=1.-day*.42*(1.-smoothstep(.96,1.08,length(sp+vec2(.071,-.29))));
  gl_FragColor=vec4(mist(c,P),1.);
}`
const sky =
  common +
  /*glsl*/ `
varying vec3 dir;
void main(){
  vec3 d=normalize(dir);
  float h=max(0.,d.y),a=length(d-sun);
  vec3 hi=mix(vec3(.0015,.0035,.014),vec3(.046,.113,.26),day);
  vec3 c=mix(hi,horizon(d),exp(-h*5.4));
  vec2 uv=d.xz/(h+.14)*.055+vec2(.00055*t,0.);
  vec4 v=field(uv),f=field(uv*2.7+v.rr*.087);
  float clouds=smoothstep(.31,.7,v.r*.62+v.g*.23+f.g*.15);
  c=mix(c,c*.38+mix(vec3(.005,.007,.014),vec3(.52,.205,.077)*exp(-h*4.),day)*f.g,clouds*.78);
  c+=day*vec3(1.4,.72,.26)*(1.2*exp(-a*16.)+4.*exp(-a*48.)+6.*(1.-smoothstep(.018,.0195,a)));
  c+=bolt*vec3(.052,.059,.12)*v.r;
  gl_FragColor=vec4(c,1.);
}`
function grid() {
  const axis = (num, edge, span) =>
    Array.from({ length: num * 2 + 1 }, (_, i) => {
      const a = Math.abs(i - num)
      return Math.sign(i - num) * (a * span + Math.pow(Math.max(0, a - edge) / (num - edge), 3) * 5200)
    })
  const X = axis(302, 190, 3.7),
    Z = axis(444, 341, 3.55)
  const geo = new T.PlaneGeometry(1, 1, X.length - 1, Z.length - 1)
  const pos = geo.attributes.position,
    dist = new Float32Array(pos.count)
  let i = 0
  for (const z of Z)
    for (const x of X) {
      const r = Math.hypot(x, z),
        d = channel(x, z, r)
      pos.setXYZ(i, x, height(x, z, r, d), z)
      dist[i++] = d
    }
  geo.computeVertexNormals()
  geo.setAttribute('channel', new T.BufferAttribute(dist, 1))
  return geo
}
export function world(scene) {
  const { noise, normal } = createNoiseTextures()
  const skyMap = document.createElement('canvas')
  skyMap.width = 512
  skyMap.height = 256
  const pen = skyMap.getContext('2d'),
    ramp = pen.createLinearGradient(0, 0, 0, 256)
  for (const [k, c] of [
    [0, '#4f6380'],
    [0.38, '#98acd5'],
    [0.46, '#d8e8ff'],
    [0.5, '#34252d'],
    [0.68, '#181519'],
    [1, '#513027'],
  ])
    ramp.addColorStop(k, c)
  pen.fillStyle = ramp
  pen.fillRect(0, 0, 512, 256)
  pen.fillStyle = '#ef6a2a'
  pen.fillRect(93, 117, 45, 18)
  scene.environment = new T.CanvasTexture(skyMap)
  scene.environment.colorSpace = T.SRGBColorSpace
  scene.environment.mapping = T.EquirectangularReflectionMapping
  scene.environmentIntensity = 0.27
  const u = {
    tex: { value: noise },
    bump: { value: normal },
    bolt: { value: 0 },
    day: { value: 0 },
    t: { value: 0 },
    sun: { value: new T.Vector3(0.29, 0.142, -1).normalize() },
    heli: { value: new T.Vector3() },
  }
  const ground = new T.Mesh(
    grid(),
    new T.ShaderMaterial({
      uniforms: u,
      fragmentShader: terrain,
      vertexShader: `attribute float channel;varying float D; varying vec3 P,N;
      void main(){D=channel;P=position;N=normal;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
    }),
  )
  scene.add(ground)
  const dome = new T.Mesh(
    new T.SphereGeometry(7200, 48, 32),
    new T.ShaderMaterial({
      uniforms: u,
      depthWrite: false,
      side: T.BackSide,
      fragmentShader: sky,
      vertexShader: `varying vec3 dir;void main(){dir=position;gl_Position=projectionMatrix*viewMatrix*vec4(position+cameraPosition,1.);}`,
    }),
  )
  dome.frustumCulled = false
  dome.renderOrder = 3
  scene.add(dome)
  const fill = new T.HemisphereLight(0x97bfff, 0xff5930, 0.56),
    sun = new T.DirectionalLight(0xffc8a8, 1.8)
  const flare = new T.DirectionalLight(0xff4519, 2.6),
    cold = new T.DirectionalLight(0xa3baff, 1)
  scene.add(fill, sun, flare, cold)
  sun.castShadow = true
  sun.shadow.mapSize.set(2048, 2048)
  Object.assign(sun.shadow.camera, { left: -38, right: 38, top: 38, bottom: -38, near: 1, far: 190 })
  sun.shadow.camera.updateProjectionMatrix()
  sun.shadow.bias = -0.00028
  sun.shadow.normalBias = 0.024
  sun.target.position.set(...pad)
  scene.add(sun.target)
  cold.position.set(-0.6, 0.8, -0.5)
  sun.position.copy(u.sun.value).multiplyScalar(100).add(sun.target.position)
  const rng = mulberry32(412)
  const rocks = new T.InstancedMesh(
    new T.DodecahedronGeometry(1, 1),
    new T.MeshStandardMaterial({ flatShading: true }),
    15000,
  )
  const obj = new T.Object3D()
  for (let i = 0; i < rocks.count; i++) {
    const x = i < 2600 ? pad[0] + (rng() - 0.5) * 219 : (rng() - 0.5) * 1450
    const z = i < 2600 ? pad[2] + (rng() - 0.5) * 211 : (rng() - 0.5) * 2730
    const size = (i < 2600 ? 0.13 : 0.74) + Math.pow(rng(), 5) * (i < 2600 ? 1.49 : 3.9)
    if (channel(x, z) < size || Math.hypot(x - pad[0], z - pad[2]) < 24) {
      i--
      continue
    }
    obj.scale.set(size, size * (0.27 + 0.63 * rng()), size * 0.8)
    obj.position.set(x, height(x, z) - 0.48 * size - 0.48, z)
    obj.rotation.set(rng(), rng() * 6, rng() * 0.7)
    obj.updateMatrix()
    rocks.setMatrixAt(i, obj.matrix)
    rocks.setColorAt(i, new T.Color(0x5f5960).multiplyScalar(0.43 + rng() * 0.4))
  }
  scene.add(rocks)
  scene.fog = new T.FogExp2(0x30364a, 0.00065)
  return {
    u,
    update(s, light) {
      u.heli.value.set(s.x, s.y, s.z)
      u.day.value = s.dawn
      u.bolt.value = light
      u.t.value = s.clock
      fill.intensity = 0.28 + 0.27 * s.dawn + 0.32 * light
      fill.groundColor.set(0xff4e1b).lerp(new T.Color(0x483d38), s.dawn)
      cold.intensity = 0.36 + light * 2.2
      sun.intensity = 3.6 * s.dawn
      flare.position.set(-s.x, 336 - s.y, -s.z)
      flare.intensity = (1 - s.dawn) * (0.52 + 5 * Math.exp(-Math.hypot(s.x, s.z) / 410))
      scene.fog.color.set(0x333c58).lerp(new T.Color(0xc4abb2), s.dawn)
      scene.fog.density = 0.00083 + s.dawn * 0.00057
    },
  }
}
