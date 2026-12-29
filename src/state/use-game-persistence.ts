import { useEffect } from 'react'
import { createStore, useStore } from 'zustand'

import { useGameStore } from './game-store'
import {
  getCaseStorage,
  loadCaseProgress,
  saveCaseProgress,
} from './save-store'

export type PersistenceStatus =
  'fresh' | 'restored' | 'recovered' | 'saved' | 'error' | 'conflict'

type PersistenceSession = {
  caseId: string
  caseContentVersion: string
  status: PersistenceStatus
  revision?: string | null
}

const persistenceSession = createStore<PersistenceSession | null>(() => null)

export function startNewInvestigation(
  caseId: string,
  caseContentVersion: string,
  previousRevision: string,
) {
  const result = saveCaseProgress(
    getCaseStorage(),
    caseId,
    caseContentVersion,
    { ...useGameStore.getInitialState(), startedAt: new Date().toISOString() },
    undefined,
    previousRevision,
  )
  if (result.ok) persistenceSession.setState(null, true)
  return result
}

export function useGamePersistence(caseId: string, caseContentVersion: string) {
  const status = useStore(persistenceSession, (session) =>
    session?.caseId === caseId &&
    session.caseContentVersion === caseContentVersion
      ? session.status
      : 'fresh',
  )

  useEffect(() => {
    const session = persistenceSession.getState()
    if (
      session?.caseId !== caseId ||
      session.caseContentVersion !== caseContentVersion
    ) {
      const initial = loadCaseProgress(
        getCaseStorage(),
        caseId,
        caseContentVersion,
      )
      const state = useGameStore.getState()
      if (initial.status === 'restored') {
        state.hydrateProgress(initial.progress)
      } else if (session) {
        state.resetInvestigation()
      }
      persistenceSession.setState(
        {
          caseId,
          caseContentVersion,
          // 入口检查后，其他标签仍可能换入不同版本的进度，禁止自动覆盖。
          status:
            initial.status === 'incompatible' ? 'conflict' : initial.status,
          revision:
            initial.status !== 'incompatible' && 'revision' in initial
              ? initial.revision
              : undefined,
        },
        true,
      )
    }

    return useGameStore.subscribe((state) => {
      const current = persistenceSession.getState()
      if (
        current?.caseId !== caseId ||
        current.caseContentVersion !== caseContentVersion
      )
        return

      const storage = getCaseStorage()
      let revision = current.revision
      if (revision === undefined) {
        const existing = loadCaseProgress(storage, caseId, caseContentVersion)
        if (
          existing.status === 'error' ||
          existing.status === 'restored' ||
          existing.status === 'incompatible'
        ) {
          persistenceSession.setState(
            {
              ...current,
              status: existing.status === 'error' ? 'error' : 'conflict',
            },
            true,
          )
          return
        }
        revision = existing.revision
      }

      const result = saveCaseProgress(
        storage,
        caseId,
        caseContentVersion,
        state,
        undefined,
        revision,
      )
      persistenceSession.setState(
        {
          ...current,
          status: result.ok
            ? 'saved'
            : 'conflict' in result
              ? 'conflict'
              : 'error',
          revision: result.ok ? result.revision : revision,
        },
        true,
      )
    })
  }, [caseContentVersion, caseId])

  return status
}
