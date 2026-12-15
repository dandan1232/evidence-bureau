import {
  Bookmark,
  Check,
  Crosshair,
  Pause,
  Play,
  Volume2,
  VolumeX,
} from 'lucide-react'
import { useEffect, useId, useRef, useState } from 'react'

import styles from './AudioLab.module.css'
import { BINS, DURATION, waveformPath } from './waveform'

const source = '/cases/vanished-tenant/media/sound-lab.wav'
const sounds = [
  {
    id: 'A',
    label: '拖动声',
    detail: '粗糙的摩擦持续起伏，末尾一声闷响。',
    start: 2.6,
    end: 6.2,
  },
  {
    id: 'B',
    label: '快门声',
    detail: '两下短促的机械咔嗒声，紧接着恢复平静。',
    start: 8.7,
    end: 8.95,
  },
] as const
type Sound = (typeof sounds)[number]

const choices = [
  {
    label: '两次声响正好相隔 18 分钟',
    hint: '证人只记得隔了十几分钟。模拟音轨压缩了间隔。',
  },
  { label: '只能确认声响的先后，无法证明住客在场', correct: true },
  {
    label: '快门响时住客还在房内',
    hint: '赵铭只听见了声音，没有看见是谁触发了快门。',
  },
]

function seconds(time: number) {
  return time.toFixed(2).padStart(5, '0')
}

type Props = { recorded: boolean; onRecord: () => void }

export function AudioLab({ recorded, onRecord }: Props) {
  const audio = useRef<HTMLAudioElement>(null)
  const id = useId()
  const [wave, setWave] = useState('')
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [playing, setPlaying] = useState(false)
  const [muted, setMuted] = useState(false)
  const [time, setTime] = useState(0)
  const [marks, setMarks] = useState<Sound[]>([])
  const [choice, setChoice] = useState<number>()
  const [message, setMessage] = useState('')

  useEffect(() => {
    const player = audio.current
    if (!player) return
    const controller = new AbortController()
    let url: string | undefined
    void fetch(source, { signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error('模拟录音未加载')
        return response.arrayBuffer()
      })
      .then((bytes) => {
        if (controller.signal.aborted) return
        const path = waveformPath(bytes)
        url = URL.createObjectURL(new Blob([bytes], { type: 'audio/wav' }))
        player.src = url
        setWave(path)
      })
      .catch(() => {
        if (!controller.signal.aborted) setFailed(true)
      })
    return () => {
      controller.abort()
      if (!player.paused) player.pause()
      if (url) URL.revokeObjectURL(url)
    }
  }, [attempt])

  useEffect(() => {
    const player = audio.current
    if (!playing || !player) return
    const update = () => {
      setTime(player.currentTime)
      frame = requestAnimationFrame(update)
    }
    let frame = requestAnimationFrame(update)
    return () => cancelAnimationFrame(frame)
  }, [playing])

  const available = Boolean(wave) && !failed
  const marked = recorded ? sounds : marks
  const done = marked.length === sounds.length
  // 扩大短促声音的可选范围，允许在听到声音后再暂停标记。
  const target = sounds.find(
    ({ start, end }) => time >= start - 0.35 && time <= end + 0.5,
  )
  const caption = playing
    ? sounds.find(({ start, end }) => time >= start && time <= end)
    : target
  const percent = (time / DURATION) * 100

  function seek(next: number) {
    if (audio.current) audio.current.currentTime = next
    setTime(next)
    setMessage('')
  }

  function toggle() {
    const player = audio.current
    if (!player) return
    if (!player.paused) return player.pause()
    if (player.ended || time >= DURATION) seek(0)
    void player.play().catch((error: unknown) => {
      if (error instanceof DOMException && error.name === 'AbortError') return
      setMessage('播放未能启动。可再次点击播放，或根据波形与文字完成标记。')
    })
  }

  function mark(sound: Sound) {
    audio.current?.pause()
    if (!target)
      return setMessage('这里是平稳的环境底噪。请选择一处明显的起伏。')
    if (target !== sound)
      return setMessage(`片段 ${target.id} 的特征不同。${target.detail}`)
    setMarks([...marks, sound])
    setMessage('')
  }

  function submit() {
    if (!done || recorded || choice === undefined) return
    const answer = choices[choice]
    if (!answer?.correct) return setMessage(answer?.hint ?? '')
    audio.current?.pause()
    setMessage('')
    onRecord()
  }

  return (
    <section className={styles.lab} aria-labelledby={id}>
      <div className={styles.page}>
        <header className={styles.heading}>
          <div>
            <span>临江旅馆 / 隔壁住客 · 赵铭</span>
            <h1 id={id}>录音波形分析</h1>
          </div>
          <p>
            <b>模拟录音</b>{' '}
            根据证词合成，非现场录音。已压缩时间间隔，不能据此推算案发时刻。
          </p>
        </header>
        <audio
          ref={audio}
          muted={muted}
          preload="auto"
          onPlay={() => setPlaying(true)}
          onPause={() => setPlaying(false)}
          onEnded={() => setTime(DURATION)}
          onError={() => setFailed(true)}
        />
        <div className={styles.columns}>
          <div className={styles.deck}>
            <div className={styles.readout}>
              <span>模拟音轨 · 单声道</span>
              <span className={styles.clock}>
                {seconds(time)} <small>/ 12.00 秒</small>
              </span>
            </div>
            <div className={styles.track}>
              <svg
                viewBox={`0 0 ${BINS} 200`}
                preserveAspectRatio="none"
                aria-hidden="true"
              >
                <path d={wave} stroke="currentColor" />
                <path
                  d={wave}
                  stroke="var(--color-warning)"
                  style={{ clipPath: `inset(0 ${100 - percent}% 0 0)` }}
                />
              </svg>
              {sounds.map((sound) => (
                <span
                  key={sound.id}
                  className={styles.pin}
                  data-marked={marked.includes(sound)}
                  style={{ left: `${(sound.start / DURATION) * 100}%` }}
                >
                  {sound.id}
                  {marked.includes(sound) ? ' · ' + sound.label : ''}
                </span>
              ))}
              <span className={styles.cursor} style={{ left: `${percent}%` }} />
              <input
                type="range"
                min={0}
                max={DURATION}
                step={0.05}
                value={time}
                disabled={!available}
                aria-label="波形播放位置"
                aria-valuetext={`${seconds(time)} 秒，${caption?.detail ?? '环境底噪'}`}
                onChange={(event) => seek(event.currentTarget.valueAsNumber)}
              />
            </div>
            <div className={styles.ticks} aria-hidden="true">
              {[0, 2, 4, 6, 8, 10, 12].map((n) => (
                <span key={n}>{n}</span>
              ))}
            </div>
            {failed ? (
              <div className={styles.controls}>
                <span role="alert">模拟录音载入失败。</span>
                <button
                  type="button"
                  onClick={() => {
                    setWave('')
                    setTime(0)
                    setFailed(false)
                    setAttempt(attempt + 1)
                  }}
                >
                  重新载入录音
                </button>
              </div>
            ) : (
              <div className={styles.controls}>
                <button
                  type="button"
                  className={styles.primary}
                  disabled={!available}
                  onClick={toggle}
                >
                  {playing ? <Pause size={16} /> : <Play size={16} />}
                  {playing ? '暂停' : time >= DURATION ? '重播' : '播放'}
                </button>
                <button type="button" onClick={() => setMuted(!muted)}>
                  {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
                  {muted ? '取消静音' : '静音'}
                </button>
                <select
                  aria-label="播放速度"
                  defaultValue="1"
                  disabled={!available}
                  onChange={(event) => {
                    if (audio.current)
                      audio.current.playbackRate = Number(event.target.value)
                  }}
                >
                  {[0.5, 0.75, 1, 1.5].map((rate) => (
                    <option value={rate} key={rate}>
                      {rate} 倍速
                    </option>
                  ))}
                </select>
              </div>
            )}
            <p className={styles.caption} aria-live="polite">
              {!wave
                ? failed
                  ? ''
                  : '正在读取模拟音轨…'
                : (caption?.detail ?? '背景中有轻微的通风声和远处的车声。')}
            </p>
            <div className={styles.segments}>
              {sounds.map((sound) => (
                <div key={sound.id}>
                  <button
                    type="button"
                    disabled={!available}
                    aria-pressed={target === sound}
                    onClick={() => {
                      audio.current?.pause()
                      seek(sound.start - 0.15)
                    }}
                  >
                    <Crosshair size={16} />
                    定位片段 {sound.id}
                  </button>
                  <p>{sound.detail}</p>
                </div>
              ))}
            </div>
          </div>
          <div className={styles.notes}>
            <h2>
              声音标记 <small>{marked.length} / 2</small>
            </h2>
            {!done && (
              <p>
                拖动波形或定位片段，再标记对应的声音。静音时也可参考文字描述。
              </p>
            )}
            <div className={styles.marks}>
              {sounds.map((sound) => (
                <button
                  key={sound.id}
                  type="button"
                  data-marked={marked.includes(sound)}
                  disabled={!available || marked.includes(sound)}
                  onClick={() => mark(sound)}
                >
                  {marked.includes(sound) ? (
                    <Check size={16} />
                  ) : (
                    <Bookmark size={16} />
                  )}
                  {marked.includes(sound) ? `${sound.id} · ` : '标记'}
                  {sound.label}
                </button>
              ))}
            </div>
            {recorded ? (
              <p role="status">
                已归档。赵铭先听见拖动声，后来听见疑似快门声。这无法证明住客当时还在房内。
              </p>
            ) : done ? (
              <>
                <fieldset>
                  <legend>赵铭的证词能支持哪项判断？</legend>
                  {choices.map((option, index) => (
                    <label key={option.label}>
                      <input
                        type="radio"
                        name={id}
                        checked={choice === index}
                        onChange={() => {
                          setChoice(index)
                          setMessage('')
                        }}
                      />
                      {option.label}
                    </label>
                  ))}
                </fieldset>
                <button
                  className={styles.primary}
                  type="button"
                  disabled={choice === undefined}
                  onClick={submit}
                >
                  归档判断
                </button>
              </>
            ) : null}
            {message && <p role="status">{message}</p>}
          </div>
        </div>
      </div>
    </section>
  )
}
