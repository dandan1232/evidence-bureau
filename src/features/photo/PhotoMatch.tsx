import { Canvas, useThree } from '@react-three/fiber'
import { Suspense, useLayoutEffect, useState } from 'react'
import { PerspectiveCamera } from 'three'
import { ModelBoundary } from '../workbench/StaticEvidenceModel'
import { HotelRoom } from '../room/HotelRoom'
import {
  aim,
  correction,
  deviation,
  initial,
  lens,
  reference,
  type Shot,
} from './pose-match'
import styles from './PhotoMatch.module.css'

function SurveyCamera({ pose }: { pose: Shot }) {
  const { camera, invalidate } = useThree()
  useLayoutEffect(() => {
    if (camera instanceof PerspectiveCamera) {
      aim(camera, pose)
      invalidate()
    }
  }, [camera, pose, invalidate])
  return null
}

const controls = [
  {
    key: 'x',
    label: '左右平移',
    min: -2.18,
    max: -0.08,
    step: 0.1,
    unit: '米',
  },
  { key: 'z', label: '距北墙', min: 2.5, max: 5.4, step: 0.1, unit: '米' },
  { key: 'yaw', label: '水平转角', min: -12, max: 52, step: 1, unit: '°' },
  { key: 'pitch', label: '俯仰角', min: -32, max: 9, step: 1, unit: '°' },
] as const

export function PhotoMatch({
  recorded,
  onRecord,
}: {
  recorded: boolean
  onRecord: () => void
}) {
  const [pose, setPose] = useState(recorded ? reference : initial)
  const [opacity, setOpacity] = useState(45)
  const [hint, setHint] = useState('')
  const [error, setError] = useState(
    () => typeof WebGL2RenderingContext === 'undefined',
  )
  const [ready, setReady] = useState(false)
  const [imageReady, setImageReady] = useState(false)
  const offset = deviation(pose)
  const matched = offset <= 0.03

  function change(next: Shot) {
    setPose(next)
    setHint('')
  }

  return (
    <section className={styles.workspace} aria-label="照片机位反推">
      <div className={styles.left}>
        <header>
          <h1>照片机位反推</h1>
          <span>407 / 模拟勘验照</span>
        </header>
        <div className={styles.photo}>
          {!error && (
            <ModelBoundary fallback={null} onError={() => setError(true)}>
              <Canvas frameloop="demand" shadows camera={lens} dpr={[1, 1.5]}>
                <SurveyCamera pose={pose} />
                <Suspense fallback={null}>
                  <HotelRoom shift={0} />
                  <SceneReady onLoad={setReady} />
                </Suspense>
              </Canvas>
            </ModelBoundary>
          )}
          <img
            alt="勘验照中北墙的写字台、暖气片和右侧床沿"
            onLoad={() => setImageReady(true)}
            onError={() => setError(true)}
            src="/cases/vanished-tenant/media/survey.webp"
            style={{ opacity: error ? 1 : opacity / 100 }}
          />
        </div>
        <label className={styles.blend}>
          三维视图
          <input
            type="range"
            aria-label="照片叠加比例"
            min="0"
            max="100"
            value={opacity}
            onChange={(event) => setOpacity(event.currentTarget.valueAsNumber)}
          />
          勘验照 {opacity}%
        </label>
        <p>
          移动相机，让近处床沿和远处的桌角、暖气片同时对齐。拖动叠加比例可以切换原照与复原画面。
        </p>
      </div>
      <div className={styles.panel}>
        <h2>调整拍摄位置</h2>
        {controls.map(({ key, label, min, max, step, unit }) => (
          <label key={key}>
            <span>
              {label}
              <b>
                {pose[key]} {unit}
              </b>
            </span>
            <input
              aria-label={label}
              type="range"
              min={min}
              max={max}
              step={step}
              value={pose[key]}
              onChange={(event) =>
                change({ ...pose, [key]: event.currentTarget.valueAsNumber })
              }
            />
          </label>
        ))}
        <div className={styles.bar}>
          <button
            type="button"
            onClick={() => {
              change(initial)
              setOpacity(45)
            }}
          >
            复位机位
          </button>
          <button
            type="button"
            disabled={!ready || !imageReady || error}
            onClick={() => {
              if (!matched) {
                setHint(correction(pose))
                return
              }
              if (!recorded) onRecord()
              setHint(
                '机位吻合。可从房门附近拍出相同构图，无法据此确认拍摄者。',
              )
            }}
          >
            核对机位
          </button>
        </div>
        {error ? (
          <p role="alert">照片或三维场景加载失败。可以返回材料重新进入。</p>
        ) : (
          <>
            <p>
              参照点最大偏差 {Math.min(100, offset * 100).toFixed(1)}% · 目标 ≤
              3%
            </p>
            <p role="status">
              {recorded ? '已归档。' : ''}
              {hint ||
                (recorded
                  ? '可继续调整机位复查。'
                  : '先调距离和左右位置，再调整角度。')}
            </p>
          </>
        )}
      </div>
    </section>
  )
}
function SceneReady({ onLoad }: { onLoad: (ready: boolean) => void }) {
  useLayoutEffect(() => onLoad(true), [onLoad])
  return null
}
