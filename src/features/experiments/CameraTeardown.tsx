import { applyProps, Canvas, useThree } from '@react-three/fiber'
import { ArrowRight, Pause, Play, RotateCcw, Timer } from 'lucide-react'
import { useEffect, useLayoutEffect, useRef, useState } from 'react'
import { PerspectiveCamera, Spherical, Vector3 } from 'three'

import { CameraModel } from '../models/CameraModel'
import { StudioReflections } from '../models/StudioReflections'
import { ModelBoundary } from '../workbench/StaticEvidenceModel'
import styles from './CameraTeardown.module.css'

function pose(eye: number[], focus: number[]) {
  const target = new Vector3(...focus)
  const orbit = new Spherical().setFromVector3(new Vector3(...eye).sub(target))
  return { target, orbit }
}

const steps = [
  {
    title: '完整机身',
    next: '打开后盖',
    note: '从背面开始，检查胶卷和快门之间的位置关系。',
    ...pose([1.32, 1.18, 2.32], [0, 0.43, 0.09]),
  },
  {
    title: '后盖已打开',
    next: '取出胶卷',
    note: '胶卷盒装在机身一侧。先把它从暗仓取出，再分离机壳。',
    ...pose([1.12, 1.34, -3.21], [-0.33, 0.44, -0.5]),
  },
  {
    title: '胶卷已取出',
    next: '分离机壳与镜头',
    note: '暗仓已经空了。卸下顶盖和镜头，就能看清机身前面的传动结构。',
    ...pose([1, 1.56, -3.3], [-0.33, 0.48, -0.5]),
  },
  {
    title: '机壳与镜头已分离',
    next: '放大计时机构',
    note: '沿着黄铜齿轮找到计时弹簧，留意齿轮转动时快门是否立刻打开。',
    ...pose([1.83, 1.66, 3.03], [-0.25, 0.61, 0.18]),
  },
  {
    title: '计时机构特写',
    next: '',
    note: '慢放或拖动进度条，对比齿轮开始转动和叶片打开的时刻。演示不代表实际延时。',
    ...pose([0.45, 0.46, 1.19], [0.25, 0.318, 0.09]),
  },
]
const last = steps.length - 1

function TeardownScene({
  position,
  progress,
}: {
  position: number
  progress: number
}) {
  const { camera, size, invalidate } = useThree()
  useLayoutEffect(() => {
    if (!(camera instanceof PerspectiveCamera) || !size.width) return
    const index = Math.floor(position)
    const from = steps[index]!
    const to = steps[Math.min(index + 1, last)]!
    const t = position - index
    // Orbit around the camera body when moving between front and rear views.
    const focus = from.target.clone().lerp(to.target, t)
    const a = from.orbit
    const b = to.orbit
    camera.position
      .setFromSphericalCoords(
        a.radius + (b.radius - a.radius) * t,
        a.phi + (b.phi - a.phi) * t,
        a.theta + (b.theta - a.theta) * t,
      )
      .add(focus)
    camera.lookAt(focus)
    const scale = Math.max(1, (1.42 * size.height) / size.width)
    applyProps(camera, {
      fov: (360 * Math.atan(Math.tan(Math.PI / 10) * scale)) / Math.PI,
    })
    camera.updateProjectionMatrix()
    invalidate()
  }, [camera, position, size, invalidate])

  return (
    <>
      <StudioReflections />
      <hemisphereLight args={['#eef1ef', '#1b2023', 2.1]} />
      <directionalLight position={[4, 6, 5]} intensity={3.5} />
      <directionalLight position={[-4, 2, -3]} intensity={1.2} />
      <CameraModel
        tool="white-light"
        stage={Math.min(position, 3)}
        progress={progress}
      />
    </>
  )
}

export function CameraTeardown({ onExperiment }: { onExperiment: () => void }) {
  const [step, setStep] = useState(0)
  const [position, setPosition] = useState(0)
  const [progress, setProgress] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [failed, setFailed] = useState(
    () => typeof WebGL2RenderingContext === 'undefined',
  )
  const animation = useRef(0)
  const moving = position !== step
  const current = steps[step]!
  const detail = step === last
  const phase =
    progress === 0
      ? '机构待发，快门闭合'
      : progress < 0.32
        ? '齿轮传动，快门闭合'
        : progress <= 0.68
          ? '叶片短暂开启'
          : '叶片回位，快门闭合'

  useEffect(() => () => cancelAnimationFrame(animation.current), [])

  function move(target: number) {
    cancelAnimationFrame(animation.current)
    setPlaying(false)
    setProgress(0)
    setStep(target)
    if (
      failed ||
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    ) {
      setPosition(target)
      return
    }
    const start = performance.now()
    const duration = 750 * Math.sqrt(Math.abs(target - position))
    const tick = (now: number) => {
      const t = Math.max(0, Math.min(1, (now - start) / duration))
      setPosition(
        t === 1 ? target : position + (target - position) * t * t * (3 - 2 * t),
      )
      if (t < 1) animation.current = requestAnimationFrame(tick)
    }
    animation.current = requestAnimationFrame(tick)
  }

  function scrub(value: number) {
    cancelAnimationFrame(animation.current)
    setPlaying(false)
    setProgress(value)
  }

  function play() {
    if (playing) return scrub(progress)
    const start = performance.now()
    const offset = progress === 1 ? 0 : progress
    setPlaying(true)
    const tick = (now: number) => {
      const value = Math.min(1, offset + Math.max(0, now - start) / 4200)
      setProgress(value)
      if (value === 1) setPlaying(false)
      else animation.current = requestAnimationFrame(tick)
    }
    animation.current = requestAnimationFrame(tick)
  }

  return (
    <section className={styles.lab} aria-label="旧相机拆解">
      <div className={styles.viewer}>
        {failed ? (
          <p>无法显示三维模型，仍可逐步阅读拆解说明。</p>
        ) : (
          <ModelBoundary fallback={null} onError={() => setFailed(true)}>
            <Canvas
              frameloop="demand"
              camera={{ near: 0.02, far: 20 }}
              dpr={[1, 1.75]}
              aria-label={current.title}
            >
              <TeardownScene position={position} progress={progress} />
            </Canvas>
          </ModelBoundary>
        )}
          <span>EB–02 / 机械结构示意</span>
      </div>
      <div className={styles.panel}>
        <header>
          <h1>旧相机拆解</h1>
          <span>
            0{step + 1} / 0{steps.length}
          </span>
        </header>
        <ol aria-label="拆解进度">
          {steps.map(({ title }, i) => (
            <li
              key={title}
              aria-current={i === step ? 'step' : undefined}
              data-done={i <= step}
            >
              {title}
            </li>
          ))}
        </ol>
        <p aria-live="polite">{current.note}</p>
        {detail ? (
          <>
            <div className={styles.readout}>
              <label htmlFor="release">快门慢动作</label>
              <input
                id="release"
                type="range"
                min="0"
                max="100"
                step="1"
                value={Math.round(progress * 100)}
                disabled={moving}
                onChange={(event) =>
                  scrub(event.currentTarget.valueAsNumber / 100)
                }
              />
              <span role="status">{phase}</span>
            </div>
            <button
              className={styles.primary}
              type="button"
              disabled={moving}
              onClick={play}
            >
              {playing ? <Pause size={16} /> : <Play size={16} />}
              {playing ? '暂停慢放' : progress === 1 ? '重新慢放' : '慢放快门'}
            </button>
          </>
        ) : (
          <button
            className={styles.primary}
            type="button"
            disabled={moving}
            onClick={() => move(step + 1)}
          >
            {current.next}
            <ArrowRight size={16} />
          </button>
        )}
        {step > 0 && (
          <div className={styles.row}>
            <button
              type="button"
              disabled={moving}
              onClick={() => move(step - 1)}
            >
              上一步
            </button>
            <button type="button" disabled={moving} onClick={() => move(0)}>
              <RotateCcw size={15} />
              重新组装
            </button>
          </div>
        )}
        <button type="button" onClick={onExperiment}>
          <Timer size={16} />
          前往快门实验
        </button>
      </div>
    </section>
  )
}
