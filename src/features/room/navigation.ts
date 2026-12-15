// Metres, with north at z=0. Bearing is clockwise from north in degrees.
export interface Viewpoint {
  x: number
  z: number
  yaw: number
  pitch: number
  low: boolean
}

export type Rect = readonly [
  left: number,
  right: number,
  north: number,
  south: number,
]
export type Floor = { bounds: Rect; obstacles: readonly Rect[] }

export const entrance: Viewpoint = {
  x: -1.18,
  z: 4.8,
  yaw: 17,
  pitch: -10,
  low: false,
}

export function hotelFloor(shift: number): Floor {
  return {
    bounds: [-2.36, 2.48, 0.22, 5.54],
    obstacles: [
      [-0.71, 0.71, shift, shift + 0.76],
      [0.6, 2.7, 2.45, 4.08],
      [2.1, 2.68, 1.85, 2.4],
      [-2.11, -1.19, 0, 0.21],
    ],
  }
}

const clamp = (value: number, min: number, max: number) =>
  Math.max(min, Math.min(max, value))

export function turn(pose: Viewpoint, dx: number, dy: number): Viewpoint {
  return {
    ...pose,
    yaw: (pose.yaw + (dx % 360) + 360) % 360,
    pitch: clamp(pose.pitch + dy, -78, 65),
  }
}

function available({ bounds, obstacles }: Floor, x: number, z: number) {
  const [left, right, north, south] = bounds
  const margin = 0.2
  return (
    x >= left &&
    x <= right &&
    z >= north &&
    z <= south &&
    !obstacles.some(
      ([a, b, c, d]) =>
        x > a - margin && x < b + margin && z > c - margin && z < d + margin,
    )
  )
}

export function move(
  pose: Viewpoint,
  floor: Floor,
  forward: number,
  right: number,
) {
  const angle = (pose.yaw * Math.PI) / 180
  const dx = forward * Math.sin(angle) + right * Math.cos(angle)
  const dz = -forward * Math.cos(angle) + right * Math.sin(angle)
  const slices = Math.ceil(Math.hypot(dx, dz) / 0.08)
  let { x, z } = pose
  // Test each axis separately to slide along furniture, including on slow frames.
  for (let i = 0; i < slices; i++) {
    if (available(floor, x + dx / slices, z)) x += dx / slices
    if (available(floor, x, z + dz / slices)) z += dz / slices
  }
  return { ...pose, x, z }
}
