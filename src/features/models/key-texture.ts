import { CanvasTexture, SRGBColorSpace } from 'three'

// 两面共用一张纹理图，以毫米画出车纹、氧化斑和被磨浅的冲压编号。
export function keyTexture() {
  const canvas = document.createElement('canvas')
  canvas.width = 1536
  canvas.height = 1060
  const g = canvas.getContext('2d')
  if (!g) throw new Error('无法绘制钥匙表面')
  let seed = 1407
  const random = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const scale = canvas.width / 84
  const tau = 2 * Math.PI
  for (const front of [true, false]) {
    g.save()
    g.translate(canvas.width / 2, canvas.height * (front ? 0.25 : 0.75))
    g.scale(scale, scale)
    g.beginPath()
    g.rect(-42, -14.5, 84, 29)
    g.clip()
    const gold = g.createLinearGradient(-38, -9, 35, 8)
    const stops = [
      '#a67941',
      '#e2b86f',
      '#b48446',
      '#d7ae68',
      '#996833',
      '#d9b165',
    ]
    stops.forEach((color, i) =>
      gold.addColorStop(i / (stops.length - 1), color),
    )
    g.fillStyle = gold
    g.fillRect(-42, -14.5, 84, 29)

    for (let i = 0; i < 280; i++) {
      const x = (random() - 0.5) * 84
      const y = (random() - 0.5) * 29
      const size = 0.3 + random() ** 2 * 6
      const patch = g.createRadialGradient(x, y, 0, x, y, size)
      patch.addColorStop(0, random() < 0.36 ? '#41443651' : '#57381c36')
      patch.addColorStop(1, '#73523600')
      g.fillStyle = patch
      g.fillRect(x - size, y - size, size * 2, size * 2)
    }

    // 同心的车削纹限定在圆形匙柄上。
    const bow = front ? -27.5 : 27.5
    for (let i = 0; i < 250; i++) {
      g.strokeStyle = random() > 0.5 ? '#fff3c434' : '#421f1340'
      g.lineWidth = random() * 0.07
      g.beginPath()
      const angle = random() * tau
      g.arc(bow, 0, 7 + random() * 7.2, angle, angle + random() * tau)
      g.stroke()
    }
    for (const r of [7.32, 7.85, 8.25, 12.42, 12.8, 13.38]) {
      g.lineWidth = 0.14
      g.strokeStyle = '#58351bca'
      g.beginPath()
      g.arc(bow, 0, r, 0, tau)
      g.stroke()
    }
    g.save()
    if (!front) g.scale(-1, 1)
    for (const y of [-3.86, -1.46, 3.84]) {
      g.fillStyle = '#412e1bbd'
      g.fillRect(0, y, y > 0 ? 16.8 : 39.6, 0.14)
      g.fillStyle = '#ffe193cf'
      g.fillRect(0, y + 0.14, y > 0 ? 16.8 : 39.6, 0.11)
    }
    g.restore()
    if (!front) {
      g.save()
      g.translate(-7.5, 1.28)
      g.font = 'bold 4.4px Consolas, monospace'
      g.textAlign = 'center'
      g.textBaseline = 'middle'
      g.fillStyle = '#ffdf9e'
      g.fillText('MT-407', 0.08, 0.12)
      g.fillStyle = '#2b1a0edf'
      g.fillText('MT-407', 0, 0)
      g.restore()
    }

    for (let i = 0; i < 3200; i++) {
      g.fillStyle = random() < 0.5 ? '#fbe3af27' : '#301d1528'
      g.fillRect(
        (random() - 0.5) * 84,
        (random() - 0.5) * 29,
        0.2 + random() ** 2 * 12,
        0.02 + random() * 0.06,
      )
    }
    for (let i = 0; i < 700; i++) {
      const x = (random() - 0.5) * 84
      const y = (random() - 0.5) * 29
      g.strokeStyle = random() > 0.5 ? '#ffedb38a' : '#331c125e'
      g.lineWidth = 0.015 + random() * 0.045
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x + (random() - 0.5) * 4, y - random() ** 3 * 2.5)
      g.stroke()
    }
    g.restore()
  }
  const surface = g.getImageData(0, 0, canvas.width, canvas.height)
  for (let i = 0; i < surface.data.length; i += 4) {
    const grain = (random() - 0.5) * 26
    for (let c = 0; c < 3; c++) {
      surface.data[i + c] = (surface.data[i + c] ?? 0) + grain
    }
  }
  g.putImageData(surface, 0, 0)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}
