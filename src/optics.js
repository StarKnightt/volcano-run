import * as T from 'three'
import { mulberry32 } from './core.js'
import { common } from './world.js'
const vertexShader = `varying vec2 v; void main(){v=uv;gl_Position=vec4(position.xy,0.,1.);}`
const smoke =
  common +
  /*glsl*/ `
uniform highp sampler3D volume;
uniform mat4 inverseView,unproject;
uniform vec3 eye;
uniform sampler2D depthMap;
varying vec2 v;
float noise3(vec3 p){return texture(volume,p/64.).r;}
float field3(vec3 p){
  float a=noise3(p);p=p.yzx*2.13+10.4;
  float b=noise3(p);p=p.zxy*2.21+3.7;
  return a*.49+b*.242+.17*noise3(p)+.098*noise3(p*2.9);
}
float cloud(vec3 p) {
  float h=p.y-311.;
  float r=length(p.xz-vec2(h*.42,-24.));
  float width=93.+max(h,0.)*.51;
  float shape=1.-r/width;
  float veil=length(vec2((p.x-115.)*.53,p.z+50.+p.x*.21));
  shape=max(shape,min(1.-veil/154.,1.-abs(p.y-345.)/112.));
  shape=min(shape,(p.y-205.)/120.);
  if(shape<-.53)return 0.;
  vec3 q=(p-vec3(t*5.,t*13.,0.))*.0105;
  q+=1.06*noise3(q*.56);
  float a=field3(q);
  return max(0.,.87*shape+(a-.52)*2.72);
}
void main(){
  vec4 ndc=unproject*vec4(v*2.-1.,texture2D(depthMap,v).x*2.-1.,1.);
  vec3 ray=mat3(inverseView)*ndc.xyz/ndc.w;
  float endDist=length(ray);
  ray/=endDist;
  vec3 center=eye-vec3(154.,630.,-24.);
  float b=dot(center,ray),det=b*b-dot(center,center)+675.*675.;
  if(det<0.||day>.998){gl_FragColor=vec4(0);return;}
  float a=max(0.,-b-sqrt(det));
  endDist=min(endDist,-b+sqrt(det));
  float stride=clamp((endDist-a)/53.,4.,23.);
  vec3 hash=fract(gl_FragCoord.xyx*vec3(.1031,.103,.0973));hash+=dot(hash,hash.yzx+33.33);
  float jitter=.5+.21*(fract((hash.x+hash.y)*hash.z)-.5);
  vec4 sum=vec4(0.);
  for(int i=0;i<54;i++){
    float lengthAlong=a+(float(i)+jitter)*stride;
    if(lengthAlong>endDist||sum.a>.991)break;
    vec3 p=eye+ray*lengthAlong;
    float rho=cloud(p);
    if(rho<.007)continue;
    float height=p.y-319.;
    float r=length(p-vec3(0.,337.,0.));
    float light=exp(-4.*cloud(p+vec3(-27.,39.,26.))-1.41*rho);
    float eruption=exp(-r*.0097)*(.18+light+.32*noise3(p*.027-t*.03));
    float electric=bolt*(.12+1.4*exp(-length(p-vec3(-65.,605.,0.))*.0048));
    vec3 col=vec3(.004,.006,.012)+light*vec3(.058,.068,.095);
    col+=electric*vec3(.32,.37,.79)*(.16+light);
    col+=vec3(2.75,.196,.018)*eruption;
    col+=vec3(2.8,.75,.037)*sq(eruption);
    float alpha=1.-exp(-.052*stride*rho);
    sum+=(1.-sum.a)*vec4(col,1.)*alpha;
  }
  gl_FragColor=sum*(1.-day);
}`
const combine = /*glsl*/ `
uniform sampler2D base,haze,depthMap,tex;
uniform float t,heat;
varying vec2 v;
void main(){
  vec3 c=texture2D(base,v).rgb;
  vec4 ash=texture2D(haze,v);
  float far=smoothstep(.996,.999,texture2D(depthMap,v).r);
  float fire=smoothstep(.18,1.4,c.r-c.b*2.);
  vec2 offset=texture2D(tex,v*vec2(2.,.62)-vec2(.02,.34)*t).gb-.5;
  // Reuse the rising lava noise, leaving the nearby cockpit and aircraft steady.
  c=texture2D(base,v+offset*(.003*fire+.005*heat*far)).rgb;
  float light=c.b>c.r?.72*smoothstep(.08,3.9,c.b):.88*smoothstep(1.1,4.,c.r);
  vec3 col=mix(c,c*(1.-ash.a)+ash.rgb,far*(1.-.88*light));
  vec2 frame=4.*v*(1.-v);
  float rim=1.-frame.x*frame.y;
  col+=vec3(.16,.022,.002)*heat*rim*rim*rim;
  gl_FragColor=vec4(col,1.);
}`
const filter = /*glsl*/ `
uniform sampler2D img;
uniform vec2 pixel;
uniform float bright;
varying vec2 v;
void main(){
  vec3 col=vec3(0.);
  for(int i=-1;i<=1;i++)for(int j=-1;j<=1;j++){
    vec3 s=texture2D(img,v+pixel*vec2(i,j)*1.12).rgb;
    col+=min(vec3(7.),max(vec3(0.),s-bright))*float((2-abs(i))*(2-abs(j)))*.0625;
  }
  gl_FragColor=vec4(col,1.);
}`
const finish = /*glsl*/ `
varying vec2 v;
uniform sampler2D img,l1,l2,l3,l4,l5;
uniform vec2 pixel;
vec3 sampleColor(vec2 uv){return texture2D(img,uv).rgb;}
float luma(vec3 c){return dot(c,vec3(.299,.587,.114));}
void main(){
  vec3 col=sampleColor(v);
  float a=luma(sampleColor(v+pixel*vec2(-1.,1.))), b=luma(sampleColor(v+pixel));
  float c=luma(sampleColor(v-pixel)), d=luma(sampleColor(v+pixel*vec2(1.,-1.)));
  vec2 slope=vec2(c+d-a-b,a+c-b-d);
  vec2 delta=pixel*clamp(slope/(min(abs(slope.x),abs(slope.y))+.031*(a+b+c+d)+.002),-4.,4.);
  col=.5*col+.25*(sampleColor(v+.25*delta)+sampleColor(v-.25*delta));
  col+=.118*texture2D(l1,v).rgb+.145*texture2D(l2,v).rgb+.19*texture2D(l3,v).rgb+.21*texture2D(l4,v).rgb+.32*texture2D(l5,v).rgb;
  col*=1.1;
  col=col*(1.+.05*col)/(1.+col);
  gl_FragColor=vec4(col,1.);
  #include <colorspace_fragment>
}`
export function optics(renderer, scene, camera, u) {
  const target = () => new T.WebGLRenderTarget(1, 1, { type: T.HalfFloatType, depthBuffer: false })
  const base = target(),
    haze = target(),
    merged = target(),
    levels = Array.from({ length: 5 }, target)
  base.depthBuffer = true
  base.depthTexture = new T.DepthTexture(1, 1)
  const pixels = new Uint8Array(64 ** 3),
    rng = mulberry32(113)
  for (let i = 0; i < pixels.length; i++) pixels[i] = rng() * 255
  const volume = new T.Data3DTexture(pixels, 64, 64, 64)
  volume.format = T.RedFormat
  volume.minFilter = volume.magFilter = T.LinearFilter
  volume.wrapS = volume.wrapT = volume.wrapR = T.RepeatWrapping
  volume.needsUpdate = true
  const pass = (fragmentShader, data) =>
    new T.ShaderMaterial({
      vertexShader,
      fragmentShader,
      depthTest: false,
      depthWrite: false,
      uniforms: {
        ...u,
        ...Object.fromEntries(Object.entries(data).map(([k, value]) => [k, { value }])),
      },
    })
  const gas = pass(smoke, {
    volume,
    eye: camera.position,
    inverseView: camera.matrixWorld,
    unproject: camera.projectionMatrixInverse,
    depthMap: base.depthTexture,
  })
  const comp = pass(combine, { base: base.texture, haze: haze.texture, depthMap: base.depthTexture, heat: 0 })
  const scale = pass(filter, { pixel: new T.Vector2(), img: null, bright: 0 })
  const out = pass(finish, {
    pixel: new T.Vector2(),
    img: merged.texture,
    ...Object.fromEntries(levels.map((o, i) => ['l' + (i + 1), o.texture])),
  })
  const quad = new T.Mesh(new T.PlaneGeometry(2, 2), out),
    cam = new T.Camera()
  quad.frustumCulled = false
  function draw(m, dest) {
    quad.material = m
    renderer.setRenderTarget(dest)
    renderer.render(quad, cam)
  }
  return (heat) => {
    const { width: w, height: h } = renderer.domElement
    if (base.width !== w || base.height !== h) {
      base.setSize(w, h)
      merged.setSize(w, h)
      haze.setSize(Math.ceil(w / 2), Math.ceil(h / 2))
      levels.forEach((r, i) => r.setSize(Math.ceil(w / 2 ** (i + 1)), Math.ceil(h / 2 ** (i + 1))))
      out.uniforms.pixel.value.set(1 / w, 1 / h)
    }
    renderer.setRenderTarget(base)
    renderer.render(scene, camera)
    draw(gas, haze)
    comp.uniforms.heat.value = heat
    draw(comp, merged)
    let prev = merged
    for (const level of levels) {
      scale.uniforms.img.value = prev.texture
      scale.uniforms.bright.value = prev === merged ? 0.65 : 0
      scale.uniforms.pixel.value.set(1 / prev.width, 1 / prev.height)
      draw(scale, level)
      prev = level
    }
    draw(out, null)
  }
}
