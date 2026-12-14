import * as T from 'three'
import { pad } from './land.js'
import { mulberry32 } from './core.js'
const V = T.Vector3
const cache = new Map()
const paint = (c) => {
  if (c.isMaterial) return c
  if (!cache.has(c))
    cache.set(c, new T.MeshStandardMaterial({ color: c, roughness: 0.33, metalness: 0.38 }))
  return cache.get(c)
}
function place(parent, o, x = 0, y = 0, z = 0) {
  parent.add(o)
  o.position.set(x, y, z)
  return o
}
const mesh = (parent, g, c, ...p) => place(parent, new T.Mesh(g, paint(c)), ...p)
const box = (p, c, x, y, z, w, h, d) => mesh(p, new T.BoxGeometry(w, h, d), c, x, y, z)
function ball(p, c, x, y, z, w, h, d) {
  let m = mesh(p, new T.SphereGeometry(1, 24, 14), c, x, y, z)
  m.scale.set(w, h, d)
  return m
}
function pipe(p, c, a, b, r, r2 = r) {
  const x = new V(...a),
    y = new V(...b),
    v = y.clone().sub(x)
  const m = mesh(p, new T.CylinderGeometry(r2, r, v.length(), 14), c, ...x.lerp(y, 0.5).toArray())
  m.quaternion.setFromUnitVectors(new V(0, 1, 0), v.normalize())
  return m
}
function wire(p, c, r, ...xs) {
  const path = new T.CatmullRomCurve3(xs.map((x) => new V(...x)))
  return mesh(p, new T.TubeGeometry(path, 18, r, 7), c)
}
function lamp(p, rgb, x, y, z, r) {
  return ball(p, new T.MeshBasicMaterial({ color: new T.Color(...rgb), fog: false }), x, y, z, r, r, r)
}
function canvas(width, height) {
  const el = document.createElement('canvas')
  el.width = width
  el.height = height
  const pen = el.getContext('2d'),
    map = new T.CanvasTexture(el)
  map.colorSpace = T.SRGBColorSpace
  map.anisotropy = 8
  return { pen, map }
}
const red = 0xba2414,
  white = 0xe1e4dc,
  black = 0x141821,
  metal = 0x686978,
  dark = 0x2b313d
// Rounded cross sections along the longitudinal axis. Parameterize panels on the same skin.
function shell(p, c, stations, a = -Math.PI, b = Math.PI, offset = 0) {
  const pos = [],
    idx = [],
    count = 40
  for (let i = 0; i < stations.length; i++) {
    const [z, y, w, h] = stations[i]
    const rounded = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.77)
    for (let j = 0; j <= count; j++) {
      const angle = a + ((b - a) * j) / count
      pos.push((w + offset) * rounded(Math.sin(angle)), y + (h + offset) * rounded(Math.cos(angle)), z)
      const n = i * (count + 1) + j
      if (i * j) idx.push(n - count - 2, n - 1, n, n - count - 2, n, n - count - 1)
    }
  }
  const geo = new T.BufferGeometry()
  geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3))
  geo.setIndex(idx)
  geo.computeVertexNormals()
  return mesh(p, geo, c)
}
function rotor(group, n, r, hub) {
  const blade = new T.MeshStandardMaterial({
    color: 0x252834,
    transparent: true,
    opacity: 0.195,
    depthWrite: false,
  })
  const ghost = new T.MeshBasicMaterial({
    color: 0x414857,
    transparent: true,
    opacity: 0.145,
    depthWrite: false,
    side: T.DoubleSide,
  })
  mesh(group, new T.RingGeometry(0.3 * r, r, 96), ghost).rotation.x = Math.PI * 0.5
  for (let i = 0; i < n; i++) {
    const arm = place(group, new T.Group())
    arm.rotation.y = (i * 2 * Math.PI) / n
    pipe(arm, metal, [0, 0, 0], [hub, 0, 0], hub * 0.092)
    pipe(arm, black, [hub * 0.54, 0, 0], [hub * 0.86, -hub * 0.32, 0], hub * 0.044)
    box(arm, blade, (r + hub) * 0.5, 0, 0, r - hub, 0.009 * r, r * 0.049).rotation.z = 0.012
    box(arm, blade, r * 0.96, 0.006 * r, 0, r * 0.048, 0.008 * r, r * 0.049)
    mesh(arm, new T.RingGeometry(hub, r, 36, 1, 0, 0.61), ghost).rotation.x = Math.PI * 0.5
  }
  ball(group, metal, 0, 0.03, 0, hub * 0.276, hub * 0.134, hub * 0.276)
}
export function helicopter(scene) {
  const body = place(scene, new T.Group())
  const glass = new T.ShaderMaterial({
    uniforms: { hot: { value: new V() }, light: { value: 0 } },
    vertexShader: `varying vec3 P,N;void main(){P=(modelMatrix*vec4(position,1.)).xyz;N=mat3(modelMatrix)*normal;gl_Position=projectionMatrix*viewMatrix*vec4(P,1.);}`,
    fragmentShader: `uniform vec3 hot;uniform float light;varying vec3 P,N;
    void main(){
      vec3 ray=reflect(normalize(P-cameraPosition),normalize(N));
      float fres=pow(1.-abs(dot(normalize(N),normalize(P-cameraPosition))),3.);
      float line=smoothstep(-.11,.075,ray.y);
      float clouds=.57+.23*sin(15.*ray.y+sin(8.*ray.z))+.16*sin(21.*ray.z);
      vec3 sky=vec3(.051,.102,.148)*(.27+light)*line*clouds*(1.-.54*max(ray.y,0.));
      float rim=pow(max(0.,dot(ray,normalize(hot-P))),6.);
      gl_FragColor=vec4((sky+vec3(.26,.049,.006)*rim*clouds)*(.19+fres*.53)+vec3(.002,.004,.007),1.);
    }`,
  })
  glass.uniforms.hot.value.set(0, 340, 0)
  const stations = [
    [-3.56, -0.28, 0.04, 0.08],
    [-3.45, -0.23, 0.46, 0.39],
    [-3.21, -0.19, 0.81, 0.65],
    [-2.74, -0.075, 1, 0.92],
    [-2.17, 0.015, 1.09, 1.08],
    [-1.58, 0.03, 1.14, 1.16],
    [-1, 0.04, 1.16, 1.18],
    [0.83, 0.04, 1.17, 1.17],
    [1.6, 0.08, 1.1, 1.08],
    [2.09, 0.15, 0.97, 0.94],
    [2.51, 0.23, 0.71, 0.74],
    [2.97, 0.35, 0.39, 0.43],
    [3.14, 0.4, 0.26, 0.31],
  ]
  shell(body, red, stations)
  for (const idx of [7, 8, 9, 10]) {
    const [z, y, w, h] = stations[idx]
    shell(
      body,
      0x501e1b,
      [
        [z - 0.014, y, w, h],
        [z + 0.008, y, w, h],
      ],
      -0.87,
      5.4,
      0.018,
    )
  }
  shell(body, white, stations.slice(3, 12), -1.01, 1.01, 0.016)
  shell(body, glass, stations.slice(1, 6), -1.78, 1.78, 0.024)
  wire(body, black, 0.041, [0, 0.18, -3.48], [0, 0.506, -3.22], [0, 0.89, -2.74], [0, 1.2, -1.58])
  shell(body, dark, stations, 1.96, 4.32, 0.015)
  const stripe = canvas(512, 108)
  stripe.pen.fillStyle = '#f5edda'
  stripe.pen.font = '900 84px Arial'
  stripe.pen.fillText('RESCUE', 51, 84)
  const decal = new T.MeshBasicMaterial({
    map: stripe.map,
    transparent: true,
    opacity: 0.88,
    side: T.DoubleSide,
  })
  for (const sign of [-1, 1]) {
    const side = place(body, new T.Group())
    side.scale.x = sign
    shell(side, white, stations.slice(2, 12), 1.82, 1.95, 0.027)
    shell(side, glass, stations.slice(5, 9), 1.04, 1.66, 0.03)
    for (const z of [-1.55, -0.54, 0.78, 1.51]) {
      const x = z > 1 ? 1.124 : 1.205
      wire(
        side,
        black,
        0.052,
        [x - 0.172, 0.85, z],
        [x - 0.022, 0.59, z],
        [x + 0.01, 0.17, z],
        [x, -0.22, z],
      )
      wire(side, dark, 0.013, [x, -0.22, z], [x - 0.04, -0.61, z], [x - 0.22, -0.9, z])
      box(side, metal, x + 0.055, -0.28, z - 0.17, 0.032, 0.044, 0.21)
    }
    wire(
      side,
      dark,
      0.036,
      [1.04, -0.31, -2.62],
      [1.125, 0.07, -2.18],
      [1, 0.78, -1.71],
      [0.73, 1.05, -1.52],
    )
    const label = mesh(side, new T.PlaneGeometry(1.43, 0.306), decal, 1.18, -0.409, 0.17)
    label.rotation.y = 1.57
    label.scale.x = sign
    // Rear cargo hatch, runners and latches
    shell(side, 0x39414a, stations.slice(8, 11), 1.19, 1.55, 0.022)
    shell(side, white, stations.slice(8, 11), 1.66, 1.75, 0.026)
    wire(
      side,
      metal,
      0.024,
      [1.185, -0.22, -0.43],
      [1.195, -0.22, 0.71],
      [1.126, -0.145, 1.58],
      [0.96, -0.056, 2.03],
    )
    for (let j = 0; j < 4; j++)
      box(side, metal, 1.124 - j * 0.021, 0.305, 1.66 + j * 0.093, 0.043, 0.27, 0.026).rotation.x = 0.23
    ball(side, dark, 0.85, -0.39, 2.13, 0.1, 0.08, 0.21)
    // Twin turbines, inlet rings, exhausts and inspection louvres.
    ball(side, red, 0.48, 1.13, 0.68, 0.49, 0.44, 1.61)
    ball(side, black, 0.5, 1.235, -0.57, 0.385, 0.3, 0.37)
    pipe(side, metal, [0.52, 1.2, 1.55], [0.575, 1.31, 2.38], 0.29, 0.249)
    pipe(side, black, [0.575, 1.31, 2.38], [0.575, 1.316, 2.392], 0.213)
    for (let j = 0; j < 9; j++)
      box(side, dark, 0.961, 1.22, 0.11 + j * 0.109, 0.035, 0.235, 0.057).rotation.x = 0.27
    for (const z of [-1.43, 1.12]) {
      wire(side, black, 0.069, [0.55, -0.89, z], [0.97, -1.07, z], [1.25, -1.51, z - 0.09])
      pipe(side, metal, [1.25, -1.5, z - 0.09], [1.25, -1.51, z + 0.1], 0.081)
    }
    wire(
      side,
      black,
      0.066,
      [1.25, -1.22, -2.59],
      [1.25, -1.5, -2.14],
      [1.25, -1.55, -1.35],
      [1.25, -1.55, 1.85],
      [1.25, -1.49, 2.17],
    )
    box(side, metal, 1.24, -1.14, -0.32, 0.24, 0.035, 1.66)
    pipe(side, dark, [0.17, 0.72, 6.64], [1.58, 0.74, 6.83], 0.066)
    box(side, red, 0.88, 0.72, 6.77, 1.53, 0.098, 0.56)
    box(side, white, 1.56, 0.84, 6.77, 0.087, 0.56, 0.62).rotation.x = 0.39
    lamp(side, sign === 1 ? [0.04, 9, 2] : [10, 0.03, 0.01], 1.622, 0.89, 6.59, 0.073)
  }
  shell(body, red, [
    [2.48, 0.44, 0.44, 0.46],
    [3.25, 0.46, 0.31, 0.331],
    [6.66, 0.74, 0.17, 0.22],
    [7.87, 0.84, 0.136, 0.147],
  ])
  for (let i = 0; i < 3; i++)
    pipe(
      body,
      white,
      [0, 0.631 + i * 0.029, 5.2 + i * 0.36],
      [0, 0.645 + i * 0.029, 5.36 + i * 0.36],
      0.263 - i * 0.012,
    )
  const fin = new T.Shape()
  fin.moveTo(7.09, 0.71)
  fin.lineTo(8.04, 2.54)
  fin.lineTo(8.6, 2.56)
  fin.lineTo(8.03, 0.69)
  fin.lineTo(8.33, -0.21)
  fin.lineTo(7.88, -0.26)
  fin.closePath()
  const tail = mesh(
    body,
    new T.ExtrudeGeometry(fin, { depth: 0.12, bevelSize: 0.036, bevelThickness: 0.022, bevelSegments: 3 }),
    red,
    0.06,
    0,
    0,
  )
  tail.rotation.y = -Math.PI * 0.5
  box(body, white, 0, 2.21, 8.23, 0.183, 0.225, 0.678).rotation.x = 0.38
  pipe(body, black, [-0.21, 0.91, 7.79], [0.35, 0.91, 7.79], 0.113)
  const beacon = lamp(body, [10, 0.01, 0], 0, 2.62, 8.37, 0.095)
  const tailRotor = place(body, new T.Group(), 0.39, 0.91, 7.79)
  tailRotor.rotation.z = 1.57
  rotor(tailRotor, 3, 1.19, 0.18)
  ball(body, dark, 0, 1.45, 0.01, 0.47, 0.23, 0.68)
  pipe(body, metal, [0, 1.42, 0], [0, 1.96, 0], 0.145)
  const blades = place(body, new T.Group(), 0, 1.94, 0)
  rotor(blades, 4, 6.58, 0.84)
  pipe(body, black, [0, 1.06, 2.02], [0, 1.87, 2.36], 0.025, 0.01)
  ball(body, black, 0, -0.94, -2.34, 0.283, 0.267, 0.26)
  lamp(body, [7, 5, 3], 0, -1.02, -2.55, 0.148)
  const strobe = place(body, new T.PointLight(0xff2102, 2, 3), 0, 2.79, 8.19)
  body.traverse((o) => {
    if (o.isMesh && !o.material.transparent) o.castShadow = true
  })
  return (s, inside) => {
    glass.uniforms.light.value = 0.12 + s.dawn + 1.07 * Math.exp(-(s.clock % 7.8) * 6)
    body.visible = !inside && (s.mode !== 'dead' || s.beat < 0.17)
    const t = s.clock
    body.position.set(s.x, s.y + (s.agl > 1 ? 0.035 * Math.sin(t * 3) : 0), s.z)
    body.rotation.set(s.pitch, -s.yaw, s.bank, 'YXZ')
    blades.rotation.y = t * 37.4
    tailRotor.rotation.x = t * 75
    beacon.visible = Math.cos(t * 5.3) > 0.52
    strobe.intensity = beacon.visible ? 3 : 0
  }
}
export function helipad(scene) {
  const base = place(scene, new T.Group(), ...pad)
  const { pen: g, map } = canvas(2048, 2048),
    rand = mulberry32(77)
  g.fillStyle = '#545759'
  g.fillRect(0, 0, 2048, 2048)
  for (let i = 0; i < 8; i++)
    for (let j = 0; j < 8; j++) {
      g.fillStyle = 'rgba(183,180,156,' + (0.04 + 0.21 * rand()) + ')'
      g.fillRect(256 * i + 2, 256 * j + 2, 253, 253)
    }
  g.strokeStyle = '#e6b74b'
  g.lineWidth = 36
  g.beginPath()
  g.arc(1024, 1024, 718, 0, Math.PI * 2)
  g.stroke()
  g.lineWidth = 11
  g.strokeStyle = '#e8e4cf'
  g.beginPath()
  g.arc(1024, 1024, 934, 0, Math.PI * 2)
  g.stroke()
  g.fillStyle = '#efeee0'
  g.fillRect(707, 656, 145, 736)
  g.fillRect(1196, 656, 145, 736)
  g.fillRect(820, 960, 408, 126)
  g.font = 'bold 98px Arial'
  g.fillText('09', 964, 1596)
  for (let i = 0; i < 240000; i++) {
    g.fillStyle = rand() > 0.7 ? '#f2d69e17' : '#151c2640'
    g.fillRect(rand() * 2048, rand() * 2048, rand() * 6, rand() * 9)
  }
  mesh(base, new T.CylinderGeometry(19, 19.3, 2, 96), dark, 0, -1.04, 0)
  const deck = mesh(
    base,
    new T.CircleGeometry(19, 96),
    new T.MeshStandardMaterial({ map, roughness: 0.73 }),
  )
  deck.rotation.x = -Math.PI / 2
  for (let i = 0; i < 16; i++) {
    const x = Math.sin(i * 0.392699) * 18.33,
      z = Math.cos(i * 0.392699) * 18.33
    pipe(base, dark, [x, 0, z], [x, 0.22, z], 0.19)
    lamp(base, [0.08, 5.6, 3.7], x, 0.246, z, 0.157)
    if (i % 2 === 0) place(base, new T.PointLight(0x51ffdf, 1.7, 2.6), x, 0.44, z)
  }
  box(base, metal, -20, -0.24, -6, 6, 0.39, 3)
  for (let j = 0; j < 6; j++) {
    box(base, j % 2 ? metal : dark, -22 - j * 0.44, -0.13 - j * 0.16, -6, 0.49, 0.21, 3)
    for (const z of [-7.4, -4.6])
      pipe(base, metal, [-22 - j * 0.44, -0.2 - j * 0.16, z], [-22 - j * 0.44, 1 - j * 0.16, z], 0.055)
  }
  for (const z of [-7.4, -4.6]) pipe(base, white, [-22, 1, z], [-24.2, 0.2, z], 0.067)
  pipe(base, metal, [18, -2, -10], [18, 7, -10], 0.125, 0.069)
  lamp(base, [12, 0.3, 0.018], 18, 7, -10, 0.15)
  const sock = place(base, new T.Group(), 18, 6.3, -10)
  for (let i = 0; i < 5; i++)
    pipe(
      sock,
      i % 2 ? white : red,
      [i * 0.58, 0, 0],
      [i * 0.58 + 0.58, 0, 0],
      0.53 - i * 0.063,
      0.467 - i * 0.063,
    )
  for (let i = 0; i < 3; i++) {
    const z = -2 + i * 2.35
    box(base, 0x95816a, -21.5, 0.08, z, 1.6, 1.9, 2)
    for (const x of [-22.13, -20.86]) box(base, black, x, 0.08, z, 0.121, 1.94, 2.08)
  }
  for (let y = -1; y < 10; y++) {
    pipe(base, y % 2 ? red : white, [-17, y, -12], [-17, y + 1, -12], 0.133)
    if (y < 3) continue
    for (const k of [-1, 1]) pipe(base, metal, [-17, y, -12], [-17 + k * 0.91, y + 0.6, -12], 0.042)
  }
  lamp(base, [12, 0.05, 0.01], -17, 10, -12, 0.16)
  base.traverse((o) => {
    if (o.isMesh) {
      o.castShadow = o !== deck
      o.receiveShadow = true
    }
  })
  return (t) => {
    sock.rotation.y = 0.33 + 0.14 * Math.sin(t * 2)
    sock.rotation.z = -0.29 + Math.sin(t * 4) * 0.061
  }
}
export function cockpit(camera) {
  const cab = place(camera, new T.Group())
  const { pen: g, map } = canvas(2048, 562)
  const mat = new T.MeshBasicMaterial({ map, transparent: true, fog: false })
  const screen = mesh(cab, new T.PlaneGeometry(2.22, 0.609), mat, 0, -0.494, -1)
  // Geometry stands proud of the printed legends and catches light from outside.
  const bezels = new T.MeshStandardMaterial({ color: 0x424852, roughness: 0.31, metalness: 0.49 })
  const bezelFace = new T.MeshBasicMaterial({ color: 0x363f47 })
  const scale = 2.22 / 2048
  const panelGroup = place(cab, new T.Group())
  const panelX = (px) => (px - 1024) * scale
  const panelY = (px) => -0.494 + (281 - px) * scale
  for (let i = 0; i < 8; i++) {
    const x = 170 + 244 * i
    for (const lower of [false, true]) {
      const y = lower ? 433 : 199,
        r = (lower ? 88 : i === 5 ? 92 : 108) * scale
      if (lower ? i % 3 === 0 : i === 4 || i === 7) {
        for (let j = 0; j < 4; j++) {
          const px = panelX(x - 76 + 50 * j),
            py = panelY(y + (lower ? -42 : 77))
          pipe(panelGroup, bezels, [px, py, -0.999], [px, py, -0.974], 0.014)
          pipe(
            panelGroup,
            metal,
            [px, py, -0.974],
            [px, py + 0.016 * (j % 2 ? -1 : 1), -0.953],
            0.005,
            0.008,
          )
        }
      } else {
        mesh(
          panelGroup,
          new T.TorusGeometry(r - 0.004, 0.008, 12, 52),
          bezels,
          panelX(x),
          panelY(y),
          -0.992,
        )
        mesh(
          panelGroup,
          new T.TorusGeometry(r - 0.014, 0.002, 6, 48),
          bezelFace,
          panelX(x),
          panelY(y),
          -0.987,
        )
        ball(panelGroup, black, panelX(x), panelY(y), -0.989, 0.012, 0.012, 0.009)
      }
      for (const dx of [-106, 106])
        ball(panelGroup, bezels, panelX(x + dx), panelY(y - 102), -0.991, 0.006, 0.006, 0.005)
    }
  }
  box(cab, 0x11151a, 0, -0.202, -0.957, 1.89, 0.025, 0.137)
  wire(
    cab,
    black,
    0.021,
    [-1, -0.29, -0.887],
    [-0.85, -0.204, -0.887],
    [0, -0.199, -0.887],
    [0.85, -0.204, -0.887],
    [1, -0.29, -0.887],
  )
  const trim = new T.MeshStandardMaterial({ color: 0x252933, roughness: 0.66 })
  for (const sign of [-1, 1]) {
    for (let i = 0; i < 7; i++) {
      const y = 0.5 - i * 0.15,
        x = sign * (0.78 + 0.19 * (0.84 - y))
      ball(cab, metal, x, y, -0.925, 0.012, 0.012, 0.008)
    }
    box(cab, black, sign * 0.88, 0.161, -0.922, 0.092, 0.162, 0.06).rotation.z = sign * 0.163
    for (let i = 0; i < 3; i++) box(cab, metal, sign * 0.88, 0.12 + 0.041 * i, -0.89, 0.063, 0.009, 0.009)
    pipe(cab, trim, [sign * 1.06, -0.61, -1], [sign * 0.78, 0.84, -1], 0.075)
    pipe(cab, black, [sign * 0.975, -0.61, -1], [sign * 0.754, 0.85, -1], 0.023)
    wire(
      cab,
      dark,
      0.018,
      [sign * 0.97, -0.524, -0.955],
      [sign * 0.95, -0.14, -0.929],
      [sign * 0.73, 0.65, -0.913],
    )
    pipe(cab, black, [sign * 0.73, -0.235, -1.1], [sign * 0.89, -0.038, -1.1], 0.009)
    pipe(cab, black, [sign * 0.47, -0.14, -1.09], [sign * 1.1, -0.017, -1.09], 0.008)
  }
  pipe(cab, trim, [-0.021, -0.375, -1.29], [0.125, 1, -1.29], 0.033)
  pipe(cab, black, [-0.061, -0.37, -1.28], [0.085, 1, -1.28], 0.009)
  box(cab, black, 0, 0.732, -1, 2.4, 0.24, 0.18)
  function dial(x, y, r, name, value, angle, max = 100) {
    g.save()
    g.translate(x, y)
    function circle(radius, fill) {
      g.beginPath()
      g.arc(0, 0, radius, 0, 6.29)
      g.fillStyle = fill
      g.fill()
    }
    circle(r + 4, '#080c11')
    circle(r, '#5c6062')
    circle(r - 3, '#141b21')
    circle(r - 11, '#344149')
    circle(r - 13, '#10171e')
    g.fillStyle = '#c4e7d2'
    g.textAlign = 'center'
    for (let i = 0; i < 51; i++) {
      g.save()
      g.rotate(i * 0.1 - 2.5)
      g.fillRect(-1, r * -1 + 17, i % 5 ? 2 : 4, i % 5 ? 6 : 14)
      if (i % 10 === 0) {
        g.font = '15px Arial'
        g.fillText(Math.round((i * max) / 50), 0, -r + 48)
      }
      g.restore()
    }
    g.font = 'bold 15px Arial'
    g.fillText(name, 0, 28)
    g.font = 'bold 24px monospace'
    g.fillText(value, 0, 61)
    const reflection = g.createLinearGradient(-r, -r, r, r)
    reflection.addColorStop(0, '#cedaff66')
    reflection.addColorStop(0.52, '#7291a607')
    reflection.addColorStop(1, '#ee724315')
    circle(r - 7, reflection)
    g.rotate(angle)
    g.fillStyle = '#ffae6a'
    g.fillRect(-3, -r + 26, 6, r - 11)
    circle(9, '#969696')
    g.restore()
  }
  let last = -1, lastHeat
  return (s, on, yaw, pitch, live) => {
    cab.visible = on
    // Undo the camera's head turn so the instruments stay with the aircraft.
    if (on) cab.rotation.set(-pitch, -yaw, 0)
    const heat = live ? Math.round(s.heat * 100) : null
    if (!on || (heat === lastHeat && Math.abs(last - s.clock) < 0.067)) return
    lastHeat = heat
    last = s.clock
    g.clearRect(0, 0, 2048, 562)
    const grad = g.createLinearGradient(0, 0, 0, 500)
    grad.addColorStop(0, '#585456')
    grad.addColorStop(0.06, '#15181f')
    grad.addColorStop(1, '#05080c')
    g.fillStyle = grad
    g.beginPath()
    g.roundRect(0, 0, 2048, 680, 192)
    g.fill()
    g.fillStyle = '#242d35'
    g.beginPath()
    g.roundRect(41, 43, 1966, 600, 128)
    g.fill()
    for (let i = 0; i < 8; i++) {
      const x = 170 + 244 * i
      g.fillStyle = '#171b21'
      g.fillRect(x - 119, 83, 237, 236)
      for (const a of [-108, 108])
        for (const b of [92, 306]) {
          g.fillStyle = '#787e81'
          g.fillRect(x + a, b, 7, 7)
          g.fillStyle = '#212428'
          g.fillRect(x + a, b + 3, 7, 2)
        }
      const values = [
        Math.round(s.speed * 3.6),
        Math.floor(s.agl),
        Math.round(s.vy),
        Math.round(s.ash * 100),
        Math.round(s.heat * 100),
        s.failed ? 48 : 97,
        91,
        28,
      ]
      const angles = [
        s.speed * 0.103 - 2.5,
        s.agl * 0.013 - 2.5,
        s.vy * 0.124,
        s.ash * 5 - 2.5,
        s.heat * 5 - 2.5,
        s.failed ? -0.11 : 1.83,
        1.5,
        -1,
      ]
      if (i === 2) {
        g.save()
        g.translate(x, 199)
        g.rotate(-s.bank)
        g.beginPath()
        g.arc(0, 0, 107, 0, 6.29)
        g.fillStyle = '#090f12'
        g.fill()
        g.beginPath()
        g.arc(0, 0, 94, 0, 6.29)
        g.clip()
        g.fillStyle = '#355463'
        g.fillRect(-100, -100, 200, 200)
        g.fillStyle = '#70503a'
        g.fillRect(-100, s.pitch * 100, 200, 180)
        g.fillStyle = '#d3dacc'
        for (let k = -4; k < 5; k++) g.fillRect(k ? -23 : -100, k * 18 + s.pitch * 100, k ? 46 : 200, 2)
        g.restore()
        g.fillStyle = '#ffb470'
        g.fillRect(x - 65, 195, 46, 6)
        g.fillRect(x + 19, 195, 46, 6)
      } else if (i === 4 || i === 7) {
        g.fillStyle = '#0c1118'
        g.fillRect(x - 101, 102, 202, 196)
        g.font = 'bold 20px monospace'
        g.fillStyle = '#a9bbb9'
        const label = live ? 'HEAT    ' + heat + '%' : 'TURBINE   °C'
        g.fillText(i === 4 ? label : 'COM  1', x - 86, 135)
        g.font = 'bold 36px monospace'
        g.fillStyle = '#ffbf79'
        g.fillText(i === 4 ? Math.round(405 + 480 * s.heat) + '  °C' : '121.50', x - 80, 189)
        for (let j = 0; j < 6; j++) {
          g.fillStyle = '#404448'
          g.fillRect(x - 84 + j * 29, 208, 24, 18)
          if (i === 4) {
            const bars = live ? 6 * s.heat : 4
            g.fillStyle = s.heat >= 0.6 ? '#ff8969' : '#96cab2'
            g.fillRect(x - 84 + j * 29, 208, 24 * Math.min(1, Math.max(0, bars - j)), 18)
          }
          g.fillStyle = '#969c9f'
          g.fillRect(x - 83 + j * 29, 251, 18, 28)
          g.fillStyle = '#35373a'
          g.fillRect(x - 83 + j * 29, 255, 18, 16)
        }
      } else
        dial(
          x,
          199,
          i === 5 ? 92 : 108,
          ['KM/H', 'RAD ALT', 'V/S', 'ASH %', 'HEAT', 'RPM', 'TORQUE', 'FUEL'][i],
          values[i],
          angles[i],
          i === 0 ? 180 : i === 1 ? 360 : 100,
        )
      if (i % 3 === 0) {
        for (let k = 0; k < 4; k++) {
          const px = x - 94 + k * 53
          g.fillStyle = '#121519'
          g.fillRect(px, 352, 43, 76)
          g.fillStyle = '#b2b5b8'
          g.fillRect(px + 11, 369 + (k % 2) * 20, 18, 29)
        }
      } else dial(x, 433, 88, '', i * 13, -2 + i * 0.5, 10 * i)
      for (let k = -2; k < 3 && i % 3 !== 1; k++) {
        g.fillStyle = k === -1 && s.warning ? '#ff4333' : k === 2 ? '#81eec0' : '#566267'
        g.fillRect(x + k * 39, 56, 28, 12)
      }
    }
    map.needsUpdate = true
  }
}
