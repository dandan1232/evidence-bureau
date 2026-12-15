import { CanvasTexture, RepeatWrapping, SRGBColorSpace } from 'three'

// Generate the three small material maps once, without external texture assets.
export function roomTextures() {
  let seed = 407
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  function paint(
    width: number,
    height: number,
    draw: (ctx: CanvasRenderingContext2D) => void,
  ) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const ctx = canvas.getContext('2d')
    if (!ctx) throw new Error('无法绘制复原场景材质')
    draw(ctx)
    const pixels = ctx.getImageData(0, 0, width, height)
    const data = pixels.data
    for (let i = 0; i < data.length; i += 4) {
      const grain = (random() - 0.5) * 28
      data[i] = data[i]! + grain
      data[i + 1] = data[i + 1]! + grain
      data[i + 2] = data[i + 2]! + grain
    }
    ctx.putImageData(pixels, 0, 0)
    const texture = new CanvasTexture(canvas)
    texture.colorSpace = SRGBColorSpace
    texture.anisotropy = 4
    return texture
  }

  const floor = paint(1536, 768, (ctx) => {
    ctx.fillStyle = '#201c18'
    ctx.fillRect(0, 0, 1536, 768)
    for (let y = 0; y < 768; y += 32) {
      for (let x = -random() * 340; x < 1536; x += 340) {
        ctx.fillStyle = random() < 0.5 ? '#544737' : '#594d40'
        ctx.fillRect(x, y, 339, 31)
        for (let i = 0; i < 100; i++) {
          ctx.fillStyle = random() < 0.5 ? '#eedcb627' : '#140e0a42'
          ctx.fillRect(x + random() * 240, y + random() * 31, random() * 99, 1)
        }
        ctx.fillStyle = '#b9a28683'
        ctx.fillRect(x, y, 338, 0.8)
      }
    }
    const shade = ctx.createLinearGradient(0, 0, 0, 98)
    shade.addColorStop(0, '#070909da')
    shade.addColorStop(1, '#18131300')
    ctx.fillStyle = shade
    ctx.fillRect(0, 0, 1536, 98)
  })

  const wall = paint(1536, 576, (ctx) => {
    ctx.fillStyle = '#535d5c'
    ctx.fillRect(0, 0, 1536, 576)
    ctx.fillStyle = '#354347'
    ctx.fillRect(0, 288, 1536, 288)
    for (let x = 0; x < 1536; x += 96) {
      ctx.lineWidth = 3
      ctx.strokeStyle = '#141f22'
      ctx.strokeRect(x, 288, 96, 288)
      ctx.strokeRect(x + 9, 300, 78, 244)
      ctx.strokeStyle = '#91877588'
      ctx.strokeRect(x + 11, 302, 78, 244)
    }
    ctx.fillStyle = '#99836a'
    ctx.fillRect(0, 286, 1536, 4)
    ctx.fillStyle = '#101416cc'
    ctx.fillRect(0, 290, 1536, 8)
    // A strip of window light breaks up the panelling behind the desk.
    ctx.transform(1, 0.28, -0.48, 1, 630, -120)
    const light = ctx.createLinearGradient(0, 0, 522, 0)
    light.addColorStop(0, '#ffe2ac00')
    light.addColorStop(0.55, '#ffe2ac55')
    light.addColorStop(1, '#ffe2ac00')
    ctx.fillStyle = light
    for (let y = 0; y < 552; y += 46) ctx.fillRect(0, y, 522, 26)
  })

  const plate = paint(756, 360, (ctx) => {
    const iron = ctx.createLinearGradient(0, 30, 756, 330)
    iron.addColorStop(0, '#25292b')
    iron.addColorStop(0.5, '#616862')
    iron.addColorStop(1, '#2a3234')
    ctx.fillStyle = iron
    ctx.fillRect(0, 0, 756, 360)
    ctx.lineWidth = 3
    ctx.strokeStyle = '#ac9f83'
    ctx.strokeRect(6, 6, 744, 348)
    for (let y = 72; y <= 288; y += 36) {
      ctx.fillStyle = '#1a1c19'
      ctx.fillRect(56, y, 98, 9)
      ctx.fillStyle = '#86846b'
      ctx.fillRect(56, y + 9, 98, 2)
    }
    for (const y of [96, 228]) {
      ctx.fillStyle = '#181915'
      ctx.fillRect(612, y, 68, 36)
      ctx.fillStyle = '#a19378'
      ctx.fillRect(617, y + 7, 58, 10)
    }
    for (const x of [27, 252, 504, 729]) {
      for (const y of [24, 336]) {
        ctx.beginPath()
        ctx.arc(x, y, 7, 0, Math.PI * 2)
        ctx.fillStyle = '#b7a584'
        ctx.fill()
        ctx.fillStyle = '#2b271e'
        ctx.fillRect(x - 5, y - 1, 10, 2)
      }
    }
    ctx.fillStyle = '#f7e4b7'
    ctx.textAlign = 'center'
    ctx.font = 'bold 57px Consolas, monospace'
    ctx.fillText('MT-407', 378, 162)
    ctx.fillRect(265, 186, 226, 2)
    ctx.font = '22px Consolas, monospace'
    ctx.fillText('126 × 60 CM', 378, 226)
  })
  // The stage can span a very wide desktop. Keep each board at a fixed scale.
  for (const texture of [floor, wall]) {
    texture.wrapS = RepeatWrapping
    texture.repeat.x = 2
    texture.offset.x = -0.5
  }
  floor.wrapT = RepeatWrapping
  floor.repeat.y = 2
  return { floor, wall, plate }
}
