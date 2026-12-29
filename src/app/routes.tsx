import { lazy, Suspense, useState, type ReactNode } from 'react'
import {
  Link,
  Navigate,
  Route,
  Routes,
  useNavigate,
  useParams,
} from 'react-router-dom'

import type { CaseBundle } from '../cases/loader'
import { CaseBriefingPage } from '../features/briefing/CaseBriefingPage'
import { CaseDebrief } from '../features/debrief/CaseDebrief'
import { getCaseStorage, inspectCaseProgress } from '../state/save-store'
import { startNewInvestigation } from '../state/use-game-persistence'
import styles from './App.module.css'
import { useCaseBundle } from './use-case-bundle'

const FIRST_CASE_ID = 'vanished-tenant'
const InvestigationWorkbench = lazy(() =>
  import('../features/workbench/InvestigationWorkbench').then((module) => ({
    default: module.InvestigationWorkbench,
  })),
)

export function AppRoutes() {
  return (
    <Routes>
      <Route
        path="/"
        element={<Navigate replace to={`/cases/${FIRST_CASE_ID}`} />}
      />
      <Route path="/cases/:caseId" element={<CaseBriefingRoute />} />
      <Route
        path="/cases/:caseId/investigation"
        element={<InvestigationRoute />}
      />
      <Route path="/cases/:caseId/debrief" element={<DebriefRoute />} />
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}

function DebriefRoute() {
  const { caseId = '' } = useParams()
  const { state, retry } = useCaseBundle(caseId)

  if (state.status === 'loading') {
    return (
      <StatusPage title="正在生成结案报告" detail="封存证据链与评级记录…" />
    )
  }

  if (state.status === 'error') {
    return (
      <StatusPage
        title="结案报告暂时无法打开"
        detail={state.message}
        onRetry={retry}
      />
    )
  }

  return (
    <SaveVersionGate key={caseId} bundle={state.bundle}>
      <CaseDebrief bundle={state.bundle} />
    </SaveVersionGate>
  )
}

function CaseBriefingRoute() {
  const { caseId = '' } = useParams()
  const { state, retry } = useCaseBundle(caseId)

  if (state.status === 'loading') {
    return (
      <StatusPage title="正在校验案件档案" detail="读取物证目录与本地语言包…" />
    )
  }

  if (state.status === 'error') {
    return (
      <StatusPage
        title="案件档案暂时无法打开"
        detail={state.message}
        onRetry={retry}
      />
    )
  }

  return <CaseBriefingPage bundle={state.bundle} />
}

function InvestigationRoute() {
  const { caseId = '' } = useParams()
  const { state, retry } = useCaseBundle(caseId)

  if (state.status === 'loading') {
    return (
      <StatusPage title="正在启动物证台" detail="初始化扫描场景与案件状态…" />
    )
  }

  if (state.status === 'error') {
    return (
      <StatusPage
        title="物证台暂时无法启动"
        detail={state.message}
        onRetry={retry}
      />
    )
  }

  return (
    <Suspense
      fallback={
        <StatusPage title="正在准备扫描场景" detail="加载 3D 调查引擎…" />
      }
    >
      <SaveVersionGate key={caseId} bundle={state.bundle}>
        <InvestigationWorkbench bundle={state.bundle} />
      </SaveVersionGate>
    </Suspense>
  )
}

function SaveVersionGate({
  bundle,
  children,
}: {
  bundle: CaseBundle
  children: ReactNode
}) {
  const { id, contentVersion } = bundle.caseDefinition
  const navigate = useNavigate()
  const [mismatch, setMismatch] = useState(() => {
    const save = inspectCaseProgress(getCaseStorage(), id, contentVersion)
    return save.status === 'incompatible' ? save : null
  })
  const [error, setError] = useState('')
  if (!mismatch) return children
  const { savedVersion, revision } = mismatch

  function download() {
    const url = URL.createObjectURL(
      new Blob([revision], { type: 'application/json' }),
    )
    const link = document.createElement('a')
    link.href = url
    link.download = `${id}-${savedVersion}.json`
    link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
  }

  function restart() {
    if (
      !window.confirm(
        '开始新调查会覆盖本机原存档。请先下载需要保留的进度。确定继续吗？',
      )
    )
      return
    const result = startNewInvestigation(id, contentVersion, revision)
    if (!result.ok) {
      setError(
        'conflict' in result
          ? '其他页面已更改存档，请刷新后重新检查。'
          : '无法写入新存档，原进度已保留。',
      )
      return
    }
    setMismatch(null)
    void navigate(`/cases/${id}/investigation`, { replace: true })
  }

  return (
    <main className={styles.statusPage}>
      <section className={styles.statusPanel}>
        <p className={styles.eyebrow}>物证档案局</p>
        <h1>存档与当前案件版本不同</h1>
        <p>
          本机存档对应版本 {savedVersion}，当前案件为 {contentVersion}
          。暂时无法直接继续调查。原存档仍在本机，可以下载 JSON 原件留存。
        </p>
        <div className={styles.saveActions}>
          <button
            className={styles.retryButton}
            type="button"
            onClick={download}
          >
            下载原存档
          </button>
          <Link className={styles.backLink} to={`/cases/${id}`}>
            保留原档并返回
          </Link>
          <button
            className={styles.retryButton}
            type="button"
            onClick={restart}
          >
            开始新调查
          </button>
        </div>
        {error && <p role="alert">{error}</p>}
      </section>
    </main>
  )
}

type StatusPageProps = {
  title: string
  detail: string
  onRetry?: () => void
}

function StatusPage({ title, detail, onRetry }: StatusPageProps) {
  return (
    <main className={styles.statusPage} aria-busy={!onRetry}>
      <section className={styles.statusPanel} aria-live="polite">
        <p className={styles.eyebrow}>物证档案局</p>
        <h1>{title}</h1>
        <p>{detail}</p>
        {onRetry ? (
          <button
            className={styles.retryButton}
            type="button"
            onClick={onRetry}
          >
            重新读取
          </button>
        ) : null}
      </section>
    </main>
  )
}

function NotFoundPage() {
  return (
    <main className={styles.statusPage}>
      <section className={styles.statusPanel}>
        <p className={styles.eyebrow}>ERROR / 404</p>
        <h1>未找到这份档案</h1>
        <a className={styles.backLink} href="#/">
          返回案件入口
        </a>
      </section>
    </main>
  )
}
