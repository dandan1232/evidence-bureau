import { useThree } from '@react-three/fiber'
import { useEffect, useLayoutEffect, useMemo } from 'react'
import {
  CatmullRomCurve3,
  Group,
  Mesh,
  type Object3D,
  RingGeometry,
  Shape,
  ShapeGeometry,
  Texture,
  TubeGeometry,
  Vector3,
} from 'three'

import type { ToolId } from '../../cases/schema'
import { cameraMaterials } from './camera-materials'
import {
  chassis,
  filmCassette,
  frontCover,
  Parts,
  rearDoor,
  topCover,
} from './camera-parts'

function isMesh(node: Object3D): node is Mesh {
  return node instanceof Mesh
}

function buildCamera() {
  const materials = cameraMaterials()
  const root = new Group()
  const body = chassis().build(materials)
  const top = topCover().build(materials)
  const lens = frontCover().build(materials)
  const door = rearDoor().build(materials)
  const roll = filmCassette().build(materials)
  const needle = new Parts()
  needle.box('enamel', [0, 0.023, 0], [0.014, 0.109, 0.008])
  const hand = needle.build(materials)
  hand.position.set(0.425, 0.37, 0.258)
  lens.add(hand)
  door.position.set(-0.663, 0, -0.195)
  root.add(body, top, lens, door, roll)

  const wheels = [
    [0.244, 0.373, 0.058, 14],
    [0.277, 0.208, 0.103, 24],
    [0.448, 0.165, 0.071, 17],
    [-0.454, 0.407, 0.084, 20],
  ] as const
  const gears = wheels.map(([x, y, radius, count]) => {
    const p = new Parts()
    p.barrel('brass', [0, 0, 0], radius - 0.007, 0.023)
    p.teeth('brass', [0, 0, 0], radius, count, [0.013, 0.016, 0.021])
    p.barrel('dark', [0, 0, 0.013], radius * 0.7, 0.004)
    p.teeth('brass', [0, 0, 0.016], radius * 0.36, 5, [
      0.015,
      radius * 0.77,
      0.006,
    ])
    p.barrel('nickel', [0, 0, 0.021], 0.017, 0.012)
    p.screw([0, 0, 0.028])
    const wheel = p.build(materials)
    wheel.position.set(x, y, 0.122)
    root.add(wheel)
    return wheel
  })

  const turns = Array.from({ length: 161 }, (_, i) => {
    const radius = 0.019 + i * 0.00053
    const angle = (i * Math.PI) / 16
    return new Vector3(Math.cos(angle) * radius, Math.sin(angle) * radius, 0)
  })
  const spring: Mesh = new Mesh(
    new TubeGeometry(new CatmullRomCurve3(turns), 192, 0.0046, 7, false),
    materials.spring,
  )
  spring.position.set(0.425, 0.37, 0.117)
  root.add(spring)

  // Each blade overlaps its neighbours at rest. Its full sweep fits behind
  // the 20.3 mm rim, leaving a clear aperture of radius 8.2 mm at mid-cycle.
  const bladeCount = 10
  const pivotRadius = 0.11
  const bladeStep = (Math.PI * 2) / bladeCount
  materials.blades.color.set('#666b70')
  const profile = new Shape()
  profile.moveTo(-0.121, -0.006)
  profile.quadraticCurveTo(-0.045, -0.032, 0.048, -0.015)
  profile.lineTo(0.048, 0.036)
  profile.lineTo(0.025, 0.088)
  profile.quadraticCurveTo(-0.042, 0.043, -0.121, -0.006)
  const geometry = new ShapeGeometry(profile, 8)
  const leaves = Array.from({ length: bladeCount }, (_, i) => {
    const leaf = new Mesh(
      geometry,
      i % 2 === 0 ? materials.blades : materials.dark,
    )
    const angle = i * bladeStep
    leaf.position.set(
      -0.035 + pivotRadius * Math.cos(angle),
      0.35 + pivotRadius * Math.sin(angle),
      0.103 + i * 0.001,
    )
    root.add(leaf)
    return leaf
  })
  const rim = new Mesh(new RingGeometry(0.141, 0.203, 64), materials.nickel)
  rim.position.set(-0.035, 0.35, 0.127)
  root.add(rim)

  const outer = [body, top, lens, door, roll].flatMap((part) => {
    const meshes: Mesh[] = []
    part.traverse((node) => {
      if (isMesh(node)) meshes.push(node)
    })
    return meshes.map((mesh) => ({ mesh, original: mesh.material }))
  })
  return {
    root,
    inspect(tool: ToolId) {
      const wire = tool === 'wireframe'
      for (const { mesh, original } of outer) {
        mesh.visible = mesh.name !== 'uv' || tool === 'ultraviolet'
        mesh.material = wire ? materials.ghost : original
      }
      spring.material = wire ? materials.highlight : materials.spring
      materials.scratch.emissive.set(
        tool === 'side-light' ? '#b77640' : '#000000',
      )
    },
    pose(stage: number, progress: number) {
      const open = Math.min(1, stage)
      const remove = Math.min(1, Math.max(0, stage - 1))
      const separate = Math.min(1, Math.max(0, stage - 2))
      door.rotation.y = open * 1.96
      roll.position.set(
        0.506,
        0.322 + 0.25 * Math.max(0, remove * 2 - 1),
        -0.063 - remove * 0.615,
      )
      roll.rotation.z = -Math.max(0, remove - 0.5) * 0.55
      top.position.y = separate * 0.34
      lens.position.set(-0.64 * separate, 0, 0.58 * separate)
      const phase = progress * Math.PI * 2
      const release = Math.pow(Math.sin(progress * Math.PI), 8)
      hand.rotation.z = -0.62 - phase
      gears.forEach((gear, i) => {
        gear.rotation.z =
          ((phase * 14) / wheels[i]![3]) * (i % 2 === 0 ? 1 : -1)
      })
      spring.rotation.z = phase
      spring.scale.setScalar(1 - 0.13 * Math.sin(Math.PI * progress))
      leaves.forEach((leaf, i) => {
        leaf.rotation.z = i * bladeStep - release * 1.22
      })
    },
    dispose() {
      root.traverse((node) => {
        if (isMesh(node)) node.geometry.dispose()
      })
      for (const material of Object.values(materials)) {
        for (const value of Object.values(material)) {
          if (value instanceof Texture) value.dispose()
        }
        material.dispose()
      }
    },
  }
}

type CameraModelProps = {
  tool: ToolId
  stage?: number
  progress?: number
}

export function CameraModel({
  tool,
  stage = 0,
  progress = 0,
}: CameraModelProps) {
  const camera = useMemo(() => buildCamera(), [])
  const invalidate = useThree((state) => state.invalidate)
  useLayoutEffect(() => {
    camera.inspect(tool)
    invalidate()
  }, [camera, tool, invalidate])
  useLayoutEffect(() => {
    camera.pose(stage, progress)
    invalidate()
  }, [camera, stage, progress, invalidate])
  useEffect(() => () => camera.dispose(), [camera])
  return <primitive object={camera.root} dispose={null} />
}
