import { ArrowDown, ArrowUp, CheckCircle2 } from 'lucide-react'
import { type Ref, useId, useLayoutEffect, useRef, useState } from 'react'

import { translate } from '../../cases/localization'
import type { CaseBundle } from '../../cases/loader'
import type { TimelinePuzzle } from '../../cases/schema'
import { useGameStore } from '../../state/game-store'
import styles from './TimelineBoard.module.css'

type TimelineBoardProps = {
  bundle: CaseBundle
  puzzle: TimelinePuzzle
  ref?: Ref<HTMLElement>
}

const feedback = {
  order: '顺序还需要调整。对照每条记录里的时间和先后描述。',
  evidence: '时间顺序正确。再读一遍记录，选出能直接支持这一判断的一条。',
  confirmed: '时间顺序和证据选择都正确。',
}

export function TimelineBoard({ bundle, puzzle, ref }: TimelineBoardProps) {
  const headingId = useId()
  const choiceName = useId()
  const instructionId = useId()
  const [items, setItems] = useState(puzzle.items)
  const [selectedId, setSelectedId] = useState<string>()
  const [validation, setValidation] = useState<keyof typeof feedback>()
  const [moveStatus, setMoveStatus] = useState('')
  const buttonAfterMove = useRef<HTMLButtonElement>(null)
  const recorded = useGameStore((state) =>
    state.discoveredClueIds.includes(puzzle.resultClueId),
  )
  const { caseDefinition, messages } = bundle
  const text = (key: string) => translate(messages, key)

  useLayoutEffect(() => {
    buttonAfterMove.current?.focus()
    buttonAfterMove.current = null
  }, [items])

  function moveItem(index: number, offset: -1 | 1, button: HTMLButtonElement) {
    const destination = index + offset
    const item = items[index]
    const other = items[destination]
    if (!item || !other) return

    const next = [...items]
    next[index] = other
    next[destination] = item
    buttonAfterMove.current = button
    setItems(next)
    setValidation(undefined)
    setMoveStatus(`${text(item.titleKey)}已移到第 ${destination + 1} 位。`)
  }

  function checkTimeline() {
    if (!items.every(({ position }, index) => position === index + 1)) {
      setValidation('order')
      return
    }
    if (selectedId !== puzzle.answerItemId) {
      setValidation('evidence')
      return
    }
    setValidation('confirmed')
    useGameStore.getState().discoverClue(puzzle.resultClueId)
  }

  function resetTimeline() {
    setItems(puzzle.items)
    setSelectedId(undefined)
    setValidation(undefined)
    setMoveStatus('已恢复卡片的初始顺序。')
  }

  return (
    <section
      className={styles.board}
      aria-labelledby={headingId}
      ref={ref}
      tabIndex={-1}
    >
      <header className={styles.heading}>
        <h2 id={headingId}>时间线推理板</h2>
        <p id={instructionId}>从早到晚排列四张记录，再回答下面的问题。</p>
      </header>

      <fieldset className={styles.records} aria-describedby={instructionId}>
        <legend>{text(puzzle.promptKey)}</legend>
        <ol className={styles.timeline} role="list">
          {items.map((item, index) => {
            const title = text(item.titleKey)
            const sourceTitleKey =
              item.sourceType === 'statement'
                ? caseDefinition.statements.find(
                    ({ id }) => id === item.sourceId,
                  )?.speakerKey
                : caseDefinition.documents.find(
                    ({ id }) => id === item.sourceId,
                  )?.titleKey
            const sourceType = item.sourceType === 'statement' ? '证词' : '文档'

            return (
              <li className={styles.record} key={item.id}>
                <span className={styles.position} aria-hidden="true">
                  {index + 1}
                </span>
                <div className={styles.details}>
                  <p className={styles.source}>
                    {sourceTitleKey
                      ? `${sourceType} · ${text(sourceTitleKey)}`
                      : sourceType}
                  </p>
                  <h3>{title}</h3>
                  <p className={styles.excerpt}>{text(item.excerptKey)}</p>
                </div>
                <div className={styles.controls}>
                  <div className={styles.reorder}>
                    <button
                      type="button"
                      aria-label={`将${title}提前一位`}
                      aria-disabled={index === 0}
                      onClick={(event) =>
                        moveItem(index, -1, event.currentTarget)
                      }
                    >
                      <ArrowUp size={16} aria-hidden="true" />
                      提前
                    </button>
                    <button
                      type="button"
                      aria-label={`将${title}推后一位`}
                      aria-disabled={index === items.length - 1}
                      onClick={(event) =>
                        moveItem(index, 1, event.currentTarget)
                      }
                    >
                      <ArrowDown size={16} aria-hidden="true" />
                      推后
                    </button>
                  </div>
                  <label className={styles.choice}>
                    <input
                      type="radio"
                      name={choiceName}
                      aria-label={`选择${title}`}
                      checked={selectedId === item.id}
                      onChange={() => {
                        setSelectedId(item.id)
                        setValidation(undefined)
                      }}
                    />
                    选择
                  </label>
                </div>
              </li>
            )
          })}
        </ol>
      </fieldset>

      <span className={styles.screenReaderOnly} role="status">
        {moveStatus}
      </span>
      <div className={styles.actions}>
        <button type="button" disabled={!selectedId} onClick={checkTimeline}>
          核对时间线
        </button>
        {recorded ? (
          <button type="button" onClick={resetTimeline}>
            重新排列
          </button>
        ) : null}
      </div>
      <p className={styles.feedback} role="status" data-state={validation}>
        {validation ? feedback[validation] : null}
      </p>
      {recorded ? (
        <div className={styles.result}>
          <CheckCircle2 size={20} aria-hidden="true" />
          <div>
            <strong>已记录推理结果</strong>
            <p>{text(puzzle.feedbackKey)}</p>
          </div>
        </div>
      ) : null}
    </section>
  )
}
