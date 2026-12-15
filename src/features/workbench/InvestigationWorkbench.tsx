import {
  Archive,
  BookOpenText,
  Box,
  CheckCircle2,
  ChevronLeft,
  CircleHelp,
  DoorOpen,
  FileText,
  Lightbulb,
  Minus,
  Plus,
  RotateCcw,
  RotateCw,
  ScanLine,
  Timer,
  Wrench,
} from 'lucide-react'
import {
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
} from 'react'
import { Link, useLocation } from 'react-router-dom'

import { translate } from '../../cases/localization'
import type { CaseBundle } from '../../cases/loader'
import type { HotspotDefinition } from '../../cases/schema'
import { evaluateHotspot } from '../../engine/hotspots/evaluate-hotspot'
import { useGameStore } from '../../state/game-store'
import { useGamePersistence } from '../../state/use-game-persistence'
import { ClueArchive } from '../archive/ClueArchive'
import {
  AuthoringPanel,
  type AuthoringHotspot,
} from '../authoring/AuthoringPanel'
import { canEnableAuthoringMode } from '../authoring/authoring-gate'
import { DeductionBoard } from '../deduction-board/DeductionBoard'
import { CameraTeardown } from '../experiments/CameraTeardown'
import { CameraTimerExperiment } from '../experiments/CameraTimerExperiment'
import { FilmComparison } from '../film/FilmComparison'
import { CorridorReview } from '../footage/CorridorReview'
import { HintPanel } from '../hints/HintPanel'
import { CaseMaterials } from '../materials/CaseMaterials'
import { DeskReconstruction } from '../reconstruction/DeskReconstruction'
import {
  EvidenceViewport,
  type CameraObservation,
  type ViewCommand,
} from './EvidenceViewport'
import styles from './InvestigationWorkbench.module.css'
import { investigationTools } from './tool-definitions'

type InvestigationWorkbenchProps = {
  bundle: CaseBundle
}

const PhotoMatch = lazy(async () => ({
  default: (await import('../photo/PhotoMatch')).PhotoMatch,
}))
const AudioLab = lazy(async () => ({
  default: (await import('../audio-lab/AudioLab')).AudioLab,
}))
const FieldRoom = lazy(async () => ({
  default: (await import('../room/FieldRoom')).FieldRoom,
}))
const initialCommand: ViewCommand = { sequence: 0, type: 'reset' }
type WorkbenchSection =
  | 'evidence'
  | 'room'
  | 'archive'
  | 'materials'
  | 'deduction'
  | 'experiment'
  | 'teardown'
  | 'reconstruction'
  | 'film'
  | 'film-reconstruction'
  | 'footage'
  | 'audio'
  | 'photo'
  | 'hints'

export function InvestigationWorkbench({
  bundle,
}: InvestigationWorkbenchProps) {
  const { caseDefinition, messages } = bundle
  const location = useLocation()
  const authoringEnabled = canEnableAuthoringMode(
    import.meta.env.DEV,
    location.search,
  )
  const persistenceStatus = useGamePersistence(
    caseDefinition.id,
    caseDefinition.contentVersion,
  )
  const showSaveWarning =
    persistenceStatus === 'error' || persistenceStatus === 'conflict'
  const selectedTool = useGameStore((state) => state.selectedTool)
  const selectTool = useGameStore((state) => state.selectTool)
  const currentEvidenceId = useGameStore((state) => state.currentEvidenceId)
  const setCurrentEvidence = useGameStore((state) => state.setCurrentEvidence)
  const discoveredClueIds = useGameStore((state) => state.discoveredClueIds)
  const discoverClue = useGameStore((state) => state.discoverClue)
  const [command, setCommand] = useState<ViewCommand>(initialCommand)
  const [helpOpen, setHelpOpen] = useState(false)
  const [guided, setGuided] = useState(true)
  const [guidedHotspotId, setGuidedHotspotId] = useState<string>()
  const [recordedClueId, setRecordedClueId] = useState<string>()
  const [activeSection, setActiveSection] =
    useState<WorkbenchSection>('evidence')
  const [archiveFocusClueId, setArchiveFocusClueId] = useState<string>()
  const [cameraObservation, setCameraObservation] = useState<CameraObservation>(
    {
      cameraDistance: 0,
      viewAngleDeg: 180,
    },
  )
  const [isObserving, setIsObserving] = useState(false)
  const [dwellMs, setDwellMs] = useState(0)
  const observationStartedAt = useRef<number | null>(null)
  const topbarRef = useRef<HTMLElement>(null)
  const text = useCallback(
    (key: string) => translate(messages, key),
    [messages],
  )
  const focusWorkbenchTarget = useCallback((target: HTMLElement) => {
    const topbar = topbarRef.current
    const previousMargin = target.style.scrollMarginBlockStart

    if (topbar && getComputedStyle(topbar).position === 'sticky') {
      target.style.scrollMarginBlockStart = `${topbar.offsetHeight + 8}px`
    }

    target.scrollIntoView({ block: 'start', behavior: 'instant' })
    target.style.scrollMarginBlockStart = previousMargin
    target.focus({ preventScroll: true })
  }, [])

  const currentEvidence = useMemo(
    () =>
      caseDefinition.evidence.find(({ id }) => id === currentEvidenceId) ??
      caseDefinition.evidence[0],
    [caseDefinition.evidence, currentEvidenceId],
  )

  const activeTool =
    investigationTools.find(({ id }) => id === selectedTool) ??
    investigationTools[0]
  const usesStaticModel = currentEvidence?.representation === 'glb'
  const discoveredSet = useMemo(
    () => new Set(discoveredClueIds),
    [discoveredClueIds],
  )
  const cameraExperiment = caseDefinition.cameraTimerExperiment
  const reconstruction = caseDefinition.deskReconstruction
  const film = caseDefinition.filmComparison
  const footage = caseDefinition.corridorReview
  const viewingFilm =
    activeSection === 'film' || activeSection === 'film-reconstruction'
  const activeExperiment =
    activeSection === 'experiment'
      ? cameraExperiment
      : activeSection === 'reconstruction'
        ? reconstruction
        : undefined
  const experimentUnlocked =
    activeExperiment?.requiredClueIds.every((id) => discoveredSet.has(id)) ??
    false
  const materialResults: Partial<Record<WorkbenchSection, string | undefined>> =
    {
      film: film?.resultClueId,
      'film-reconstruction': film?.resultClueId,
      footage: footage?.resultClueId,
      audio: 'sound-reconstruction',
      photo: 'photo-station',
    }
  const resultClueId =
    materialResults[activeSection] ?? activeExperiment?.resultClueId
  const focusExperiment = useCallback(
    (element: HTMLDivElement | null) => {
      if (element) focusWorkbenchTarget(element)
    },
    [focusWorkbenchTarget],
  )
  const guidedHotspot = guided
    ? currentEvidence?.hotspots.find(
        ({ id, clueId }) =>
          id === guidedHotspotId && !discoveredSet.has(clueId),
      )
    : undefined
  const activeHotspot =
    guidedHotspot ??
    currentEvidence?.hotspots.find(
      ({ clueId, requiredTool }) =>
        requiredTool === selectedTool && !discoveredSet.has(clueId),
    )
  const authoringHotspotDefinition =
    activeHotspot ?? currentEvidence?.hotspots[0]
  const [authoringOverrides, setAuthoringOverrides] = useState<
    Record<string, AuthoringHotspot>
  >({})
  const authoringHotspot = authoringHotspotDefinition
    ? (authoringOverrides[authoringHotspotDefinition.id] ??
      (authoringHotspotDefinition.shape.type === 'sphere'
        ? {
            center: [...authoringHotspotDefinition.shape.center],
            radius: authoringHotspotDefinition.shape.radius,
          }
        : { center: [0, 0, 0], radius: 0.2 }))
    : { center: [0, 0, 0] as [number, number, number], radius: 0.2 }
  const currentEvidenceClueIds = useMemo(
    () => new Set(currentEvidence?.hotspots.map(({ clueId }) => clueId) ?? []),
    [currentEvidence],
  )
  const currentDiscoveredClues = discoveredClueIds
    .filter((clueId) => currentEvidenceClueIds.has(clueId))
    .map((clueId) => caseDefinition.clues.find(({ id }) => id === clueId))
    .filter((clue) => clue !== undefined)
  const latestDiscoveredClue = currentDiscoveredClues.at(-1)
  const totalEvidenceClues = currentEvidence?.hotspots.length ?? 0
  const keyClueIds = new Set(
    caseDefinition.deductions.flatMap(({ requiredNodes }) => requiredNodes),
  )
  const keyHotspots =
    currentEvidence?.hotspots.filter(({ clueId }) => keyClueIds.has(clueId)) ??
    []
  const nextKeyHotspot = keyHotspots.find(
    ({ clueId }) => !discoveredSet.has(clueId),
  )
  const nextEvidence = caseDefinition.evidence.find(
    ({ id, hotspots }) =>
      id !== currentEvidence?.id &&
      hotspots.some(
        ({ clueId }) => keyClueIds.has(clueId) && !discoveredSet.has(clueId),
      ),
  )
  const recordedClue = caseDefinition.clues.find(
    ({ id }) => id === recordedClueId,
  )
  const clueTitle = (clueId: string) => {
    const clue = caseDefinition.clues.find(({ id }) => id === clueId)
    return clue ? text(clue.titleKey) : clueId
  }
  const recordClue = useCallback(
    (clueId: string) => {
      discoverClue(clueId)
      setRecordedClueId(clueId)
    },
    [discoverClue],
  )
  const hotspotEvaluation = activeHotspot
    ? evaluateHotspot(activeHotspot, {
        selectedTool,
        ...cameraObservation,
        dwellMs,
        discoveredClueIds: discoveredSet,
      })
    : null
  const hotspotAligned =
    hotspotEvaluation?.status === 'discovered' ||
    (hotspotEvaluation?.status === 'pending' &&
      hotspotEvaluation.reason === 'insufficient-dwell')
  const autoObserving =
    !guided &&
    activeSection === 'evidence' &&
    Boolean(
      activeHotspot &&
      (cameraObservation.targetedHotspotId === activeHotspot.id ||
        (activeHotspot.measurement &&
          cameraObservation.measuredDimensions?.width !== undefined &&
          cameraObservation.measuredDimensions.depth !== undefined)),
    )
  const hotspotFeedbackKey = (() => {
    if (hotspotAligned) return 'ui.hotspotSignal'
    if (hotspotEvaluation?.status !== 'pending') return 'ui.hotspotBlocked'
    if (hotspotEvaluation.reason === 'too-close') return 'ui.hotspotTooClose'
    if (hotspotEvaluation.reason === 'too-far') return 'ui.hotspotTooFar'
    if (hotspotEvaluation.reason === 'wrong-angle')
      return 'ui.hotspotWrongAngle'
    if (hotspotEvaluation.reason === 'wrong-region')
      return 'ui.hotspotInspectSurface'
    if (hotspotEvaluation.reason === 'measurement-required')
      return 'ui.hotspotMeasureDimensions'
    if (hotspotEvaluation.reason === 'missing-prerequisite') {
      return 'ui.hotspotMissingPrerequisite'
    }
    return 'ui.hotspotBlocked'
  })()

  const issueCommand = (type: ViewCommand['type']) => {
    setCommand((previous) => ({ sequence: previous.sequence + 1, type }))
  }

  const changeTool = useCallback(
    (toolId: (typeof investigationTools)[number]['id']) => {
      observationStartedAt.current = null
      setIsObserving(false)
      setDwellMs(0)
      setGuidedHotspotId(undefined)
      selectTool(toolId)
    },
    [selectTool],
  )

  const inspectClue = (
    hotspot: HotspotDefinition,
    evidenceId = currentEvidence?.id,
  ) => {
    if (!evidenceId) return
    setActiveSection('evidence')
    setCurrentEvidence(evidenceId)
    changeTool(hotspot.requiredTool)
    setGuidedHotspotId(hotspot.id)
    setRecordedClueId(undefined)
    setCommand((previous) => ({
      sequence: previous.sequence + 1,
      type: 'focus-clue',
      hotspot,
    }))
  }

  const findClue = (clueId: string) => {
    const evidence = caseDefinition.evidence.find(({ hotspots }) =>
      hotspots.some((hotspot) => hotspot.clueId === clueId),
    )
    const hotspot = evidence?.hotspots.find(
      (hotspot) => hotspot.clueId === clueId,
    )
    if (evidence && hotspot) inspectClue(hotspot, evidence.id)
  }

  const continueInvestigation = () => {
    if (nextKeyHotspot) {
      inspectClue(nextKeyHotspot)
    } else if (nextEvidence) {
      const hotspot = nextEvidence.hotspots.find(
        ({ clueId }) => keyClueIds.has(clueId) && !discoveredSet.has(clueId),
      )
      if (hotspot) inspectClue(hotspot, nextEvidence.id)
    } else {
      setRecordedClueId(undefined)
      setActiveSection('deduction')
    }
  }

  const recordGuidedClue = () => {
    if (
      !guidedHotspot ||
      selectedTool !== guidedHotspot.requiredTool ||
      !guidedHotspot.prerequisites.every((id) => discoveredSet.has(id))
    )
      return
    recordClue(guidedHotspot.clueId)
    setGuidedHotspotId(undefined)
  }

  useEffect(() => {
    if (activeSection !== 'evidence') return
    const handleShortcut = (event: KeyboardEvent) => {
      if (event.altKey || event.ctrlKey || event.metaKey) return
      const tool = investigationTools.find(
        ({ shortcut }) => shortcut === event.key,
      )
      if (tool) changeTool(tool.id)
    }

    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [activeSection, changeTool])

  useEffect(() => {
    if (guided || (!isObserving && !autoObserving) || !activeHotspot) {
      observationStartedAt.current = null
      return
    }

    const startedAt = observationStartedAt.current ?? performance.now()
    observationStartedAt.current = startedAt
    const interval = window.setInterval(() => {
      const nextDwellMs = Math.round(performance.now() - startedAt)
      setDwellMs(nextDwellMs)
      const result = evaluateHotspot(activeHotspot, {
        selectedTool,
        ...cameraObservation,
        dwellMs: nextDwellMs,
        discoveredClueIds: discoveredSet,
      })
      if (result.status === 'discovered') {
        recordClue(activeHotspot.clueId)
        observationStartedAt.current = null
        setIsObserving(false)
        setDwellMs(0)
        window.clearInterval(interval)
      } else if (result.reason !== 'insufficient-dwell') {
        observationStartedAt.current = null
        setDwellMs(0)
        setIsObserving(false)
        window.clearInterval(interval)
      }
    }, 80)

    return () => window.clearInterval(interval)
  }, [
    activeHotspot,
    autoObserving,
    cameraObservation,
    discoveredSet,
    recordClue,
    guided,
    isObserving,
    selectedTool,
  ])

  const beginObservation = () => {
    if (guided || !hotspotAligned) return
    if (activeHotspot && currentEvidence?.representation === 'procedural') {
      setCommand((previous) => ({
        sequence: previous.sequence + 1,
        type: 'focus-clue',
        hotspot: activeHotspot,
      }))
    }
    observationStartedAt.current = performance.now()
    setDwellMs(0)
    setIsObserving(true)
  }

  const endObservation = () => {
    observationStartedAt.current = null
    setIsObserving(false)
    setDwellMs(0)
  }

  const updateCameraObservation = useCallback(
    (nextObservation: CameraObservation) => {
      setCameraObservation((previous) =>
        previous.cameraDistance === nextObservation.cameraDistance &&
        previous.viewAngleDeg === nextObservation.viewAngleDeg &&
        previous.targetedHotspotId === nextObservation.targetedHotspotId &&
        previous.measuredDimensions?.width ===
          nextObservation.measuredDimensions?.width &&
        previous.measuredDimensions?.depth ===
          nextObservation.measuredDimensions?.depth
          ? previous
          : nextObservation,
      )
    },
    [],
  )

  if (!currentEvidence || !activeTool) {
    return <p>案件物证数据不完整。</p>
  }

  return (
    <main
      className={styles.workbench}
      data-save-warning={showSaveWarning || undefined}
    >
      <header className={styles.topbar} ref={topbarRef}>
        <Link
          className={styles.backLink}
          to={`/cases/${caseDefinition.id}`}
          aria-label="返回案件简报"
        >
          <ChevronLeft aria-hidden="true" size={18} />
          <span>{caseDefinition.metadata.caseNumber}</span>
        </Link>

        <div className={styles.caseIdentity}>
          <span>{text('ui.workbench')}</span>
          <strong>{text(caseDefinition.metadata.titleKey)}</strong>
        </div>

        <nav className={styles.sectionNav} aria-label="调查分区">
          <button
            className={
              activeSection === 'evidence' ? styles.activeSection : undefined
            }
            type="button"
            aria-pressed={activeSection === 'evidence'}
            onClick={() => setActiveSection('evidence')}
          >
            <ScanLine aria-hidden="true" size={17} />
            <span>{text('ui.navEvidence')}</span>
          </button>
          {caseDefinition.id === 'vanished-tenant' && (
            <button
              className={
                activeSection === 'room' ? styles.activeSection : undefined
              }
              type="button"
              aria-pressed={activeSection === 'room'}
              onClick={() => setActiveSection('room')}
            >
              <DoorOpen size={17} aria-hidden="true" />
              <span>现场</span>
            </button>
          )}
          <button
            className={
              activeSection === 'archive' ? styles.activeSection : undefined
            }
            type="button"
            aria-pressed={activeSection === 'archive'}
            onClick={() => {
              setArchiveFocusClueId(undefined)
              setActiveSection('archive')
            }}
          >
            <Archive aria-hidden="true" size={17} />
            <span>{text('ui.navArchive')}</span>
          </button>
          <button
            className={
              activeSection === 'materials' ? styles.activeSection : undefined
            }
            type="button"
            aria-pressed={activeSection === 'materials'}
            onClick={() => setActiveSection('materials')}
          >
            <BookOpenText aria-hidden="true" size={17} />
            <span>{text('ui.navMaterials')}</span>
          </button>
          <button
            className={
              activeSection === 'deduction' ? styles.activeSection : undefined
            }
            disabled={discoveredClueIds.length === 0}
            type="button"
            aria-pressed={activeSection === 'deduction'}
            title={
              discoveredClueIds.length === 0 ? '发现线索后开放' : undefined
            }
            onClick={() => setActiveSection('deduction')}
          >
            <FileText aria-hidden="true" size={17} />
            <span>{text('ui.navDeduction')}</span>
          </button>
          <button
            className={
              activeSection === 'hints' ? styles.activeSection : undefined
            }
            type="button"
            aria-pressed={activeSection === 'hints'}
            onClick={() => setActiveSection('hints')}
          >
            <Lightbulb aria-hidden="true" size={17} />
            <span>{text('ui.navHints')}</span>
          </button>
        </nav>

        <button
          className={styles.helpButton}
          type="button"
          aria-expanded={helpOpen}
          onClick={() => setHelpOpen((value) => !value)}
        >
          <CircleHelp aria-hidden="true" size={17} />
          {text('ui.controls')}
        </button>
        {showSaveWarning ? (
          <p className="save-warning" role="alert">
            {text(`ui.save-status.${persistenceStatus}`)}
          </p>
        ) : null}
      </header>

      {helpOpen ? (
        <aside className={styles.helpPanel} aria-live="polite">
          <strong>{text('ui.controlsTitle')}</strong>
          <p>{text('ui.controlsDescription')}</p>
          <span>{text('ui.controlsKeyboard')}</span>
        </aside>
      ) : null}

      {authoringEnabled && authoringHotspotDefinition ? (
        <AuthoringPanel
          clueId={authoringHotspotDefinition.clueId}
          hotspot={authoringHotspot}
          hotspotId={authoringHotspotDefinition.id}
          observation={cameraObservation}
          onChange={(nextHotspot) =>
            setAuthoringOverrides((previous) => ({
              ...previous,
              [authoringHotspotDefinition.id]: nextHotspot,
            }))
          }
        />
      ) : null}

      {activeSection === 'room' && (
        <div
          className={styles.archiveWorkspace}
          ref={focusExperiment}
          tabIndex={-1}
        >
          <Suspense fallback={<p>正在载入现场…</p>}>
            <FieldRoom
              unlocked={discoveredSet.has('room-key-trial')}
              surveyed={discoveredSet.has('tunnel-survey')}
              onSurvey={() => discoverClue('tunnel-survey')}
              onUnlock={() => discoverClue('room-key-trial')}
              inspect={(id) => {
                endObservation()
                setGuidedHotspotId(undefined)
                setRecordedClueId(undefined)
                setCurrentEvidence(id)
                issueCommand('reset')
                setActiveSection('evidence')
              }}
            />
          </Suspense>
        </div>
      )}
      <div className={styles.workspace} hidden={activeSection !== 'evidence'}>
        <section className={styles.viewer} aria-labelledby="evidence-title">
          <div className={styles.viewerHeader}>
            <div>
              <p>
                {text('ui.evidenceItem')} /{' '}
                {String(
                  caseDefinition.evidence.findIndex(
                    ({ id }) => id === currentEvidence.id,
                  ) + 1,
                ).padStart(2, '0')}
              </p>
              <h1 id="evidence-title">{text(currentEvidence.titleKey)}</h1>
            </div>
            <span className={styles.proxyBadge}>
              {text(
                usesStaticModel ||
                  currentEvidence.representation === 'procedural'
                  ? 'ui.staticGeometry'
                  : 'ui.proxyGeometry',
              )}
            </span>
          </div>

          <div className={styles.canvasFrame}>
            <EvidenceViewport
              key={currentEvidence.id}
              evidence={currentEvidence}
              hotspot={activeHotspot}
              selectedTool={selectedTool}
              command={command}
              onObservationChange={updateCameraObservation}
              authoringHotspot={
                authoringEnabled && authoringHotspotDefinition
                  ? authoringHotspot
                  : undefined
              }
              guidedHotspot={guidedHotspot}
              onGuidedRecord={recordGuidedClue}
            />
            {activeHotspot && !guided ? (
              <button
                className={`${styles.hotspotSignal} ${usesStaticModel ? styles.surfaceSignal : ''} ${hotspotAligned ? styles.hotspotAligned : ''}`}
                disabled={!hotspotAligned}
                type="button"
                aria-label={text(hotspotFeedbackKey)}
                style={
                  {
                    '--dwell-progress': `${Math.min(100, (dwellMs / (activeHotspot?.dwellMs ?? 1)) * 100)}%`,
                  } as CSSProperties
                }
                onBlur={endObservation}
                onFocus={beginObservation}
                onMouseEnter={beginObservation}
                onMouseLeave={endObservation}
              >
                <span aria-hidden="true" />
                <small>{text(hotspotFeedbackKey)}</small>
              </button>
            ) : null}
            {recordedClue ? (
              <div className={styles.discoveryNotice} role="status">
                <CheckCircle2 aria-hidden="true" size={22} />
                <div>
                  <span>线索已记录</span>
                  <strong>{text(recordedClue.titleKey)}</strong>
                </div>
                {guided ? (
                  <button type="button" onClick={continueInvestigation}>
                    {nextKeyHotspot || nextEvidence ? '继续下一步' : '开始推理'}
                  </button>
                ) : null}
              </div>
            ) : null}
            <div className={styles.scanReadout} aria-hidden="true">
              <span>{text('ui.viewerLive')}</span>
              <span>{text('ui.viewerRotate')}</span>
            </div>
          </div>

          <div className={styles.viewControls} aria-label="物证视角控制">
            {usesStaticModel ? (
              <button type="button" onClick={() => issueCommand('inspect')}>
                {text('ui.inspectCenter')}
              </button>
            ) : null}
            <button type="button" onClick={() => issueCommand('rotate-left')}>
              <RotateCcw aria-hidden="true" size={17} />
              {text('ui.rotateLeft')}
            </button>
            <button type="button" onClick={() => issueCommand('rotate-right')}>
              <RotateCw aria-hidden="true" size={17} />
              {text('ui.rotateRight')}
            </button>
            <button type="button" onClick={() => issueCommand('zoom-in')}>
              <Plus aria-hidden="true" size={17} />
              {text('ui.zoomIn')}
            </button>
            <button type="button" onClick={() => issueCommand('zoom-out')}>
              <Minus aria-hidden="true" size={17} />
              {text('ui.zoomOut')}
            </button>
            <button type="button" onClick={() => issueCommand('reset')}>
              <RotateCcw aria-hidden="true" size={17} />
              {text('ui.resetView')}
            </button>
          </div>
        </section>

        <aside
          className={styles.evidenceRail}
          aria-labelledby="evidence-list-title"
        >
          <div className={styles.railHeading}>
            <span>{text('ui.evidenceManifest')}</span>
            <strong id="evidence-list-title">
              {String(
                caseDefinition.evidence.findIndex(
                  ({ id }) => id === currentEvidence.id,
                ) + 1,
              ).padStart(2, '0')}{' '}
              / {String(caseDefinition.evidence.length).padStart(2, '0')}
            </strong>
          </div>

          <ol className={styles.evidenceItems}>
            {caseDefinition.evidence.map((evidence, index) => {
              const active = evidence.id === currentEvidence.id
              return (
                <li key={evidence.id}>
                  <button
                    className={active ? styles.activeEvidence : undefined}
                    type="button"
                    onClick={() => {
                      endObservation()
                      setGuidedHotspotId(undefined)
                      setRecordedClueId(undefined)
                      setCurrentEvidence(evidence.id)
                      issueCommand('reset')
                    }}
                  >
                    <span className={styles.itemNumber}>
                      {String(index + 1).padStart(2, '0')}
                    </span>
                    <span>
                      <strong>{text(evidence.titleKey)}</strong>
                      <small>
                        {text(
                          evidence.representation === 'glb' ||
                            evidence.representation === 'procedural'
                            ? 'ui.staticReadyForScan'
                            : 'ui.readyForScan',
                        )}
                      </small>
                    </span>
                  </button>
                </li>
              )
            })}
          </ol>

          <section className={styles.guidePanel} aria-label="调查引导">
            <label className={styles.guideSwitch}>
              <input
                type="checkbox"
                checked={guided}
                onChange={(event) => {
                  endObservation()
                  setGuidedHotspotId(undefined)
                  setGuided(event.target.checked)
                }}
              />
              轻松调查
            </label>
            {guided ? (
              <>
                <p>
                  关键线索{' '}
                  {
                    keyHotspots.filter(({ clueId }) =>
                      discoveredSet.has(clueId),
                    ).length
                  }{' '}
                  / {keyHotspots.length}
                </p>
                <strong>
                  {nextKeyHotspot
                    ? clueTitle(nextKeyHotspot.clueId)
                    : '这件物证的关键线索已齐'}
                </strong>
                <p>
                  {guidedHotspot
                    ? '工具和视角已准备好。点击物证上的“记录线索”。'
                    : nextKeyHotspot
                      ? '点击下方按钮，自动选好工具并带你找到位置。'
                      : '其他痕迹可以稍后再查，先继续推进案件。'}
                </p>
                <button type="button" onClick={continueInvestigation}>
                  {nextKeyHotspot
                    ? guidedHotspot
                      ? '重新定位'
                      : '定位并检查'
                    : nextEvidence
                      ? `继续检查${text(nextEvidence.titleKey)}`
                      : '线索已齐，开始推理'}
                </button>
              </>
            ) : (
              <p>自由旋转、切换工具，在可疑表面保持观察以记录线索。</p>
            )}
          </section>

          {reconstruction?.evidenceId === currentEvidence.id ? (
            <button
              className={styles.experimentEntry}
              type="button"
              onClick={() => setActiveSection('reconstruction')}
            >
              <Box size={18} aria-hidden="true" />
              {text('ui.openReconstruction')}
            </button>
          ) : null}

          {cameraExperiment?.evidenceId === currentEvidence.id ? (
            <div className={styles.cameraEntries}>
              <button
                className={styles.experimentEntry}
                type="button"
                onClick={() => setActiveSection('teardown')}
              >
                <Wrench size={16} aria-hidden="true" />
                拆解旧相机
              </button>
              <button
                className={styles.experimentEntry}
                type="button"
                onClick={() => setActiveSection('experiment')}
              >
                <Timer size={18} aria-hidden="true" />
                {text('ui.openCameraExperiment')}
              </button>
            </div>
          ) : null}

          <section
            className={styles.toolInfo}
            aria-live="polite"
            hidden={guided}
          >
            <p>{text('ui.activeTool')}</p>
            <h2>{activeTool.name}</h2>
            <span>{activeTool.description}</span>
          </section>

          <section className={styles.findings}>
            <div>
              <span>{text('ui.findings')}</span>
              <strong>
                {currentDiscoveredClues.length} / {totalEvidenceClues}
              </strong>
            </div>
            {latestDiscoveredClue ? (
              <div className={styles.recordedClue} role="status">
                <span>{text('ui.clueRecorded')}</span>
                <strong>{text(latestDiscoveredClue.titleKey)}</strong>
                <p hidden={guided}>
                  {text(latestDiscoveredClue.descriptionKey)}
                </p>
              </div>
            ) : (
              <p>{text('ui.noFindings')}</p>
            )}
          </section>
        </aside>
      </div>

      <div
        className={styles.archiveWorkspace}
        hidden={activeSection !== 'archive'}
      >
        <ClueArchive
          bundle={bundle}
          discoveredClueIds={discoveredClueIds}
          focusClueId={
            activeSection === 'archive' ? archiveFocusClueId : undefined
          }
          focusRecord={focusWorkbenchTarget}
          onBackToEvidence={() => setActiveSection('evidence')}
        />
      </div>

      <div
        className={styles.archiveWorkspace}
        hidden={activeSection !== 'deduction'}
      >
        <DeductionBoard bundle={bundle} guided={guided} onFindClue={findClue} />
      </div>

      <div
        className={styles.archiveWorkspace}
        hidden={activeSection !== 'materials'}
      >
        <CaseMaterials
          bundle={bundle}
          focusTimeline={focusWorkbenchTarget}
          onOpenFilm={() => setActiveSection('film')}
          onOpenFootage={() => setActiveSection('footage')}
          onOpenAudio={() => setActiveSection('audio')}
          onOpenPhoto={() => setActiveSection('photo')}
        />
      </div>

      {activeSection === 'photo' && (
        <div
          className={styles.archiveWorkspace}
          ref={focusExperiment}
          tabIndex={-1}
        >
          <Suspense fallback={<p>正在载入勘验照…</p>}>
            <PhotoMatch
              recorded={discoveredSet.has('photo-station')}
              onRecord={() => discoverClue('photo-station')}
            />
          </Suspense>
        </div>
      )}
      {activeSection === 'audio' && (
        <div
          className={styles.archiveWorkspace}
          ref={focusExperiment}
          tabIndex={-1}
        >
          <Suspense fallback={<p>正在读取模拟录音…</p>}>
            <AudioLab
              recorded={discoveredSet.has('sound-reconstruction')}
              onRecord={() => discoverClue('sound-reconstruction')}
            />
          </Suspense>
        </div>
      )}

      {activeSection === 'footage' && footage && (
        <div
          className={styles.archiveWorkspace}
          ref={focusExperiment}
          tabIndex={-1}
        >
          <CorridorReview
            footage={footage}
            recorded={discoveredSet.has(footage.resultClueId)}
            onRecord={() => discoverClue(footage.resultClueId)}
          />
        </div>
      )}

      {viewingFilm && film && (
        <div
          className={styles.archiveWorkspace}
          hidden={activeSection !== 'film'}
          ref={activeSection === 'film' ? focusExperiment : undefined}
          tabIndex={-1}
        >
          <FilmComparison
            recorded={discoveredSet.has(film.resultClueId)}
            onRecreate={() => setActiveSection('film-reconstruction')}
          />
        </div>
      )}

      {activeSection === 'film-reconstruction' && film && (
        <div
          className={styles.archiveWorkspace}
          ref={focusExperiment}
          tabIndex={-1}
        >
          <DeskReconstruction
            text={text}
            film
            unlocked
            recorded={discoveredSet.has(film.resultClueId)}
            onRecord={() => discoverClue(film.resultClueId)}
          />
        </div>
      )}

      {activeSection === 'teardown' && cameraExperiment && (
        <div
          className={styles.archiveWorkspace}
          ref={focusExperiment}
          tabIndex={-1}
        >
          <CameraTeardown onExperiment={() => setActiveSection('experiment')} />
        </div>
      )}

      {activeExperiment ? (
        <div
          className={styles.archiveWorkspace}
          ref={focusExperiment}
          tabIndex={-1}
        >
          {activeSection === 'reconstruction' ? (
            <DeskReconstruction
              text={text}
              unlocked={experimentUnlocked}
              recorded={discoveredSet.has(activeExperiment.resultClueId)}
              onRecord={() => discoverClue(activeExperiment.resultClueId)}
            />
          ) : (
            <CameraTimerExperiment
              unlocked={experimentUnlocked}
              recorded={discoveredSet.has(activeExperiment.resultClueId)}
              onRecord={() => {
                if (experimentUnlocked)
                  discoverClue(activeExperiment.resultClueId)
              }}
            />
          )}
        </div>
      ) : null}

      <div
        className={styles.archiveWorkspace}
        hidden={activeSection !== 'hints'}
      >
        <HintPanel bundle={bundle} />
      </div>

      <footer className={styles.toolDock} hidden={activeSection !== 'evidence'}>
        <div className={styles.dockLabel}>
          <span>{text('ui.investigationTools')}</span>
          <small>{text('ui.shortcuts')}</small>
        </div>
        <div className={styles.tools} role="toolbar" aria-label="调查工具">
          {investigationTools.map(({ id, shortcut, name, Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={selectedTool === id}
              className={selectedTool === id ? styles.activeTool : undefined}
              onClick={() => changeTool(id)}
            >
              <Icon aria-hidden="true" size={18} />
              <span>{name}</span>
              <kbd>{shortcut}</kbd>
            </button>
          ))}
        </div>
        {showSaveWarning ? null : (
          <span className={styles.sessionState} aria-live="polite">
            {text(`ui.save-status.${persistenceStatus}`)}
          </span>
        )}
      </footer>
      <footer
        className={styles.archiveDock}
        hidden={activeSection === 'evidence'}
      >
        <span>
          {text(
            activeSection === 'deduction'
              ? 'ui.deductionLocalOnly'
              : activeSection === 'hints'
                ? 'ui.hintsLocalOnly'
                : activeSection === 'materials'
                  ? 'ui.materialsReadonly'
                  : 'ui.archiveLocalOnly',
          )}
        </span>
        {resultClueId && discoveredSet.has(resultClueId) ? (
          <button
            type="button"
            onClick={() => {
              setArchiveFocusClueId(resultClueId)
              setActiveSection('archive')
            }}
          >
            <Archive aria-hidden="true" size={16} />
            {text(
              viewingFilm
                ? 'film.view'
                : activeSection === 'footage'
                  ? 'corridor.view'
                  : 'ui.viewExperimentInArchive',
            )}
          </button>
        ) : null}
        {activeSection === 'film-reconstruction' ? (
          <button type="button" onClick={() => setActiveSection('film')}>
            {text('film.back')}
          </button>
        ) : materialResults[activeSection] ? (
          <button type="button" onClick={() => setActiveSection('materials')}>
            <BookOpenText aria-hidden="true" size={16} />
            {text('ui.navMaterials')}
          </button>
        ) : (
          <button type="button" onClick={() => setActiveSection('evidence')}>
            <ScanLine aria-hidden="true" size={16} />
            {text('ui.continueExamining')}
          </button>
        )}
      </footer>
    </main>
  )
}
