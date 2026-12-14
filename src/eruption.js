import * as T from 'three'
import { bombAt, bombs, shotSlots, stormPeriod } from './flight.js'
import { mulberry32 } from './core.js'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

const V = T.Vector3
function lightning(scene, seed) {
  const rng = mulberry32(seed)
  const paths = []
  function arc(a, b, width, depth, dir = 0) {
    let pts = [a, b]
    for (let i = 0; i < 6; i++) {
      const next = []
      for (let j = 1; j < pts.length; j++) {
        const p = pts[j - 1],
          q = pts[j]
        const mid = p.clone().lerp(q, 0.5)
        mid.addScaledVector(new V(rng() - 0.5, rng() - 0.5, rng() - 0.5), p.distanceTo(q) * 0.365)
        next.push(p, mid)
      }
      pts = [...next, b]
    }
    const path = new T.TubeGeometry(new T.CatmullRomCurve3(pts), 96, width, 5, false)
    const att = path.attributes.uv,
      weights = []
    for (let j = 0; j < att.count; j++) weights.push((0.18 + depth * 0.42) * (1 - att.getX(j) ** 3))
    path.setAttribute('strength', new T.Float32BufferAttribute(weights, 1))
    paths.push(path)
    if (depth > 0)
      for (let i = 0; i < 4; i++) {
        const start = pts[4 + i * 14 + Math.floor(rng() * 9)]
        const side = dir || (i % 2 === 0 ? 1 : -1)
        const end = start
          .clone()
          .addScaledVector(
            new V(side * (0.49 + 0.44 * rng()), -0.28 - 0.74 * rng(), rng() - 0.5),
            a.distanceTo(b) * (0.17 + rng() * 0.27),
          )
        arc(start, end, width * 0.66, depth - 1, side)
      }
  }
  arc(new V(85 + rng() * 105, 880, 99), new V(-114 - rng() * 81, 380 + rng() * 100, 89), 0.8, 2)
  arc(new V(251, 830, 65), new V(289 + rng() * 110, 501, 86), 0.54, 2, 1)
  const bolt = new T.Mesh(
    mergeGeometries(paths),
    new T.ShaderMaterial({
      uniforms: { amp: { value: 1 } },
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `attribute float strength;varying float brightness;
      void main(){
        float d=distance(position,cameraPosition);
        vec3 point=position+normal*max(0.,d*.00068-.18);
        gl_Position=projectionMatrix*viewMatrix*vec4(point,1.);
        brightness=strength*(.63+.23*sin(position.y*.031)+.12*cos(position.x*.052));
      }`,
      fragmentShader: `varying float brightness;uniform float amp;
      void main(){gl_FragColor=vec4(vec3(9.,10.,15.)*amp*brightness,1.);}`,
    }),
  )
  bolt.renderOrder = 9
  scene.add(bolt)
  return bolt
}
function particles(scene, u, count, kind) {
  const rng = mulberry32(count)
  const geo = new T.BufferGeometry(),
    arr = new Float32Array(count * 3)
  for (let i = 0; i < arr.length; i++) arr[i] = rng()
  geo.setAttribute('position', new T.BufferAttribute(arr, 3))
  const mat = new T.ShaderMaterial({
    uniforms: u,
    transparent: true,
    depthWrite: false,
    blending: kind === 'spray' ? T.AdditiveBlending : T.NormalBlending,
    vertexShader: `
    uniform vec3 heli;
    uniform float t,day,frameHeight,wash,crash;
    varying vec4 col;
    void main(){
      vec3 a=position;
      float phase=a.x*6.283185;
      vec2 axis=vec2(sin(phase),cos(phase));
      vec3 p;
      float size;
      ${
        kind === 'spray'
          ? `
        float age=fract(t*(.086+a.z*.07)+a.y);
        float jet=.26+.74*pow(a.z,2.);
        float h=4.*age*(1.-age)*jet*(178.+42.*sin(t*1.1+a.y*5.));
        float r=age*(21.+80.*a.y)+13.*a.z;
        p=vec3(axis.x*r+age*age*39.+sin(phase*9.)*h*.098,311.+h,axis.y*r);
        size=(.38+1.63*pow(a.y*a.z,3.))*(1.5-age);
        col=vec4(vec3(14.,1.8*(1.-age),.027)*(1.2-age),.99);
      `
          : kind === 'wash'
            ? `
        float age=fract(t*(.31+.25*a.z)+a.y);
        vec2 xz=axis*(2.+age*(7.+14.*a.z));
        p=heli+vec3(xz.x,-1.25-wash+age*age*4.*a.z,xz.y);
        size=2.+age*7.;
        col=vec4(.41,.31,.29,(1.-age)*.066*clamp(1.-wash/10.,0.,1.));
      `
            : kind === 'crash'
              ? `
        float tm=max(crash,0.);
        p=heli+vec3(axis.x,1.7*a.y,axis.y)*tm*(3.+24.*a.z)-vec3(0,tm*tm*11.,0);
        size=1.+2.*a.y;
        col=vec4(8.,1.4*a.x,.08,step(0.,crash)*exp(-tm*4.));
      `
              : `
        bool spark=a.z>.76;
        p=mod(a*90.+vec3(2.8*t+sin(a.x*900.+t),t*(spark?2.1:-2.7),t*1.4)-heli+45.,90.)-45.;
        size=spark?.086:.054;
        col=vec4(spark?vec3(6.,.52,.03):vec3(.58,.61,.73),(.25+.7*a.z)*(1.-day)*smoothstep(43.,19.,length(p))*smoothstep(1.5,6.,length(p)));
        p+=heli;
      `
      }
      vec4 mv=modelViewMatrix*vec4(p,1.);
      gl_Position=projectionMatrix*mv;
      gl_PointSize=clamp(frameHeight*size/max(.01,-mv.z),1.,120.);
    }`,
    fragmentShader: `varying vec4 col;void main(){
      float r=length(gl_PointCoord*2.-1.);
      gl_FragColor=vec4(col.rgb,col.a*(1.-smoothstep(.1,1.,r)));
    }`,
  })
  const pts = new T.Points(geo, mat)
  pts.frustumCulled = false
  scene.add(pts)
  return pts
}
export function eruption(scene, u) {
  Object.assign(u, { wash: { value: 0 }, crash: { value: -1 }, frameHeight: { value: 1080 } })
  particles(scene, u, 24000, 'spray')
  particles(scene, u, 1900, 'ash')
  const dust = particles(scene, u, 640, 'wash'),
    debris = particles(scene, u, 190, 'crash')
  const bolts = [4, 8, 234, 95].map((seed) => lightning(scene, seed))
  const capacity = bombs.length + shotSlots
  const rocks = new T.InstancedMesh(
    new T.DodecahedronGeometry(1, 2),
    new T.ShaderMaterial({
      vertexShader: `varying vec3 pos;void main(){pos=position;gl_Position=projectionMatrix*modelViewMatrix*instanceMatrix*vec4(position,1.);}`,
      fragmentShader: `varying vec3 pos;void main(){
      float temp=smoothstep(-.8,.36,sin(pos.x*6.+pos.y*8.)*cos(pos.z*9.)+.36*sin(pos.y*32.));
      gl_FragColor=vec4(vec3(.38,.016,.002)+temp*vec3(2.75,.35,.01),1.);
    }`,
    }),
    capacity,
  )
  rocks.frustumCulled = false
  scene.add(rocks)
  // A cloud of fragments falls away from each hot core along its own ballistic arc.
  const count = 96,
    geo = new T.BufferGeometry()
  const positions = new T.BufferAttribute(new Float32Array(3 * count * capacity), 3)
  const weight = new T.BufferAttribute(new Float32Array(count * capacity), 1)
  for (let i = 0; i < weight.count; i++) weight.setX(i, 1 - (i % count) / count)
  geo.setAttribute('position', positions)
  geo.setAttribute('heat', weight)
  const trails = new T.Points(
    geo,
    new T.ShaderMaterial({
      uniforms: u,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: `uniform float frameHeight;attribute float heat;varying float fire;
      void main(){
        vec4 mv=modelViewMatrix*vec4(position,1.);
        gl_Position=projectionMatrix*mv;
        fire=heat;
        gl_PointSize=clamp(frameHeight*(1.5+heat*2.2)/max(1.,-mv.z),1.,54.);
      }`,
      fragmentShader: `varying float fire;void main(){
      float f=1.-smoothstep(.04,.5,length(gl_PointCoord-.5));
      gl_FragColor=vec4(2.,.19,.02,.15*f*fire*fire);
    }`,
    }),
  )
  trails.frustumCulled = false
  scene.add(trails)
  const obj = new T.Object3D()
  return (s, h) => {
    u.frameHeight.value = h
    u.wash.value = Math.max(s.agl, 0)
    dust.visible = s.agl < 10
    debris.visible = s.mode === 'dead'
    u.crash.value = debris.visible ? s.beat : -1
    bolts.forEach((mesh, i) => {
      mesh.visible = Math.floor(s.clock / stormPeriod) % bolts.length === i && u.bolt.value > 0.084
      if (mesh.visible) mesh.material.uniforms.amp.value = u.bolt.value
    })
    let active = 0
    for (let slot = 0; slot < capacity; slot++) {
      const b = bombs[slot] || s.shots[slot - bombs.length]
      if (!b) continue
      const i = active++
      const p = bombAt(b, s.clock)
      obj.position.set(p.x, p.y, p.z)
      obj.rotation.set(s.clock, i, s.clock * 2)
      obj.scale.set(b.size, b.size * 0.8, b.size * 0.88)
      obj.updateMatrix()
      rocks.setMatrixAt(i, obj.matrix)
      for (let j = 0; j < count; j++) {
        const fraction = (j + ((s.clock * 17) % 1)) / count,
          k = fraction * 1.03
        const a = Math.max(0, p.age - k)
        const seed = i * 37 + j - Math.floor(s.clock * 17)
        positions.setXYZ(
          i * count + j,
          b.vx * a + Math.sin(seed * 63) * k * 5,
          321 + a * (b.up - a * 4.91) + Math.cos(seed * 73) * k * 6,
          b.vz * a + Math.sin(seed * 82) * k * 7,
        )
      }
    }
    rocks.count = active
    geo.setDrawRange(0, active * count)
    rocks.instanceMatrix.needsUpdate = positions.needsUpdate = true
  }
}
