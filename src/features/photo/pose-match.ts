import { PerspectiveCamera, Vector3 } from 'three'

export type Shot = { x: number; z: number; yaw: number; pitch: number }

// Positions in metres, measured from the room's north wall. The reference
// photograph uses the same virtual lens and a fixed 8:5 frame.
export const reference: Shot = { x: -1.18, z: 4.8, yaw: 17, pitch: -10 }
export const initial: Shot = { x: -0.48, z: 3.5, yaw: 31, pitch: -19 }
export const lens = { fov: 62, near: 0.025, far: 20 }
export function aim(camera: PerspectiveCamera, shot: Shot) {
  camera.position.set(shot.x, 1.56, shot.z)
  camera.rotation.set(
    (shot.pitch * Math.PI) / 180,
    (-shot.yaw * Math.PI) / 180,
    0,
    'YXZ',
  )
  camera.updateMatrixWorld()
}

function landmarks(shot: Shot) {
  const camera = new PerspectiveCamera(lens.fov, 1.6, lens.near, lens.far)
  aim(camera, shot)
  return [
    new Vector3(-0.71, 0.75, 0.76),
    new Vector3(0.71, 0.75, 0.76),
    new Vector3(-1.65, 0.45, 0.21),
    new Vector3(0.6, 0.56, 3.26),
    new Vector3(2.14, 1.05, 2.12),
  ].map((point) => point.project(camera))
}

const expected = landmarks(reference)
export function deviation(shot: Shot) {
  const actual = landmarks(shot)
  const offsets = expected.map((point, i) => {
    const seen = actual[i]!
    if (seen.z < -1 || seen.z > 1) return 1
    return Math.hypot((seen.x - point.x) / 2, (seen.y - point.y) / 2)
  })
  return Math.max(...offsets)
}

export function correction(shot: Shot) {
  if (Math.abs(shot.z - reference.z) > 0.06)
    return shot.z < reference.z
      ? '沿房间向后退，增加与北墙的距离。'
      : '向北墙靠近，照片中的桌子更大。'
  if (Math.abs(shot.x - reference.x) > 0.06)
    return shot.x > reference.x
      ? '向左平移，观察暖气片与桌腿的间距。'
      : '向右平移，让床沿与照片重合。'
  if (Math.abs(shot.yaw - reference.yaw) > 1)
    return shot.yaw > reference.yaw ? '向左转动镜头。' : '向右转动镜头。'
  if (Math.abs(shot.pitch - reference.pitch) > 1)
    return shot.pitch > reference.pitch ? '稍微低头。' : '稍微抬头。'
  return '微调镜头，让近处的床沿与远处的桌角同时重合。'
}
