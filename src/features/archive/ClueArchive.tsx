import { Archive, ArrowLeft, FileCheck2 } from 'lucide-react'
import { useLayoutEffect, useRef } from 'react'

import { translate } from '../../cases/localization'
import type { CaseBundle } from '../../cases/loader'
import { investigationTools } from '../workbench/tool-definitions'
import styles from './ClueArchive.module.css'

type ClueArchiveProps = {
  bundle: CaseBundle
  discoveredClueIds: string[]
  focusClueId?: string
  focusRecord: (target: HTMLElement) => void
  onBackToEvidence: () => void
}

export function ClueArchive({
  bundle,
  discoveredClueIds,
  focusClueId,
  focusRecord,
  onBackToEvidence,
}: ClueArchiveProps) {
  const { caseDefinition, messages } = bundle
  const focusedHeading = useRef<HTMLHeadingElement>(null)
  const text = (key: string) => translate(messages, key)
  const archivableClues = caseDefinition.clues.filter(
    ({ kind }) => kind !== 'conclusion',
  )
  const discoveredClues = archivableClues.filter(({ id }) =>
    discoveredClueIds.includes(id),
  )
  const targetClueId = discoveredClues.find(({ id }) => id === focusClueId)?.id

  useLayoutEffect(() => {
    if (targetClueId && focusedHeading.current) {
      focusRecord(focusedHeading.current)
    }
  }, [focusRecord, targetClueId])

  return (
    <section
      className={`${styles.archive} document-surface`}
      aria-labelledby="archive-title"
    >
      <header className={styles.heading}>
        <div className={styles.headingIcon} aria-hidden="true">
          <Archive size={22} />
        </div>
        <div>
          <h1 id="archive-title">{text('ui.archiveTitle')}</h1>
          <span>{text('ui.archiveDescription')}</span>
        </div>
        <strong>
          {String(discoveredClues.length).padStart(2, '0')} /{' '}
          {String(archivableClues.length).padStart(2, '0')}
        </strong>
      </header>

      {discoveredClues.length === 0 ? (
        <div className={styles.emptyState}>
          <span aria-hidden="true">00</span>
          <h2>{text('ui.archiveEmptyTitle')}</h2>
          <p>{text('ui.archiveEmptyDescription')}</p>
          <button type="button" onClick={onBackToEvidence}>
            <ArrowLeft aria-hidden="true" size={17} />
            {text('ui.backToEvidence')}
          </button>
        </div>
      ) : (
        <ol className={styles.clueList}>
          {discoveredClues.map((clue, index) => {
            const evidence = caseDefinition.evidence.find(
              ({ id }) => id === clue.evidenceId,
            )
            const hotspot = evidence?.hotspots.find(
              ({ clueId }) => clueId === clue.id,
            )
            const discoveryTool = investigationTools.find(
              ({ id }) => id === hotspot?.requiredTool,
            )
            const isTimeline = clue.kind === 'timeline'
            const review = [
              caseDefinition.filmComparison,
              caseDefinition.corridorReview,
            ].find((entry) => entry?.resultClueId === clue.id)
            const sourceDocument = caseDefinition.documents.find(
              ({ id }) => id === review?.documentId,
            )
            const isExperiment = clue.kind === 'experiment'
            const isFocusTarget = clue.id === targetClueId
            return (
              <li key={clue.id}>
                <div className={styles.clueNumber}>
                  <span>{String(index + 1).padStart(2, '0')}</span>
                  <FileCheck2 aria-hidden="true" size={17} />
                </div>
                <article>
                  <p>
                    {text(
                      sourceDocument
                        ? 'film.record'
                        : isTimeline
                          ? 'ui.timelineRecord'
                          : isExperiment
                            ? 'ui.experimentRecord'
                            : 'ui.observationRecord',
                    )}
                  </p>
                  <h2
                    ref={isFocusTarget ? focusedHeading : undefined}
                    tabIndex={isFocusTarget ? -1 : undefined}
                  >
                    {text(clue.titleKey)}
                  </h2>
                  <span className={styles.source}>
                    {text(
                      isTimeline || sourceDocument
                        ? 'ui.sourceMaterials'
                        : 'ui.sourceEvidence',
                    )}{' '}
                    ·{' '}
                    {sourceDocument
                      ? text(sourceDocument.titleKey)
                      : isTimeline
                        ? text('ui.materialsTitle')
                        : evidence
                          ? text(evidence.titleKey)
                          : text('ui.unknownSource')}
                  </span>
                  <p className={styles.description}>
                    {text(clue.descriptionKey)}
                  </p>
                  <footer>
                    <span>
                      {text('ui.investigationMethod')} ·{' '}
                      {isTimeline
                        ? text('ui.timelineMethod')
                        : isExperiment || sourceDocument
                          ? text(clue.methodKey ?? 'ui.experimentMethod')
                          : (discoveryTool?.name ?? text('ui.unknownSource'))}
                    </span>
                    <span>{text('ui.recordVerified')}</span>
                  </footer>
                </article>
              </li>
            )
          })}
        </ol>
      )}
    </section>
  )
}
