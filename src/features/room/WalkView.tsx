import { Canvas, useThree } from '@react-three/fiber'
import {
  ArrowDown,
  ArrowLeft,
  ArrowRight,
  ArrowUp,
  Flashlight,
  RotateCcw,
  ScanLine,
} from 'lucide-react'
import {
  Suspense,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
  type Dispatch,
  type ReactNode,
  type SetStateAction,
} from 'react'
import { Object3D, SpotLight } from 'three'
import { ModelBoundary } from '../workbench/StaticEvidenceModel'
import { move, turn, type Floor, type Viewpoint } from './navigation'
import styles from './Field.module.css'

type Props = {
  children: ReactNode
  pose: Viewpoint
  setPose: Dispatch<SetStateAction<Viewpoint>>
  start: Viewpoint
  floor: Floor
  label: string
}

function Eyes({ pose, lit }: { pose: Viewpoint; lit: boolean }) {
  const { camera, invalidate } = useThree()
  const beam = useRef<SpotLight>(null)
  const target = useRef<Object3D>(null)
  useLayoutEffect(() => {
    camera.position.set(pose.x, pose.low ? 0.59 : 1.56, pose.z)
    camera.rotation.set(
      (pose.pitch * Math.PI) / 180,
      (-pose.yaw * Math.PI) / 180,
      0,
      'YXZ',
    )
    if (beam.current && target.current) {
      beam.current.position.copy(camera.position)
      beam.current.position.y -= 0.06
      camera.getWorldDirection(target.current.position)
      target.current.position.add(camera.position)
      beam.current.target = target.current
    }
    invalidate()
  }, [camera, pose, invalidate])
  return (
    <>
      <object3D ref={target} />
      <spotLight
        ref={beam}
        color="#ffefcf"
        intensity={lit ? 10 : 0}
        angle={0.33}
        distance={8}
        decay={1.3}
        penumbra={0.83}
      />
    </>
  )
}

const movement = [
  'KeyW',
  'KeyA',
  'KeyS',
  'KeyD',
  'ArrowUp',
  'ArrowDown',
  'ArrowLeft',
  'ArrowRight',
  'KeyQ',
  'KeyE',
]
export function WalkView({
  children,
  pose,
  setPose,
  start,
  floor,
  label,
}: Props) {
  const [lit, setLit] = useState(false)
  const [failed, setFailed] = useState(
    () => typeof WebGL2RenderingContext === 'undefined',
  )
  const drag = useRef<{ x: number; y: number; id: number } | null>(null)
  const [loaded, setLoaded] = useState(false)
  useEffect(() => {
    const keys = new Set<string>()
    let request = 0
    let previous = 0
    const held = (...codes: string[]) =>
      Number(codes.some((code) => keys.has(code)))
    const tick = (time: number) => {
      const seconds = Math.min(0.06, (time - previous) / 1000)
      previous = time
      const forward = held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown')
      const right = held('KeyD') - held('KeyA')
      const yaw = held('ArrowRight') - held('ArrowLeft')
      const pitch = held('KeyE') - held('KeyQ')
      const speed = seconds / Math.max(1, Math.hypot(forward, right))
      setPose((p) => {
        const step = speed * (p.low ? 1 : 1.85)
        return move(
          turn(p, yaw * seconds * 88, pitch * seconds * 65),
          floor,
          forward * step,
          right * step,
        )
      })
      request = requestAnimationFrame(tick)
    }
    const down = (event: KeyboardEvent) => {
      if (
        event.ctrlKey ||
        event.altKey ||
        event.metaKey ||
        event.defaultPrevented ||
        (event.target instanceof HTMLElement &&
          event.target.matches('input,textarea,select,[contenteditable]'))
      )
        return
      if (!event.repeat && event.code === 'KeyF') setLit((on) => !on)
      if (!event.repeat && event.code === 'KeyC')
        setPose((p) => ({ ...p, low: !p.low }))
      if (!movement.includes(event.code)) return
      event.preventDefault()
      const first = keys.size === 0
      keys.add(event.code)
      if (first) {
        previous = performance.now() - 16
        tick(performance.now())
      }
    }
    const stop = () => {
      keys.clear()
      cancelAnimationFrame(request)
    }
    const up = (e: KeyboardEvent) => {
      if (keys.delete(e.code) && !keys.size) stop()
    }
    window.addEventListener('keydown', down)
    window.addEventListener('keyup', up)
    window.addEventListener('blur', stop)
    return () => {
      stop()
      window.removeEventListener('keydown', down)
      window.removeEventListener('keyup', up)
      window.removeEventListener('blur', stop)
    }
  }, [floor, setPose])

  return (
    <div className={styles.viewer}>
      <div
        className={styles.scene}
        role="img"
        aria-label={label}
        onPointerDown={(e) => {
          if (!e.isPrimary || e.button !== 0) return
          e.currentTarget.setPointerCapture(e.pointerId)
          drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
        }}
        onPointerMove={(e) => {
          const prev = drag.current
          if (!prev || prev.id !== e.pointerId) return
          const dx = (e.clientX - prev.x) * 0.26,
            dy = (prev.y - e.clientY) * 0.26
          drag.current = { x: e.clientX, y: e.clientY, id: e.pointerId }
          setPose((p) => turn(p, dx, dy))
        }}
        onLostPointerCapture={() => {
          drag.current = null
        }}
      >
        {failed ? (
          <p>三维现场加载失败，仍可从地点列表查看调查说明。</p>
        ) : (
          <ModelBoundary fallback={null} onError={() => setFailed(true)}>
            <Canvas
              shadows
              dpr={[1, 1.5]}
              frameloop="demand"
              camera={{ fov: 62, near: 0.025, far: 20 }}
            >
              <color attach="background" args={['#141518']} />
              <Eyes pose={pose} lit={lit} />
              <Suspense fallback={null}>
                {children}
                <Loaded onReady={setLoaded} />
              </Suspense>
            </Canvas>
          </ModelBoundary>
        )}
      </div>
      {!failed && !loaded && (
        <span className={styles.loading}>正在布置现场…</span>
      )}
      <div className={styles.tools}>
        <button type="button" aria-pressed={lit} onClick={() => setLit(!lit)}>
          <Flashlight size={16} />
          手电筒
        </button>
        <button
          type="button"
          aria-pressed={pose.low}
          onClick={() => setPose((p) => ({ ...p, low: !p.low }))}
        >
          <ScanLine size={16} />
          {pose.low ? '站起' : '蹲下'}
        </button>
        <button type="button" onClick={() => setPose(start)}>
          <RotateCcw size={16} />
          复位
        </button>
      </div>
      <div className={styles.walk}>
        <button
          type="button"
          aria-label="向左转"
          onClick={() => setPose((p) => turn(p, -15, 0))}
        >
          <ArrowLeft size={19} />
        </button>
        <button
          type="button"
          aria-label="向前走"
          onClick={() => setPose((p) => move(p, floor, 0.3, 0))}
        >
          <ArrowUp size={19} />
        </button>
        <button
          type="button"
          aria-label="向后退"
          onClick={() => setPose((p) => move(p, floor, -0.3, 0))}
        >
          <ArrowDown size={19} />
        </button>
        <button
          type="button"
          aria-label="向右转"
          onClick={() => setPose((p) => turn(p, 15, 0))}
        >
          <ArrowRight size={19} />
        </button>
        <span>{String(Math.round(pose.yaw) % 360).padStart(3, '0')}°</span>
      </div>
    </div>
  )
}

function Loaded({ onReady }: { onReady: (ready: boolean) => void }) {
  useEffect(() => onReady(true), [onReady])
  return null
}
