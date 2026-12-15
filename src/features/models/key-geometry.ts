import {
  BufferGeometry,
  ExtrudeGeometry,
  Float32BufferAttribute,
  IcosahedronGeometry,
  LatheGeometry,
  Path,
  Shape,
  TorusGeometry,
  Vector2,
} from 'three'
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js'

// 1 个场景单位为 100 毫米，两个测点都落在齿端平面与正面倒角的交界线上。
const pitch = 0.064
const firstTooth = 0.256
const edgeY = 0.098
const bevel = 0.003
const halfDepth = 0.017
type Point = [number, number, number]
export const KEY_PITCH_POINTS: [Point, Point] = [
  [firstTooth, edgeY, halfDepth],
  [firstTooth + pitch, edgeY, halfDepth],
]

const bowX = -0.275
const axisY = 0.145
const tau = 2 * Math.PI

function keyBlank() {
  const outline = new Shape()
  // 以整圆的 1/120 为步长取点，保留圆周的上、下、左三个尺寸基准。
  const radius = axisY - bevel / Math.cos(Math.PI / 120)
  for (let i = 6; i <= 114; i++) {
    const angle = (i * tau) / 120
    const x = bowX + radius * Math.cos(angle)
    const y = axisY + radius * Math.sin(angle)
    if (i === 6) outline.moveTo(x, y)
    else outline.lineTo(x, y)
  }
  outline.lineTo(-0.114, 0.104)
  outline.lineTo(-0.107, 0.117)
  outline.lineTo(-0.023, 0.117)
  outline.lineTo(-0.011, 0.101)

  const end = edgeY + bevel
  for (const [index, rise] of [0.031, 0.023, 0.027, 0].entries()) {
    const x = firstTooth + (index - 1) * pitch
    outline.lineTo(x - 0.012, end)
    outline.lineTo(x, end)
    outline.lineTo(x + 0.012, end)
    if (rise) {
      outline.lineTo(x + pitch / 2 - 0.006, end + rise)
      outline.lineTo(x + pitch / 2 + 0.006, end + rise)
    }
  }
  outline.lineTo(0.417, 0.123)
  outline.lineTo(0.417, 0.17)
  outline.lineTo(0.398, 0.189)
  outline.lineTo(-0.011, 0.189)
  outline.lineTo(-0.023, 0.173)
  outline.lineTo(-0.107, 0.173)
  outline.lineTo(-0.114, 0.186)
  outline.closePath()

  const eye = new Path()
  eye.absarc(bowX, axisY, 0.07, 0, tau, true)
  const channel = new Shape()
  channel.absarc(0.013, 0.17, 0.007, Math.PI / 2, -Math.PI / 2, false)
  channel.absarc(0.39, 0.17, 0.007, -Math.PI / 2, Math.PI / 2, false)
  channel.closePath()
  outline.holes.push(eye, channel)

  const body = new ExtrudeGeometry(outline, {
    depth: 2 * halfDepth,
    curveSegments: 32,
    bevelSize: bevel,
    bevelThickness: bevel,
    bevelSegments: 3,
  }).translate(0, 0, -halfDepth)

  // 每面用独立纹理。背面的横向坐标反转，编号从背后看才是正向。
  const { position, uv, normal } = body.attributes
  if (position && uv && normal) {
    for (let i = 0; i < position.count; i++) {
      const x = position.getX(i)
      const y = position.getY(i)
      const z = position.getZ(i)
      if (Math.abs(normal.getZ(i)) < 0.01) {
        // 厚度方向只取素铜区，避免背面编号被拉伸到齿侧。
        uv.setXY(i, 0.65 + (x + y) * 0.4, 0.89 + z * 1.6)
        continue
      }
      const front = z > 0
      const u = 0.5 + x / 0.84
      uv.setXY(i, front ? u : 1 - u, y / 0.58 + (front ? 0.5 : 0))
    }
  }
  // 留出 0.6 毫米深的正面长槽，槽底和铜屑都可以从侧面观察。
  const floor = new ExtrudeGeometry(channel, {
    depth: 0.0335,
    curveSegments: 16,
    bevelEnabled: false,
  }).translate(0, 0, -0.0195)
  return { body, floor }
}

function brightwork() {
  const parts: BufferGeometry[] = []
  for (const side of [-1, 1]) {
    for (const radius of [0.076, 0.131]) {
      parts.push(
        new TorusGeometry(radius, 0.0018, 8, 96).translate(
          bowX,
          axisY,
          side * 0.0198,
        ),
      )
    }
  }
  // 连接匙柄和匙身的车制套环。
  const profile = [
    new Vector2(0.022, -0.011),
    new Vector2(0.041, -0.011),
    new Vector2(0.044, -0.009),
    new Vector2(0.044, -0.005),
    new Vector2(0.042, -0.003),
    new Vector2(0.042, 0.003),
    new Vector2(0.044, 0.005),
    new Vector2(0.044, 0.009),
    new Vector2(0.041, 0.011),
    new Vector2(0.022, 0.011),
  ]
  for (const x of [-0.104, -0.027]) {
    parts.push(
      new LatheGeometry(profile, 36)
        .rotateZ(-Math.PI / 2)
        .scale(1, 1, 0.69)
        .translate(x, axisY, 0),
    )
  }
  return mergeGeometries(parts)
}

function abrasion(random: () => number) {
  const vertices: number[] = []
  // 弧形刮痕沿齿端正面倒角翻过棱线，背面保留旧包浆。
  for (const [center, count] of [
    [firstTooth, 24],
    [firstTooth + pitch, 10],
  ] as const) {
    for (let i = 0; i < count; i++) {
      const offset = (random() - 0.5) * 0.022
      const x =
        center + (offset > -0.0018 && offset < 0 ? offset - 0.002 : offset)
      const width = 0.00022 + random() * 0.00082
      const points = [
        [edgeY - 0.00008, 0.012 + random() * 0.005],
        [edgeY - 0.00008, halfDepth],
        [0.09832, 0.01855],
        [0.09945, 0.01968],
        [0.101, 0.02008],
        [0.103 + random() ** 2 * 0.014, 0.02008],
      ] as const
      points.forEach(([y, z], j) => {
        const previous = points[j - 1]
        if (!previous) return
        const [py, pz] = previous
        const left = x + j * 0.00044
        const prev = left - 0.00044
        vertices.push(prev, py, pz, prev + width, py, pz, left, y, z)
        vertices.push(left, y, z, prev + width, py, pz, left + width, y, z)
      })
    }
  }
  const surface = new BufferGeometry()
  surface.setAttribute('position', new Float32BufferAttribute(vertices, 3))
  surface.computeVertexNormals()
  return surface
}

export function buildKeyGeometry() {
  let seed = 407
  const random = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296
  const grains = Array.from({ length: 92 }, () => {
    const x = 0.096 + (random() - random()) * 0.083
    const y = 0.17 + (random() - 0.5) * 0.01
    const radius = 0.00048 + random() ** 2 * 0.0024
    return new IcosahedronGeometry(radius)
      .rotateZ(random() * Math.PI)
      .scale(1.35, 0.82, 0.64)
      .translate(x, y, 0.014 + radius * 0.27)
  })
  return {
    ...keyBlank(),
    trims: brightwork(),
    residue: mergeGeometries(grains),
    wear: abrasion(random),
  }
}
