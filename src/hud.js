import { gates } from './land.js'
import { angleDelta } from './flight.js'
import { clamp } from './core.js'
const stamp = (time) =>
  [Math.floor(time / 60), Math.floor(time % 60)].map((v) => String(v).padStart(2, '0')).join(':')
const white = '#f1f6f5',
  gold = '#ffbd68',
  mint = '#8cf2db',
  quiet = '#b4c5d0',
  alert = '#ff8969'
export function hud() {
  const el = document.createElement('canvas')
  document.body.appendChild(el)
  el.id = 'hud'
  const g = el.getContext('2d')
  function plate(x, y, w, h) {
    g.beginPath()
    g.roundRect(x, y, w, h, 6)
    g.fillStyle = 'rgba(6,14,23,.76)'
    g.fill()
    g.strokeStyle = '#b9cede35'
    g.lineWidth = 1
    g.stroke()
  }
  function text(str, x, y, size, col = white, align = 'left', weight = 600) {
    g.fillStyle = col
    g.font = weight + ' ' + size + 'px "Segoe UI",sans-serif'
    g.textAlign = align
    g.fillText(str, x, y)
  }
  function meter(x, y, label, v, col) {
    text(label, x, y, 11, quiet)
    text(Math.round(v * 100) + '%', x + 115, y, 12, v > 0.54 ? alert : col, 'right')
    g.fillStyle = '#43525e'
    g.fillRect(x, y + 9, 115, 4)
    g.fillStyle = v > 0.54 ? alert : col
    g.fillRect(x, y + 9, v * 115, 4)
  }
  return (s, started, inside, showLookHint) => {
    const dpr = Math.min(2, devicePixelRatio),
      scale = Math.min(1.33, innerWidth / 1040, innerHeight / 640),
      k = dpr * scale
    const w = innerWidth / scale,
      h = innerHeight / scale,
      c = w / 2
    if (el.width !== Math.floor(innerWidth * dpr) || el.height !== Math.floor(innerHeight * dpr)) {
      el.width = innerWidth * dpr
      el.height = innerHeight * dpr
      el.style.width = innerWidth + 'px'
      el.style.height = innerHeight + 'px'
    }
    g.setTransform(k, 0, 0, k, 0, 0)
    g.clearRect(0, 0, w, h)
    if (s.mode !== 'fly') {
      if (s.mode === 'dead' && s.beat < 0.75) return
      const win = s.mode === 'won'
      plate(c - 208, h * 0.12, 416, 148)
      text(
        win ? 'RIDGE 09   /   LANDED' : 'RESCUE  09   /   SIGNAL LOST',
        c,
        h * 0.12 + 32,
        13,
        win ? mint : alert,
        'center',
      )
      text(win ? 'Run complete' : s.reason, c, h * 0.12 + 72, 30, white, 'center')
      text(stamp(s.time) + '   ·   ' + s.deaths + ' deaths', c, h * 0.12 + 97, 15, white, 'center')
      text(
        win
          ? 'R  /  Fly again'
          : 'R  or  click   ·   Restart from ' + (s.cp ? 'checkpoint ' + s.cp : 'launch'),
        c,
        h * 0.12 + 129,
        14,
        quiet,
        'center',
      )
      return
    }
    const [x, y, z] = gates[s.cp],
      range = Math.hypot(x - s.x, z - s.z),
      last = s.cp === 3
    plate(26, 25, 221, 62)
    text('VOLCANO  RUN', 43, 49, 15)
    text(last ? 'RIDGE 09   /   LAND' : 'CHECKPOINT   0' + (s.cp + 1) + '   /   03', 43, 71, 12, mint)
    plate(w - 219, 25, 193, 62)
    text('TIME', w - 201, 48, 11, quiet)
    text(stamp(s.time), w - 201, 72, 19)
    text('DEATHS', w - 109, 48, 11, quiet)
    text(s.deaths, w - 109, 72, 19)
    const bearing = angleDelta(Math.atan2(x - s.x, s.z - z) - s.yaw)
    const mx = c + clamp(bearing / 0.94, -1, 1) * (c - 131)
    const my = clamp(h * (0.39 - Math.atan2(y - s.y, range) * 0.64), 127, h * 0.64)
    const close = last && range < 35
    if (!close) {
      g.save()
      g.translate(mx, my)
      g.shadowColor = '#101419'
      g.shadowBlur = 6
      g.strokeStyle = mint
      g.lineWidth = 2
      g.beginPath()
      if (Math.abs(bearing) > 0.88) {
        const a = Math.sign(bearing)
        g.moveTo(-a * 6, -10)
        g.lineTo(a * 7, 0)
        g.lineTo(-a * 6, 10)
      } else {
        g.moveTo(0, -11)
        g.lineTo(10, 0)
        g.lineTo(0, 11)
        g.lineTo(-10, 0)
        g.closePath()
      }
      g.stroke()
      text(Math.round(range) + ' m', 0, 32, 15, white, 'center')
      if (!last && Math.abs(y - s.y) > 36)
        text((y > s.y ? '↑  ' : '↓  ') + Math.round(Math.abs(y - s.y)) + ' m', 0, 50, 13, gold, 'center')
      g.restore()
    }
    if (s.warning || close || (s.cp && s.beat < 1.9)) {
      plate(c - 174, 33, 348, 38)
      text(
        s.warning ||
          (close
            ? range < 17
              ? 'DESCEND GENTLY    ·    < 5 m/s'
              : 'ALIGN WITH H    ·    ' + Math.ceil(range) + ' m'
            : 'CHECKPOINT  0' + s.cp + '   SAVED'),
        c,
        58,
        14,
        s.warning ? alert : mint,
        'center',
      )
    }
    plate(c - 319, h - 95, 638, 69)
    for (const [i, label, num, units] of [
      [0, 'ALTITUDE', s.agl, 'm'],
      [1, 'SPEED', Math.abs(s.speed) * 3.6, 'km/h'],
      [2, 'VERTICAL', s.vy, 'm/s'],
    ]) {
      const px = c - 300 + i * 109
      text(label, px, h - 70, 11, quiet)
      text(
        (i === 2 && num > 0 ? '+' : '') + Math.round(num),
        px,
        h - 43,
        22,
        i === 2 && num < -5 ? gold : white,
      )
      text(units, px + 52, h - 44, 12, quiet)
    }
    meter(c + 31, h - 62, 'ENGINE ASH', s.ash, mint)
    meter(c + 183, h - 62, 'HEAT', s.heat, gold)
    if (showLookHint) text('click to look around', w - 26, h - 32, 13, quiet, 'right')
    if (!started || s.time < 6) {
      plate(c - 314, h - 145, 628, 37)
      text(
        'W S   Thrust       A D   Turn       Space   Climb       Shift   Descend       C   ' +
          (inside ? 'Chase' : 'Cockpit'),
        c,
        h - 121,
        14,
        white,
        'center',
      )
    }
  }
}
