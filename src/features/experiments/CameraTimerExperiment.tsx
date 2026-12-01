import { useEffect, useId, useRef, useState } from 'react'

import styles from './CameraTimerExperiment.module.css'

type CameraTimerExperimentProps = {
  unlocked: boolean
  recorded: boolean
  onRecord: () => void
}

const delays = [0, 5, 10] as const
type Delay = (typeof delays)[number]
type DelayedSetting = Exclude<Delay, 0>

type Trial =
  | { status: 'ready' | 'cancelled' }
  | { status: 'waiting'; remaining: number }
  | { status: 'triggered'; delay: Delay }

const copy = {
  title: '相机快门延时试验',
  locked: '尚未开放。先检查旧相机拨盘上的延时标记和机身内的计时弹簧。',
  introduction: '装回计时机构，分别试一次即时触发和延时触发。',
  install: '装回计时机构',
  reset: '复位计时机构',
  delay: '秒级试验档位',
  instantSetting: '0 秒（即时）',
  seconds: (seconds: number) => `${seconds} 秒`,
  press: '按下快门',
  cancel: '取消本次试验',
  shutterState: '快门状态',
  unprepared: '等待装回计时机构。',
  ready: '计时机构就绪，可以按下快门。',
  waiting: '已按下快门，等待触发。',
  instantTrigger: '快门已即时触发。',
  delayedTrigger: (seconds: DelayedSetting) =>
    `快门已在设定的 ${seconds} 秒后触发。`,
  cancelled: '本次试验已取消。',
  results: '对照记录',
  instantTrial: '即时试验',
  delayedTrial: '延时试验',
  instantResult: '按下即触发',
  delayedResult: (seconds: DelayedSetting) => `${seconds} 秒后触发`,
  pendingResult: '待完成',
  comparison: '按下快门和快门触发可以发生在不同时间。',
  incomplete: '两项试验都完成后，可以记录观察。',
  record: '记录试验观察',
  recorded: '观察已写入证据档案，可以继续试验。',
}

export function CameraTimerExperiment({
  unlocked,
  recorded,
  onRecord,
}: CameraTimerExperimentProps) {
  const titleId = useId()

  return (
    <section
      aria-labelledby={titleId}
      className={`${styles.experiment} document-surface`}
    >
      <header className={styles.heading}>
        <h1 id={titleId}>{copy.title}</h1>
        <p>{unlocked ? copy.introduction : copy.locked}</p>
      </header>

      {unlocked ? (
        <CameraTimerControls recorded={recorded} onRecord={onRecord} />
      ) : null}
    </section>
  )
}

function CameraTimerControls({
  recorded,
  onRecord,
}: Pick<CameraTimerExperimentProps, 'recorded' | 'onRecord'>) {
  const delayName = useId()
  const resultsTitleId = useId()
  const [installed, setInstalled] = useState(false)
  const [delay, setDelay] = useState<Delay>(0)
  const [trial, setTrial] = useState<Trial>({ status: 'ready' })
  const [instantDone, setInstantDone] = useState(false)
  const [delayedSetting, setDelayedSetting] = useState<DelayedSetting>()
  const timer = useRef<number | undefined>(undefined)
  const counting = trial.status === 'waiting'
  const compared = instantDone && delayedSetting !== undefined

  useEffect(() => () => window.clearTimeout(timer.current), [])

  const completeTrial = (setting: Delay) => {
    timer.current = undefined
    setTrial({ status: 'triggered', delay: setting })

    if (setting === 0) {
      setInstantDone(true)
    } else {
      setDelayedSetting(setting)
    }
  }

  const pressShutter = () => {
    if (!installed || timer.current !== undefined) return

    if (delay === 0) {
      completeTrial(delay)
      return
    }

    const deadline = window.performance.now() + delay * 1000
    const updateCountdown = () => {
      const remainingMs = deadline - window.performance.now()
      if (remainingMs <= 0) {
        completeTrial(delay)
        return
      }

      setTrial({ status: 'waiting', remaining: Math.ceil(remainingMs / 1000) })
      timer.current = window.setTimeout(
        updateCountdown,
        remainingMs % 1000 || 1000,
      )
    }

    setTrial({ status: 'waiting', remaining: delay })
    timer.current = window.setTimeout(updateCountdown, 1000)
  }

  const cancelTrial = () => {
    window.clearTimeout(timer.current)
    timer.current = undefined
    setTrial({ status: 'cancelled' })
  }

  let shutterStatus = installed ? copy.ready : copy.unprepared
  if (trial.status === 'waiting') shutterStatus = copy.waiting
  if (trial.status === 'cancelled') shutterStatus = copy.cancelled
  if (trial.status === 'triggered') {
    shutterStatus =
      trial.delay === 0 ? copy.instantTrigger : copy.delayedTrigger(trial.delay)
  }

  return (
    <div className={styles.ledger}>
      <div className={styles.controls}>
        <button
          className={styles.secondaryButton}
          type="button"
          disabled={counting}
          onClick={() => {
            setInstalled(true)
            setTrial({ status: 'ready' })
          }}
        >
          {installed ? copy.reset : copy.install}
        </button>

        <fieldset className={styles.dial} disabled={!installed || counting}>
          <legend>{copy.delay}</legend>
          <div className={styles.settings}>
            {delays.map((setting) => (
              <label key={setting}>
                <input
                  type="radio"
                  name={delayName}
                  checked={delay === setting}
                  onChange={() => setDelay(setting)}
                />
                <span>
                  {setting === 0 ? copy.instantSetting : copy.seconds(setting)}
                </span>
              </label>
            ))}
          </div>
        </fieldset>

        <button
          className={counting ? styles.secondaryButton : styles.primaryButton}
          type="button"
          disabled={!installed}
          onClick={counting ? cancelTrial : pressShutter}
        >
          {counting ? copy.cancel : copy.press}
        </button>

        <div className={styles.readout}>
          <p>{copy.shutterState}</p>
          <strong role="status">{shutterStatus}</strong>
          {trial.status === 'waiting' ? (
            <time dateTime={`PT${trial.remaining}S`}>
              {copy.seconds(trial.remaining)}
            </time>
          ) : null}
        </div>
      </div>

      <section aria-labelledby={resultsTitleId} className={styles.results}>
        <h2 id={resultsTitleId}>{copy.results}</h2>
        <dl className={styles.trials}>
          <div>
            <dt>{copy.instantTrial}</dt>
            <dd>{instantDone ? copy.instantResult : copy.pendingResult}</dd>
          </div>
          <div>
            <dt>{copy.delayedTrial}</dt>
            <dd>
              {delayedSetting
                ? copy.delayedResult(delayedSetting)
                : copy.pendingResult}
            </dd>
          </div>
        </dl>
        <p role="status">
          {recorded
            ? copy.recorded
            : compared
              ? copy.comparison
              : copy.incomplete}
        </p>
        {recorded ? null : (
          <button
            className={styles.primaryButton}
            type="button"
            disabled={!compared}
            onClick={onRecord}
          >
            {copy.record}
          </button>
        )}
      </section>
    </div>
  )
}
