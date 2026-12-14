import { Vector3 } from 'three'
import { bombWarning } from './flight.js'
import { gates, ceiling, grace } from './land.js'
const stamp = (time) =>
  [Math.floor(time / 60), Math.floor(time % 60)].map((v) => String(v).padStart(2, '0')).join(':')
const white = '#f1f6f5',
  gold = '#ffbd68',
  mint = '#8cf2db',
  quiet = '#b4c5d0',
  alert = '#ff8969'
export function hud(camera) {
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
  const point = new Vector3()
  // Project through the actual chase/cockpit camera, including mouse look and bank.
  function marker(x, y, z, w, h, threat, pad) {
    point.set(x, y, z).applyMatrix4(camera.matrixWorldInverse)
    let dx = point.x < 0 ? -w : w, dy = 0
    if (point.z < -0.01) {
      point.applyMatrix4(camera.projectionMatrix)
      dx = point.x * w / 2
      dy = -point.y * h / 2
    }
    const margin = dy < 0 ? 16 : 130
    const edge = Math.max(1, Math.abs(dx) / (w / 2 - 34), Math.abs(dy) / (h / 2 - margin))
    g.save()
    g.translate(w / 2 + dx / edge, h / 2 + dy / edge)
    g.shadowColor = '#07121d'
    g.shadowBlur = 5
    g.strokeStyle = threat ? alert : mint
    g.lineWidth = threat || edge > 1 ? 3 : 2
    g.beginPath()
    if (edge > 1) {
      g.rotate(Math.atan2(dy, dx))
      g.moveTo(-7, -11)
      g.lineTo(7, 0)
      g.lineTo(-7, 11)
    } else if (threat) {
      g.arc(0, 0, 16, 0, Math.PI * 2)
    } else {
      const r = pad ? 12 : 5
      g.moveTo(0, -r)
      g.lineTo(r, 0)
      g.lineTo(0, r)
      g.lineTo(-r, 0)
      g.closePath()
    }
    g.stroke()
    g.restore()
  }
  return (s, started, inside, showLookHint) => {
    // Size the backing store from the fixed overlay's CSS box, even at fractional zoom.
    const width = el.clientWidth, height = el.clientHeight
    if (!width || !height) return
    const dpr = Math.min(2, devicePixelRatio)
    const pw = Math.round(width * dpr), ph = Math.round(height * dpr)
    if (el.width !== pw || el.height !== ph) {
      el.width = pw
      el.height = ph
    }
    const scale = Math.min(1.45, width / 1136, height / 680)
    const w = width / scale, h = height / scale, c = w / 2
    g.setTransform(pw / w, 0, 0, ph / h, 0, 0)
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
    const age = s.clock - s.clearedAt
    const close = last && range < 35
    const label = ['LAVA VALLEY', 'CRATER RIM', 'FAR SLOPE', 'LANDING'][s.cp]
    // Leave the upper centre free for the rim gate during the steep climb.
    plate(26, 25, 432, 62)
    text('VOLCANO  RUN', 43, 49, 13)
    text(age < 2 ? 'CHECKPOINT ' + s.cp + ' CLEARED' : label, 440, 49, 12, age < 2 ? mint : quiet, 'right')
    if (age < 0.6) {
      g.fillStyle = 'rgba(126,255,221,' + 0.16 * (1 - age / 0.6) + ')'
      g.fillRect(0, 0, w, h)
    }
    plate(w - 219, 25, 193, 62)
    text('TIME', w - 201, 48, 11, quiet)
    text(stamp(s.time), w - 201, 72, 19)
    text('DEATHS', w - 109, 48, 11, quiet)
    text(s.deaths, w - 109, 72, 19)

    const diff = Math.round(y - s.y)
    const adjust = Math.abs(diff) <= 2 ? 'hold height' : (diff > 0 ? 'climb ' : 'descend ') + Math.abs(diff) + ' m'
    const target = last ? 'RIDGE 09' : 'CHECKPOINT ' + (s.cp + 1)
    const distance = Math.round(range).toLocaleString('en-US')
    const along = (x - s.x) * Math.sin(s.yaw) + (s.z - z) * Math.cos(s.yaw)
    const direction = along < 0 ? ' behind' : ' ahead'
    const guidance = close
      ? range < 17 ? 'DESCEND GENTLY    ·    < 5 m/s' : 'ALIGN WITH H    ·    ' + distance + ' m'
      : target + '   ·   ' + distance + ' m' + direction + '   ·   ' + adjust
    text(guidance, 43, 73, 16, mint)
    if (!close) marker(x, y, z, w, h, false, last)
    if (s.danger) marker(s.danger.x, s.danger.y, s.danger.z, w, h, true, false)
    if (s.limit) {
      const seconds = Math.ceil((grace - s.outside) * 10) / 10
      plate(26, 96, 432, 36)
      text(s.limit + '   ·   ' + seconds.toFixed(1) + ' s', 43, 120, 15, alert)
    }
    const steep = s.cp === 1 && (diff - 15) * s.speed > range * 16
    let top = s.limit ? 141 : 96
    if (s.danger) {
      plate(26, top, 227, 36)
      text(bombWarning, 43, top + 24, 15, alert)
      top += 45
    }
    if (s.warning !== bombWarning && (s.warning || steep)) {
      plate(26, top, 227, 36)
      text(s.warning || 'CLIMB   /   EASE OFF W', 43, top + 24, 15, s.warning ? alert : gold)
    }

    const bottom = h - 42
    plate(c - 382, bottom - 69, 764, 69)
    for (const [i, name, num, units] of [
      [0, 'ALTITUDE AGL', s.agl, 'm'],
      [1, 'SPEED', Math.abs(s.speed) * 3.6, 'km/h'],
      [2, 'VERTICAL', s.vy, 'm/s'],
    ]) {
      const px = c - 362 + i * 110
      text(name, px, bottom - 44, 11, quiet)
      text((i === 2 && num > 0 ? '+' : '') + Math.round(num), px, bottom - 17, 22,
        i === 2 && num < -5 ? gold : white)
      text(units, px + 50, bottom - 18, 12, quiet)
    }
    text('HEIGHT / CEILING', c - 35, bottom - 44, 11, quiet)
    text(Math.round(s.y) + ' / ' + ceiling + ' m', c - 35, bottom - 18, 16,
      s.y > ceiling ? alert : s.y > ceiling - 20 ? gold : white)
    meter(c + 101, bottom - 36, 'ENGINE ASH', s.ash, mint)
    meter(c + 247, bottom - 36, 'HEAT', s.heat, gold)
    if (showLookHint) {
      g.save()
      g.shadowColor = '#07121d'
      g.shadowBlur = 5
      text('click to look around', w - 26, bottom - 7, 13, white, 'right')
      g.restore()
    }
    if (!started || s.time < 6) {
      plate(c - 314, bottom - 119, 628, 37)
      text(
        'W S   Thrust       A D   Turn       Space   Climb       Shift   Descend       C   ' +
          (inside ? 'Chase' : 'Cockpit'),
        c,
        bottom - 95,
        14,
        white,
        'center',
      )
    }
  }
}
