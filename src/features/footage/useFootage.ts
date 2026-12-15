import { useCallback, useEffect, useRef, useState } from 'react'

export const FPS = 24
export const LAST_FRAME = 12 * FPS - 1

function clampFrame(value: number) {
  return Math.min(LAST_FRAME, Math.max(0, Math.round(value) || 0))
}

export function timecode(frame: number): string {
  const index = clampFrame(frame)
  const seconds = 21 * 3600 + 4 * 60 + 54 + Math.floor(index / FPS)
  return [
    Math.floor(seconds / 3600),
    Math.floor(seconds / 60) % 60,
    seconds % 60,
    index % FPS,
  ]
    .map((part) => String(part).padStart(2, '0'))
    .join(':')
}

export function useFootage() {
  const aRef = useRef<HTMLVideoElement>(null)
  const bRef = useRef<HTMLVideoElement>(null)
  const controls = useRef<{
    toggle: () => void
    seek: (frame: number) => void
  } | null>(null)
  const [ready, setReady] = useState(false)
  const [failed, setFailed] = useState(false)
  const [playing, setPlaying] = useState(false)
  const [frame, setFrame] = useState(0)

  useEffect(() => {
    const a = aRef.current
    const b = bRef.current
    if (!a || !b) return
    const clips = [a, b]
    const events = new AbortController()
    let playable = false
    let requested = false
    let animation = 0
    let session = 0

    const current = () => clampFrame(Math.floor(a.currentTime * FPS))
    const buffered = () =>
      clips.every(
        (clip) => clip.readyState >= HTMLMediaElement.HAVE_FUTURE_DATA,
      )

    function suspend() {
      session++
      cancelAnimationFrame(animation)
      for (const clip of clips) clip.pause()
    }

    function seek(value: number) {
      if (!playable && !requested) return
      requested = false
      suspend()
      setPlaying(false)
      const index = clampFrame(value)
      // 定位到帧的中点，避免解码时的时间舍入把画面落在上一帧。
      for (const clip of clips) clip.currentTime = (index + 0.5) / FPS
      setFrame(index)
    }

    function fail() {
      events.abort()
      playable = requested = false
      suspend()
      setReady(false)
      setPlaying(false)
      setFailed(true)
    }

    const tick = () => {
      if (!requested || !playable) return
      if (a.ended || b.ended) return seek(LAST_FRAME)
      setFrame(current())
      if (
        !a.seeking &&
        !b.seeking &&
        Math.abs(b.currentTime - a.currentTime) > 1 / FPS
      ) {
        b.currentTime = a.currentTime
      }
      animation = requestAnimationFrame(tick)
    }

    function start() {
      requested = true
      setPlaying(true)
      const id = ++session
      void Promise.all(clips.map((clip) => clip.play())).then(
        () => {
          if (id === session) tick()
        },
        (error: unknown) => {
          // 暂停、拖动、卸载都可让上一轮的 play() 延后拒绝。
          if (id !== session) return
          if (
            error instanceof DOMException &&
            error.name === 'NotSupportedError'
          )
            fail()
          else seek(current())
        },
      )
    }

    const checkReady = () => {
      if (events.signal.aborted || playable) return
      if (a.error || b.error) return fail()
      if (!buffered()) return
      playable = true
      setReady(true)
      if (requested) start()
    }

    function wait() {
      if (!requested || !playable || buffered()) return
      playable = false
      suspend()
      setReady(false)
      setPlaying(false)
    }

    for (const clip of clips) {
      const options = { signal: events.signal }
      clip.addEventListener('canplay', checkReady, options)
      clip.addEventListener('waiting', wait, options)
      clip.addEventListener(
        'ended',
        () => {
          if (requested && clip.ended) seek(LAST_FRAME)
        },
        options,
      )
      clip.addEventListener('error', fail, options)
    }
    controls.current = {
      seek,
      toggle() {
        if (requested) return seek(current())
        if (!playable) return
        if (current() === LAST_FRAME) seek(0)
        start()
      },
    }
    // 浏览器可能在 React 安装事件之前就已从缓存读取了两路画面。
    queueMicrotask(checkReady)
    return () => {
      controls.current = null
      events.abort()
      suspend()
    }
  }, [])

  const toggle = useCallback(() => controls.current?.toggle(), [])
  const seek = useCallback(
    (target: number) => controls.current?.seek(target),
    [],
  )
  return { aRef, bRef, ready, failed, playing, frame, toggle, seek }
}
