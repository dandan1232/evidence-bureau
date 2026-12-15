import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'
import { roomTextures } from '../reconstruction/room-textures'

export function hotelTextures() {
  let seed = 407
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  function draw(
    width: number,
    height: number,
    paint: (g: CanvasRenderingContext2D) => void,
  ) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const g = canvas.getContext('2d')
    if (!g) throw new Error('客房材质无法载入')
    paint(g)
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = 4
    return texture
  }

  const { wall, floor, plate } = roomTextures()
  // ShapeGeometry exposes metre coordinates as UVs, with north at v=0.
  floor.repeat.set(1 / 7.2, 1 / 5.8)
  floor.offset.set(0.5, 0)
  wall.repeat.set(0.72, 1)
  wall.offset.set(0.14, 0)

  const plaster = draw(512, 768, (g) => {
    const grad = g.createLinearGradient(0, 0, 0, 768)
    grad.addColorStop(0, '#444941')
    grad.addColorStop(0.12, '#73786d')
    grad.addColorStop(0.59, '#61675d')
    grad.addColorStop(0.6, '#404c4e')
    grad.addColorStop(1, '#22282b')
    g.fillStyle = grad
    g.fillRect(0, 0, 512, 768)
    for (let i = 0; i < 46000; i++) {
      g.fillStyle = random() > 0.5 ? '#edcf9420' : '#201a151f'
      g.fillRect(random() * 512, random() * 768, random() * 2, random() * 5)
    }
    for (let x = 0; x < 512; x += 128) {
      g.lineWidth = 3
      g.strokeStyle = '#151d1e'
      g.strokeRect(x + 8, 465, 112, 273)
      g.strokeStyle = '#cab58653'
      g.strokeRect(x + 10, 467, 112, 273)
    }
  })
  plaster.wrapS = RepeatWrapping
  plaster.repeat.x = 3
  const wood = draw(512, 512, (g) => {
    g.fillStyle = '#643e28'
    g.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 1300; i++) {
      const x = random() * 512
      g.strokeStyle = random() > 0.45 ? '#24100c35' : '#daac6c25'
      g.beginPath()
      g.moveTo(x, 0)
      g.bezierCurveTo(x + random() * 20, 182, x - random() * 19, 330, x, 512)
      g.stroke()
    }
  })
  const plaque = draw(512, 256, (g) => {
    g.fillStyle = '#30271d'
    g.fillRect(0, 0, 512, 256)
    g.strokeStyle = '#d3ac69'
    g.lineWidth = 6
    g.strokeRect(8, 8, 496, 240)
    g.lineWidth = 2
    g.strokeRect(20, 20, 472, 216)
    g.fillStyle = '#ffe3ab'
    g.textAlign = 'center'
    g.font = 'bold 173px Georgia,serif'
    g.fillText('407', 256, 179)
  })
  const night = draw(768, 768, (g) => {
    const grad = g.createLinearGradient(0, 0, 0, 768)
    grad.addColorStop(0, '#1c3347')
    grad.addColorStop(0.56, '#6f8a98')
    grad.addColorStop(1, '#23282d')
    g.fillStyle = grad
    g.fillRect(0, 0, 768, 768)
    for (let i = 0; i < 24; i++) {
      const x = random() * 768,
        y = 201 + random() * 322
      g.fillStyle = i < 9 ? '#3e5060' : '#243341'
      g.fillRect(x, y, 113, 580)
      for (let j = 0; j < 4; j++)
        for (let k = 0; k < 15; k++) {
          g.fillStyle = random() > 0.76 ? '#f9c88caf' : '#7390a54a'
          g.fillRect(x + 11 + j * 26, y + 16 + k * 26, 12, 12)
        }
    }
    for (let i = 0; i < 2800; i++) {
      g.fillStyle = '#d7f8ff2c'
      g.fillRect(random() * 768, random() * 768, random() * 1.6, random() * 22)
    }
    const gloss = g.createLinearGradient(0, 768, 768, 0)
    gloss.addColorStop(0, '#ffd6880a')
    gloss.addColorStop(0.47, '#ffda9c3b')
    gloss.addColorStop(0.49, '#ffffff00')
    g.fillStyle = gloss
    g.fillRect(0, 0, 768, 768)
  })
  const painting = draw(768, 384, (g) => {
    g.fillStyle = '#ccb18b'
    g.fillRect(0, 0, 768, 384)
    g.fillStyle = '#c6673d'
    g.beginPath()
    g.arc(543, 103, 40, 0, 2 * Math.PI)
    g.fill()
    for (let k = 0; k < 4; k++) {
      g.fillStyle = ['#8c8c77', '#647675', '#405659', '#2a3637'][k]!
      for (let x = 0; x < 768; x++) {
        g.fillRect(
          x,
          161 +
            k * 52 +
            28 * Math.sin(x * 0.02 + k) +
            37 * Math.sin(x * 0.008 + k * 3) +
            random() * 13,
          1,
          328,
        )
      }
    }
    for (let i = 0; i < 6000; i++) {
      g.fillStyle = '#fccf9f28'
      g.fillRect(random() * 768, random() * 384, random() * 12, 1)
    }
  })
  const rug = draw(512, 768, (g) => {
    g.fillStyle = '#71362c'
    g.fillRect(0, 0, 512, 768)
    for (const i of [6, 14, 22, 48, 55, 60, 89, 93]) {
      g.strokeStyle = i % 2 ? '#361f18' : '#bb9259'
      g.lineWidth = i % 3 ? 2 : 4
      g.strokeRect(i, i, 512 - i * 2, 768 - i * 2)
    }
    for (let i = 0; i < 11; i++)
      for (let j = 0; j < 17; j++) {
        const x = 36 + i * 44,
          y = 36 + j * 43.5
        if (i === 1 || j === 1 || i === 9 || j === 15) continue
        g.save()
        g.translate(x, y)
        g.rotate(Math.PI / 4)
        g.fillStyle = (i + j) % 2 ? '#aa754b' : '#293e3f'
        g.fillRect(-10, -10, 20, 20)
        g.fillStyle = '#693628'
        g.fillRect(-6, -6, 12, 12)
        g.restore()
      }
    for (let i = 0; i < 768; i += 2) {
      g.fillStyle = '#24120f60'
      g.fillRect(0, i, 512, 1)
    }
  })
  const linen = draw(512, 512, (g) => {
    g.fillStyle = '#eeeae1'
    g.fillRect(0, 0, 512, 512)
    for (let i = 0; i < 512; i += 2) {
      g.fillStyle = random() > 0.5 ? '#77644219' : '#59463714'
      g.fillRect(i, 0, 1, 512)
      g.fillRect(0, i, 512, 1)
    }
    for (let i = 0; i < 12; i++) {
      const x = random() * 512
      const crease = g.createLinearGradient(x - 12, 0, x + 11, 0)
      crease.addColorStop(0, '#88735100')
      crease.addColorStop(0.5, '#88735127')
      crease.addColorStop(0.7, '#fffafa77')
      crease.addColorStop(1, '#fffafa00')
      g.fillStyle = crease
      g.fillRect(x - 12, 0, 23, 512)
    }
  })
  const shadow = draw(128, 128, (g) => {
    const grad = g.createRadialGradient(64, 64, 0, 64, 64, 64)
    grad.addColorStop(0, '#0a0604ee')
    grad.addColorStop(0.52, '#100c0ab3')
    grad.addColorStop(1, '#0a060400')
    g.fillStyle = grad
    g.fillRect(0, 0, 128, 128)
  })
  return {
    wall,
    floor,
    plate,
    wood,
    plaster,
    plaque,
    night,
    painting,
    rug,
    shadow,
    linen,
  }
}
