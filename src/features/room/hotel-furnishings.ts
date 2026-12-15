import {
  BoxGeometry,
  BufferGeometry,
  CylinderGeometry,
  DoubleSide,
  Group,
  type Material,
  Mesh,
  MeshBasicMaterial,
  MeshStandardMaterial,
  type Object3D,
  Path,
  PlaneGeometry,
  Shape,
  ShapeGeometry,
  SphereGeometry,
} from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js'
import { hotelTextures } from './hotel-textures'

type XYZ = [number, number, number]

// The replica only slides as one object. The original GLB retains its individual
// meshes for surface inspection in the workbench.
function batchDesk(model: Object3D) {
  const surfaces = new Map<Material, BufferGeometry[]>()
  const desk = new Group()
  const collect = (node: Mesh) => {
    const { geometry, material } = node
    if (Array.isArray(material)) return
    const surface = geometry.clone().applyMatrix4(node.matrixWorld)
    const pieces = surfaces.get(material)
    if (pieces) pieces.push(surface)
    else surfaces.set(material, [surface])
  }
  const isMesh = (node: Object3D): node is Mesh => node instanceof Mesh
  model.updateMatrixWorld(true)
  model.traverse((node) => {
    if (isMesh(node)) collect(node)
  })
  const geometries = Array.from(surfaces, ([material, parts]) => {
    const geometry = mergeGeometries(parts)
    const mesh = new Mesh(geometry, material)
    mesh.castShadow = true
    mesh.receiveShadow = true
    desk.add(mesh)
    return geometry
  })
  return { desk, geometries }
}

export function furnishRoom(model: Object3D) {
  const { desk, geometries } = batchDesk(model)
  const maps = hotelTextures()
  const matte = (color: string) =>
    new MeshStandardMaterial({ color, roughness: 0.84 })
  const materials = {
    floor: new MeshStandardMaterial({ map: maps.floor, roughness: 0.89 }),
    north: new MeshStandardMaterial({ map: maps.wall }),
    walls: new MeshStandardMaterial({ map: maps.plaster }),
    ceiling: matte('#918573'),
    wood: new MeshStandardMaterial({ map: maps.wood, roughness: 0.64 }),
    dark: matte('#2b211b'),
    ivory: matte('#cfc2a5'),
    iron: matte('#484742'),
    brass: new MeshStandardMaterial({
      color: '#cba16a',
      metalness: 0.37,
      roughness: 0.48,
    }),
    plaque: new MeshStandardMaterial({ map: maps.plaque }),
    night: new MeshBasicMaterial({ map: maps.night }),
    art: new MeshStandardMaterial({ map: maps.painting }),
    rug: new MeshStandardMaterial({ map: maps.rug }),
    curtain: new MeshStandardMaterial({
      color: '#743c32',
      side: DoubleSide,
      roughness: 0.93,
    }),
    linen: new MeshStandardMaterial({
      color: '#ded2bb',
      map: maps.linen,
      roughness: 0.93,
    }),
    cover: new MeshStandardMaterial({
      color: '#a7b2a7',
      map: maps.linen,
      roughness: 0.96,
    }),
    stripe: matte('#924c36'),
    lamp: new MeshBasicMaterial({ color: '#ffce81' }),
    pit: new MeshBasicMaterial({ color: '#06090b' }),
    shadow: new MeshBasicMaterial({
      map: maps.shadow,
      transparent: true,
      depthWrite: false,
    }),
  }
  type Finish = keyof typeof materials
  const surfaces = new Map<Finish, BufferGeometry[]>()
  const add = (finish: Finish, shape: BufferGeometry, at: XYZ, angle = 0) => {
    const geom = shape.index ? shape.toNonIndexed() : shape
    geom.rotateY(angle).translate(...at)
    const parts = surfaces.get(finish)
    if (parts) parts.push(geom)
    else surfaces.set(finish, [geom])
  }
  const box = (finish: Finish, at: XYZ, size: XYZ, bevel = 0) => {
    add(
      finish,
      bevel
        ? new RoundedBoxGeometry(...size, 2, bevel)
        : new BoxGeometry(...size),
      at,
    )
  }
  const post = (finish: Finish, at: XYZ, r: number, h: number) =>
    add(finish, new CylinderGeometry(r, r, h, 16), at)
  const flat = (
    finish: Finish,
    x: number,
    z: number,
    w: number,
    d: number,
    y = 0.009,
  ) => add(finish, new PlaneGeometry(w, d).rotateX(-Math.PI / 2), [x, y, z])

  // The floor has an actual cut-out, including the interior lip and ladder.
  const floor = new Shape()
  floor
    .moveTo(-2.7, 0)
    .lineTo(2.7, 0)
    .lineTo(2.7, -5.8)
    .lineTo(-2.7, -5.8)
    .closePath()
  const opening = new Path()
  opening
    .moveTo(-0.63, -0.08)
    .lineTo(-0.63, -0.68)
    .lineTo(0.63, -0.68)
    .lineTo(0.63, -0.08)
    .closePath()
  floor.holes.push(opening)
  add('floor', new ShapeGeometry(floor).rotateX(-Math.PI / 2), [0, 0, 0])
  flat('pit', 0, 0.38, 1.28, 0.62, -1.96)
  for (const x of [-0.64, 0.64]) box('pit', [x, -1, 0.38], [0.02, 2, 0.64])
  for (const z of [0.07, 0.69]) box('pit', [0, -1, z], [1.29, 2, 0.02])
  for (const x of [-0.22, 0.22]) post('iron', [x, -0.98, 0.209], 0.021, 1.94)
  for (let i = 0; i < 6; i++)
    add(
      'iron',
      new CylinderGeometry(0.02, 0.02, 0.46, 12).rotateZ(Math.PI / 2),
      [0, -0.13 - i * 0.3, 0.21],
    )
  add(
    'ceiling',
    new PlaneGeometry(5.4, 5.8).rotateX(Math.PI / 2),
    [0, 2.85, 2.9],
  )
  add('north', new PlaneGeometry(5.4, 2.85), [0, 1.425, 0])
  add('walls', new PlaneGeometry(5.4, 2.85), [0, 1.425, 5.8], Math.PI)
  for (const side of [-1, 1]) {
    add(
      'walls',
      new PlaneGeometry(5.8, 2.85),
      [2.7 * side, 1.425, 2.9],
      (-side * Math.PI) / 2,
    )
    for (const [y, h] of [
      [0.069, 0.138],
      [1.147, 0.045],
      [2.79, 0.12],
    ] as const) {
      box('dark', [2.675 * side, y, 2.9], [0.05, h, 5.8])
      box('brass', [2.647 * side, y + h / 2, 2.9], [0.01, 0.009, 5.8])
      const z = side > 0 ? 5.78 : 0.02
      const level = side < 0 && y === 1.147 ? 1.425 : y
      box('dark', [0, level, z], [5.4, h, 0.04])
      box('brass', [0, level + h / 2, z - side * 0.022], [5.4, 0.009, 0.008])
    }
  }

  // North wall landmarks match film 26 and 27.
  for (const x of [-1.25, -1.17, 1.26]) {
    post('brass', [x, 1.425, 0.047], 0.024, 2.85)
    for (const y of [0.21, 0.74, 1.37, 2.13])
      box('iron', [x, y, 0.045], [0.07, 0.027, 0.073])
  }
  box('ivory', [0.94, 0.37, 0.014], [0.12, 0.13, 0.028])
  for (const x of [0.925, 0.955])
    box('dark', [x, 0.37, 0.028], [0.009, 0.035, 0.002])
  box('iron', [-1.65, 0.42, 0.11], [0.88, 0.5, 0.11])
  for (let i = 0; i < 13; i++)
    box('ivory', [-2.07 + i * 0.07, 0.42, 0.11], [0.046, 0.62, 0.17], 0.018)
  for (const x of [-1.93, -1.37])
    box('iron', [x, 0.06, 0.11], [0.046, 0.12, 0.13])
  flat('shadow', -1.65, 0.12, 1.65, 0.68)
  box('brass', [0, 2.079, 0.054], [0.248, 0.102, 0.106], 0.011)
  box('dark', [0, 2.079, 0.228], [0.031, 0.032, 0.328])
  box('brass', [0, 2.07, 0.382], [0.617, 0.09, 0.132], 0.026)
  box('lamp', [0, 2.018, 0.382], [0.579, 0.038, 0.096], 0.014)

  // Window, sash, sill and folded velvet drapes.
  add(
    'night',
    new PlaneGeometry(1.85, 1.65),
    [-2.625, 1.555, 2.25],
    Math.PI / 2,
  )
  for (const z of [1.325, 2.25, 3.175])
    box('wood', [-2.606, 1.552, z], [0.064, 1.74, 0.069])
  for (const y of [0.73, 1.65, 2.38])
    box('wood', [-2.604, y, 2.25], [0.064, 0.061, 1.92])
  box('dark', [-2.59, 0.698, 2.25], [0.181, 0.063, 2.06], 0.012)
  box('brass', [-2.56, 2.53, 2.25], [0.033, 0.033, 2.5])
  for (const side of [-1, 1]) {
    const cloth = new PlaneGeometry(0.62, 2.29, 72, 16)
    const pos = cloth.attributes.position!
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i),
        y = pos.getY(i)
      const wave = Math.sin(x * 61 + y * 0.25)
      pos.setXYZ(i, x * (1.05 - 0.1 * y), y + wave * 0.009, 0.044 * wave)
    }
    cloth.computeVertexNormals()
    add('curtain', cloth, [-2.545, 1.349, 2.25 + side * 0.905], Math.PI / 2)
    for (let i = 0; i < 6; i++)
      box(
        'brass',
        [-2.54, 2.515, 2.25 + side * 0.905 + (i - 2.5) * 0.1],
        [0.02, 0.067, 0.012],
      )
  }

  // South door. The numbered plate faces the room.
  post('brass', [-1.31, 2.811, 4.84], 0.202, 0.076)
  add(
    'lamp',
    new SphereGeometry(0.17, 24, 12).scale(1, 0.51, 1),
    [-1.31, 2.779, 4.84],
  )
  box('wood', [-1.4, 1.07, 5.746], [1.022, 2.14, 0.05])
  for (const x of [-1.94, -0.86])
    box('dark', [x, 1.1, 5.735], [0.084, 2.2, 0.102])
  box('dark', [-1.4, 2.174, 5.735], [1.16, 0.09, 0.108])
  for (const [y, h] of [
    [0.5, 0.71],
    [1.43, 1.04],
  ] as const) {
    box('dark', [-1.4, y, 5.711], [0.73, h, 0.027])
    box('wood', [-1.4, y, 5.697], [0.68, h - 0.05, 0.036], 0.015)
  }
  add('plaque', new PlaneGeometry(0.34, 0.17), [-1.4, 1.66, 5.676], Math.PI)
  box('brass', [-1.832, 1, 5.702], [0.079, 0.206, 0.041], 0.01)
  add('brass', new SphereGeometry(0.051, 20, 12), [-1.832, 1.038, 5.648])
  box('dark', [-1.832, 0.945, 5.68], [0.012, 0.032, 0.007])

  // Carved bed, linen and quilted runner.
  flat('rug', -0.57, 3.36, 1.99, 2.58, 0.004)
  flat('shadow', 1.57, 3.27, 3.2, 2.63)
  box('wood', [1.65, 0.216, 3.265], [2.05, 0.3, 1.622], 0.034)
  box('dark', [1.645, 0.36, 3.265], [2.09, 0.042, 1.63])
  box('wood', [2.59, 0.605, 3.265], [0.108, 1.16, 1.63], 0.038)
  box('dark', [2.526, 0.86, 3.265], [0.034, 0.49, 1.48])
  box('wood', [2.5, 0.86, 3.265], [0.03, 0.436, 1.428], 0.012)
  for (const z of [2.5, 4.03])
    for (const x of [0.697, 2.592]) {
      const h = x < 1 ? 0.39 : 1.226
      post('wood', [x, h / 2, z], 0.046, h)
      post('brass', [x, h, z], 0.046, 0.027)
    }
  box('linen', [1.575, 0.476, 3.265], [1.898, 0.214, 1.55], 0.085)
  box('cover', [1.353, 0.524, 3.265], [1.452, 0.19, 1.616], 0.086)
  box('linen', [1.934, 0.612, 3.265], [0.253, 0.078, 1.589], 0.034)
  box('stripe', [0.964, 0.561, 3.265], [0.384, 0.13, 1.628], 0.043)
  for (const x of [0.816, 0.841, 1.087, 1.112])
    box('ivory', [x, 0.604, 3.265], [0.009, 0.047, 1.604])
  for (const z of [2.897, 3.633]) {
    const pillow = new SphereGeometry(1, 36, 18)
    const pos = pillow.attributes.position!
    const round = (v: number) => Math.sign(v) * Math.pow(Math.abs(v), 0.63)
    for (let i = 0; i < pos.count; i++) {
      const x = round(pos.getX(i)),
        y = round(pos.getY(i)),
        z = round(pos.getZ(i))
      pos.setXYZ(i, x * 0.235, y * (0.115 - 0.052 * x * x * z * z), z * 0.32)
    }
    pillow.computeVertexNormals()
    add(
      'linen',
      pillow.rotateZ(0.28),
      [2.277, 0.724, z],
      z < 3 ? 0.056 : -0.044,
    )
  }
  // Bedside table and brass lamp.
  flat('shadow', 2.389, 2.12, 1.056, 0.88)
  box('wood', [2.386, 0.291, 2.122], [0.519, 0.558, 0.504], 0.026)
  box('wood', [2.386, 0.61, 2.122], [0.566, 0.086, 0.546], 0.018)
  for (const y of [0.17, 0.415]) {
    box('dark', [2.121, y, 2.122], [0.017, 0.232, 0.457])
    box('wood', [2.112, y, 2.122], [0.023, 0.21, 0.43], 0.009)
    box('brass', [2.084, y, 2.122], [0.048, 0.026, 0.114])
  }
  post('brass', [2.365, 0.67, 2.12], 0.113, 0.035)
  post('brass', [2.365, 0.833, 2.12], 0.019, 0.329)
  add('lamp', new CylinderGeometry(0.111, 0.21, 0.24, 28), [2.365, 1.085, 2.12])
  for (const y of [0.966, 1.204])
    post('brass', [2.365, y, 2.12], y < 1 ? 0.211 : 0.114, 0.011)
  box('dark', [2.627, 1.909, 3.265], [0.069, 0.872, 1.578])
  box('brass', [2.585, 1.909, 3.265], [0.035, 0.804, 1.508])
  box('ivory', [2.558, 1.909, 3.265], [0.022, 0.774, 1.478])
  add(
    'art',
    new PlaneGeometry(1.33, 0.665),
    [2.545, 1.909, 3.265],
    -Math.PI / 2,
  )

  // Batch the fixed scenery by material, keeping it out of the desk's moving group.
  const group = new Group()
  const meshes = Array.from(surfaces, ([finish, parts]) => {
    const mesh = new Mesh(mergeGeometries(parts), materials[finish])
    mesh.castShadow = ['wood', 'linen', 'cover', 'curtain'].includes(finish)
    mesh.receiveShadow = true
    group.add(mesh)
    return mesh
  })
  return {
    group,
    desk,
    plate: maps.plate,
    dust: maps.floor,
    dispose() {
      geometries.forEach((geometry) => geometry.dispose())
      meshes.forEach((mesh) => mesh.geometry.dispose())
      Object.values(materials).forEach((material) => material.dispose())
      Object.values(maps).forEach((map) => map.dispose())
    },
  }
}
