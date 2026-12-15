import { Aperture, Pause, Play } from 'lucide-react'
import { lazy, Suspense, useEffect, useId, useState } from 'react'

import { ModelBoundary } from '../workbench/StaticEvidenceModel'
import styles from './DeskReconstruction.module.css'

const DeskScene = lazy(async () => ({
  default: (await import('./DeskScene')).DeskScene,
}))

type Props = {
  text: (key: string) => string
  unlocked: boolean
  recorded: boolean
  onRecord: () => void
  film?: boolean
}

const openingDepth = 60
const margin = (76 - openingDepth) / 2
const clearance = margin + openingDepth
const limit = 90

export function DeskReconstruction(props: Props) {
  const { text, unlocked, recorded } = props
  const title = useId()
  return (
    <section className={styles.workspace} aria-labelledby={title}>
      <header>
        <h1 id={title}>{text(props.film ? 'film.title' : 'scene.title')}</h1>
        {recorded && <span>{text('scene.recorded')}</span>}
      </header>
      {unlocked ? (
        <ReconstructionControls {...props} />
      ) : (
        <p>{text('scene.locked')}</p>
      )}
    </section>
  )
}

function ReconstructionControls({ text, recorded, onRecord, film }: Props) {
  const target = film ? 4 * 8 : clearance
  const [distance, setDistance] = useState(recorded ? target : 0)
  const [playing, setPlaying] = useState(false)
  const [feedback, setFeedback] = useState('')
  const [overhead, setOverhead] = useState(recorded)
  const [fallback, setFallback] = useState(
    () => typeof WebGL2RenderingContext === 'undefined',
  )
  const running = playing && distance < limit
  const exposed = Math.min(openingDepth, Math.max(0, distance - margin))
  const unit = text('scene.unit')
  const slider = useId()

  useEffect(() => {
    if (!running) return
    const timer = window.setInterval(() => {
      setDistance((previous) => Math.min(limit, previous + 1))
    }, 100)
    return () => window.clearInterval(timer)
  }, [running])

  function move(value: number) {
    setPlaying(false)
    setFeedback('')
    setDistance(value)
  }

  function togglePlayback() {
    if (distance === limit) setDistance(0)
    setFeedback('')
    setPlaying(!running)
  }

  function capture() {
    setPlaying(false)
    setOverhead(true)
    if (film && distance !== target) {
      setFeedback(text(distance < target ? 'film.short' : 'film.far'))
    } else if (distance < target) {
      setFeedback(
        exposed === 0
          ? text('scene.covered')
          : text('scene.partial').replace('{cm}', String(clearance - distance)),
      )
    } else if (distance > target) {
      setFeedback(text('scene.beyond'))
    } else {
      setFeedback(text(film ? 'film.success' : 'scene.success'))
      if (!recorded) onRecord()
    }
  }

  return (
    <>
      <div className={styles.stage}>
        {fallback ? (
          <svg
            viewBox="-100 -12 200 190"
            role="img"
            aria-label={text('scene.overhead')}
          >
            <path d="M-95 0H95" stroke="#cdc4ae" strokeWidth="2" />
            <rect
              x="-63"
              y={margin}
              width="126"
              height={openingDepth}
              fill="#575d58"
            />
            <rect
              x="-71"
              y={distance}
              width="142"
              height="76"
              stroke="#fff"
              fill="#79583e"
            />
            <rect
              x="-63"
              y={margin}
              width="126"
              height={openingDepth}
              fill="none"
              stroke="#ffcf86"
              strokeDasharray="3 2"
            />
          </svg>
        ) : (
          <ModelBoundary fallback={null} onError={() => setFallback(true)}>
            <Suspense fallback={<p>{text('scene.loading')}</p>}>
              <DeskScene
                distance={distance}
                overhead={overhead}
                onMove={move}
              />
            </Suspense>
          </ModelBoundary>
        )}
      </div>
      <div className={styles.controls}>
        <div className={styles.data}>
          {fallback ? (
            <span>{text('scene.fallback')}</span>
          ) : (
            <div role="group" aria-label={text('scene.view')}>
              <button
                type="button"
                aria-pressed={!overhead}
                onClick={() => setOverhead(false)}
              >
                {text('scene.side')}
              </button>
              <button
                type="button"
                aria-pressed={overhead}
                onClick={() => setOverhead(true)}
              >
                {text('scene.overhead')}
              </button>
            </div>
          )}
          <span>{text('scene.measurements')}</span>
          <span>
            {text('scene.exposed')} {exposed} / {openingDepth} {unit}
          </span>
        </div>
        <p>{text(film ? 'film.question' : 'scene.question')}</p>
        <div className={styles.actions}>
          <button type="button" onClick={togglePlayback}>
            {running ? (
              <Pause size={16} aria-hidden="true" />
            ) : (
              <Play size={16} aria-hidden="true" />
            )}
            {text(
              running
                ? 'scene.pause'
                : distance && distance < limit
                  ? 'scene.continue'
                  : 'scene.play',
            )}
          </button>
          <div className={styles.slider}>
            <label htmlFor={slider}>{text('scene.distance')}</label>
            <span>
              {distance} {unit}
            </span>
            <input
              id={slider}
              type="range"
              min={0}
              max={limit}
              value={distance}
              aria-valuetext={`${distance} ${unit}`}
              onChange={(event) => move(event.target.valueAsNumber)}
            />
          </div>
          <button type="button" className={styles.capture} onClick={capture}>
            <Aperture size={18} aria-hidden="true" />
            {text('scene.capture')}
          </button>
        </div>
        <p role="status" className={styles.result}>
          {feedback || text('scene.instruction')}
        </p>
        <small>{text('scene.assumption')}</small>
      </div>
    </>
  )
}
