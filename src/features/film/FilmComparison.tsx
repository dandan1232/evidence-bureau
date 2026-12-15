import { ArrowRight, ChevronsLeftRight, ZoomIn, ZoomOut } from 'lucide-react'
import { useId, useRef, useState } from 'react'

import styles from './FilmComparison.module.css'

const copy = {
  title: '第 27 张底片',
  register: '胶卷冲洗登记 · 第 26、27 格曝光内容近似，画面照明一致。',
  align: '校准底片',
  alignHint:
    '右侧墙上的插座不会动。左右拖动第 27 格，让插座的虚线框和实线框重合。',
  adjust: '移动第 27 格',
  left: '虚线框偏左，向右移动。',
  right: '虚线框偏右，向左移动。',
  match: '插座已重合，可以比对。',
  confirm: '确认对齐',
  compare: '核对桌脚',
  split: '底片分割线',
  reveal: '把分割线向右拖过桌脚，查看第 26 格的位置。',
  scale: '图上叠加的标尺每格代表 8 厘米。观察右前桌脚对准的刻度。',
  question: '两张底片能支持哪条判断？',
  check: '核对判断',
  enlarge: '放大桌脚',
  restore: '查看全图',
  result: '底片比对结果',
  recorded: '已完成现场复现',
  explanation:
    '右前桌脚从零刻度移到第 4 格。第 27 格里的桌子比第 26 格离北墙远了 32 厘米。',
  limit: '底片能说明桌子的位置变了，无法确定谁移动了它。',
  recreate: '去现场复现',
  first: '第 26 格',
  last: '第 27 格',
  firstAlt: '第 26 格，桌子紧贴北墙，右前桌脚位于零刻度。',
  lastAlt: '第 27 格，桌子离开北墙，右前桌脚位于第四格。',
  failed: '底片未能载入，请重新打开底片比对。',
}

const choices = [
  {
    label: '桌子向房间中央移了 2 格',
    hint: '标尺只写出偶数。放大桌脚，数一数从零刻度到桌脚一共跨过几格。',
  },
  { label: '桌子向房间中央移了 4 格', correct: true },
  {
    label: '两次曝光相隔 18 分钟',
    hint: '画面里没有拍摄时间。请核对桌脚相对于固定标尺的位置。',
  },
]

// 在 1600 × 1000 的原图坐标下，沿右前桌脚的地面投影每 8 厘米打一个刻度。
function FloorScale({ second }: { second: boolean }) {
  return (
    <svg aria-hidden="true" viewBox="0 0 1600 1000" className={styles.scale}>
      <g transform="translate(1120 816) rotate(-42.87)">
        <path d="M0 0H-200.4" stroke="currentColor" strokeWidth="3" />
        {[0, 1, 2, 3, 4, 5, 6].map((tick) => (
          <g key={tick} transform={`translate(${-33.4 * tick} 0)`}>
            <path d="M0 -10V11" stroke="currentColor" strokeWidth="4" />
            {tick % 2 === 0 ? (
              <text
                y="43"
                textAnchor="middle"
                fontSize="32"
                fill="currentColor"
              >
                {tick}
              </text>
            ) : null}
          </g>
        ))}
      </g>
      <g transform={second ? 'translate(-98 91)' : undefined}>
        <path d="M1063 790 1120 816" stroke="currentColor" strokeWidth="4" />
        <circle cx="1120" cy="816" r="9" fill="currentColor" />
      </g>
    </svg>
  )
}

type FilmComparisonProps = {
  onRecreate: () => void
  recorded: boolean
}

export function FilmComparison({ onRecreate, recorded }: FilmComparisonProps) {
  const heading = useId()
  const slider = useRef<HTMLInputElement>(null)
  const drag = useRef<{ x: number; value: number } | null>(null)
  const [stage, setStage] = useState<'align' | 'compare' | 'judge'>('align')
  const [value, setValue] = useState(recorded ? 36 : 0)
  const [zoom, setZoom] = useState(false)
  const [choice, setChoice] = useState<number>()
  const [checked, setChecked] = useState(false)
  const [failed, setFailed] = useState(false)
  const answer = choice === undefined ? undefined : choices[choice]
  const aligned = recorded || stage !== 'align'
  const solved = recorded || (checked && answer?.correct)
  const matched = Math.abs(value - 50) <= 3
  const offset = aligned || matched ? 0 : (value - 50) * 0.14
  const guidance = matched ? copy.match : value < 50 ? copy.left : copy.right

  function move(next: number) {
    const position = Math.min(100, Math.max(0, Math.round(next)))
    setValue(position)
    if (stage === 'compare' && position >= 75) setStage('judge')
  }

  return (
    <section className={styles.workspace} aria-labelledby={heading}>
      <div className={styles.page}>
        <header className={styles.heading}>
          <h1 id={heading}>{copy.title}</h1>
          <p>{copy.register}</p>
        </header>
        <div className={styles.body}>
          <figure className={styles.viewer}>
            <figcaption>
              <span>{copy.first}</span>
              <span>{copy.last}</span>
            </figcaption>
            <div
              className={styles.photo}
              data-zoom={zoom}
              onPointerDown={(event) => {
                if (!event.isPrimary || event.button !== 0) return
                event.currentTarget.setPointerCapture(event.pointerId)
                drag.current = { x: event.clientX, value }
                slider.current?.focus({ preventScroll: true })
                if (aligned) {
                  const box = event.currentTarget.getBoundingClientRect()
                  move(((event.clientX - box.left) * 100) / box.width)
                }
              }}
              onPointerMove={(event) => {
                if (!drag.current || !event.isPrimary) return
                const box = event.currentTarget.getBoundingClientRect()
                move(
                  aligned
                    ? ((event.clientX - box.left) * 100) / box.width
                    : drag.current.value +
                        ((event.clientX - drag.current.x) * 100) /
                          (box.width * 0.14),
                )
              }}
              onLostPointerCapture={() => {
                drag.current = null
              }}
            >
              {[false, true].map((second) => (
                <div
                  key={String(second)}
                  className={styles.layer}
                  style={
                    second
                      ? {
                          clipPath: aligned
                            ? `inset(0 0 0 ${value}%)`
                            : undefined,
                          transform: `translateX(${offset}%)`,
                          opacity: aligned ? 1 : 0.58,
                        }
                      : undefined
                  }
                >
                  <div className={styles.exposure}>
                    <img
                      alt={second ? copy.lastAlt : copy.firstAlt}
                      src={`/cases/vanished-tenant/media/film-${second ? 27 : 26}.webp`}
                      draggable={false}
                      onError={() => setFailed(true)}
                    />
                    {aligned ? (
                      <FloorScale second={second} />
                    ) : (
                      <span className={styles.socket} data-dashed={second} />
                    )}
                  </div>
                </div>
              ))}
              {aligned ? (
                <span className={styles.divider} style={{ left: `${value}%` }}>
                  {value >= 6 && value <= 94 ? (
                    <ChevronsLeftRight aria-hidden="true" size={32} />
                  ) : null}
                </span>
              ) : null}
            </div>
            <div className={styles.tools}>
              <label>
                {aligned ? copy.split : copy.adjust}
                <input
                  type="range"
                  ref={slider}
                  min={0}
                  max={100}
                  value={value}
                  disabled={failed}
                  aria-valuetext={
                    aligned ? `左侧第 26 格占 ${value}%` : guidance
                  }
                  onChange={(event) => move(event.target.valueAsNumber)}
                />
              </label>
              {aligned ? (
                <button type="button" onClick={() => setZoom(!zoom)}>
                  {zoom ? <ZoomOut size={17} /> : <ZoomIn size={17} />}
                  {zoom ? copy.restore : copy.enlarge}
                </button>
              ) : null}
            </div>
          </figure>
          <div className={styles.notes}>
            {failed ? (
              <p role="alert">{copy.failed}</p>
            ) : !aligned ? (
              <>
                <h2>{copy.align}</h2>
                <p>{copy.alignHint}</p>
                <p role="status">{guidance}</p>
                <button
                  className={styles.primary}
                  type="button"
                  disabled={!matched}
                  onClick={() => {
                    setStage('compare')
                    setValue(36)
                    slider.current?.focus()
                  }}
                >
                  {copy.confirm}
                </button>
              </>
            ) : solved ? (
              <>
                <h2>{recorded ? copy.recorded : copy.result}</h2>
                <p role="status">{copy.explanation}</p>
                <p>{copy.limit}</p>
                <button
                  type="button"
                  className={styles.primary}
                  onClick={onRecreate}
                >
                  {copy.recreate}
                  <ArrowRight aria-hidden="true" size={18} />
                </button>
              </>
            ) : (
              <>
                <h2>{copy.compare}</h2>
                <p>{copy.scale}</p>
                {stage === 'compare' ? (
                  <p role="status">{copy.reveal}</p>
                ) : (
                  <>
                    <fieldset>
                      <legend>{copy.question}</legend>
                      {choices.map((entry, index) => (
                        <label key={entry.label}>
                          <input
                            type="radio"
                            name={heading}
                            checked={choice === index}
                            onChange={() => {
                              setChoice(index)
                              setChecked(false)
                            }}
                          />
                          {entry.label}
                        </label>
                      ))}
                    </fieldset>
                    {checked && answer ? (
                      <p role="status">{answer.hint}</p>
                    ) : null}
                    <button
                      className={styles.primary}
                      type="button"
                      disabled={!answer}
                      onClick={() => {
                        setChecked(true)
                        if (answer?.correct) setValue(36)
                      }}
                    >
                      {copy.check}
                    </button>
                  </>
                )}
              </>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
