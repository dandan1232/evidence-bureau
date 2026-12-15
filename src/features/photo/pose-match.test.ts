import { it, expect } from 'vitest'
import { reference, deviation, initial } from './pose-match'

it('参照点只在拍摄机位附近同时对齐', () => {
  expect(deviation(reference)).toBe(0)
  expect(deviation(initial)).toBeGreaterThan(0.03)
  for (const offset of [{ x: -0.58 }, { z: 4 }, { yaw: 27 }, { pitch: 0 }]) {
    expect(deviation({ ...reference, ...offset })).toBeGreaterThan(0.03)
  }
  expect(deviation({ ...reference, pitch: -9 })).toBeLessThan(0.03)
})
