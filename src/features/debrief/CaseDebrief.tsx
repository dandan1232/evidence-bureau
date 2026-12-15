import { CheckCircle2, FileBadge2, LockKeyhole, Play } from 'lucide-react'
import { useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import { translate } from '../../cases/localization'
import type { CaseBundle } from '../../cases/loader'
import { useGameStore } from '../../state/game-store'
import { useGamePersistence } from '../../state/use-game-persistence'
import styles from './CaseDebrief.module.css'

type CaseDebriefProps = {
  bundle: CaseBundle
}

export function CaseDebrief({ bundle }: CaseDebriefProps) {
  const { caseDefinition, messages } = bundle
  const persistenceStatus = useGamePersistence(
    caseDefinition.id,
    caseDefinition.contentVersion,
  )
  const rating = useGameStore((state) => state.rating)
  const completedAt = useGameStore((state) => state.completedAt)
  const text = (key: string) => translate(messages, key)
  const saveWarning =
    persistenceStatus === 'error' || persistenceStatus === 'conflict' ? (
      <p className="save-warning" role="alert">
        {text(`ui.save-status.${persistenceStatus}`)}
      </p>
    ) : null

  if (!rating || !completedAt) {
    return (
      <main className={styles.unavailable}>
        <p>{text('ui.status.open')}</p>
        <h1>尚未形成可归档的结案报告</h1>
        <span>请先在推理板完成最终证据链并提交结案。</span>
        {saveWarning}
        <Link to={`/cases/${caseDefinition.id}/investigation`}>
          {text('ui.returnToInvestigation')}
        </Link>
      </main>
    )
  }

  const appendixUnlocked = rating.grade === 'S' || rating.grade === 'A'

  return (
    <main
      className={`${styles.debrief} document-surface`}
      data-grade={rating.grade}
    >
      <header className={styles.reportHeader}>
        <div>
          <p>{text('ui.bureauName')}</p>
          <span>{caseDefinition.metadata.caseNumber}</span>
        </div>
        <strong>
          <CheckCircle2 aria-hidden="true" size={16} />
          {text('ui.caseClosed')}
        </strong>
      </header>

      <article className={styles.report}>
        {saveWarning}
        <section className={styles.verdict}>
          <div>
            <p>{text('ui.debriefTitle')}</p>
            <h1>{text(caseDefinition.ending.titleKey)}</h1>
            <blockquote>{text(caseDefinition.ending.summaryKey)}</blockquote>
          </div>
          <div className={styles.grade} aria-label={`调查评级 ${rating.grade}`}>
            <span>{rating.grade}</span>
            <small>
              {rating.score} / {caseDefinition.rating.baseScore}
            </small>
          </div>
        </section>

        <section className={styles.metrics} aria-label={text('ui.ratingScore')}>
          <div>
            <span>{text('ui.clueCompleteness')}</span>
            <strong>
              {rating.discoveredClues} / {rating.totalClues}
            </strong>
          </div>
          <div>
            <span>{text('ui.hintsUsed')}</span>
            <strong>{rating.viewedHintLevels}</strong>
          </div>
          <div>
            <span>{text('ui.failedSubmissions')}</span>
            <strong>{rating.failedSubmissions}</strong>
          </div>
          <div>
            <span>{text('ui.elapsedTime')}</span>
            <strong>
              {rating.elapsedMinutes} {text('ui.minutes')}
            </strong>
          </div>
        </section>

        <section className={styles.reconstruction}>
          <div className={styles.sectionHeading}>
            <span>01</span>
            <h2>{text('ui.reconstruction')}</h2>
          </div>
          <div>
            {caseDefinition.ending.replay && <CaseReplay bundle={bundle} />}
            <ol>
              <li>{text('ui.reconstructionDesk')}</li>
              <li>{text('ui.reconstructionKey')}</li>
              <li>{text('ui.reconstructionCamera')}</li>
            </ol>
          </div>
          <p>{text(caseDefinition.ending.epilogueKey)}</p>
        </section>

        <section className={styles.appendix}>
          <div className={styles.sectionHeading}>
            <span>02</span>
            <h2>{text('ui.appendixTitle')}</h2>
          </div>
          {appendixUnlocked ? (
            <div className={styles.appendixContent}>
              <FileBadge2 aria-hidden="true" size={22} />
              <div>
                <strong>{text('ui.appendixUnlocked')}</strong>
                <p>{text(caseDefinition.ending.appendixKey)}</p>
              </div>
            </div>
          ) : (
            <div className={styles.appendixLocked}>
              <LockKeyhole aria-hidden="true" size={20} />
              <span>{text('ui.appendixLocked')}</span>
            </div>
          )}
        </section>

        <footer className={styles.reportFooter}>
          <span>
            {text('ui.caseClosed')} ·{' '}
            {new Date(completedAt).toLocaleString('zh-CN')}
          </span>
          <Link to={`/cases/${caseDefinition.id}/investigation`}>
            {text('ui.returnToInvestigation')}
          </Link>
        </footer>
      </article>
    </main>
  )
}

function CaseReplay({ bundle }: CaseDebriefProps) {
  const { caseDefinition, messages, locale } = bundle
  const replay = caseDefinition.ending.replay
  const text = (key: string) => translate(messages, key)
  const video = useRef<HTMLVideoElement>(null)
  const [failed, setFailed] = useState(false)
  const [needsPlay, setNeedsPlay] = useState(false)
  const [current, setCurrent] = useState<number>()

  if (!replay) return null
  if (failed) return <p role="status">{text('replay.failed')}</p>

  function jumpTo(start: number) {
    const player = video.current
    if (!player) return
    player.currentTime = start
    void player.play().catch((error: unknown) => {
      if (error instanceof DOMException && error.name === 'AbortError') return
      setNeedsPlay(true)
    })
  }

  return (
    <div className={styles.replay}>
      <video
        ref={video}
        aria-label={text('replay.title')}
        controls
        playsInline
        preload="none"
        poster={replay.posterUrl}
        src={replay.videoUrl}
        onError={() => setFailed(true)}
        onPlaying={() => setNeedsPlay(false)}
        onTimeUpdate={(event) => {
          const time = event.currentTarget.currentTime
          setCurrent(
            replay.chapters.filter(({ start }) => start <= time).length - 1,
          )
        }}
      >
        <track
          kind="captions"
          srcLang={locale}
          label={text('replay.captions')}
          src={replay.captionsUrl}
        />
      </video>
      <div role="group" aria-label={text('replay.chapters')}>
        {replay.chapters.map(({ start, titleKey }, index) => (
          <button
            key={titleKey}
            type="button"
            onClick={() => jumpTo(start)}
            aria-current={index === current ? 'true' : undefined}
          >
            <Play size={14} aria-hidden="true" />
            <span>
              {String(Math.floor(start / 60)).padStart(2, '0')}:
              {String(start % 60).padStart(2, '0')}
            </span>
            {text(titleKey)}
          </button>
        ))}
      </div>
      {needsPlay && <p role="status">{text('replay.paused')}</p>}
    </div>
  )
}
