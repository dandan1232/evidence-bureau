import {
  Bookmark,
  Check,
  Pause,
  Play,
  StepBack,
  StepForward,
  ZoomIn,
  ZoomOut,
} from 'lucide-react'
import { useState } from 'react'

import type { CaseDefinition } from '../../cases/schema'
import { FPS, LAST_FRAME, timecode, useFootage } from './useFootage'
import styles from './CorridorReview.module.css'

type Props = {
  footage: NonNullable<CaseDefinition['corridorReview']>
  recorded: boolean
  onRecord: () => void
}

// Both recordings begin at 21:04:54:00. Frame 197 is still dark.
const firstLight = 8 * FPS + 6

export function CorridorReview(props: Props) {
  const [attempt, retry] = useState(0)
  return (
    <ReviewPlayer key={attempt} {...props} onRetry={() => retry(attempt + 1)} />
  )
}

function ReviewPlayer({
  footage,
  recorded,
  onRecord,
  onRetry,
}: Props & { onRetry: () => void }) {
  const { aRef, bRef, ready, failed, playing, frame, toggle, seek } =
    useFootage()
  const [marked, setMarked] = useState(false)
  const [message, setMessage] = useState('')
  const [zoom, setZoom] = useState({ A: false, B: false })
  const locked = marked || recorded
  const [attemptFrame, setAttemptFrame] = useState<number>()

  const cameras = [
    { id: 'A', label: '走廊全景', ref: aRef, url: footage.hallwayUrl },
    { id: 'B', label: '407 门侧', ref: bRef, url: footage.doorwayUrl },
  ] as const

  function mark() {
    seek(frame)
    setAttemptFrame(frame)
    const distance = firstLight - frame
    if (distance === 0) {
      setMarked(true)
      setMessage('')
    } else if (Math.abs(distance) <= FPS) {
      setMessage(
        distance > 0
          ? `门缝还暗着。再前进 ${distance} 帧。`
          : `这时门缝已经亮了。向前回看 ${-distance} 帧。`,
      )
    } else {
      setMessage(
        distance > 0
          ? '还早。等送毛巾的人停下，再看 B 机位的门边。'
          : '已经错过亮光出现的瞬间，往回拖一点。',
      )
    }
  }

  return (
    <section className={styles.review} aria-label="走廊监控取证">
      <header>
        <div>
          <span>临江旅馆 / 四层</span>
          <h1>走廊监控取证</h1>
        </div>
        <div className={styles.clock}>
          <strong aria-label="监控时间码">{timecode(frame)}</strong>
          <span>时 · 分 · 秒 · 帧 / {FPS} 帧/秒</span>
        </div>
      </header>

      <div className={styles.feeds}>
        {cameras.map(({ id, label, ref, url }) => (
          <figure key={id}>
            <div className={styles.image}>
              <video
                ref={ref}
                aria-label={label}
                data-camera={id}
                data-zoom={zoom[id]}
                src={url}
                preload="auto"
                muted
                playsInline
                disablePictureInPicture
              />
            </div>
            <figcaption>
              <span>
                <b>{id}</b> {label}
              </span>
              <button
                type="button"
                aria-label={`${zoom[id] ? '还原' : '放大'}${id}机位`}
                disabled={!ready}
                onClick={() => setZoom({ ...zoom, [id]: !zoom[id] })}
              >
                {zoom[id] ? <ZoomOut size={16} /> : <ZoomIn size={16} />}
                {zoom[id] ? '还原' : '放大'}
              </button>
            </figcaption>
          </figure>
        ))}
      </div>

      {failed ? (
        <div className={styles.actions}>
          <p role="alert">
            监控加载失败。仍可返回材料，查阅四层走廊监控时间摘要。
          </p>
          <button type="button" onClick={onRetry}>
            重新加载监控
          </button>
        </div>
      ) : (
        <>
          <div className={styles.controls} data-time={timecode(frame)}>
            <button type="button" onClick={toggle} disabled={!ready}>
              {playing ? <Pause size={15} /> : <Play size={15} />}
              {playing ? '暂停' : frame === LAST_FRAME ? '重播' : '播放'}
            </button>
            <button
              type="button"
              aria-label="上一帧"
              onClick={() => seek(frame - 1)}
              disabled={!ready || frame === 0}
            >
              <StepBack size={16} />
              上一帧
            </button>
            <button
              type="button"
              aria-label="下一帧"
              onClick={() => seek(frame + 1)}
              disabled={!ready || frame === LAST_FRAME}
            >
              <StepForward size={16} />
              下一帧
            </button>
            <input
              type="range"
              aria-label="监控帧位置"
              aria-valuetext={timecode(frame)}
              min={0}
              max={LAST_FRAME}
              value={frame}
              disabled={!ready}
              onChange={(event) => seek(event.currentTarget.valueAsNumber)}
            />
            {locked ? (
              <button
                type="button"
                disabled={!ready}
                onClick={() => seek(firstLight)}
              >
                <Bookmark size={16} />
                回看标记帧
              </button>
            ) : (
              <button
                className={styles.primary}
                type="button"
                disabled={!ready}
                onClick={mark}
              >
                <Bookmark size={16} />
                标记当前帧
              </button>
            )}
          </div>
          <div className={styles.notes}>
            {recorded ? (
              <p role="status">
                <Check size={17} />
                已归档 · {timecode(firstLight)}
                。监控拍到了门缝亮光。要确认应门人，请核对夜班经理的证词。
              </p>
            ) : marked ? (
              <>
                <h2>
                  已标记 {timecode(firstLight)}。仅凭这两段录像，能确认什么？
                </h2>
                <div className={styles.actions}>
                  <button
                    type="button"
                    onClick={() =>
                      setMessage(
                        '两个机位都没拍到门内人的脸。试着只描述看得见的事。',
                      )
                    }
                  >
                    住客本人开了门
                  </button>
                  <button
                    type="button"
                    disabled={!ready}
                    onClick={() => {
                      seek(firstLight)
                      onRecord()
                    }}
                  >
                    门开了一条缝，无法辨认应门人
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setMessage('再看 A 机位，送毛巾的人有没有跨过门槛？')
                    }
                  >
                    送毛巾的人进了房间
                  </button>
                </div>
              </>
            ) : (
              <h2>找出 407 号房门缝第一次透光的那一帧。</h2>
            )}
            {!recorded && (
              <p role="status">
                {!ready
                  ? '正在同步两路监控…'
                  : (marked || attemptFrame === frame ? message : '') ||
                    (marked
                      ? '选择符合画面的描述，写入证据档案。'
                      : '拖动进度条粗定位，放大 B 机位，逐帧确认亮光刚出现的瞬间。')}
              </p>
            )}
          </div>
        </>
      )}
    </section>
  )
}
