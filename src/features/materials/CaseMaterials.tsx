import {
  ArrowDown,
  AudioLines,
  BookOpenText,
  Camera,
  Cctv,
  FileText,
  Film,
  Quote,
} from 'lucide-react'
import { useRef } from 'react'

import { translate } from '../../cases/localization'
import type { CaseBundle } from '../../cases/loader'
import { TimelineBoard } from '../timeline/TimelineBoard'
import styles from './CaseMaterials.module.css'

type CaseMaterialsProps = {
  bundle: CaseBundle
  focusTimeline: (target: HTMLElement) => void
  onOpenFilm: () => void
  onOpenFootage: () => void
  onOpenAudio: () => void
  onOpenPhoto: () => void
}

export function CaseMaterials({
  bundle,
  focusTimeline,
  onOpenFilm,
  onOpenFootage,
  onOpenAudio,
  onOpenPhoto,
}: CaseMaterialsProps) {
  const { caseDefinition, messages } = bundle
  const { timelinePuzzle } = caseDefinition
  const timelineRef = useRef<HTMLElement>(null)
  const text = (key: string) => translate(messages, key)

  function visitTimeline() {
    if (timelineRef.current) focusTimeline(timelineRef.current)
  }

  return (
    <section
      className={`${styles.materials} document-surface`}
      aria-labelledby="materials-title"
    >
      <header className={styles.heading}>
        <div className={styles.headingIcon} aria-hidden="true">
          <BookOpenText size={22} />
        </div>
        <div>
          <h1 id="materials-title">{text('ui.materialsTitle')}</h1>
          <span>{text('ui.materialsDescription')}</span>
        </div>
        <div className={styles.headerActions}>
          <strong>
            {String(
              caseDefinition.statements.length +
                caseDefinition.documents.length,
            ).padStart(2, '0')}{' '}
            份记录
          </strong>
          {timelinePuzzle ? (
            <button type="button" onClick={visitTimeline}>
              打开时间线推理板
              <ArrowDown size={16} aria-hidden="true" />
            </button>
          ) : null}
          {caseDefinition.filmComparison && (
            <button type="button" onClick={onOpenFilm}>
              {text('film.open')}
              <Film size={16} aria-hidden="true" />
            </button>
          )}
          {caseDefinition.corridorReview && (
            <button type="button" onClick={onOpenFootage}>
              {text('corridor.open')}
              <Cctv size={16} aria-hidden="true" />
            </button>
          )}
          {caseDefinition.id === 'vanished-tenant' && (
            <>
              <button type="button" onClick={onOpenAudio}>
                录音波形分析
                <AudioLines size={16} aria-hidden="true" />
              </button>
              <button type="button" onClick={onOpenPhoto}>
                照片机位反推
                <Camera size={16} aria-hidden="true" />
              </button>
            </>
          )}
        </div>
      </header>

      <div className={styles.ledger}>
        <section aria-labelledby="statements-title">
          <div className={styles.sectionHeading}>
            <div>
              <h2 id="statements-title">{text('ui.statementRecords')}</h2>
            </div>
          </div>
          <ol className={styles.statementList}>
            {caseDefinition.statements.map((statement, index) => (
              <li key={statement.id}>
                <div className={styles.recordMeta}>
                  <Quote aria-hidden="true" size={16} />
                  <span>{String(index + 1).padStart(2, '0')}</span>
                </div>
                <article>
                  <p>{text(statement.speakerKey)}</p>
                  <h3>{text(statement.titleKey)}</h3>
                  <blockquote>{text(statement.contentKey)}</blockquote>
                </article>
              </li>
            ))}
          </ol>
        </section>

        <section aria-labelledby="documents-title">
          <div className={styles.sectionHeading}>
            <div>
              <h2 id="documents-title">{text('ui.documentRecords')}</h2>
            </div>
          </div>
          <ol className={styles.documentList}>
            {caseDefinition.documents.map((document, index) => (
              <li key={document.id}>
                <div className={styles.documentNumber}>
                  <FileText aria-hidden="true" size={17} />
                  {String(index + 1).padStart(2, '0')}
                </div>
                <article>
                  <h3>{text(document.titleKey)}</h3>
                  <div>{text(document.contentKey)}</div>
                  <span>{text('ui.sourceRecordVerified')}</span>
                </article>
              </li>
            ))}
          </ol>
        </section>
      </div>
      {timelinePuzzle ? (
        <TimelineBoard
          key={caseDefinition.id}
          bundle={bundle}
          puzzle={timelinePuzzle}
          ref={timelineRef}
        />
      ) : null}
    </section>
  )
}
