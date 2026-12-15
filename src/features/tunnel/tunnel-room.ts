import {
  AdditiveBlending,
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  Float32BufferAttribute,
  Group,
  InstancedMesh,
  Material,
  MeshBasicMaterial,
  MeshPhongMaterial,
  Object3D,
  PlaneGeometry,
  PointLight,
  Points,
  PointsMaterial,
  Sprite,
  SpriteMaterial,
  TorusGeometry,
  type Vector3Tuple,
} from 'three'
import { tunnelTextures } from './tunnel-textures'

type XYZ = Vector3Tuple

export function buildTunnel() {
  const textures = tunnelTextures()
  const room = new Group()
  const steel = (color: string) =>
    new MeshPhongMaterial({
      color,
      map: textures.iron,
      shininess: 20,
      specular: '#343436',
    })
  const dark = steel('#505b62')
  const pipe = steel('#b0bebb')
  const rust = steel('#b95f35')
  const ochre = steel('#f5bb56')
  const bolt = steel('#e4d4ad')
  const paint = new MeshPhongMaterial({
    map: textures.masonry,
    specular: '#131311',
  })
  const black = new MeshPhongMaterial({ color: '#151d20' })
  const plate = new MeshPhongMaterial({ map: textures.sign })
  const tag = new MeshPhongMaterial({ map: textures.tag, shininess: 20 })
  const floor = new MeshPhongMaterial({
    map: textures.floor,
    specular: '#151310',
  })
  const hot = new MeshBasicMaterial({ color: '#ffdfaf', toneMapped: false })
  const cold = new MeshBasicMaterial({ color: '#d2f4ff', toneMapped: false })
  const windowLight = new MeshBasicMaterial({
    color: '#fff7df',
    toneMapped: false,
  })
  const box = new BoxGeometry()
  const cylinder = new CylinderGeometry(1, 1, 1, 16)
  const panel = new PlaneGeometry()
  const wheel = new TorusGeometry(0.113, 0.013, 7, 28)
  const half = Math.PI / 2

  // One draw call per geometry and finish, including the pipe fittings and ladder.
  const groups = new Map<BufferGeometry, Map<Material, Object3D[]>>()
  function part(
    shape: BufferGeometry,
    material: Material,
    position: XYZ,
    size: XYZ,
    rotation: XYZ = [0, 0, 0],
  ) {
    const instance = new Object3D()
    instance.position.set(...position)
    instance.scale.set(...size)
    instance.rotation.set(...rotation)
    instance.updateMatrix()
    let finishes = groups.get(shape)
    if (!finishes) {
      finishes = new Map()
      groups.set(shape, finishes)
    }
    const items = finishes.get(material)
    if (items) items.push(instance)
    else finishes.set(material, [instance])
  }

  function block(m: Material, at: XYZ, size: XYZ, rotation?: XYZ) {
    part(box, m, at, size, rotation)
  }
  function face(m: Material, at: XYZ, w: number, h: number, yaw = 0) {
    part(panel, m, at, [w, h, 1], [0, yaw, 0])
  }
  function rod(
    m: Material,
    at: XYZ,
    r: number,
    length: number,
    axis: 'x' | 'y' | 'z' = 'y',
  ) {
    part(
      cylinder,
      m,
      at,
      [r, length, r],
      [axis === 'z' ? half : 0, 0, axis === 'x' ? half : 0],
    )
  }

  part(panel, floor, [0, 0, 4], [2.4, 8, 1], [-half, 0, 0])
  for (const side of [-1, 1]) {
    for (const z of [2, 6]) {
      face(paint, [side * 1.2, 1.175, z], 4, 2.35, -side * half)
      if (side === 1)
        part(panel, paint, [0, 2.35, z], [2.4, 4, 1], [half, 0, 0])
    }
    block(dark, [side * 1.16, 0.068, 4], [0.08, 0.136, 8])
    block(black, [side * 1.145, 2.28, 4], [0.11, 0.14, 8])
    for (const z of [0.34, 1.86, 3.38, 4.9, 6.42, 7.93]) {
      block(dark, [side * 1.148, 1.15, z], [0.095, 2.3, 0.079])
      for (const y of [0.25, 0.89, 2.025]) {
        block(dark, [side * 1.025, y, z], [0.286, 0.045, 0.103])
        rod(bolt, [side * 0.878, y, z], 0.014, 0.021, 'x')
      }
      if (side === 1) block(dark, [0, 2.28, z], [2.24, 0.14, 0.092])
    }
    for (const [i, y] of [0.41, 0.7, 2.12].entries()) {
      const material = i === 1 ? (side < 0 ? rust : pipe) : dark
      const radius = i === 1 ? 0.103 : 0.073
      rod(material, [side * 1.012, y, 4], radius, 7.99, 'z')
      for (const z of [0.34, 1.86, 3.38, 4.9, 6.42, 7.93]) {
        rod(
          i === 1 ? pipe : dark,
          [side * 1.012, y, z],
          radius + 0.015,
          0.056,
          'z',
        )
        rod(bolt, [side * 1.012, y, z + 0.03], radius + 0.008, 0.007, 'z')
      }
    }
    for (const z of [1.47, 3.12, 5.82, 7.77]) {
      block(dark, [side * 1.038, 0.062, z], [0.29, 0.125, 0.31])
      for (let i = -3; i <= 3; i++)
        block(pipe, [side * 1.038, 0.126, z + i * 0.04], [0.265, 0.007, 0.014])
    }
  }

  face(paint, [0, 1.175, 0], 2.4, 2.35)
  face(paint, [0, 1.175, 8], 2.4, 2.35, Math.PI)
  // Bulkhead and faded enamel location plates.
  face(plate, [-0.08, 1.978, 0.011], 1.07, 0.294)
  face(plate, [-1.185, 1.464, 5.648], 0.854, 0.235, half)
  face(plate, [1.185, 1.524, 1.203], 0.821, 0.226, -half)
  for (const x of [-1.054, -0.925, 0.925]) {
    rod(x === -0.925 ? rust : pipe, [x, 1.175, 0.081], 0.053, 2.35)
    for (const y of [0.23, 1, 1.92]) rod(dark, [x, y, 0.081], 0.065, 0.073)
  }

  // A pair of valve wheels beside the service boxes.
  for (const side of [-1, 1]) {
    const z = side < 0 ? 3.93 : 5.72
    rod(pipe, [side * 1.01, 1.012, z], 0.05, 0.627)
    rod(dark, [side * 0.962, 1.274, z], 0.063, 0.177, 'x')
    part(wheel, rust, [side * 0.866, 1.274, z], [1, 1, 1], [0, half, 0])
    for (const a of [0, Math.PI / 3, -Math.PI / 3])
      block(rust, [side * 0.867, 1.274, z], [0.017, 0.211, 0.015], [a, 0, 0])
    rod(bolt, [side * 0.865, 1.274, z], 0.028, 0.039, 'x')
    const p = side < 0 ? 2.72 : 4.14
    block(dark, [side * 1.091, 1.43, p], [0.208, 0.736, 0.576])
    block(pipe, [side * 0.98, 1.43, p], [0.026, 0.69, 0.537])
    for (let i = 0; i < 7; i++)
      block(black, [side * 0.962, 1.16 + i * 0.022, p], [0.014, 0.011, 0.375])
    block(black, [side * 0.958, 1.583, p], [0.022, 0.12, 0.208])
    block(ochre, [side * 0.943, 1.583, p], [0.021, 0.079, 0.149])
    for (const offset of [-0.15, 0.15]) {
      rod(dark, [side * 1.055, 1.992, p + offset], 0.022, 0.414)
      for (const dy of [-0.298, 0.298])
        rod(bolt, [side * 0.965, 1.43 + dy, p + offset], 0.014, 0.016, 'x')
    }
  }

  // Recessed ventilation grille and the only occupied hook on the duty board.
  block(black, [-0.384, 1.18, 0.024], [0.603, 0.75, 0.048])
  for (let i = -7; i <= 7; i++)
    block(
      pipe,
      [-0.384, 1.18 + i * 0.046, 0.049],
      [0.54, 0.014, 0.045],
      [0.49, 0, 0],
    )
  block(dark, [0.32, 1.405, 0.015], [0.683, 0.51, 0.03])
  block(pipe, [0.32, 1.405, 0.036], [0.65, 0.479, 0.012])
  for (const x of [0.108, 0.32, 0.532]) {
    rod(dark, [x, 1.483, 0.063], 0.012, 0.057, 'z')
    rod(bolt, [x, 1.496, 0.09], 0.012, 0.041)
    for (const y of [1.19, 1.619]) rod(dark, [x, y, 0.049], 0.01, 0.012, 'z')
  }
  block(ochre, [0.32, 1.38, 0.064], [0.19, 0.254, 0.012])
  face(tag, [0.32, 1.38, 0.071], 0.19, 0.254)
  rod(black, [0.32, 1.483, 0.074], 0.018, 0.005, 'z')
  // Ladder rails and the hatch behind the initial camera.
  for (const x of [-0.27, 0.27]) {
    rod(ochre, [x, 1.175, 7.815], 0.025, 2.35)
    for (const y of [0.16, 1.22, 2.22])
      rod(dark, [x, y, 7.909], 0.021, 0.176, 'z')
  }
  for (let i = 0; i < 8; i++)
    rod(pipe, [0, 0.185 + i * 0.282, 7.815], 0.021, 0.541, 'x')
  block(black, [0, 2.332, 7.53], [1.32, 0.034, 0.66])
  block(windowLight, [0, 2.311, 7.53], [1.26, 0.009, 0.6])
  for (let i = 0; i < 7; i++)
    block(dark, [-0.55 + i * 0.185, 2.294, 7.53], [0.107, 0.023, 0.613])

  function light(at: XYZ, tint: string, brightness: number, radius: number) {
    const lamp = new PointLight(tint, brightness, radius, 1.6)
    lamp.position.set(...at)
    room.add(lamp)
  }
  for (const side of [-1, 1]) {
    const z = side < 0 ? 5.18 : 2.25
    block(dark, [side * 1.125, 1.83, z], [0.15, 0.234, 0.506])
    rod(side < 0 ? hot : cold, [side * 1.028, 1.83, z], 0.056, 0.418, 'z')
    for (let i = -3; i <= 3; i++)
      rod(dark, [side * 1.028, 1.83, z + i * 0.065], 0.062, 0.009, 'z')
    const tint = side < 0 ? '#ffd49a' : '#acd9ed'
    light([side * 0.888, 1.812, z], tint, 3.9, 4.8)
    const halo = new Sprite(
      new SpriteMaterial({
        map: textures.bloom,
        color: tint,
        depthWrite: false,
        blending: AdditiveBlending,
        opacity: 0.23,
      }),
    )
    halo.position.set(side * 0.944, 1.83, z)
    halo.scale.set(1.02, 0.746, 1)
    room.add(halo)
  }
  light([0, 2.08, 7.444], '#efd0a8', 2.85, 3.84)
  light([-0.16, 1.719, 0.627], '#ffe2af', 0.84, 2.51)

  // A few particles catch the light coming through the hatch.
  const flecks = new BufferGeometry()
  const xyz = []
  for (let i = 0; i < 360; i++)
    xyz.push(
      Math.sin(i * 78.48) * 0.857,
      1.3 + Math.cos(i * 31.45),
      4 + Math.sin(i * 107.55) * 3.8,
    )
  flecks.setAttribute('position', new Float32BufferAttribute(xyz, 3))
  room.add(
    new Points(
      flecks,
      new PointsMaterial({
        color: '#f4daa2',
        size: 0.004,
        transparent: true,
        opacity: 0.42,
        depthWrite: false,
      }),
    ),
  )
  for (const [shape, finishes] of groups)
    for (const [material, items] of finishes) {
      const parts = new InstancedMesh(shape, material, items.length)
      items.forEach((item, i) => parts.setMatrixAt(i, item.matrix))
      room.add(parts)
    }

  function dispose() {
    room.children.forEach((child) => {
      if (child instanceof InstancedMesh) child.dispose()
      if (child instanceof Sprite) child.material.dispose()
      if (child instanceof Points && child.material instanceof PointsMaterial)
        child.material.dispose()
    })
    for (const [shape, finishes] of groups) {
      shape.dispose()
      for (const material of finishes.keys()) material.dispose()
    }
    flecks.dispose()
    for (const texture of Object.values(textures)) texture.dispose()
  }

  return { room, dispose }
}
