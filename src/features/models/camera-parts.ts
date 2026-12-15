import {
  BoxGeometry,
  BufferGeometry,
  CircleGeometry,
  CylinderGeometry,
  Group,
  Mesh,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'

import type { CameraMaterials } from './camera-materials'

type Finish = keyof CameraMaterials
type XYZ = [number, number, number]
type Axis = 'y' | 'z'

// Batch all surfaces sharing a finish within each independently moving assembly.
export class Parts {
  private readonly surfaces = new Map<Finish, BufferGeometry[]>()

  add(finish: Finish, shape: BufferGeometry) {
    const geometry = shape.index ? shape.toNonIndexed() : shape
    const list = this.surfaces.get(finish)
    if (list) list.push(geometry)
    else this.surfaces.set(finish, [geometry])
  }

  box(finish: Finish, at: XYZ, size: XYZ, bevel = 0) {
    const shape = bevel
      ? new RoundedBoxGeometry(...size, 1, bevel)
      : new BoxGeometry(...size)
    this.add(finish, shape.translate(...at))
  }

  panel(finish: Finish, at: XYZ, width: number, height: number) {
    this.add(finish, new PlaneGeometry(width, height).translate(...at))
  }

  barrel(
    finish: Finish,
    at: XYZ,
    radius: number,
    depth: number,
    axis: Axis = 'z',
  ) {
    const segments = radius > 0.14 ? 64 : radius > 0.04 ? 40 : 18
    const shape = new CylinderGeometry(radius, radius, depth, segments)
    if (axis === 'z') shape.rotateX(Math.PI / 2)
    this.add(finish, shape.translate(...at))
  }

  face(finish: Finish, at: XYZ, radius: number, axis: Axis = 'z') {
    const shape = new CircleGeometry(radius, 64)
    if (axis === 'y') shape.rotateX(-Math.PI / 2)
    this.add(finish, shape.translate(...at))
  }

  teeth(
    finish: Finish,
    at: XYZ,
    radius: number,
    count: number,
    size: XYZ,
    axis: Axis = 'z',
  ) {
    for (let i = 0; i < count; i++) {
      const ridge = new BoxGeometry(...size)
        .translate(0, radius, 0)
        .rotateZ((i * Math.PI * 2) / count)
      if (axis === 'y') ridge.rotateX(-Math.PI / 2)
      this.add(finish, ridge.translate(...at))
    }
  }

  screw([x, y, z]: XYZ, axis: Axis = 'z') {
    this.barrel('nickel', [x, y, z], 0.014, 0.006, axis)
    const slot = new BoxGeometry(0.02, 0.003, 0.001)
      .rotateZ(0.6)
      .translate(0, 0, 0.0032)
    if (axis === 'y') slot.rotateX(-Math.PI / 2)
    this.add('black', slot.translate(x, y, z))
  }

  build(materials: CameraMaterials) {
    const group = new Group()
    for (const [finish, shapes] of this.surfaces) {
      const mesh = new Mesh(mergeGeometries(shapes), materials[finish])
      mesh.name = finish
      mesh.castShadow = finish !== 'uv'
      mesh.receiveShadow = true
      group.add(mesh)
    }
    return group
  }
}

export function topCover() {
  const p = new Parts()
  p.box('black', [0, 0.596, 0], [1.375, 0.016, 0.435], 0.007)
  p.box('chrome', [0, 0.698, 0], [1.38, 0.194, 0.44], 0.017)
  for (const x of [-0.52, -0.314, 0.463]) {
    p.box('dark', [x, 0.699, 0.224], [0.18, 0.147, 0.018], 0.007)
    p.box('black', [x, 0.699, 0.234], [0.159, 0.124, 0.005])
    p.box('optic', [x, 0.699, 0.238], [0.128, 0.089, 0.005])
    p.panel('glint', [x, 0.722, 0.241], 0.107, 0.014)
    p.panel('glint', [x - 0.017, 0.706, 0.241], 0.069, 0.005)
    p.box('black', [x, 0.699, -0.224], [0.173, 0.135, 0.023], 0.011)
    p.box('optic', [x, 0.699, -0.237], [0.119, 0.078, 0.006])
  }
  for (const x of [-0.49, 0.47]) {
    p.barrel('dark', [x, 0.805, 0], 0.149, 0.02, 'y')
    p.barrel('nickel', [x, 0.856, 0], 0.134, 0.088, 'y')
    p.teeth('dark', [x, 0.854, 0], 0.134, 68, [0.004, 0.003, 0.066], 'y')
    if (x < 0) p.barrel('dark', [x, 0.908, 0], 0.123, 0.016, 'y')
    p.face(
      x < 0 ? 'counter' : 'shutter',
      [x, x < 0 ? 0.917 : 0.901, 0],
      0.12,
      'y',
    )
    p.screw([x + (x < 0 ? 0.183 : -0.183), 0.796, -0.128], 'y')
  }
  p.barrel('nickel', [0.47, 0.909, 0], 0.046, 0.02, 'y')
  p.barrel('dark', [0.47, 0.919, 0], 0.023, 0.002, 'y')
  // Parallel gouges run across the engraved shutter-speed graduations.
  for (let i = 0; i < 4; i++) {
    const z = 0.031 + i * 0.01
    const w = 0.041 - i * 0.002
    const mark = new Shape()
    mark.moveTo(-w, 0)
    mark.lineTo(-w * 0.45, -0.0017)
    mark.lineTo(w * 0.56, -0.0008)
    mark.lineTo(w, 0)
    mark.lineTo(w * 0.49, 0.0019)
    mark.lineTo(-w * 0.3, 0.0006)
    const flake = new ShapeGeometry(mark)
      .rotateX(-Math.PI / 2)
      .rotateY(0.4 + i * 0.022)
    p.add('black', flake.clone().translate(0.539, 0.902, z))
    p.add('scratch', flake.translate(0.539, 0.903, z + 0.002))
  }
  p.box('dark', [-0.064, 0.808, -0.02], [0.266, 0.028, 0.205], 0.006)
  p.box('chrome', [-0.064, 0.828, -0.02], [0.22, 0.017, 0.182])
  for (const x of [-0.16, 0.032])
    p.box('nickel', [x, 0.846, -0.02], [0.035, 0.025, 0.188], 0.005)
  p.barrel('brass', [-0.064, 0.838, -0.025], 0.021, 0.005, 'y')
  p.barrel('dark', [0.204, 0.806, 0.064], 0.073, 0.021, 'y')
  p.barrel('nickel', [0.204, 0.836, 0.064], 0.051, 0.058, 'y')
  p.barrel('enamel', [0.204, 0.868, 0.064], 0.039, 0.007, 'y')
  return p
}

export function frontCover() {
  const p = new Parts()
  p.box('leather', [0, 0.321, 0.202], [1.368, 0.54, 0.036], 0.011)
  for (const x of [-0.606, 0.606]) {
    p.box('dark', [x, 0.455, 0.231], [0.051, 0.151, 0.034], 0.006)
    p.box('nickel', [x, 0.466, 0.253], [0.045, 0.057, 0.028], 0.006)
    p.screw([x, 0.102, 0.222])
  }
  p.barrel('nickel', [0.425, 0.37, 0.233], 0.109, 0.034)
  p.face('timer', [0.425, 0.37, 0.251], 0.099)
  p.barrel('brass', [0.425, 0.37, 0.266], 0.021, 0.014)
  p.panel('uv', [0.43, 0.184, 0.223], 0.298, 0.075)

  const x = -0.035,
    y = 0.352
  p.barrel('nickel', [x, y, 0.245], 0.311, 0.052)
  p.barrel('black', [x, y, 0.46], 0.279, 0.388)
  p.barrel('dark', [x, y, 0.302], 0.302, 0.062)
  p.teeth('black', [x, y, 0.301], 0.303, 72, [0.016, 0.011, 0.053])
  p.barrel('nickel', [x, y, 0.344], 0.308, 0.022)
  p.barrel('dark', [x, y, 0.412], 0.293, 0.114)
  p.teeth('black', [x, y, 0.412], 0.296, 100, [0.009, 0.012, 0.103])
  p.barrel('nickel', [x, y, 0.475], 0.294, 0.013)
  p.barrel('dark', [x, y, 0.518], 0.281, 0.051)
  p.teeth('nickel', [x, y, 0.518], 0.281, 54, [0.004, 0.004, 0.023])
  p.teeth('dark', [x, y, 0.587], 0.282, 78, [0.014, 0.01, 0.069])
  p.barrel('nickel', [x, y, 0.633], 0.284, 0.014)
  p.face('lensRing', [x, y, 0.655], 0.277)
  p.barrel('black', [x, y, 0.656], 0.179, 0.006)
  p.barrel('brass', [x, y, 0.66], 0.16, 0.004)
  p.face('glass', [x, y, 0.663], 0.154)
  return p
}

export function chassis() {
  const p = new Parts()
  p.box('chrome', [0, 0.026, 0], [1.38, 0.052, 0.44], 0.01)
  p.box('dark', [0, 0.32, 0.053], [1.296, 0.539, 0.04], 0.006)
  for (const x of [-0.663, 0.663]) {
    p.box('leather', [x, 0.32, -0.002], [0.048, 0.54, 0.37], 0.013)
    p.barrel('nickel', [x, 0.32, -0.195], 0.02, 0.54, 'y')
    for (const y of [0.09, 0.56])
      p.barrel('dark', [x, y, -0.195], 0.021, 0.061, 'y')
  }
  // Film gate, rails, take-up spindle and guide rollers.
  p.box('dark', [0, 0.325, -0.073], [0.71, 0.517, 0.205], 0.012)
  p.box('black', [0, 0.32, -0.178], [0.655, 0.325, 0.011])
  p.box('film', [0, 0.32, -0.184], [0.541, 0.274, 0.004])
  for (const y of [0.126, 0.514]) {
    p.box('nickel', [0, y, -0.181], [0.74, 0.013, 0.012])
    for (let i = 0; i < 16; i++)
      p.box(
        'black',
        [-0.302 + i * 0.04, y < 0.3 ? 0.157 : 0.482, -0.184],
        [0.023, 0.017, 0.005],
      )
  }
  p.barrel('black', [-0.51, 0.32, -0.069], 0.098, 0.517, 'y')
  p.barrel('film', [-0.51, 0.32, -0.069], 0.103, 0.341, 'y')
  for (const y of [0.113, 0.529])
    p.barrel('nickel', [-0.51, y, -0.069], 0.104, 0.013, 'y')
  for (const x of [-0.38, 0.38])
    p.barrel('nickel', [x, 0.32, -0.145], 0.021, 0.513, 'y')
  // Front-facing movement plate behind the detachable lens board.
  p.box('chrome', [-0.463, 0.304, 0.079], [0.318, 0.435, 0.022], 0.011)
  for (const y of [0.117, 0.469]) p.screw([-0.579, y, 0.092])
  p.box('brass', [-0.412, 0.186, 0.11], [0.045, 0.167, 0.028], 0.009)
  p.box('brass', [-0.336, 0.268, 0.11], [0.194, 0.031, 0.026], 0.008)
  p.barrel('black', [-0.035, 0.35, 0.085], 0.222, 0.023)
  for (let i = 0; i < 6; i++) {
    const angle = (i * Math.PI) / 3
    p.screw([
      -0.035 + 0.173 * Math.cos(angle),
      0.35 + 0.173 * Math.sin(angle),
      0.129,
    ])
  }
  p.barrel('brass', [0.425, 0.37, 0.084], 0.132, 0.017)
  p.barrel('black', [0.425, 0.37, 0.095], 0.112, 0.011)
  p.barrel('nickel', [0.425, 0.37, 0.113], 0.015, 0.042)
  for (const x of [-0.58, -0.23, 0.23, 0.58]) p.screw([x, 0.544, 0.078])
  for (const x of [-0.51, 0.5])
    p.barrel('brass', [x, 0.618, 0], 0.036, 0.085, 'y')
  return p
}

export function rearDoor() {
  // Local origin is the rear left vertical hinge.
  const p = new Parts()
  p.box('leather', [0.663, 0.321, -0.009], [1.292, 0.532, 0.032], 0.009)
  p.box('dark', [0.663, 0.321, 0.01], [1.238, 0.481, 0.009], 0.004)
  p.box('black', [0.663, 0.321, 0.017], [0.736, 0.39, 0.006], 0.003)
  for (let i = 0; i < 11; i++)
    p.box('dark', [0.663, 0.167 + i * 0.031, 0.021], [0.687, 0.006, 0.003])
  for (const x of [0.18, 1.14]) {
    p.screw([x, 0.151, 0.017])
    p.screw([x, 0.492, 0.017])
  }
  p.box('dark', [0.663, 0.32, -0.032], [0.335, 0.306, 0.019], 0.006)
  p.box('chrome', [0.663, 0.32, -0.042], [0.268, 0.239, 0.005])
  return p
}

export function filmCassette() {
  const p = new Parts()
  p.barrel('black', [0, 0, 0], 0.109, 0.437, 'y')
  p.barrel('brass', [0, 0, 0], 0.111, 0.297, 'y')
  p.barrel('enamel', [0, 0.096, 0], 0.112, 0.039, 'y')
  p.barrel('dark', [0, 0, 0], 0.045, 0.511, 'y')
  for (const y of [-0.216, 0.216])
    p.barrel('nickel', [0, y, 0], 0.114, 0.012, 'y')
  p.box('dark', [-0.088, 0, -0.06], [0.046, 0.361, 0.064])
  for (let i = 0; i < 9; i++)
    p.box(
      'dark',
      [(i - 4) * 0.012, -0.061, -0.111],
      [i % 3 === 0 ? 0.009 : 0.004, 0.077, 0.003],
    )
  return p
}
