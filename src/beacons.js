import * as T from 'three'
import { gates, radii, height } from './land.js'

// Local XY metres are the same as the flight test on each Z plane. Keep the
// centre clear and feed a bright mint core into the existing haze and bloom.
export function beacons(scene) {
  const markers = radii.map((radius, i) => {
    const material = new T.ShaderMaterial({
      uniforms: { radius: { value: radius }, time: { value: 0 }, fade: { value: 1 } },
      transparent: true,
      depthWrite: false,
      side: T.DoubleSide,
      vertexShader: `
        varying vec2 p;
        void main(){
          p=position.xy;
          gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
        }`,
      fragmentShader: `
        varying vec2 p;
        uniform float radius, time, fade;
        void main(){
          float d=length(p)-radius;
          float aa=max(.04,fwidth(d));
          float width=max(.65,aa);
          float ring=1.-smoothstep(width,width+aa,abs(d));
          float tick=min(abs(p.x),abs(p.y));
          float marks=(1.-smoothstep(.65,.65+aa,tick))*step(-2.5,d)*step(d,5.);
          float halo=exp(-abs(d)*.54);
          float axis=abs(p.x);
          float h=p.y-radius;
          float pulse=.8+.2*cos(h*.18-time*3.);
          float beam=smoothstep(-2.,1.,d)*(1.-smoothstep(25.,150.,h));
          float core=max(max(ring,marks),beam*(1.-smoothstep(.85,1.6+aa,axis))*pulse);
          float glow=max(halo,beam*exp(-axis*.22));
          float alpha=max(core,.42*glow)*fade;
          gl_FragColor=vec4(mix(vec3(.02,1.3,1.),vec3(.58,6.,5.2),core),alpha);
        }`,
    })
    material.forceSinglePass = true
    const [x, y, z] = gates[i]
    const top = radius + 150, base = height(x, z) - y - 10
    const geometry = new T.PlaneGeometry(radius * 2 + 20, top - base)
    geometry.translate(0, (top + base) / 2, 0)
    const marker = new T.Mesh(geometry, material)
    marker.position.set(...gates[i])
    scene.add(marker)
    return marker
  })
  return (s, live) => {
    const age = s.clock - s.clearedAt
    markers.forEach((marker, i) => {
      marker.visible = live && (i === s.cp || (i === s.cp - 1 && age < 1))
      if (!marker.visible) return
      const u = marker.material.uniforms
      u.time.value = s.clock
      u.fade.value = i === s.cp ? 1 : (1 - age) ** 2
    })
  }
}
