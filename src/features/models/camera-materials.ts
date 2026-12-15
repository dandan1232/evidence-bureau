import {
  CanvasTexture,
  MeshBasicMaterial,
  MeshStandardMaterial,
  SRGBColorSpace,
} from 'three'

type Paint = CanvasRenderingContext2D

function map(width: number, height: number, paint: (g: Paint) => void) {
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const g = canvas.getContext('2d')
  if (!g) throw new Error('无法绘制相机表面')
  paint(g)
  const texture = new CanvasTexture(canvas)
  texture.colorSpace = SRGBColorSpace
  texture.anisotropy = 4
  return texture
}

function dial(ticks: number, paint: (g: Paint) => void) {
  return map(512, 512, (g) => {
    g.translate(256, 256)
    g.fillStyle = '#1d2021'
    g.fillRect(-256, -256, 512, 512)
    g.strokeStyle = '#766e61'
    g.lineWidth = 2
    for (const radius of [246, 226, 157]) {
      g.beginPath()
      g.arc(0, 0, radius, 0, Math.PI * 2)
      g.stroke()
    }
    g.fillStyle = '#f7ecd4'
    g.textAlign = 'center'
    g.save()
    for (let i = 0; i < ticks; i++) {
      g.fillRect(-2, -218, 4, i % 5 === 0 ? 44 : 20)
      g.rotate((Math.PI * 2) / ticks)
    }
    g.restore()
    paint(g)
  })
}

export function cameraMaterials() {
  let seed = 1651
  const random = () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const leather = map(768, 320, (g) => {
    g.fillStyle = '#292a29'
    g.fillRect(0, 0, 768, 320)
    for (let i = 0; i < 30000; i++) {
      const x = random() * 768,
        y = random() * 320,
        w = random() * 4 + 1
      g.fillStyle = '#090a0bd6'
      g.fillRect(x, y, w, 2.8)
      g.fillStyle = '#9b9c915c'
      g.fillRect(x, y + 2.8, w, 1)
    }
  })
  const steel = map(768, 192, (g) => {
    const sheen = g.createLinearGradient(0, 0, 768, 90)
    for (const [i, color] of [
      '#817f77',
      '#e8dfcd',
      '#b8b6af',
      '#e3dcca',
      '#a09b8e',
      '#ddd6c4',
    ].entries()) {
      sheen.addColorStop(i / 5, color)
    }
    g.fillStyle = sheen
    g.fillRect(0, 0, 768, 192)
    for (let i = 0; i < 2400; i++) {
      g.fillStyle = random() > 0.4 ? '#fff4db3a' : '#352a2135'
      g.fillRect(random() * 768, random() * 192, random() * 96, random() * 1.5)
    }
  })
  const finish = (color: string, metalness = 0.68, roughness = 0.32) =>
    new MeshStandardMaterial({ color, metalness, roughness })
  const ink = (map: CanvasTexture) =>
    new MeshBasicMaterial({ map, toneMapped: false })
  return {
    leather: new MeshStandardMaterial({
      map: leather,
      bumpMap: leather,
      bumpScale: 0.0025,
      roughness: 0.84,
    }),
    chrome: new MeshStandardMaterial({
      map: steel,
      metalness: 0.66,
      roughness: 0.35,
    }),
    nickel: finish('#ded5bf'),
    brass: finish('#cea163', 0.72, 0.29),
    dark: finish('#2e3134', 0.36, 0.44),
    black: finish('#0e1013', 0.14, 0.46),
    enamel: finish('#a83e19', 0.2, 0.4),
    spring: finish('#ffcc78', 0.68, 0.28),
    scratch: finish('#f8cb87', 0.44, 0.39),
    optic: finish('#15323d', 0.66, 0.13),
    glint: finish('#68929a', 0.54, 0.18),
    blades: finish('#424647', 0.5, 0.45),
    film: finish('#754829', 0.33, 0.37),
    counter: ink(
      dial(40, (g) => {
        g.fillStyle = '#050708'
        g.fillRect(-164, -103, 328, 206)
        g.font = 'bold 196px Consolas, monospace'
        g.fillStyle = '#ffeed3'
        g.fillText('27', 0, 62)
        g.fillStyle = '#f67743'
        g.fillRect(-6, -215, 12, 89)
      }),
    ),
    shutter: ink(
      dial(40, (g) => {
        g.font = 'bold 37px Consolas, monospace'
        for (const n of ['60', '125', '250', '500', 'B', '8', '15', '30']) {
          g.fillStyle = n === '60' ? '#f98b55' : '#fff5d7'
          g.fillText(n, 0, -118)
          g.rotate(Math.PI / 4)
        }
      }),
    ),
    timer: ink(dial(60, () => {})),
    lensRing: ink(
      dial(0, (g) => {
        g.fillStyle = '#191a1c'
        g.fillRect(-256, -256, 512, 512)
        for (const r of [176, 182, 190, 238, 244, 251]) {
          g.beginPath()
          g.arc(0, 0, r, 0, Math.PI * 2)
          g.stroke()
        }
        g.font = 'bold 25px Consolas, monospace'
        g.fillStyle = '#e7ddc8'
        for (const [i, label] of [
          '1 : 1.8    f = 50 mm',
          'Nº  05862',
        ].entries()) {
          g.save()
          g.rotate(Math.PI * i - (label.length - 1) * 0.044)
          for (const ch of label) {
            g.fillText(ch, 0, -204)
            g.rotate(0.088)
          }
          g.restore()
        }
      }),
    ),
    glass: new MeshStandardMaterial({
      metalness: 0.3,
      roughness: 0.17,
      envMapIntensity: 0.34,
      map: map(384, 384, (g) => {
        const glass = g.createRadialGradient(182, 178, 13, 192, 192, 197)
        for (const [i, color] of [
          '#070a0b',
          '#0e1518',
          '#34505a',
          '#17252c',
          '#15262b',
          '#080c0e',
        ].entries())
          glass.addColorStop(i / 5, color)
        g.fillStyle = glass
        g.fillRect(0, 0, 384, 384)
        g.fillStyle = '#100e0d'
        g.beginPath()
        g.arc(192, 192, 54, 0, Math.PI * 2)
        g.fill()
        g.fillStyle = '#fbcf9161'
        g.beginPath()
        g.ellipse(100, 80, 68, 29, -0.53, 0, Math.PI * 2)
        g.fill()
        g.fillStyle = '#a8cbd139'
        g.fillRect(67, 38, 13, 205)
      }),
    }),
    uv: new MeshBasicMaterial({
      transparent: true,
      alphaTest: 0.15,
      toneMapped: false,
      map: map(512, 128, (g) => {
        g.translate(256, 64)
        g.rotate(-0.07)
        g.font = 'italic bold 103px Consolas, monospace'
        g.textAlign = 'center'
        g.fillStyle = '#ccffdb'
        g.shadowColor = '#64ffc8'
        g.shadowBlur = 9
        g.fillText('+18 MIN', 0, 30)
        for (let i = 0; i < 1200; i++)
          g.clearRect(
            random() * 490 - 245,
            random() * 126 - 63,
            random() * 7,
            1,
          )
      }),
    }),
    ghost: new MeshBasicMaterial({
      color: '#a0b7b9',
      wireframe: true,
      transparent: true,
      opacity: 0.062,
      depthWrite: false,
    }),
    highlight: new MeshBasicMaterial({ color: '#ffd38b' }),
  }
}

export type CameraMaterials = ReturnType<typeof cameraMaterials>
