import { act, fireEvent, renderHook } from '@testing-library/react'
import { StrictMode, useLayoutEffect } from 'react'
import { describe, expect, it, vi } from 'vitest'

import { FPS, LAST_FRAME, timecode, useFootage } from './useFootage'

function monitor() {
  const a = document.createElement('video')
  const b = document.createElement('video')
  const playA = vi.spyOn(a, 'play').mockResolvedValue()
  vi.spyOn(b, 'play').mockResolvedValue()
  const pauseA = vi.spyOn(a, 'pause').mockImplementation(() => {})
  const pauseB = vi.spyOn(b, 'pause').mockImplementation(() => {})
  for (const video of [a, b]) {
    vi.spyOn(video, 'readyState', 'get').mockReturnValue(0)
  }
  let tick: FrameRequestCallback | undefined
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => {
    tick = callback
    return 1
  })
  vi.stubGlobal('cancelAnimationFrame', () => {
    tick = undefined
  })
  const { result, unmount } = renderHook(
    () => {
      const playback = useFootage()
      const { aRef, bRef } = playback
      useLayoutEffect(() => {
        aRef.current = a
        bRef.current = b
      }, [aRef, bRef])
      return playback
    },
    { wrapper: StrictMode },
  )
  function load(video: HTMLVideoElement) {
    vi.spyOn(video, 'readyState', 'get').mockReturnValue(4)
    fireEvent.canPlay(video)
  }
  return {
    a,
    b,
    result,
    unmount,
    load,
    step: () => tick?.(0),
    playA,
    pauseA,
    pauseB,
  }
}

function playAndFlush(action: () => void) {
  return act(async () => {
    action()
    await Promise.resolve()
  })
}

describe('双机位监控', () => {
  it('以 24 帧计时并正确处理分界、进位和片尾', () => {
    expect(timecode(-1)).toBe('21:04:54:00')
    expect(timecode(23)).toBe('21:04:54:23')
    expect(timecode(24)).toBe('21:04:55:00')
    expect(timecode(143)).toBe('21:04:59:23')
    expect(timecode(144)).toBe('21:05:00:00')
    expect(timecode(288)).toBe('21:05:05:23')
  })

  it('两路都可播才启动，纠正漂移，暂停和单步后两路保持同帧', async () => {
    const { a, b, result, load, step } = monitor()
    load(a)
    expect(result.current.ready).toBe(false)
    load(b)
    expect(result.current.ready).toBe(true)
    await playAndFlush(result.current.toggle)
    expect(result.current.playing).toBe(true)
    a.currentTime = 3.51
    b.currentTime = 3.36
    act(step)
    expect(b.currentTime).toBe(a.currentTime)
    expect(result.current.frame).toBe(84)
    act(() => result.current.toggle())
    expect(result.current.playing).toBe(false)
    expect(a.currentTime).toBeCloseTo(84.5 / FPS)
    act(() => result.current.seek(85))
    expect(a.currentTime).toBeCloseTo(85.5 / FPS)
    expect(a.currentTime).toBe(b.currentTime)
    act(() => result.current.seek(999))
    expect(result.current.frame).toBe(LAST_FRAME)
    expect(b.currentTime).toBeLessThan(12)
    await playAndFlush(result.current.toggle)
    expect(result.current.frame).toBe(0)
    expect(b.currentTime).toBe(a.currentTime)
  })

  it('缓冲时等待，恢复后继续，解码失败时停下两路', async () => {
    const { a, b, result, load, playA } = monitor()
    load(a)
    load(b)
    await playAndFlush(result.current.toggle)
    vi.spyOn(b, 'readyState', 'get').mockReturnValue(2)
    fireEvent.waiting(b)
    expect(result.current.ready).toBe(false)
    expect(result.current.playing).toBe(false)
    await playAndFlush(() => load(b))
    expect(result.current.playing).toBe(true)
    expect(playA).toHaveBeenCalledTimes(2)
    fireEvent.error(a)
    expect(result.current.failed).toBe(true)
    expect(result.current.ready).toBe(false)
    expect(result.current.playing).toBe(false)
    fireEvent.canPlay(b)
    expect(result.current.ready).toBe(false)
  })

  it('拖动后忽略旧播放请求的拒绝，卸载时暂停两路', async () => {
    const { a, b, result, load, unmount, playA, pauseA, pauseB } = monitor()
    load(a)
    load(b)
    playA.mockRejectedValueOnce(new DOMException('', 'AbortError'))
    await playAndFlush(() => {
      result.current.toggle()
      result.current.seek(150)
      result.current.toggle()
    })
    expect(result.current.frame).toBe(150)
    expect(result.current.playing).toBe(true)
    pauseA.mockClear()
    pauseB.mockClear()
    unmount()
    expect(pauseA).toHaveBeenCalledOnce()
    expect(pauseB).toHaveBeenCalledOnce()
  })
})
