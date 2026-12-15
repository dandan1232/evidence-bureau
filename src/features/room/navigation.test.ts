import { expect, it } from 'vitest'
import { entrance, hotelFloor, move, turn } from './navigation'

it('转向以北为零，低头仰头都有限位', () => {
  expect(turn({ ...entrance, yaw: 0 }, -90, -100)).toMatchObject({
    yaw: 270,
    pitch: -78,
  })
  const pose = move({ ...entrance, yaw: 90 }, hotelFloor(0), 1, 0)
  expect(pose.x).toBeCloseTo(entrance.x + 1)
  expect(pose.z).toBeCloseTo(entrance.z)
})
it('大步移动不会穿越桌子、床铺和外墙，挪桌后碰撞范围随之移动', () => {
  const start = { ...entrance, x: 0, yaw: 0 }
  expect(move(start, hotelFloor(0), 8, 0).z).toBeGreaterThanOrEqual(0.96)
  expect(move(start, hotelFloor(0), 8, 0).z).toBeLessThan(1.05)
  expect(move(start, hotelFloor(0.82), 8, 0).z).toBeGreaterThanOrEqual(1.78)
  expect(move({ ...start, z: 3 }, hotelFloor(0), 0, 5).x).toBeLessThan(0.41)
  expect(move(start, hotelFloor(0), 0, -8).x).toBeGreaterThanOrEqual(-2.36)
})
