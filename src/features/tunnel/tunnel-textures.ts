import { CanvasTexture, SRGBColorSpace } from 'three'

type Paint = CanvasRenderingContext2D

// Re-entering the archive must preserve every chip, track and dust deposit.
export function tunnelTextures() {
  let seed = 407
  function random() {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0
    return seed / 4294967296
  }

  function texture(
    width: number,
    height: number,
    paint: (g: Paint) => void,
    grit = 0,
  ) {
    const canvas = document.createElement('canvas')
    canvas.width = width
    canvas.height = height
    const g = canvas.getContext('2d', { willReadFrequently: true })!
    paint(g)
    if (grit) {
      const image = g.getImageData(0, 0, width, height)
      const pixels = image.data
      for (let i = 0; i < pixels.length; i += 4) {
        const delta = (random() + random() - 1) * grit
        for (let channel = i; channel < i + 3; channel++)
          pixels[channel] = pixels[channel]! + delta
      }
      g.putImageData(image, 0, 0)
    }
    const result = new CanvasTexture(canvas)
    result.colorSpace = SRGBColorSpace
    result.anisotropy = 4
    return result
  }

  function stain(
    g: Paint,
    x: number,
    y: number,
    rx: number,
    ry: number,
    ink: string,
  ) {
    g.save()
    g.translate(x, y)
    g.scale(rx, ry)
    const shade = g.createRadialGradient(0, 0, 0, 0, 0, 1)
    shade.addColorStop(0, ink)
    shade.addColorStop(1, 'transparent')
    g.fillStyle = shade
    g.fillRect(-1, -1, 2, 2)
    g.restore()
  }

  function pits(g: Paint, count: number) {
    const { width, height } = g.canvas
    for (let i = 0; i < count; i++) {
      const x = random() * width,
        y = random() * height,
        r = random() ** 4 * 4 + 0.7
      g.fillStyle = '#e8dfbc61'
      g.fillRect(x, y + 1, r, r * 0.68)
      g.fillStyle = '#1e211ec9'
      g.fillRect(x, y, r, r * 0.68)
    }
  }

  const masonry = texture(
    1536,
    768,
    (g) => {
      g.fillStyle = '#908d7d'
      g.fillRect(0, 0, 1536, 768)
      g.fillStyle = '#405655'
      g.fillRect(0, 411, 1536, 357)
      g.fillStyle = '#b9955a'
      g.fillRect(0, 388, 1536, 11)
      for (let i = 0; i < 900; i++) {
        const x = random() * 1536,
          y = random() * 768
        stain(
          g,
          x,
          y,
          20 + random() * 105,
          random() * 163,
          random() > 0.55 ? '#1a28242b' : '#cdc19214',
        )
        g.fillStyle = '#22201a22'
        g.fillRect(x, y, random() * 7, random() * 165)
      }
      for (let i = 0; i < 6; i++) {
        const x = i * 256
        g.fillStyle = '#26262380'
        g.fillRect(x, 0, 2, 768)
        g.fillStyle = '#ccbb9447'
        g.fillRect(x + 2, 0, 1, 768)
        for (const y of [82, 344, 597]) {
          g.fillStyle = '#282925'
          g.beginPath()
          g.arc(x + 27, y, 3.5, 0, Math.PI * 2)
          g.fill()
          stain(g, x + 27, y + 48, 12, 57, '#482c1b7d')
        }
      }
      const ao = g.createLinearGradient(0, 0, 0, 768)
      ao.addColorStop(0, '#0b1416cb')
      ao.addColorStop(0.25, 'transparent')
      ao.addColorStop(0.65, 'transparent')
      ao.addColorStop(1, '#080d10cc')
      g.fillStyle = ao
      g.fillRect(0, 0, 1536, 768)
      pits(g, 11000)
    },
    39,
  )

  // Canvas coordinates are millimetres locally, with toes towards the far wall.
  function print(g: Paint, x: number, z: number, turn: number, old: boolean) {
    g.save()
    g.translate(x * 1000, z * 1000)
    g.rotate(turn)
    g.scale(Math.sign(turn) * (old ? 0.75 : 1), old ? 0.84 : 1)
    const sole = new Path2D(
      'M -52 16 Q -76 -112 -35 -145 Q -9 -167 28 -146 Q 75 -127 48 -9 L 28 50 L 36 63 L -48 63 Z M -47 72 L 39 72 L 43 123 Q 40 158 -8 157 Q -48 157 -48 120 Z',
    )
    g.fillStyle = old ? '#35363462' : '#302e285b'
    g.fill(sole)
    g.strokeStyle = old ? '#514b42ce' : '#312e28db'
    g.lineWidth = 4
    g.stroke(sole)
    g.clip(sole)
    g.fillStyle = old ? '#282921f3' : '#292821f7'
    for (let y = -155; y < 165; y += old ? 18 : 30) {
      const step = old ? 9 : 18
      for (const direction of [-1, 1]) {
        g.save()
        g.scale(direction, 1)
        g.transform(1, old ? 0.57 : -0.34, 0, 1, 0, y)
        g.fillRect(4, 0, old ? 50 : 31, step)
        if (!old) g.fillRect(41, 6, 20, step + 3)
        g.restore()
      }
    }
    for (let i = 0; i < 850; i++) {
      g.fillStyle = random() > 0.8 ? '#faf0d379' : '#372f234b'
      g.fillRect(
        random() * 120 - 60,
        random() * 320 - 160,
        random() * 6,
        random() * 6,
      )
    }
    g.restore()
  }

  const floor = texture(
    1024,
    3072,
    (g) => {
      g.fillStyle = '#746f62'
      g.fillRect(0, 0, 1024, 3072)
      for (let i = 0; i < 970; i++)
        stain(
          g,
          random() * 1024,
          random() * 3072,
          random() * 178,
          random() * 144,
          random() > 0.5 ? '#2e302d31' : '#bcb89636',
        )
      g.save()
      g.translate(512, 0)
      g.scale(1024 / 2400, 3072 / 8000)
      for (let y = 0; y < 8000; y += 1600) {
        g.fillStyle = '#232521b2'
        g.fillRect(-1200, y, 2400, 7)
        g.fillStyle = '#d3c8af81'
        g.fillRect(-1200, y + 7, 2400, 3)
      }
      for (const x of [-1, 1]) {
        const edge = g.createLinearGradient(x * 600, 0, x * 1200, 0)
        edge.addColorStop(0, 'transparent')
        edge.addColorStop(1, '#101311ed')
        g.fillStyle = edge
        g.fillRect(x * 600, 0, x * 600, 8000)
        g.fillStyle = '#c49d5b99'
        g.fillRect(x * 818, 0, 19, 8000)
      }
      // Earlier trail: the same pale deposit passes over the tread and the heel.
      stain(g, 206, 2000, 710, 1460, '#e1d4b8d9')
      stain(g, 118, 1094, 380, 715, '#e7d1b070')
      print(g, 0.04, 2.69, -0.14, true)
      print(g, 0.24, 2.1, 0.1, true)
      print(g, 0.1, 1.51, -0.07, true)
      print(g, 0.33, 0.93, 0.21, true)
      stain(g, 258, 1970, 470, 920, '#e3d9bc41')
      for (let i = 0; i < 15500; i++) {
        const z = 1880 + (random() + random() + random() - 1.5) * 1080
        const x =
          198 +
          (random() + random() + random() - 1.5) * 520 +
          89 * Math.sin(z * 0.009)
        g.fillStyle = random() > 0.28 ? '#e1d5bfb6' : '#b3a17e79'
        g.fillRect(x, z, random() * 7, random() * 8)
      }
      // Fresh boot: a hard-edged patch of chalk dust is displaced by the tread.
      stain(g, -307, 4900, 740, 1080, '#ddcba191')
      g.beginPath()
      g.moveTo(-1150, 4940)
      for (let x = -1140; x < 670; x += 9)
        g.lineTo(x, 4900 + 0.17 * (x + 320) + random() * 16)
      g.lineTo(-176, 4375)
      g.lineTo(-1150, 4230)
      const chalk = g.createRadialGradient(-320, 4900, 38, -320, 4900, 485)
      chalk.addColorStop(0, '#f8e4b8ac')
      chalk.addColorStop(0.56, '#ebdfbd83')
      chalk.addColorStop(1, '#ebdfbd00')
      g.fillStyle = chalk
      g.fill()
      for (let i = 0; i < 5300; i++) {
        const x = (random() + random() - 1) * 683 - 320
        g.fillStyle = '#e3d7b7b0'
        g.fillRect(
          x,
          4896 + 0.17 * (x + 320) + (random() - 0.5) * random() * 215,
          random() * 8,
          random() * 8,
        )
      }
      print(g, -0.09, 5.56, 0.19, false)
      print(g, -0.32, 4.9, -0.14, false)
      print(g, -0.09, 4.24, 0.07, false)
      // Filtered light below the grating at the top of the ladder.
      for (let i = -3; i <= 3; i++)
        stain(g, i * 205, 7220, 76, 630, '#ffdea456')
      g.restore()
      pits(g, 19200)
    },
    36,
  )

  const iron = texture(
    256,
    512,
    (g) => {
      g.fillStyle = '#909797'
      g.fillRect(0, 0, 256, 512)
      for (let i = 0; i < 540; i++) {
        stain(
          g,
          256 * random(),
          512 * random(),
          random() * 14,
          random() * 26,
          random() > 0.6 ? '#87391780' : '#373e4347',
        )
      }
      pits(g, 1150)
    },
    31,
  )

  const sign = texture(
    640,
    176,
    (g) => {
      g.fillStyle = '#233436'
      g.fillRect(0, 0, 640, 176)
      g.strokeStyle = '#d5c8a5'
      g.lineWidth = 4
      g.strokeRect(12, 12, 616, 152)
      g.fillStyle = '#e9d6a7'
      g.font = 'bold 94px Consolas,monospace'
      g.fillText('MT-407', 43, 119)
      g.font = '600 48px "Microsoft YaHei",sans-serif'
      g.fillText('检修井', 435, 106)
      pits(g, 1280)
    },
    35,
  )

  const tag = texture(
    288,
    384,
    (g) => {
      g.fillStyle = '#d3b677'
      g.fillRect(0, 0, 288, 384)
      g.strokeStyle = '#473825'
      g.lineWidth = 4
      g.strokeRect(11, 11, 266, 362)
      g.fillStyle = '#382b21'
      g.font = 'bold 79px "Microsoft YaHei",sans-serif'
      g.textAlign = 'center'
      g.fillText('值 班', 144, 161)
      g.fillRect(37, 191, 214, 4)
      g.font = 'bold 31px "Microsoft YaHei",sans-serif'
      g.fillText('姓 名', 144, 243)
      g.strokeRect(34, 261, 220, 76)
      for (let i = 0; i < 610; i++) {
        g.fillStyle = random() > 0.69 ? '#4934239c' : '#d5b782b9'
        g.fillRect(
          29 + random() * 168,
          262 + random() * 74,
          random() * 57,
          random() * 6,
        )
      }
      stain(g, 18, 15, 127, 217, '#43280ec4')
      stain(g, 252, 340, 88, 140, '#3e2207c8')
      pits(g, 860)
    },
    37,
  )

  const bloom = texture(128, 128, (g) => stain(g, 64, 64, 64, 64, '#fff'))
  return { floor, masonry, iron, sign, tag, bloom }
}
